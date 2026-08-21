import { prisma, handleServiceDbError } from '../db/client';
import { UserRole } from '../../types';
import {
  LeadResearchRecord,
  LeadResearchContext,
  StructuredSalesBrief,
  ResearchStatus,
  ConfidenceLevel,
} from '../ai/types';
import { AI_CONFIG } from '../ai/config';
import { getAIResearchProvider } from '../ai/claudeProvider';
import { getLeadById } from './leadService';

// In-flight concurrency lock to prevent duplicate simultaneous API calls
const inFlightResearchJobs = new Map<string, Promise<LeadResearchRecord>>();

// In-memory store for fallback / dev / tests without PostgreSQL migration
const inMemoryResearchRecords: LeadResearchRecord[] = [];

/**
 * Resets the in-memory research store (for test isolation).
 */
export function resetInMemoryResearchStore(initial: LeadResearchRecord[] = []): void {
  inMemoryResearchRecords.length = 0;
  inMemoryResearchRecords.push(...initial);
  inFlightResearchJobs.clear();
}

/**
 * Checks if a research record is stale based on configured stale days.
 */
export function isResearchStale(researchedAt: string, staleDays = AI_CONFIG.staleDays): boolean {
  const researchDate = new Date(researchedAt).getTime();
  const now = Date.now();
  const maxAgeMs = staleDays * 24 * 60 * 60 * 1000;
  return now - researchDate > maxAgeMs;
}

/**
 * Asserts that the authenticated user has RBAC & tenant permission to access/research this lead.
 */
export async function assertLeadResearchAccess(
  leadId: string,
  userRole?: UserRole,
  userId?: string
): Promise<any> {
  const lead = await getLeadById(leadId);
  if (!lead) {
    throw new Error(`Lead with ID ${leadId} not found.`);
  }

  // SALES_REP may only access/research leads assigned to them
  if (userRole === 'SALES_REP' && userId) {
    if (lead.assignedUserId && lead.assignedUserId !== userId) {
      const err: any = new Error('Forbidden: You do not have permission to research opportunities assigned to another sales representative.');
      err.status = 403;
      throw err;
    }
  }

  return lead;
}

/**
 * Retrieves the latest research record and full version history for a lead.
 */
export async function getLeadResearchHistory(
  leadId: string,
  userRole?: UserRole,
  userId?: string
): Promise<{ latest: LeadResearchRecord | null; history: LeadResearchRecord[] }> {
  await assertLeadResearchAccess(leadId, userRole, userId);

  let records: LeadResearchRecord[] = [];

  // Try Prisma DB first
  try {
    const dbResearch = await prisma.leadResearch.findMany({
      where: { leadId },
      orderBy: { createdAt: 'desc' },
    });

    if (dbResearch && dbResearch.length > 0) {
      records = dbResearch.map((r, index) => {
        let brief: StructuredSalesBrief | null = null;
        try {
          if (r.rawResponse) {
            brief = JSON.parse(r.rawResponse);
          }
        } catch {
          // ignore parse error
        }

        const stale = isResearchStale(r.createdAt.toISOString());
        return {
          id: r.id,
          leadId: r.leadId,
          companyId: null,
          companyName: '',
          status: stale ? ('STALE' as ResearchStatus) : ('COMPLETED' as ResearchStatus),
          researchedAt: r.createdAt.toISOString(),
          model: r.providerName,
          brief,
          confidence: (brief?.overallConfidence || 'HIGH') as ConfidenceLevel,
          isStale: stale,
          staleAfterDays: AI_CONFIG.staleDays,
          version: dbResearch.length - index,
          createdAt: r.createdAt.toISOString(),
          updatedAt: r.createdAt.toISOString(),
        };
      });
    }
  } catch (err) {
    handleServiceDbError(err, 'Fetch Lead Research');
    // Fall back to in-memory store
    records = inMemoryResearchRecords
      .filter((r) => r.leadId === leadId)
      .sort((a, b) => new Date(b.researchedAt).getTime() - new Date(a.researchedAt).getTime());
  }

  // Update staleness dynamically on retrieve
  records = records.map((r) => {
    const stale = isResearchStale(r.researchedAt, r.staleAfterDays || AI_CONFIG.staleDays);
    return {
      ...r,
      isStale: stale,
      status: stale && r.status === 'COMPLETED' ? ('STALE' as ResearchStatus) : r.status,
    };
  });

  return {
    latest: records[0] || null,
    history: records,
  };
}

/**
 * Triggers Claude business research for a lead.
 * Includes concurrency deduplication lock, error isolation, and historical versioning.
 */
