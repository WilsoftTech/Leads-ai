import { prisma, handleServiceDbError } from '../db/client';
import { 
  Lead, 
  Opportunity, 
  Activity, 
  FollowUp, 
  UserRole, 
  PipelineStage, 
  ProductServiceType,
  StandardLossReason,
  SalesPriority,
  LeadTemperature
} from '../../types';
import { getLeadById, updateLead } from './leadService';
import { 
  createOpportunity, 
  getOpportunityById, 
  updateOpportunity, 
  transitionOpportunityStage, 
  getOpportunities,
  inMemoryOpportunities
} from './opportunityService';
import { createActivity } from './activityService';
import { rankLeadsForSalesQueue } from '../../utils/scoringEngine';
import { STAGE_PROBABILITIES, formatUGX } from '../../utils/salesIntelligenceEngine';

export interface DailyQueueItem {
  lead: Lead;
  rank: number;
  deterministicPriority: SalesPriority;
  temperature: LeadTemperature;
  qualificationScore: number;
  priorityScore: number;
  priorityReasons: string[];
  advertisingTrigger?: string;
  recommendedChannel: 'CALL' | 'WHATSAPP' | 'MEETING';
  suggestedActionLabel: string;
  hasSalesBrief: boolean;
  hasActiveOpportunity: boolean;
  activeOpportunityId?: string;
  isOverdueFollowUp: boolean;
  isDueTodayFollowUp: boolean;
}

export interface CallWorkflowInput {
  leadId: string;
  outcome: 'CONNECTED_INTERESTED' | 'CONNECTED_OBJECTION' | 'SCHEDULED_MEETING' | 'LEFT_VOICEMAIL' | 'NO_ANSWER' | 'WRONG_NUMBER';
  notes: string;
  callDurationSec?: number;
  scheduleFollowUp?: boolean;
  nextFollowUpDate?: string;
  nextFollowUpTitle?: string;
  convertToOpportunity?: boolean;
  opportunityData?: {
    title?: string;
    productService?: ProductServiceType;
    amountUGX?: number;
    expectedCloseDate?: string;
  };
}

export interface WhatsAppWorkflowInput {
  leadId: string;
  pitchMessage: string;
  outcome?: 'SENT' | 'REPLIED_INTERESTED' | 'REPLIED_OBJECTION' | 'NO_REPLY';
  scheduleFollowUp?: boolean;
  nextFollowUpDate?: string;
  nextFollowUpTitle?: string;
  convertToOpportunity?: boolean;
  opportunityData?: {
    title?: string;
    productService?: ProductServiceType;
    amountUGX?: number;
    expectedCloseDate?: string;
  };
}

export interface MeetingWorkflowInput {
  leadId: string;
  meetingType: 'IN_PERSON' | 'VIRTUAL' | 'OUTSIDE_BROADCAST_SITE_VISIT';
  agendaDiscussed: string;
  notes: string;
  commitmentsMade?: string[];
  actionItems?: string[];
  scheduleFollowUp?: boolean;
  nextFollowUpDate?: string;
  nextFollowUpTitle?: string;
  convertToOpportunity?: boolean;
  opportunityData?: {
    title?: string;
    productService?: ProductServiceType;
    amountUGX?: number;
    expectedCloseDate?: string;
  };
}

export interface WonAttributionInput {
  opportunityId: string;
  wonAmountUGX: number;
  broadcastStartDate?: string;
  broadcastEndDate?: string;
  slotsPerDay?: number;
  productService?: ProductServiceType;
  notes?: string;
}

export interface RevenueAttributionReceipt {
  opportunityId: string;
  opportunityTitle: string;
  companyName: string;
  district: string;
  repId: string;
  repName: string;
  wonAmountUGX: number;
  productService: ProductServiceType;
  leadSource: string;
  advertisingTrigger?: string;
  broadcastFlightDates?: { start: string; end: string };
  slotsPerDay?: number;
  closedAt: string;
  repQuotaAttainment: {
    monthlyQuotaUGX: number;
    totalWonThisMonthUGX: number;
    attainmentPercent: number;
  };
  districtContributionUGX: number;
  stationTargetImpactPercent: number;
}

