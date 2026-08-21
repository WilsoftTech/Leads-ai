import { prisma, handleServiceDbError } from '../db/client';
import { UserRole } from '../../types';
import { buildSalesContext, SalesAssembledContext } from '../ai/salesContextBuilder';
import { getAIResearchProvider } from '../ai/claudeProvider';
import {
  SalesExecutionRecord,
  SalesExecutionArtifactType,
  PitchFormat,
  ObjectionCategory,
  AISalesExecutionBrief,
  PitchArtifact,
  CallPreparationArtifact,
  MeetingPreparationArtifact,
  ObjectionAnalysisArtifact,
  FollowUpDraftArtifact,
  MeetingNotesAnalysisArtifact,
} from '../ai/salesSchema';
import { ProductServiceType } from '../../types';

// In-flight concurrency lock to prevent duplicate simultaneous generation calls
const inFlightSalesJobs = new Map<string, Promise<SalesExecutionRecord>>();

// In-memory store for fallback / dev / test runs without postgres table
const inMemorySalesExecutionRecords: SalesExecutionRecord[] = [];

export function resetInMemorySalesExecutionStore(initial: SalesExecutionRecord[] = []): void {
  inMemorySalesExecutionRecords.length = 0;
  inMemorySalesExecutionRecords.push(...initial);
  inFlightSalesJobs.clear();
}

/**
 * Retrieves latest and history of sales execution artifacts for a lead.
 */
export async function getLeadSalesArtifacts(
  leadId: string,
  artifactType?: SalesExecutionArtifactType,
  userRole?: UserRole,
  userId?: string
): Promise<{ latest: SalesExecutionRecord | null; history: SalesExecutionRecord[] }> {
  // Authorization is enforced inside buildSalesContext
  await buildSalesContext(leadId, userRole, userId);

  let records = inMemorySalesExecutionRecords.filter((r) => r.leadId === leadId);
  if (artifactType) {
    records = records.filter((r) => r.artifactType === artifactType);
  }

  records.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return {
    latest: records[0] || null,
    history: records,
  };
}

/**
 * Executes or retrieves an AI Sales Brief for a lead.
 */
export async function executeSalesBrief(
  leadId: string,
  options: { forceRefresh?: boolean; userRole?: UserRole; userId?: string; userName?: string } = {}
): Promise<SalesExecutionRecord> {
  const context = await buildSalesContext(leadId, options.userRole, options.userId);
  const cacheKey = `brief_${leadId}`;

  if (!options.forceRefresh) {
    const existing = await getLeadSalesArtifacts(leadId, 'SALES_BRIEF', options.userRole, options.userId);
    if (existing.latest) {
      return existing.latest;
    }
  }

  if (inFlightSalesJobs.has(cacheKey)) {
    return inFlightSalesJobs.get(cacheKey)!;
  }

  const promise = (async () => {
    const provider = getAIResearchProvider();
    const existingHistory = await getLeadSalesArtifacts(leadId, 'SALES_BRIEF', options.userRole, options.userId);
    const nextVersion = existingHistory.history.length + 1;

    try {
      if (!provider.generateSalesBrief) {
        throw new Error('Active AI provider does not implement generateSalesBrief');
      }
      const result = await provider.generateSalesBrief(context);

      const record: SalesExecutionRecord = {
        id: `sb_${leadId}_${Date.now()}_v${nextVersion}`,
        leadId,
        companyId: context.companyId,
        companyName: context.companyName,
        artifactType: 'SALES_BRIEF',
        promptVersion: result.promptVersion,
        model: result.model,
        createdAt: new Date().toISOString(),
        generatedByUserId: options.userId,
        generatedByUserName: options.userName,
        content: result.brief,
        version: nextVersion,
        isLatest: true,
      };

      inMemorySalesExecutionRecords.unshift(record);

      // Record CRM activity log
      try {
        const { createActivity } = await import('./activityService');
        await createActivity(
          {
            leadId,
            companyId: context.companyId,
            type: 'NOTE',
            subject: `AI Sales Execution Brief Generated (v${nextVersion})`,
            description: `Claude prepared sales execution strategy for ${context.companyName}. Recommended next step: ${result.brief.whatNext.recommendedNextAction}.`,
            outcome: 'Sales Brief Prepared',
            performedBy: options.userName || 'AI Sales Assistant',
          },
          options.userId
        );
      } catch {
        // Non-blocking
      }

      return record;
    } finally {
      inFlightSalesJobs.delete(cacheKey);
    }
  })();

  inFlightSalesJobs.set(cacheKey, promise);
  return promise;
}

