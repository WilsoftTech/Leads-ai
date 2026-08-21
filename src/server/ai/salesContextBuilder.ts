import { prisma } from '../db/client';
import { Lead, UserRole } from '../../types';
import { getLeadById } from '../services/leadService';
import { getLeadResearchHistory } from '../services/leadResearchService';
import { StructuredSalesBrief } from './types';

export interface TargetContactContext {
  name?: string;
  jobTitle?: string;
  decisionRole?: string;
  phone?: string;
  email?: string;
}

export interface ActivityContext {
  type: string;
  subject: string;
  outcome?: string | null;
  performedAt: string;
}

export interface InstitutionalKnowledgeContext {
  id: string;
  title: string;
  knowledgeType: string;
  epistemicClassification: string;
  summary: string;
  confidence: number;
  openingHook?: string;
  coreValueProp?: string;
  recommendedResponses?: string[];
}

export interface SalesAssembledContext {
  leadId: string;
  companyId?: string | null;
  companyName: string;
  industry: string;
  district: string;
  region: string;
  location?: string;
  phone?: string;
  email?: string | null;
  website?: string | null;
  leadStatus?: string;
  temperature?: string;
  qualificationScore: number;
  salesPriority?: string;
  priorityReasons?: string[];
  advertisingTrigger?: string;
  advertisingObjective?: string;
  notes?: string;
  assignedSalesperson?: string;
  assignedUserId?: string | null;
  targetContact?: TargetContactContext;
  recentActivities: ActivityContext[];
  activeOpportunity?: {
    id: string;
    title: string;
    stage: string;
    estimatedValueUGX?: number;
  };
  phase4Research?: {
    version: number;
    brief: StructuredSalesBrief;
    researchedAt: string;
    confidence: string;
  };
  institutionalKnowledge?: InstitutionalKnowledgeContext[];
}

/**
 * Assembles unified commercial context for sales execution prompts.
 */
export async function buildSalesContext(
  leadId: string,
  userRole?: UserRole,
  userId?: string
): Promise<SalesAssembledContext> {
  const lead = await getLeadById(leadId);
  if (!lead) {
    throw new Error(`Lead ${leadId} not found`);
  }

  // Tenant / RBAC check: if role is SALES_REP, lead must belong to them
  if (userRole === 'SALES_REP' && userId) {
    const isAssigned =
      lead.assignedUserId === userId ||
      lead.assignedSalesperson?.toLowerCase() === userId.toLowerCase();
    if (!isAssigned && lead.assignedUserId) {
      const error: any = new Error('Forbidden: Sales reps can only access assigned accounts');
      error.status = 403;
      throw error;
    }
  }

  // Fetch Phase 4 research if available
  let phase4Research: SalesAssembledContext['phase4Research'] = undefined;
  try {
    const researchRecord = await getLeadResearchHistory(leadId, userRole, userId);
    if (researchRecord.latest && researchRecord.latest.brief) {
      phase4Research = {
        version: researchRecord.latest.version,
        brief: researchRecord.latest.brief,
        researchedAt: researchRecord.latest.researchedAt,
        confidence: researchRecord.latest.confidence,
      };
    }
  } catch {
    // If no research exists or error, continue gracefully
  }

  // Best contact
  const targetContact = lead.contacts && lead.contacts.length > 0
    ? {
        name: lead.contacts[0].name,
        jobTitle: lead.contacts[0].jobTitle || 'Commercial Lead',
        decisionRole: lead.contacts[0].decisionRole || 'PRIMARY_CONTACT',
        phone: lead.contacts[0].phone || lead.phone,
        email: lead.contacts[0].email || lead.email || undefined,
      }
    : lead.contactName
    ? {
        name: lead.contactName,
        jobTitle: lead.contactTitle || 'Decision Maker',
        decisionRole: 'PRIMARY_CONTACT',
        phone: lead.phone,
        email: lead.email || undefined,
      }
    : undefined;

  // Recent activities from activities service
  const recentActivities: ActivityContext[] = [];
  try {
    const { getActivities } = await import('../services/activityService');
    const result = await getActivities({ leadId, limit: 5 });
    if (result && Array.isArray(result.activities)) {
      recentActivities.push(
        ...result.activities.map((a) => ({
          type: a.type,
          subject: a.subject,
          outcome: a.outcome,
          performedAt: a.performedAt,
        }))
      );
    }
  } catch {
    // Graceful fallback
  }

  // Active opportunities
  let activeOpp: SalesAssembledContext['activeOpportunity'] = undefined;
  try {
    const { getOpportunities } = await import('../services/opportunityService');
    const result = await getOpportunities({ leadId } as any);
    if (result && Array.isArray(result.opportunities) && result.opportunities.length > 0) {
      const firstOpp = result.opportunities[0];
      activeOpp = {
        id: firstOpp.id,
        title: firstOpp.title,
        stage: firstOpp.stage,
        estimatedValueUGX: firstOpp.amountUGX,
      };
    }
  } catch {
    // Graceful fallback
  }

  // Institutional Knowledge Retrieval (Phase 9 integration)
  const institutionalKnowledge: InstitutionalKnowledgeContext[] = [];
  try {
    const { getKnowledgeItems } = await import('../services/knowledgeService');
    const knowResult = await getKnowledgeItems(
      {
        territory: lead.district,
        businessType: lead.industry,
        limit: 5,
      },
      {
        id: userId || 'system',
        role: userRole || 'SALES_REP',
        companyId: lead.companyId || undefined,
      }
    );

    if (knowResult && knowResult.items) {
      knowResult.items
        .filter((k) => k.status === 'ACTIVE' || k.status === 'APPROVED')
        .slice(0, 3)
        .forEach((k) => {
          institutionalKnowledge.push({
            id: k.id,
            title: k.title,
            knowledgeType: k.knowledgeType,
            epistemicClassification: k.epistemicClassification,
            summary: k.summary,
            confidence: k.confidence,
            openingHook: k.pitchDetails?.openingHook,
            coreValueProp: k.pitchDetails?.coreValueProposition,
            recommendedResponses: k.objectionDetails?.recommendedResponses,
          });
        });
    }
  } catch {
    // Graceful fallback
  }

  return {
    leadId: lead.id,
    companyId: lead.companyId || null,
    companyName: lead.companyName,
    industry: lead.industry,
    district: lead.district,
    region: lead.region || 'Western Uganda',
    location: lead.location,
    phone: lead.phone,
    email: lead.email,
    website: lead.website,
    leadStatus: lead.status,
    temperature: lead.temperature,
    qualificationScore: lead.calculatedScore ?? lead.score?.totalScore ?? 50,
    salesPriority: lead.salesPriority,
    priorityReasons: lead.priorityReasons,
    advertisingTrigger: lead.advertisingTrigger,
    advertisingObjective: lead.advertisingObjective,
    notes: lead.notes,
    assignedSalesperson: lead.assignedSalesperson,
    assignedUserId: lead.assignedUserId,
    targetContact,
    recentActivities,
    activeOpportunity: activeOpp,
    phase4Research,
    institutionalKnowledge: institutionalKnowledge.length > 0 ? institutionalKnowledge : undefined,
  };
}