// In-memory attribution store for local/testing fallback
export const inMemoryAttributionReceipts: RevenueAttributionReceipt[] = [];

export function resetInMemoryAttributionStore() {
  inMemoryAttributionReceipts.length = 0;
}

/**
 * 1. Generates the Daily Sales Execution Queue
 * Integrates: All CRM Leads -> Deterministic Priority -> AI Business Signals -> Today's Queue
 */
export async function getDailySalesQueue(
  userId?: string,
  userRole: UserRole = 'SALES_REP',
  district?: string
): Promise<{
  queue: DailyQueueItem[];
  summary: {
    totalLeadsInQueue: number;
    hotCount: number;
    warmCount: number;
    overdueCount: number;
    dueTodayCount: number;
    highPriorityCount: number;
    totalEstimatedPipelineUGX: number;
  };
}> {
  const { getLeads } = await import('./leadService');
  const leadsResult = await getLeads({
    userRole,
    currentUserId: userId,
    district: district && district !== 'ALL' ? district : undefined,
    limit: 100,
  });

  const rankedLeads = rankLeadsForSalesQueue(leadsResult.leads.filter(l => !l.isArchived));

  const todayIso = new Date().toISOString().slice(0, 10);
  const nowMs = new Date().setHours(0, 0, 0, 0);

  let hotCount = 0;
  let warmCount = 0;
  let overdueCount = 0;
  let dueTodayCount = 0;
  let highPriorityCount = 0;
  let totalEstimatedPipelineUGX = 0;

  const queue: DailyQueueItem[] = rankedLeads.map((lead, idx) => {
    const isHot = lead.temperature === 'HOT';
    const isWarm = lead.temperature === 'WARM';
    const isHigh = lead.salesPriority === 'HIGH';

    if (isHot) hotCount++;
    if (isWarm) warmCount++;
    if (isHigh) highPriorityCount++;

    totalEstimatedPipelineUGX += Number(lead.estimatedOpportunityUGX || 0);

    const isOverdue = !!(lead.nextFollowUpDate && new Date(lead.nextFollowUpDate).getTime() < nowMs);
    const isDueToday = !!(lead.nextFollowUpDate && lead.nextFollowUpDate.slice(0, 10) === todayIso);

    if (isOverdue) overdueCount++;
    if (isDueToday) dueTodayCount++;

    // Channel recommendation logic
    let recommendedChannel: 'CALL' | 'WHATSAPP' | 'MEETING' = 'CALL';
    let suggestedActionLabel = 'Call Decision Maker';

    if (lead.pipelineStage === 'MEETING' || lead.recommendedNextAction?.action === 'SCHEDULE_MEETING') {
      recommendedChannel = 'MEETING';
      suggestedActionLabel = 'Conduct Commercial Meeting / Pitch';
    } else if (!lead.lastContactedDate && lead.phone) {
      recommendedChannel = 'WHATSAPP';
      suggestedActionLabel = 'Send Tailored WhatsApp Pitch';
    } else if (isHot || isOverdue) {
      recommendedChannel = 'CALL';
      suggestedActionLabel = 'Priority Phone Call (Hot Lead)';
    }

    return {
      lead,
      rank: idx + 1,
      deterministicPriority: lead.salesPriority || 'MEDIUM',
      temperature: lead.temperature || 'WARM',
      qualificationScore: lead.calculatedScore ?? lead.score?.totalScore ?? 50,
      priorityScore: lead.priorityScore || 50,
      priorityReasons: lead.priorityReasons || [],
      advertisingTrigger: lead.advertisingTrigger,
      recommendedChannel,
      suggestedActionLabel,
      hasSalesBrief: !!(lead.research || lead.generatedPitch),
      hasActiveOpportunity: !!lead.pipelineStage && lead.pipelineStage !== 'NEW',
      isOverdueFollowUp: isOverdue,
      isDueTodayFollowUp: isDueToday,
    };
  });

  return {
    queue,
    summary: {
      totalLeadsInQueue: queue.length,
      hotCount,
      warmCount,
      overdueCount,
      dueTodayCount,
      highPriorityCount,
      totalEstimatedPipelineUGX,
    },
  };
}