export async function executeLeadResearch(
  leadId: string,
  options: { forceRefresh?: boolean; userRole?: UserRole; userId?: string; userName?: string } = {}
): Promise<LeadResearchRecord> {
  const lead = await assertLeadResearchAccess(leadId, options.userRole, options.userId);

  // If not forcing refresh, check if fresh research already exists
  if (!options.forceRefresh) {
    const existing = await getLeadResearchHistory(leadId, options.userRole, options.userId);
    if (existing.latest && existing.latest.status === 'COMPLETED' && !existing.latest.isStale) {
      return existing.latest;
    }
  }

  // In-flight deduplication: reuse active promise if already researching
  if (inFlightResearchJobs.has(leadId)) {
    return inFlightResearchJobs.get(leadId)!;
  }

  const researchPromise = (async () => {
    const researchContext: LeadResearchContext = {
      leadId: lead.id,
      companyId: lead.companyId,
      companyName: lead.companyName,
      industry: lead.industry,
      district: lead.district,
      region: lead.region,
      location: lead.location,
      website: lead.website,
      phone: lead.phone,
      email: lead.email,
      notes: lead.notes,
      advertisingObjective: lead.advertisingObjective,
      advertisingTrigger: lead.advertisingTrigger,
      deterministicScore: lead.score?.totalScore ?? lead.currentScore,
      temperature: lead.temperature,
      salesPriority: lead.salesPriority,
      existingContacts: lead.contacts || [],
      previousActivities: lead.activities || [],
    };

    const provider = getAIResearchProvider();
    const existingHistory = await getLeadResearchHistory(leadId, options.userRole, options.userId);
    const nextVersion = (existingHistory.history.length || 0) + 1;

    try {
      const executionResult = await provider.research(researchContext);

      const newRecord: LeadResearchRecord = {
        id: `res_${leadId}_${Date.now()}_v${nextVersion}`,
        leadId: lead.id,
        companyId: lead.companyId || null,
        companyName: lead.companyName,
        status: 'COMPLETED',
        researchedAt: new Date().toISOString(),
        model: executionResult.model,
        brief: executionResult.brief,
        confidence: executionResult.brief.overallConfidence,
        isStale: false,
        staleAfterDays: AI_CONFIG.staleDays,
        version: nextVersion,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      // Persist to Prisma DB if available
      try {
        await prisma.leadResearch.create({
          data: {
            id: newRecord.id,
            leadId: lead.id,
            providerName: executionResult.model,
            businessSummary: executionResult.brief.companyOverview.summary,
            targetAudience: executionResult.brief.companyOverview.targetCustomers,
            offerings: executionResult.brief.recommendedProducts as any,
            advertisingTriggers: executionResult.brief.businessSignals as any,
            recommendedAngle: executionResult.brief.recommendedApproach.objective,
            rawResponse: JSON.stringify(executionResult.brief),
          },
        });
      } catch (err) {
        handleServiceDbError(err, 'Persist Lead Research');
        // Fall back to in-memory store
        inMemoryResearchRecords.unshift(newRecord);
      }

      // Record Activity Log
      try {
        const { createActivity } = await import('./activityService');
        await createActivity(
          {
            leadId: lead.id,
            companyId: lead.companyId,
            type: 'NOTE',
            subject: `AI Commercial Brief Generated (v${nextVersion})`,
            description: `Claude synthesized business signals & advertising opportunity brief for ${lead.companyName}. Recommended product: ${executionResult.brief.recommendedProducts[0]?.productName || 'Spot Campaign'}.`,
            outcome: 'Brief Ready for Review',
            performedBy: options.userName || 'AI Research Specialist',
          },
          options.userId
        );
      } catch {
        // Non-blocking
      }

      return newRecord;
    } catch (err: any) {
      // Record failure without overwriting previous valid records
      const failedRecord: LeadResearchRecord = {
        id: `res_failed_${leadId}_${Date.now()}`,
        leadId: lead.id,
        companyId: lead.companyId || null,
        companyName: lead.companyName,
        status: 'FAILED',
        researchedAt: new Date().toISOString(),
        model: provider.name,
        brief: existingHistory.latest?.brief || null, // Preserve previous brief if available
        confidence: 'LOW',
        isStale: false,
        staleAfterDays: AI_CONFIG.staleDays,
        version: nextVersion,
        errorReason: err.message || 'Research execution failed',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      inMemoryResearchRecords.unshift(failedRecord);
      throw err;
    } finally {
      inFlightResearchJobs.delete(leadId);
    }
  })();

  inFlightResearchJobs.set(leadId, researchPromise);
  return researchPromise;
}