/**
 * Generates a pitch artifact (Phone, WhatsApp, Email, Meeting Opening, Follow-up).
 */
export async function executePitchGeneration(
  leadId: string,
  format: PitchFormat,
  options: {
    selectedProduct?: ProductServiceType;
    customObjective?: string;
    targetContactName?: string;
    userRole?: UserRole;
    userId?: string;
    userName?: string;
  } = {}
): Promise<SalesExecutionRecord> {
  const context = await buildSalesContext(leadId, options.userRole, options.userId);
  const cacheKey = `pitch_${leadId}_${format}`;

  if (inFlightSalesJobs.has(cacheKey)) {
    return inFlightSalesJobs.get(cacheKey)!;
  }

  const promise = (async () => {
    const provider = getAIResearchProvider();
    const existing = await getLeadSalesArtifacts(leadId, 'PITCH', options.userRole, options.userId);
    const nextVersion = existing.history.length + 1;

    try {
      if (!provider.generatePitch) {
        throw new Error('Active AI provider does not implement generatePitch');
      }
      const result = await provider.generatePitch(context, format, {
        selectedProduct: options.selectedProduct,
        customObjective: options.customObjective,
        targetContactName: options.targetContactName,
      });

      const record: SalesExecutionRecord = {
        id: `pitch_${leadId}_${Date.now()}_v${nextVersion}`,
        leadId,
        companyId: context.companyId,
        companyName: context.companyName,
        artifactType: 'PITCH',
        promptVersion: result.promptVersion,
        model: result.model,
        createdAt: new Date().toISOString(),
        generatedByUserId: options.userId,
        generatedByUserName: options.userName,
        content: result.pitch,
        version: nextVersion,
        isLatest: true,
      };

      inMemorySalesExecutionRecords.unshift(record);

      return record;
    } finally {
      inFlightSalesJobs.delete(cacheKey);
    }
  })();

  inFlightSalesJobs.set(cacheKey, promise);
  return promise;
}

/**
 * Generates a call prep sheet.
 */
export async function executeCallPrep(
  leadId: string,
  options: { userRole?: UserRole; userId?: string; userName?: string } = {}
): Promise<SalesExecutionRecord> {
  const context = await buildSalesContext(leadId, options.userRole, options.userId);
  const provider = getAIResearchProvider();
  if (!provider.generateCallPrep) throw new Error('Provider does not implement generateCallPrep');

  const result = await provider.generateCallPrep(context);
  const record: SalesExecutionRecord = {
    id: `callprep_${leadId}_${Date.now()}`,
    leadId,
    companyId: context.companyId,
    companyName: context.companyName,
    artifactType: 'CALL_PREP',
    promptVersion: result.promptVersion,
    model: result.model,
    createdAt: new Date().toISOString(),
    generatedByUserId: options.userId,
    generatedByUserName: options.userName,
    content: result.callPrep,
    version: 1,
    isLatest: true,
  };

  inMemorySalesExecutionRecords.unshift(record);
  return record;
}

/**
 * Generates meeting preparation.
 */
export async function executeMeetingPrep(
  leadId: string,
  options: { userRole?: UserRole; userId?: string; userName?: string } = {}
): Promise<SalesExecutionRecord> {
  const context = await buildSalesContext(leadId, options.userRole, options.userId);
  const provider = getAIResearchProvider();
  if (!provider.generateMeetingPrep) throw new Error('Provider does not implement generateMeetingPrep');

  const result = await provider.generateMeetingPrep(context);
  const record: SalesExecutionRecord = {
    id: `meetprep_${leadId}_${Date.now()}`,
    leadId,
    companyId: context.companyId,
    companyName: context.companyName,
    artifactType: 'MEETING_PREP',
    promptVersion: result.promptVersion,
    model: result.model,
    createdAt: new Date().toISOString(),
    generatedByUserId: options.userId,
    generatedByUserName: options.userName,
    content: result.meetingPrep,
    version: 1,
    isLatest: true,
  };

  inMemorySalesExecutionRecords.unshift(record);
  return record;
}