/**
 * 2. Executes Call Workflow:
 * Log Call -> Update Last Contacted -> Auto Schedule Follow-Up -> Optional Convert to Opportunity
 */
export async function executeCallWorkflow(
  input: CallWorkflowInput,
  user: { id: string; role: UserRole; name: string }
): Promise<{
  activity: Activity;
  lead: Lead;
  followUp?: FollowUp;
  opportunity?: Opportunity;
}> {
  const lead = await getLeadById(input.leadId);
  if (!lead) throw new Error(`Lead ${input.leadId} not found`);

  // RBAC check
  if (user.role === 'SALES_REP' && lead.assignedUserId && lead.assignedUserId !== user.id) {
    throw new Error('Forbidden: You can only execute sales actions on leads assigned to you.');
  }

  const outcomeLabels: Record<string, string> = {
    CONNECTED_INTERESTED: 'Call Connected: Prospect showed strong interest in Boona FM spots',
    CONNECTED_OBJECTION: 'Call Connected: Prospect raised rate / timing objections',
    SCHEDULED_MEETING: 'Call Connected: Commercial presentation meeting scheduled',
    LEFT_VOICEMAIL: 'Call Unanswered: Left voice message / spoke with receptionist',
    NO_ANSWER: 'Call Unanswered: Phone rang out / busy',
    WRONG_NUMBER: 'Invalid Contact: Wrong phone number',
  };

  const subject = `Phone Call: ${outcomeLabels[input.outcome] || input.outcome}`;
  const nowIso = new Date().toISOString();

  // 1. Create Activity
  const activity = await createActivity({
    leadId: lead.id,
    companyId: lead.companyId || undefined,
    type: 'PHONE_CALL',
    subject,
    description: `${input.notes}${input.callDurationSec ? ` (Duration: ${Math.round(input.callDurationSec)}s)` : ''}`,
    outcome: input.outcome,
    performedBy: user.name,
    performedAt: nowIso,
  });

  // 2. Update Lead Last Contacted Date
  const updateData: Partial<Lead> = {
    lastContactedDate: nowIso,
  };

  // If meeting was scheduled or interest confirmed, advance stage if currently NEW
  if ((input.outcome === 'CONNECTED_INTERESTED' || input.outcome === 'SCHEDULED_MEETING') && lead.pipelineStage === 'NEW') {
    updateData.pipelineStage = 'CONTACTED';
    updateData.status = 'CONTACTED';
  }

  // 3. Handle Follow-Up
  let followUpRecord: FollowUp | undefined = undefined;
  if (input.scheduleFollowUp && input.nextFollowUpDate) {
    updateData.nextFollowUpDate = input.nextFollowUpDate;
    followUpRecord = {
      id: `fol_${Date.now()}`,
      leadId: lead.id,
      companyName: lead.companyName,
      title: input.nextFollowUpTitle || `Follow-up after call: ${lead.companyName}`,
      dueAt: input.nextFollowUpDate.includes('T') ? input.nextFollowUpDate : `${input.nextFollowUpDate}T09:00:00Z`,
      priority: input.outcome === 'CONNECTED_INTERESTED' ? 'HIGH' : 'NORMAL',
      status: 'PENDING',
      assignedTo: user.name,
    };
  }

  const updatedLead = await updateLead(lead.id, updateData, user.id);

  // 4. Handle Opportunity Conversion
  let createdOpportunity: Opportunity | undefined = undefined;
  if (input.convertToOpportunity && input.opportunityData) {
    const oppAmount = input.opportunityData.amountUGX || lead.estimatedOpportunityUGX || 3500000;
    const oppProduct = input.opportunityData.productService || 'SPOT_CAMPAIGN';
    const oppTitle = input.opportunityData.title || `${lead.companyName} - ${oppProduct}`;

    createdOpportunity = await createOpportunity(
      {
        leadId: lead.id,
        companyName: lead.companyName,
        title: oppTitle,
        productService: oppProduct,
        amountUGX: oppAmount,
        stage: input.outcome === 'SCHEDULED_MEETING' ? 'MEETING' : 'QUALIFIED',
        expectedCloseDate: input.opportunityData.expectedCloseDate,
        assignedUserId: user.id,
        notes: `Converted from Phone Call execution. Notes: ${input.notes}`,
      },
      user.id,
      user.role
    );
  }

  return {
    activity,
    lead: updatedLead || lead,
    followUp: followUpRecord,
    opportunity: createdOpportunity,
  };
}

/**
 * 3. Executes WhatsApp Workflow:
 * Log WhatsApp Pitch -> Update Last Contacted -> Schedule Follow-Up -> Optional Convert
 */
export async function executeWhatsAppWorkflow(
  input: WhatsAppWorkflowInput,
  user: { id: string; role: UserRole; name: string }
): Promise<{
  activity: Activity;
  lead: Lead;
  followUp?: FollowUp;
  opportunity?: Opportunity;
}> {
  const lead = await getLeadById(input.leadId);
  if (!lead) throw new Error(`Lead ${input.leadId} not found`);

  if (user.role === 'SALES_REP' && lead.assignedUserId && lead.assignedUserId !== user.id) {
    throw new Error('Forbidden: You can only execute sales actions on leads assigned to you.');
  }

  const nowIso = new Date().toISOString();
  const outcome = input.outcome || 'SENT';

  // 1. Create Activity
  const activity = await createActivity({
    leadId: lead.id,
    companyId: lead.companyId || undefined,
    type: 'WHATSAPP_MESSAGE',
    subject: `WhatsApp Pitch Sent to ${lead.contactName || lead.companyName} (${lead.phone})`,
    description: input.pitchMessage,
    outcome,
    performedBy: user.name,
    performedAt: nowIso,
  });

  // 2. Update Lead Last Contacted
  const updateData: Partial<Lead> = {
    lastContactedDate: nowIso,
  };

  if (lead.pipelineStage === 'NEW') {
    updateData.pipelineStage = 'CONTACTED';
    updateData.status = 'CONTACTED';
  }

  let followUpRecord: FollowUp | undefined = undefined;
  if (input.scheduleFollowUp && input.nextFollowUpDate) {
    updateData.nextFollowUpDate = input.nextFollowUpDate;
    followUpRecord = {
      id: `fol_${Date.now()}`,
      leadId: lead.id,
      companyName: lead.companyName,
      title: input.nextFollowUpTitle || `Follow-up on WhatsApp pitch: ${lead.companyName}`,
      dueAt: input.nextFollowUpDate.includes('T') ? input.nextFollowUpDate : `${input.nextFollowUpDate}T10:00:00Z`,
      priority: 'HIGH',
      status: 'PENDING',
      assignedTo: user.name,
    };
  }

  const updatedLead = await updateLead(lead.id, updateData, user.id);

  let createdOpportunity: Opportunity | undefined = undefined;
  if (input.convertToOpportunity && input.opportunityData) {
    const oppAmount = input.opportunityData.amountUGX || lead.estimatedOpportunityUGX || 3500000;
    const oppProduct = input.opportunityData.productService || 'SPOT_CAMPAIGN';

    createdOpportunity = await createOpportunity(
      {
        leadId: lead.id,
        companyName: lead.companyName,
        title: input.opportunityData.title || `${lead.companyName} - Radio Campaign`,
        productService: oppProduct,
        amountUGX: oppAmount,
        stage: 'CONTACTED',
        expectedCloseDate: input.opportunityData.expectedCloseDate,
        assignedUserId: user.id,
        notes: `Converted via WhatsApp outreach. Pitch excerpt: ${input.pitchMessage.slice(0, 150)}...`,
      },
      user.id,
      user.role
    );
  }

  return {
    activity,
    lead: updatedLead || lead,
    followUp: followUpRecord,
    opportunity: createdOpportunity,
  };
}

/**
 * 4. Executes Meeting Workflow:
 * Log Meeting -> Extract Commitments -> Schedule Next Follow-Up -> Optional Convert
 */