/**
 * Analyzes an objection and generates response strategy.
 */
export async function executeObjectionAnalysis(
  leadId: string,
  objectionText: string,
  category?: ObjectionCategory,
  options: { userRole?: UserRole; userId?: string; userName?: string } = {}
): Promise<SalesExecutionRecord> {
  const context = await buildSalesContext(leadId, options.userRole, options.userId);
  const provider = getAIResearchProvider();
  if (!provider.analyzeObjection) throw new Error('Provider does not implement analyzeObjection');

  const result = await provider.analyzeObjection(context, objectionText, category);
  const record: SalesExecutionRecord = {
    id: `obj_${leadId}_${Date.now()}`,
    leadId,
    companyId: context.companyId,
    companyName: context.companyName,
    artifactType: 'OBJECTION_ANALYSIS',
    promptVersion: result.promptVersion,
    model: result.model,
    createdAt: new Date().toISOString(),
    generatedByUserId: options.userId,
    generatedByUserName: options.userName,
    content: result.analysis,
    version: 1,
    isLatest: true,
  };

  inMemorySalesExecutionRecords.unshift(record);
  return record;
}

/**
 * Generates follow-up strategy and draft message.
 */
export async function executeFollowUpGeneration(
  leadId: string,
  options: {
    channel?: 'WHATSAPP' | 'EMAIL' | 'PHONE' | 'IN_PERSON';
    lastInteractionNotes?: string;
    userRole?: UserRole;
    userId?: string;
    userName?: string;
  } = {}
): Promise<SalesExecutionRecord> {
  const context = await buildSalesContext(leadId, options.userRole, options.userId);
  const provider = getAIResearchProvider();
  if (!provider.generateFollowUp) throw new Error('Provider does not implement generateFollowUp');

  const result = await provider.generateFollowUp(context, {
    channel: options.channel,
    lastInteractionNotes: options.lastInteractionNotes,
  });

  const record: SalesExecutionRecord = {
    id: `followup_${leadId}_${Date.now()}`,
    leadId,
    companyId: context.companyId,
    companyName: context.companyName,
    artifactType: 'FOLLOW_UP_DRAFT',
    promptVersion: result.promptVersion,
    model: result.model,
    createdAt: new Date().toISOString(),
    generatedByUserId: options.userId,
    generatedByUserName: options.userName,
    content: result.followUp,
    version: 1,
    isLatest: true,
  };

  inMemorySalesExecutionRecords.unshift(record);
  return record;
}

/**
 * Analyzes raw meeting notes and extracts structured items.
 */
export async function executeMeetingNotesAnalysis(
  leadId: string,
  notes: string,
  options: { userRole?: UserRole; userId?: string; userName?: string } = {}
): Promise<SalesExecutionRecord> {
  const context = await buildSalesContext(leadId, options.userRole, options.userId);
  const provider = getAIResearchProvider();
  if (!provider.analyzeMeetingNotes) throw new Error('Provider does not implement analyzeMeetingNotes');

  const result = await provider.analyzeMeetingNotes(context, notes);
  const record: SalesExecutionRecord = {
    id: `notes_${leadId}_${Date.now()}`,
    leadId,
    companyId: context.companyId,
    companyName: context.companyName,
    artifactType: 'MEETING_NOTES_ANALYSIS',
    promptVersion: result.promptVersion,
    model: result.model,
    createdAt: new Date().toISOString(),
    generatedByUserId: options.userId,
    generatedByUserName: options.userName,
    content: result.analysis,
    version: 1,
    isLatest: true,
  };

  inMemorySalesExecutionRecords.unshift(record);
  return record;
}