export async function executeMeetingWorkflow(
  input: MeetingWorkflowInput,
  user: { id: string; role: UserRole; name: string }
): Promise<{
  activity: Activity;
  lead: Lead;
  followUp?: FollowUp;
  opportunity?: Opportunity;
}> {
  const lead = await getLeadById(input.leadId);
  if (!lead) throw new Error(`Lead ${input.leadId} not found`);

  if (user.role === 'SALES_REP' && lead.assignedUserId && lead.assignedUserId !== user.id) {
    throw new Error('Forbidden: You can only execute sales actions on leads assigned to you.');
  }

  const nowIso = new Date().toISOString();
  const meetingTypeLabel = input.meetingType === 'IN_PERSON' ? 'In-Person Pitch' : input.meetingType === 'OUTSIDE_BROADCAST_SITE_VISIT' ? 'OB Site Inspection' : 'Virtual Meeting';

  const fullDescription = [
    `Agenda: ${input.agendaDiscussed}`,
    `Meeting Notes: ${input.notes}`,
    input.commitmentsMade && input.commitmentsMade.length > 0 ? `Client Commitments: ${input.commitmentsMade.join('; ')}` : '',
    input.actionItems && input.actionItems.length > 0 ? `Action Items: ${input.actionItems.join('; ')}` : '',
  ].filter(Boolean).join('\n\n');

  // 1. Create Activity
  const activity = await createActivity({
    leadId: lead.id,
    companyId: lead.companyId || undefined,
    type: 'IN_PERSON_MEETING',
    subject: `${meetingTypeLabel} with ${lead.contactName || lead.companyName}`,
    description: fullDescription,
    outcome: 'MEETING_COMPLETED',
    performedBy: user.name,
    performedAt: nowIso,
  });

  // 2. Update Lead
  const updateData: Partial<Lead> = {
    lastContactedDate: nowIso,
    pipelineStage: 'MEETING',
    status: 'CONTACTED',
  };

  let followUpRecord: FollowUp | undefined = undefined;
  if (input.scheduleFollowUp && input.nextFollowUpDate) {
    updateData.nextFollowUpDate = input.nextFollowUpDate;
    followUpRecord = {
      id: `fol_${Date.now()}`,
      leadId: lead.id,
      companyName: lead.companyName,
      title: input.nextFollowUpTitle || `Send formal proposal to ${lead.companyName}`,
      dueAt: input.nextFollowUpDate.includes('T') ? input.nextFollowUpDate : `${input.nextFollowUpDate}T09:00:00Z`,
      priority: 'URGENT',
      status: 'PENDING',
      assignedTo: user.name,
    };
  }

  const updatedLead = await updateLead(lead.id, updateData, user.id);

  let createdOpportunity: Opportunity | undefined = undefined;
  if (input.convertToOpportunity && input.opportunityData) {
    const oppAmount = input.opportunityData.amountUGX || lead.estimatedOpportunityUGX || 5000000;
    const oppProduct = input.opportunityData.productService || 'SPOT_CAMPAIGN';

    createdOpportunity = await createOpportunity(
      {
        leadId: lead.id,
        companyName: lead.companyName,
        title: input.opportunityData.title || `${lead.companyName} - Airtime Proposal`,
        productService: oppProduct,
        amountUGX: oppAmount,
        stage: 'PROPOSAL',
        expectedCloseDate: input.opportunityData.expectedCloseDate,
        assignedUserId: user.id,
        notes: `Converted following ${meetingTypeLabel}. Commitments: ${input.commitmentsMade?.join(', ') || 'Formal proposal requested'}`,
      },
      user.id,
      user.role
    );
  }

  return {
    activity,
    lead: updatedLead || lead,
    followUp: followUpRecord,
    opportunity: createdOpportunity,
  };
}

/**
 * 5. Executes Won & Revenue Attribution Engine:
 * Transitions Opportunity to WON -> Records Quota & Regional Attribution -> Returns Attribution Receipt
 */
export async function executeWonWithAttribution(
  input: WonAttributionInput,
  user: { id: string; role: UserRole; name: string }
): Promise<RevenueAttributionReceipt> {
  const opp = await getOpportunityById(input.opportunityId);
  if (!opp) throw new Error(`Opportunity ${input.opportunityId} not found`);

  // RBAC ownership check
  if (user.role === 'SALES_REP' && opp.assignedUserId && opp.assignedUserId !== user.id) {
    throw new Error('Forbidden: You can only close and attribute opportunities assigned to you.');
  }

  const wonAmount = Number(input.wonAmountUGX);
  if (!wonAmount || wonAmount <= 0) {
    throw new Error('Positive won amount (UGX > 0) is required for revenue attribution.');
  }

  const nowIso = new Date().toISOString();

  // 1. Transition Opportunity Stage to WON
  const updatedOpp = await transitionOpportunityStage(
    opp.id,
    'WON',
    {
      amountUGX: wonAmount,
      actualCloseDate: nowIso,
      notes: input.notes || `Closed Won via Daily Sales Execution. Broadcast flight: ${input.broadcastStartDate || 'Immediate'} to ${input.broadcastEndDate || 'End of Month'}`,
    },
    user.role,
    user.id
  );

  // 2. If Opportunity is linked to a Lead, update Lead to WON / CONVERTED
  let leadSource = 'FIELD_SCOUT';
  let trigger = '';
  let district = opp.district || 'Mbarara';

  if (opp.leadId) {
    try {
      const lead = await getLeadById(opp.leadId);
      if (lead) {
        leadSource = lead.source || leadSource;
        trigger = lead.advertisingTrigger || '';
        district = lead.district || district;
        await updateLead(lead.id, {
          pipelineStage: 'WON',
          status: 'RESPONDED',
          lastContactedDate: nowIso,
        }, user.id);
      }
    } catch {
      // Graceful fallback
    }
  }

  // 3. Compute Real-Time Rep Quota Attainment
  const repMonthlyQuota = user.role === 'SALES_REP' ? 15000000 : 50000000;
  
  // Calculate total won by this rep this month
  let repWonTotal = wonAmount;
  inMemoryOpportunities.forEach(o => {
    if (o.id !== opp.id && o.stage === 'WON' && (o.assignedUserId === user.id || o.assignedSalesperson === user.name)) {
      repWonTotal += Number(o.amountUGX || 0);
    }
  });

  const repAttainmentPercent = Math.round((repWonTotal / repMonthlyQuota) * 100);
  const stationMonthlyTarget = 120000000; // Boona FM Station Monthly Goal
  const stationImpactPercent = Number(((wonAmount / stationMonthlyTarget) * 100).toFixed(2));

  // 4. Create Attribution Receipt
  const receipt: RevenueAttributionReceipt = {
    opportunityId: opp.id,
    opportunityTitle: opp.title,
    companyName: opp.companyName,
    district,
    repId: user.id,
    repName: user.name,
    wonAmountUGX: wonAmount,
    productService: input.productService || opp.productService || 'SPOT_CAMPAIGN',
    leadSource,
    advertisingTrigger: trigger || undefined,
    broadcastFlightDates: input.broadcastStartDate && input.broadcastEndDate ? {
      start: input.broadcastStartDate,
      end: input.broadcastEndDate,
    } : undefined,
    slotsPerDay: input.slotsPerDay || 4,
    closedAt: nowIso,
    repQuotaAttainment: {
      monthlyQuotaUGX: repMonthlyQuota,
      totalWonThisMonthUGX: repWonTotal,
      attainmentPercent: repAttainmentPercent,
    },
    districtContributionUGX: wonAmount,
    stationTargetImpactPercent: stationImpactPercent,
  };

  inMemoryAttributionReceipts.unshift(receipt);

  // 5. Create immutable audit/activity entry
  try {
    await createActivity({
      leadId: opp.leadId || undefined,
      opportunityId: opp.id,
      companyId: opp.companyId || undefined,
      type: 'IN_PERSON_MEETING',
      subject: `CLOSED WON: ${formatUGX(wonAmount)} Contract Signed (${opp.companyName})`,
      description: `Contract signed for ${receipt.productService}. Broadcast flight: ${receipt.broadcastFlightDates?.start || 'TBD'} to ${receipt.broadcastFlightDates?.end || 'TBD'}. Quota attainment: ${repAttainmentPercent}%.`,
      outcome: 'CONTRACT_WON',
      performedBy: user.name,
      performedAt: nowIso,
    });
  } catch {
    // Non-blocking
  }

  return receipt;
}

/**
 * 6. Retrieves Consolidated Revenue Attribution Analytics
 */
export async function getRevenueAttributionReport(user: { id: string; role: UserRole }): Promise<{
  totalAttributedWonUGX: number;
  totalWonDealsCount: number;
  topRep: { name: string; wonUGX: number };
  topDistrict: { district: string; wonUGX: number };
  topProduct: { product: string; wonUGX: number };
  receipts: RevenueAttributionReceipt[];
  repBreakdown: Record<string, { wonUGX: number; dealsCount: number; quotaAttainmentPercent: number }>;
  districtBreakdown: Record<string, { wonUGX: number; dealsCount: number }>;
  productBreakdown: Record<string, { wonUGX: number; dealsCount: number }>;
  sourceBreakdown: Record<string, { wonUGX: number; dealsCount: number }>;
}> {
  // Aggregate from in-memory receipts and opportunities
  let totalAttributedWonUGX = 0;
  let totalWonDealsCount = 0;
  const repBreakdown: Record<string, { wonUGX: number; dealsCount: number; quotaAttainmentPercent: number }> = {};
  const districtBreakdown: Record<string, { wonUGX: number; dealsCount: number }> = {};
  const productBreakdown: Record<string, { wonUGX: number; dealsCount: number }> = {};
  const sourceBreakdown: Record<string, { wonUGX: number; dealsCount: number }> = {};

  // Include inMemoryOpportunities that are WON
  const allWonOpps = inMemoryOpportunities.filter(o => o.stage === 'WON');

  allWonOpps.forEach(opp => {
    const amount = Number(opp.amountUGX || 0);
    totalAttributedWonUGX += amount;
    totalWonDealsCount++;

    const repKey = opp.assignedSalesperson || 'Unassigned';
    if (!repBreakdown[repKey]) {
      repBreakdown[repKey] = { wonUGX: 0, dealsCount: 0, quotaAttainmentPercent: 0 };
    }
    repBreakdown[repKey].wonUGX += amount;
    repBreakdown[repKey].dealsCount++;
    repBreakdown[repKey].quotaAttainmentPercent = Math.round((repBreakdown[repKey].wonUGX / 15000000) * 100);

    const distKey = opp.district || 'Mbarara';
    if (!districtBreakdown[distKey]) {
      districtBreakdown[distKey] = { wonUGX: 0, dealsCount: 0 };
    }
    districtBreakdown[distKey].wonUGX += amount;
    districtBreakdown[distKey].dealsCount++;

    const prodKey = opp.productService || 'SPOT_CAMPAIGN';
    if (!productBreakdown[prodKey]) {
      productBreakdown[prodKey] = { wonUGX: 0, dealsCount: 0 };
    }
    productBreakdown[prodKey].wonUGX += amount;
    productBreakdown[prodKey].dealsCount++;
  });

  // Determine top contributors
  let topRep = { name: 'None', wonUGX: 0 };
  Object.entries(repBreakdown).forEach(([name, data]) => {
    if (data.wonUGX > topRep.wonUGX) topRep = { name, wonUGX: data.wonUGX };
  });

  let topDistrict = { district: 'None', wonUGX: 0 };
  Object.entries(districtBreakdown).forEach(([district, data]) => {
    if (data.wonUGX > topDistrict.wonUGX) topDistrict = { district, wonUGX: data.wonUGX };
  });

  let topProduct = { product: 'None', wonUGX: 0 };
  Object.entries(productBreakdown).forEach(([product, data]) => {
    if (data.wonUGX > topProduct.wonUGX) topProduct = { product, wonUGX: data.wonUGX };
  });

  return {
    totalAttributedWonUGX,
    totalWonDealsCount,
    topRep,
    topDistrict,
    topProduct,
    receipts: inMemoryAttributionReceipts,
    repBreakdown,
    districtBreakdown,
    productBreakdown,
    sourceBreakdown,
  };
}
