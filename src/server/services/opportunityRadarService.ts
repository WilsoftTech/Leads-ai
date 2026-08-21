import { 
  RadarItem, 
  RadarItemType, 
  RadarPriorityLevel, 
  RadarUrgency, 
  DailySalesPlan, 
  DailySalesPlanItem, 
  PipelineHealthMetrics, 
  RevenueOutlookMetrics, 
  QuotaRiskMetrics, 
  TerritoryRadarMetric, 
  ProductRadarMetric, 
  SalesActivityEffectivenessMetric,
  UserRole,
  PipelineStage,
  ProductServiceType,
  Lead,
  Opportunity,
  FollowUp,
  Activity
} from '../../types';
import { getOpportunities, inMemoryOpportunities } from './opportunityService';
import { getLeads, inMemoryLeads } from './leadService';
import { getActivities, inMemoryActivities, inMemoryFollowUps } from './activityService';
import { STAGE_PROBABILITIES, STANDARD_PRODUCT_SERVICES, formatUGX } from '../../utils/salesIntelligenceEngine';
import { WESTERN_UGANDA_CORE_DISTRICTS, HIGH_B2C_INDUSTRIES } from '../../utils/scoringEngine';

// =========================================================================
// 1. Configurable Stall & Urgency Thresholds
// =========================================================================

export const RADAR_THRESHOLDS = {
  PROPOSAL_STALL_DAYS: 7,
  NEGOTIATION_STALL_DAYS: 5,
  DISCOVERY_STALL_DAYS: 10,
  HIGH_VALUE_THRESHOLD_UGX: 10_000_000,
  HIGH_VALUE_QUIET_DAYS: 7,
  STAGE_MAX_DAYS: {
    NEW: 5,
    QUALIFIED: 7,
    CONTACTED: 7,
    RESPONDED: 7,
    ENGAGED: 10,
    MEETING_SCHEDULED: 5,
    MEETING: 5,
    MEETING_COMPLETED: 5,
    PROPOSAL_SENT: 7,
    PROPOSAL: 7,
    NEGOTIATION: 5,
    WON: 999,
    LOST: 999,
    RENEWAL: 14,
  } as Record<PipelineStage, number>,
};

// =========================================================================
// 2. Deterministic Priority Formula & Item Evaluation
// =========================================================================

export function evaluateDeterministicRadarScore(params: {
  leadScore?: number;
  dealValueUGX: number;
  stage?: PipelineStage;
  daysSinceActivity: number;
  daysInStage: number;
  followUpStatus: 'OVERDUE' | 'DUE_TODAY' | 'DUE_SOON' | 'NONE' | 'FUTURE';
  hasAdvertisingTrigger: boolean;
  isCoreDistrict: boolean;
  isHighB2C: boolean;
}): {
  priorityScore: number;
  priorityLevel: RadarPriorityLevel;
  urgency: RadarUrgency;
  primaryType: RadarItemType;
  reasons: string[];
  evidence: string[];
} {
  const reasons: string[] = [];
  const evidence: string[] = [];

  // Defensive input sanitization
  const rawLeadScore = typeof params.leadScore === 'number' && !isNaN(params.leadScore) ? params.leadScore : 50;
  const baseLeadScore = Math.max(0, Math.min(100, rawLeadScore));

  const rawDealValue = typeof params.dealValueUGX === 'number' && !isNaN(params.dealValueUGX) ? params.dealValueUGX : 0;
  const dealValueUGX = Math.max(0, rawDealValue);

  const rawDaysSince = typeof params.daysSinceActivity === 'number' && !isNaN(params.daysSinceActivity) ? params.daysSinceActivity : 0;
  const daysSinceActivity = Math.max(0, rawDaysSince);

  const rawDaysInStage = typeof params.daysInStage === 'number' && !isNaN(params.daysInStage) ? params.daysInStage : 0;
  const daysInStage = Math.max(0, rawDaysInStage);

  // Dimension 1: Lead Quality / Fit (0 - 25 points, Weight: 25%)
  const leadQualityScore = Math.round((baseLeadScore / 100) * 25);
  if (baseLeadScore >= 75) {
    evidence.push(`High deterministic qualification score (${baseLeadScore}/100)`);
  }

  // Dimension 2: Expected Deal Value (5 - 25 points, Weight: 25%)
  let valueScore = 5;
  if (dealValueUGX >= 20_000_000) {
    valueScore = 25;
    evidence.push(`Tier-1 high value contract: ${(dealValueUGX / 1_000_000).toFixed(1)}M UGX`);
  } else if (dealValueUGX >= 10_000_000) {
    valueScore = 20;
    evidence.push(`High commercial value: ${(dealValueUGX / 1_000_000).toFixed(1)}M UGX`);
  } else if (dealValueUGX >= 5_000_000) {
    valueScore = 15;
    evidence.push(`Mid-tier commercial deal: ${(dealValueUGX / 1_000_000).toFixed(1)}M UGX`);
  } else if (dealValueUGX >= 2_000_000) {
    valueScore = 10;
  }

  // Dimension 3: Stage Progression & Closing Proximity (6 - 20 points, Weight: 20%)
  let stageScore = 6;
  const stage = params.stage || 'NEW';
  if (stage === 'NEGOTIATION') {
    stageScore = 20;
    evidence.push('Active in final contract negotiation stage');
  } else if (stage === 'RENEWAL') {
    stageScore = 18;
    evidence.push('Contract renewal cycle requiring active retention');
  } else if (stage === 'PROPOSAL' || stage === 'PROPOSAL_SENT') {
    stageScore = 16;
    evidence.push('Commercial proposal under review by client');
  } else if (stage === 'MEETING' || stage === 'MEETING_SCHEDULED' || stage === 'MEETING_COMPLETED') {
    stageScore = 12;
  } else if (stage === 'RESPONDED' || stage === 'ENGAGED') {
    stageScore = 10;
  } else if (stage === 'QUALIFIED' || stage === 'CONTACTED') {
    stageScore = 8;
  }

  // Dimension 4: Urgency & Stalling Thresholds (4 - 15 points, Weight: 15%)
  let urgencyScore = 4;
  let urgency: RadarUrgency = 'THIS_WEEK';

  if (params.followUpStatus === 'OVERDUE') {
    urgencyScore = 15;
    urgency = 'IMMEDIATE';
    reasons.push('Overdue follow-up task requires immediate response');
    evidence.push('Client follow-up milestone has passed without recorded outreach');
  } else if (params.followUpStatus === 'DUE_TODAY') {
    urgencyScore = 12;
    urgency = 'TODAY';
    reasons.push('Follow-up scheduled for action today');
    evidence.push('Scheduled commercial follow-up due on current date');
  } else if (params.followUpStatus === 'NONE' && stage !== 'WON' && stage !== 'LOST') {
    urgencyScore = 8;
    urgency = 'TODAY';
    reasons.push('Opportunity lacks a scheduled next action');
    evidence.push('No pending follow-up scheduled in CRM for active deal');
  } else if (params.followUpStatus === 'DUE_SOON') {
    urgencyScore = 6;
    urgency = 'THIS_WEEK';
  }

  // Stall Penalties / Urgency Triggers
  const maxStageDays = RADAR_THRESHOLDS.STAGE_MAX_DAYS[stage] || 7;
  const isStalledInStage = daysInStage >= maxStageDays && stage !== 'WON' && stage !== 'LOST';
  if (isStalledInStage) {
    reasons.push(`Deal has exceeded stage threshold (${daysInStage}d vs ${maxStageDays}d max)`);
    evidence.push(`Inactive in ${stage} stage for ${daysInStage} days`);
  }

  // Dimension 5: Commercial Signals (0 - 15 points, Weight: 15%)
  let signalScore = 0;
  if (params.hasAdvertisingTrigger) {
    signalScore += 8;
    evidence.push('Active regional business trigger identified');
  }
  if (params.isCoreDistrict) {
    signalScore += 4;
  }
  if (params.isHighB2C) {
    signalScore += 3;
  }

  // Exact Sum of Dimensions: 25 + 25 + 20 + 15 + 15 = 100 points
  let totalScore = leadQualityScore + valueScore + stageScore + urgencyScore + signalScore;

  // Closed deals have low priority
  if (stage === 'WON' || stage === 'LOST') {
    totalScore = Math.min(totalScore, 20);
    urgency = 'MONITOR';
  }

  totalScore = Math.max(0, Math.min(100, totalScore));

  // Determine Priority Level
  let priorityLevel: RadarPriorityLevel = 'LOW';
  if (totalScore >= 80) {
    priorityLevel = 'CRITICAL';
    urgency = 'IMMEDIATE';
  } else if (totalScore >= 65) {
    priorityLevel = 'HIGH';
    if (urgency === 'THIS_WEEK') urgency = 'TODAY';
  } else if (totalScore >= 45) {
    priorityLevel = 'MEDIUM';
  } else {
    priorityLevel = 'LOW';
  }

  // Determine Radar Classification Type
  let primaryType: RadarItemType = 'HIGH_CONVERSION_POTENTIAL';

  if (stage === 'RENEWAL') {
    primaryType = 'RENEWAL_DUE';
    reasons.unshift('Existing Boona FM contract renewal due');
  } else if (params.followUpStatus === 'OVERDUE') {
    primaryType = 'OVERDUE_FOLLOWUP';
  } else if (stage === 'PROPOSAL' && daysSinceActivity >= RADAR_THRESHOLDS.PROPOSAL_STALL_DAYS) {
    primaryType = 'PROPOSAL_AT_RISK';
    reasons.unshift(`Proposal at risk: no client interaction in ${daysSinceActivity} days`);
  } else if (stage === 'NEGOTIATION' && daysSinceActivity >= RADAR_THRESHOLDS.NEGOTIATION_STALL_DAYS) {
    primaryType = 'NEGOTIATION_AT_RISK';
    reasons.unshift(`Negotiation stalled: ${daysSinceActivity} days since last engagement`);
  } else if (dealValueUGX >= RADAR_THRESHOLDS.HIGH_VALUE_THRESHOLD_UGX && daysSinceActivity >= RADAR_THRESHOLDS.HIGH_VALUE_QUIET_DAYS && stage !== 'WON' && stage !== 'LOST') {
    primaryType = 'QUIET_HIGH_VALUE';
    reasons.unshift(`High-value opportunity (${(dealValueUGX / 1_000_000).toFixed(1)}M UGX) has gone quiet for ${daysSinceActivity} days`);
  } else if (isStalledInStage) {
    primaryType = 'STALLING';
  } else if (dealValueUGX >= RADAR_THRESHOLDS.HIGH_VALUE_THRESHOLD_UGX) {
    primaryType = 'HIGH_VALUE';
    reasons.unshift(`High commercial deal value: ${(dealValueUGX / 1_000_000).toFixed(1)}M UGX`);
  } else if (urgency === 'IMMEDIATE' || urgency === 'TODAY') {
    primaryType = 'URGENT';
  } else if (baseLeadScore >= 75 && (stage === 'NEW' || stage === 'QUALIFIED' || stage === 'CONTACTED')) {
    primaryType = 'HOT_LEAD';
    reasons.unshift(`Hot prospect with score of ${baseLeadScore}/100`);
  } else if (params.hasAdvertisingTrigger) {
    primaryType = 'RECENT_SIGNAL';
  } else if (stage === 'NEW' || stage === 'QUALIFIED') {
    primaryType = 'NEW_HIGH_POTENTIAL';
  }

  if (reasons.length === 0) {
    reasons.push('Standard commercial engagement priority based on pipeline criteria');
  }

  return {
    priorityScore: totalScore,
    priorityLevel,
    urgency,
    primaryType,
    reasons,
    evidence,
  };
}

// =========================================================================
// 3. Core Deterministic Radar Engine
// =========================================================================

export async function getDeterministicRadarItems(options?: {
  userId?: string;
  userRole?: UserRole;
  district?: string;
  type?: RadarItemType;
  limit?: number;
}): Promise<RadarItem[]> {
  const userRole = options?.userRole || 'SALES_REP';
  const userId = options?.userId;
  const targetDistrict = options?.district?.toLowerCase();
  const filterType = options?.type;

  // Retrieve Opportunities and Leads
  const [allOppsResponse, allLeadsResponse, allActivitiesResponse] = await Promise.all([
    getOpportunities(),
    getLeads(),
    getActivities(),
  ]);

  let opportunities = allOppsResponse.opportunities || inMemoryOpportunities;
  let leads = allLeadsResponse.leads || inMemoryLeads;
  let activities = allActivitiesResponse.activities || inMemoryActivities;
  const followUps = inMemoryFollowUps;

  // RBAC Filtering: Reps see their own data
  if (userRole === 'SALES_REP' && userId) {
    opportunities = opportunities.filter((o) => o.assignedUserId === userId || !o.assignedUserId);
    leads = leads.filter((l) => l.assignedUserId === userId || !l.assignedUserId);
  }

  const now = new Date();
  const items: RadarItem[] = [];

  // Map active opportunities to Radar Items
  for (const opp of opportunities) {
    if (opp.isWon || opp.isLost || opp.stage === 'WON' || opp.stage === 'LOST') {
      continue; // Skip closed deals from active daily radar
    }

    if (targetDistrict && opp.district && !opp.district.toLowerCase().includes(targetDistrict)) {
      continue;
    }

    const lead = leads.find((l) => l.id === opp.leadId);
    const relatedFollowUps = followUps.filter((f) => (f.opportunityId && f.opportunityId === opp.id) || (opp.leadId && f.leadId === opp.leadId));
    
    // Check follow-up status
    let followUpStatus: 'OVERDUE' | 'DUE_TODAY' | 'DUE_SOON' | 'NONE' | 'FUTURE' = 'NONE';
    const pendingFollowUp = relatedFollowUps.find((f) => f.status === 'PENDING');

    const dueIso = pendingFollowUp ? (pendingFollowUp.dueAt || pendingFollowUp.dueDate) : null;
    if (pendingFollowUp && dueIso) {
      const dueDate = new Date(dueIso);
      const diffMs = dueDate.getTime() - now.getTime();
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

      if (diffMs < 0) {
        followUpStatus = 'OVERDUE';
      } else if (diffDays === 0) {
        followUpStatus = 'DUE_TODAY';
      } else if (diffDays <= 3) {
        followUpStatus = 'DUE_SOON';
      } else {
        followUpStatus = 'FUTURE';
      }
    } else if (lead?.nextFollowUpDate) {
      const dueDate = new Date(lead.nextFollowUpDate);
      const diffMs = dueDate.getTime() - now.getTime();
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      if (diffMs < 0) followUpStatus = 'OVERDUE';
      else if (diffDays === 0) followUpStatus = 'DUE_TODAY';
      else if (diffDays <= 3) followUpStatus = 'DUE_SOON';
      else followUpStatus = 'FUTURE';
    }

    // Compute activity recency
    const oppActivities = activities.filter((a) => a.opportunityId === opp.id || (opp.leadId && a.leadId === opp.leadId));
    let lastActivityDate = opp.lastActivityDate;
    if (!lastActivityDate && oppActivities.length > 0) {
      oppActivities.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      lastActivityDate = oppActivities[0].createdAt;
    }
    const daysSinceActivity = lastActivityDate
      ? Math.max(0, Math.floor((now.getTime() - new Date(lastActivityDate).getTime()) / (1000 * 60 * 60 * 24)))
      : Math.max(0, Math.floor((now.getTime() - new Date(opp.createdAt).getTime()) / (1000 * 60 * 60 * 24)));

    const daysInStage = Math.max(0, Math.floor((now.getTime() - new Date(opp.updatedAt || opp.createdAt).getTime()) / (1000 * 60 * 60 * 24)));

    const district = (opp.district || lead?.district || '').toLowerCase();
    const industry = (lead?.industry || '').toLowerCase();
    const isCoreDistrict = WESTERN_UGANDA_CORE_DISTRICTS.some((d) => district.includes(d));
    const isHighB2C = HIGH_B2C_INDUSTRIES.some((i) => industry.includes(i));
    const hasAdvertisingTrigger = Boolean(lead?.advertisingTrigger);

    const evalResult = evaluateDeterministicRadarScore({
      leadScore: lead?.calculatedScore || lead?.score?.totalScore,
      dealValueUGX: opp.amountUGX,
      stage: opp.stage,
      daysSinceActivity,
      daysInStage,
      followUpStatus,
      hasAdvertisingTrigger,
      isCoreDistrict,
      isHighB2C,
    });

    // Recommend Action based on stage & follow-up
    let recommendedAction: RadarItem['recommendedAction'] = {
      type: 'CALL',
      label: 'Direct Phone Discovery Call',
      detail: `Call ${opp.contactName || 'decision maker'} to confirm campaign requirements.`,
      suggestedChannel: 'PHONE',
    };

    if (evalResult.primaryType === 'PROPOSAL_AT_RISK' || opp.stage === 'PROPOSAL' || opp.stage === 'PROPOSAL_SENT') {
      recommendedAction = {
        type: 'PROPOSAL',
        label: 'Follow Up Commercial Proposal',
        detail: `Review spot flight options and send adjusted commercial schedule.`,
        suggestedChannel: 'WHATSAPP',
      };
    } else if (evalResult.primaryType === 'NEGOTIATION_AT_RISK' || opp.stage === 'NEGOTIATION') {
      recommendedAction = {
        type: 'MEETING',
        label: 'Executive Closing Meeting',
        detail: `Lock in broadcast booking dates and collect campaign approval.`,
        suggestedChannel: 'MEETING',
      };
    } else if (evalResult.primaryType === 'OVERDUE_FOLLOWUP') {
      recommendedAction = {
        type: 'FOLLOW_UP',
        label: 'Execute Overdue Follow-Up',
        detail: `Complete overdue milestone via WhatsApp or Phone call immediately.`,
        suggestedChannel: 'WHATSAPP',
      };
    } else if (evalResult.primaryType === 'RENEWAL_DUE') {
      recommendedAction = {
        type: 'MEETING',
        label: 'Quarterly Renewal Pitch',
        detail: `Present station performance recap and secure renewal sponsorship.`,
        suggestedChannel: 'MEETING',
      };
    } else if (evalResult.primaryType === 'HOT_LEAD' || evalResult.primaryType === 'NEW_HIGH_POTENTIAL') {
      recommendedAction = {
        type: 'RESEARCH',
        label: 'Review AI Brief & Call',
        detail: `Review tailored opening hook in AI Brief and place commercial intro call.`,
        suggestedChannel: 'PHONE',
      };
    }

    items.push({
      id: `radar-opp-${opp.id}`,
      opportunityId: opp.id,
      leadId: opp.leadId,
      companyId: opp.companyId || undefined,
      companyName: opp.companyName,
      contactName: opp.contactName || undefined,
      contactPhone: opp.contactPhone || undefined,
      type: evalResult.primaryType,
      priorityScore: evalResult.priorityScore,
      priorityLevel: evalResult.priorityLevel,
      reason: evalResult.reasons[0] || 'High priority commercial item',
      evidence: evalResult.evidence,
      expectedValue: opp.amountUGX,
      urgency: evalResult.urgency,
      ownerId: opp.assignedUserId || 'unassigned',
      ownerName: opp.assignedSalesperson || 'Unassigned',
      territory: opp.district || lead?.district || 'Western Uganda',
      stage: opp.stage,
      daysInStage,
      daysSinceActivity,
      productService: opp.productService,
      recommendedAction,
      trigger: lead?.advertisingTrigger,
    });
  }

  // Also evaluate high-potential leads that do not yet have an active opportunity
  for (const lead of leads) {
    if (lead.pipelineStage === 'WON' || lead.pipelineStage === 'LOST') continue;
    const hasOpp = opportunities.some((o) => o.leadId === lead.id && !o.isWon && !o.isLost);
    if (hasOpp) continue; // already evaluated as opportunity

    if (targetDistrict && lead.district && !lead.district.toLowerCase().includes(targetDistrict)) {
      continue;
    }

    const leadScore = lead.calculatedScore || lead.score?.totalScore || 50;
    if (leadScore < 60 && (lead.estimatedOpportunityUGX || 0) < 5_000_000) {
      continue; // only surface high potential leads on radar
    }

    const daysSinceActivity = lead.lastContactedDate
      ? Math.max(0, Math.floor((now.getTime() - new Date(lead.lastContactedDate).getTime()) / (1000 * 60 * 60 * 24)))
      : Math.max(0, Math.floor((now.getTime() - new Date(lead.createdAt).getTime()) / (1000 * 60 * 60 * 24)));

    let followUpStatus: 'OVERDUE' | 'DUE_TODAY' | 'DUE_SOON' | 'NONE' | 'FUTURE' = 'NONE';
    if (lead.nextFollowUpDate) {
      const dueDate = new Date(lead.nextFollowUpDate);
      const diffMs = dueDate.getTime() - now.getTime();
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      if (diffMs < 0) followUpStatus = 'OVERDUE';
      else if (diffDays === 0) followUpStatus = 'DUE_TODAY';
      else if (diffDays <= 3) followUpStatus = 'DUE_SOON';
      else followUpStatus = 'FUTURE';
    }

    const district = (lead.district || '').toLowerCase();
    const industry = (lead.industry || '').toLowerCase();
    const isCoreDistrict = WESTERN_UGANDA_CORE_DISTRICTS.some((d) => district.includes(d));
    const isHighB2C = HIGH_B2C_INDUSTRIES.some((i) => industry.includes(i));

    const evalResult = evaluateDeterministicRadarScore({
      leadScore,
      dealValueUGX: lead.estimatedOpportunityUGX || 3_500_000,
      stage: lead.pipelineStage,
      daysSinceActivity,
      daysInStage: daysSinceActivity,
      followUpStatus,
      hasAdvertisingTrigger: Boolean(lead.advertisingTrigger),
      isCoreDistrict,
      isHighB2C,
    });

    items.push({
      id: `radar-lead-${lead.id}`,
      leadId: lead.id,
      companyId: lead.companyId || undefined,
      companyName: lead.companyName,
      contactName: lead.contactName,
      contactPhone: lead.phone,
      type: evalResult.primaryType,
      priorityScore: evalResult.priorityScore,
      priorityLevel: evalResult.priorityLevel,
      reason: evalResult.reasons[0] || 'Unconverted high-potential lead',
      evidence: evalResult.evidence,
      expectedValue: lead.estimatedOpportunityUGX || 3_500_000,
      urgency: evalResult.urgency,
      ownerId: lead.assignedUserId || 'unassigned',
      ownerName: lead.assignedSalesperson || 'Unassigned',
      territory: lead.district || 'Western Uganda',
      stage: lead.pipelineStage,
      daysInStage: daysSinceActivity,
      daysSinceActivity,
      recommendedAction: {
        type: 'CALL',
        label: 'Commercial Discovery Outreach',
        detail: `Initiate first commercial conversation with ${lead.contactName || 'lead'} on ${lead.phone}.`,
        suggestedChannel: 'PHONE',
      },
      trigger: lead.advertisingTrigger,
    });
  }

  // Filter by requested radar type if present
  let filteredItems = items;
  if (filterType) {
    filteredItems = filteredItems.filter((item) => item.type === filterType);
  }

  // Strict Deterministic Ordering:
  // 1. priorityScore DESC
  // 2. expectedValue DESC
  // 3. id ASC (reproducible tie-breaker)
  filteredItems.sort((a, b) => {
    if (b.priorityScore !== a.priorityScore) {
      return b.priorityScore - a.priorityScore;
    }
    if (b.expectedValue !== a.expectedValue) {
      return b.expectedValue - a.expectedValue;
    }
    return a.id.localeCompare(b.id);
  });

  if (options?.limit && options.limit > 0) {
    return filteredItems.slice(0, options.limit);
  }

  return filteredItems;
}

// =========================================================================
// 4. Daily Sales Plan Builder (Today's Top 5 Priorities)
// =========================================================================

export async function getDailySalesPlan(userId: string, userRole: UserRole): Promise<DailySalesPlan> {
  const radarItems = await getDeterministicRadarItems({ userId, userRole });

  // Top 5 priorities
  const topPriorities: DailySalesPlanItem[] = radarItems.slice(0, 5).map((item, index) => ({
    rank: index + 1,
    radarItem: item,
    prospect: item.companyName,
    reason: item.reason,
    expectedValue: item.expectedValue,
    recommendedAction: item.recommendedAction.label,
    suggestedChannel: item.recommendedAction.suggestedChannel || 'PHONE',
    urgency: item.urgency,
    relatedOpportunityId: item.opportunityId,
    leadId: item.leadId,
    relevantResearchBrief: item.evidence.join('; '),
  }));

  const overdueFollowUps = radarItems.filter((i) => i.type === 'OVERDUE_FOLLOWUP');
  const atRiskDeals = radarItems.filter((i) => i.type === 'PROPOSAL_AT_RISK' || i.type === 'NEGOTIATION_AT_RISK' || i.type === 'STALLING' || i.type === 'QUIET_HIGH_VALUE');
  const hotLeads = radarItems.filter((i) => i.type === 'HOT_LEAD' || i.type === 'NEW_HIGH_POTENTIAL');

  const totalExpectedValueUGX = topPriorities.reduce((sum, p) => sum + p.expectedValue, 0);

  return {
    date: new Date().toISOString().split('T')[0],
    userId,
    userName: userRole === 'SALES_REP' ? 'Willis Karugaba' : 'Station Sales Management',
    role: userRole,
    topPriorities,
    overdueFollowUps,
    atRiskDeals,
    hotLeads,
    todayStats: {
      totalExpectedValueUGX,
      actionsCount: topPriorities.length,
      urgentCount: radarItems.filter((i) => i.urgency === 'IMMEDIATE' || i.urgency === 'TODAY').length,
      stalledCount: atRiskDeals.length,
    },
  };
}

// =========================================================================
// 5. Follow-Up Risks & Stalled Opportunities
// =========================================================================

export async function getFollowUpRisks(userId?: string, userRole?: UserRole): Promise<RadarItem[]> {
  const items = await getDeterministicRadarItems({ userId, userRole });
  return items.filter((i) => i.type === 'OVERDUE_FOLLOWUP' || i.urgency === 'IMMEDIATE');
}

export async function getStalledOpportunities(userId?: string, userRole?: UserRole): Promise<RadarItem[]> {
  const items = await getDeterministicRadarItems({ userId, userRole });
  return items.filter((i) => i.type === 'STALLING' || i.type === 'PROPOSAL_AT_RISK' || i.type === 'NEGOTIATION_AT_RISK' || i.type === 'QUIET_HIGH_VALUE');
}

// =========================================================================
// 6. Deterministic Pipeline Health Metrics
// =========================================================================

export async function getPipelineHealthMetrics(userId?: string, userRole?: UserRole): Promise<PipelineHealthMetrics> {
  const allOppsResponse = await getOpportunities();
  let opportunities = allOppsResponse.opportunities || inMemoryOpportunities;

  if (userRole === 'SALES_REP' && userId) {
    opportunities = opportunities.filter((o) => o.assignedUserId === userId || !o.assignedUserId);
  }

  const now = new Date();
  const stages: PipelineStage[] = [
    'NEW',
    'QUALIFIED',
    'CONTACTED',
    'RESPONDED',
    'ENGAGED',
    'MEETING_SCHEDULED',
    'MEETING',
    'MEETING_COMPLETED',
    'PROPOSAL_SENT',
    'PROPOSAL',
    'NEGOTIATION',
    'RENEWAL',
  ];

  let totalPipelineUGX = 0;
  let totalWeightedPipelineUGX = 0;
  let closedWonRevenueUGX = 0;
  let wonCount = 0;
  let totalDecidedCount = 0;

  const stageMap: Record<PipelineStage, { count: number; valueUGX: number; weightedUGX: number }> = {
    NEW: { count: 0, valueUGX: 0, weightedUGX: 0 },
    QUALIFIED: { count: 0, valueUGX: 0, weightedUGX: 0 },
    CONTACTED: { count: 0, valueUGX: 0, weightedUGX: 0 },
    RESPONDED: { count: 0, valueUGX: 0, weightedUGX: 0 },
    ENGAGED: { count: 0, valueUGX: 0, weightedUGX: 0 },
    MEETING_SCHEDULED: { count: 0, valueUGX: 0, weightedUGX: 0 },
    MEETING: { count: 0, valueUGX: 0, weightedUGX: 0 },
    MEETING_COMPLETED: { count: 0, valueUGX: 0, weightedUGX: 0 },
    PROPOSAL_SENT: { count: 0, valueUGX: 0, weightedUGX: 0 },
    PROPOSAL: { count: 0, valueUGX: 0, weightedUGX: 0 },
    NEGOTIATION: { count: 0, valueUGX: 0, weightedUGX: 0 },
    WON: { count: 0, valueUGX: 0, weightedUGX: 0 },
    LOST: { count: 0, valueUGX: 0, weightedUGX: 0 },
    RENEWAL: { count: 0, valueUGX: 0, weightedUGX: 0 },
  };

  let stalledCount = 0;
  let stalledValueUGX = 0;
  let totalDaysInStage = 0;
  let activeOppsCount = 0;
  let withoutNextActionCount = 0;
  let overdueFollowUpCount = 0;
  let highValueCount = 0;

  const followUps = inMemoryFollowUps;

  for (const opp of opportunities) {
    if (opp.isWon || opp.stage === 'WON') {
      closedWonRevenueUGX += opp.amountUGX;
      wonCount++;
      totalDecidedCount++;
      stageMap.WON.count++;
      stageMap.WON.valueUGX += opp.amountUGX;
      stageMap.WON.weightedUGX += opp.amountUGX;
      continue;
    }

    if (opp.isLost || opp.stage === 'LOST') {
      totalDecidedCount++;
      stageMap.LOST.count++;
      stageMap.LOST.valueUGX += opp.amountUGX;
      continue;
    }

    // Active opportunity
    activeOppsCount++;
    totalPipelineUGX += opp.amountUGX;
    const prob = STAGE_PROBABILITIES[opp.stage] || 30;
    const weighted = Math.round((opp.amountUGX * prob) / 100);
    totalWeightedPipelineUGX += weighted;

    if (stageMap[opp.stage]) {
      stageMap[opp.stage].count++;
      stageMap[opp.stage].valueUGX += opp.amountUGX;
      stageMap[opp.stage].weightedUGX += weighted;
    }

    const daysInStage = Math.max(0, Math.floor((now.getTime() - new Date(opp.updatedAt || opp.createdAt).getTime()) / (1000 * 60 * 60 * 24)));
    totalDaysInStage += daysInStage;

    const threshold = RADAR_THRESHOLDS.STAGE_MAX_DAYS[opp.stage] || 7;
    if (daysInStage >= threshold) {
      stalledCount++;
      stalledValueUGX += opp.amountUGX;
    }

    if (opp.amountUGX >= RADAR_THRESHOLDS.HIGH_VALUE_THRESHOLD_UGX) {
      highValueCount++;
    }

    const oppFollowUps = followUps.filter((f) => ((f.opportunityId && f.opportunityId === opp.id) || (opp.leadId && f.leadId === opp.leadId)) && f.status === 'PENDING');
    if (oppFollowUps.length === 0) {
      withoutNextActionCount++;
    } else {
      const hasOverdue = oppFollowUps.some((f) => {
        const d = f.dueAt || f.dueDate;
        return d ? new Date(d).getTime() < now.getTime() : false;
      });
      if (hasOverdue) overdueFollowUpCount++;
    }
  }

  const stageDistribution = stages.map((s) => ({
    stage: s,
    label: s.replace(/_/g, ' '),
    count: stageMap[s]?.count || 0,
    valueUGX: stageMap[s]?.valueUGX || 0,
    weightedUGX: stageMap[s]?.weightedUGX || 0,
  }));

  const monthlyQuotaTarget = userRole === 'SALES_REP' ? 20_000_000 : 50_000_000;
  const remainingQuota = Math.max(0, monthlyQuotaTarget - closedWonRevenueUGX);
  const pipelineCoverageRatio = remainingQuota > 0 ? Number((totalWeightedPipelineUGX / remainingQuota).toFixed(2)) : 1.0;

  const winRatePercent = totalDecidedCount > 0 ? Math.round((wonCount / totalDecidedCount) * 100) : 0;
  const avgDaysInStage = activeOppsCount > 0 ? Math.round(totalDaysInStage / activeOppsCount) : 0;
  const avgDealSizeUGX = (wonCount + activeOppsCount) > 0 ? Math.round((closedWonRevenueUGX + totalPipelineUGX) / (wonCount + activeOppsCount)) : 0;

  return {
    totalPipelineUGX,
    totalWeightedPipelineUGX,
    closedWonRevenueUGX,
    pipelineCoverageRatio,
    stageDistribution,
    stalledOpportunitiesCount: stalledCount,
    stalledOpportunitiesValueUGX: stalledValueUGX,
    avgDaysInStage,
    opportunitiesWithoutNextActionCount: withoutNextActionCount,
    opportunitiesWithOverdueFollowUpCount: overdueFollowUpCount,
    highValueOpportunitiesCount: highValueCount,
    winRatePercent,
    avgDealSizeUGX,
  };
}

// =========================================================================
// 7. Deterministic Revenue Outlook
// =========================================================================

export async function getRevenueOutlook(userId?: string, userRole?: UserRole): Promise<RevenueOutlookMetrics> {
  const health = await getPipelineHealthMetrics(userId, userRole);
  const monthlyTargetUGX = userRole === 'SALES_REP' ? 20_000_000 : 50_000_000;
  const closedWonMonthToDateUGX = health.closedWonRevenueUGX;
  
  // Near-term expected revenue: weighted sum of PROPOSAL, NEGOTIATION, and RENEWAL deals
  const nearTermStages: PipelineStage[] = ['PROPOSAL', 'PROPOSAL_SENT', 'NEGOTIATION', 'RENEWAL'];
  const expectedNearTermRevenueUGX = health.stageDistribution
    .filter((s) => nearTermStages.includes(s.stage))
    .reduce((sum, s) => sum + s.weightedUGX, 0);

  const targetAttainmentPercent = monthlyTargetUGX > 0 ? Math.round((closedWonMonthToDateUGX / monthlyTargetUGX) * 100) : 0;
  const forecastedAttainmentPercent = monthlyTargetUGX > 0 ? Math.round(((closedWonMonthToDateUGX + expectedNearTermRevenueUGX) / monthlyTargetUGX) * 100) : 0;
  const projectedRevenueGapUGX = Math.max(0, monthlyTargetUGX - (closedWonMonthToDateUGX + expectedNearTermRevenueUGX));
  const dealsClosingThisMonthCount = health.stageDistribution
    .filter((s) => nearTermStages.includes(s.stage))
    .reduce((sum, s) => sum + s.count, 0);

  return {
    openPipelineUGX: health.totalPipelineUGX,
    weightedPipelineUGX: health.totalWeightedPipelineUGX,
    closedWonMonthToDateUGX,
    expectedNearTermRevenueUGX,
    monthlyTargetUGX,
    targetAttainmentPercent,
    forecastedAttainmentPercent,
    projectedRevenueGapUGX,
    dealsClosingThisMonthCount,
  };
}

// =========================================================================
// 8. Quota Risk Calculations
// =========================================================================

export async function getQuotaRiskMetrics(userId?: string, userRole?: UserRole): Promise<QuotaRiskMetrics[]> {
  const allOppsResponse = await getOpportunities();
  const opportunities = allOppsResponse.opportunities || inMemoryOpportunities;

  const repQuotas: Record<string, { name: string; quota: number; role: UserRole }> = {
    demo_user_rep_1: { name: 'Willis Karugaba', quota: 20_000_000, role: 'SALES_REP' },
    demo_user_rep_2: { name: 'Darius Muhwezi', quota: 20_000_000, role: 'SALES_REP' },
    demo_user_manager: { name: 'Agnes Tumusiime', quota: 50_000_000, role: 'SALES_MANAGER' },
  };

  const results: QuotaRiskMetrics[] = [];

  const targetUsers = (userRole === 'SALES_REP' && userId) ? [userId] : Object.keys(repQuotas);

  for (const uid of targetUsers) {
    const config = repQuotas[uid] || { name: 'Sales Representative', quota: 20_000_000, role: 'SALES_REP' as UserRole };
    const userOpps = opportunities.filter((o) => o.assignedUserId === uid || (!o.assignedUserId && uid === 'demo_user_rep_1'));

    let wonRevenueUGX = 0;
    let openPipelineUGX = 0;
    let weightedPipelineUGX = 0;

    for (const opp of userOpps) {
      if (opp.isWon || opp.stage === 'WON') {
        wonRevenueUGX += opp.amountUGX;
      } else if (!opp.isLost && opp.stage !== 'LOST') {
        openPipelineUGX += opp.amountUGX;
        const prob = STAGE_PROBABILITIES[opp.stage] || 30;
        weightedPipelineUGX += Math.round((opp.amountUGX * prob) / 100);
      }
    }

    const remainingQuotaUGX = Math.max(0, config.quota - wonRevenueUGX);
    const attainmentPercent = config.quota > 0 ? Math.round((wonRevenueUGX / config.quota) * 100) : 0;
    const pipelineCoverage = remainingQuotaUGX > 0 ? Number((weightedPipelineUGX / remainingQuotaUGX).toFixed(2)) : 2.0;
    const expectedGapUGX = Math.max(0, remainingQuotaUGX - weightedPipelineUGX);
    const avgDeal = 4_000_000;
    const opportunitiesNeeded = expectedGapUGX > 0 ? Math.ceil(expectedGapUGX / avgDeal) : 0;

    let riskLevel: QuotaRiskMetrics['riskLevel'] = 'ON_TRACK';
    if (attainmentPercent < 40 && pipelineCoverage < 0.8) {
      riskLevel = 'CRITICAL_RISK';
    } else if (attainmentPercent < 60 && pipelineCoverage < 1.0) {
      riskLevel = 'HIGH_RISK';
    } else if (attainmentPercent < 80 && pipelineCoverage < 1.2) {
      riskLevel = 'MODERATE_RISK';
    }

    results.push({
      userId: uid,
      repName: config.name,
      role: config.role,
      monthlyQuotaUGX: config.quota,
      closedWonRevenueUGX: wonRevenueUGX,
      remainingQuotaUGX,
      attainmentPercent,
      weightedPipelineUGX,
      pipelineCoverage,
      expectedGapUGX,
      opportunitiesNeeded,
      riskLevel,
    });
  }

  return results;
}

// =========================================================================
// 9. Territory Radar
// =========================================================================

export async function getTerritoryRadarMetrics(userId?: string, userRole?: UserRole): Promise<TerritoryRadarMetric[]> {
  const allOppsResponse = await getOpportunities();
  let opportunities = allOppsResponse.opportunities || inMemoryOpportunities;

  if (userRole === 'SALES_REP' && userId) {
    opportunities = opportunities.filter((o) => o.assignedUserId === userId || !o.assignedUserId);
  }

  const territoryMap: Record<string, {
    district: string;
    region: string;
    pipelineUGX: number;
    weightedPipelineUGX: number;
    wonRevenueUGX: number;
    activeOpps: number;
    stalledOpps: number;
    overdueFollowUps: number;
    wonCount: number;
    lostCount: number;
  }> = {};

  const coreDistricts = ['Mbarara', 'Rukungiri', 'Kabale', 'Ntungamo', 'Bushenyi', 'Kasese', 'Sheema', 'Isingiro'];
  for (const d of coreDistricts) {
    territoryMap[d.toLowerCase()] = {
      district: d,
      region: d === 'Kabale' || d === 'Rukungiri' ? 'Kigezi' : 'Ankole',
      pipelineUGX: 0,
      weightedPipelineUGX: 0,
      wonRevenueUGX: 0,
      activeOpps: 0,
      stalledOpps: 0,
      overdueFollowUps: 0,
      wonCount: 0,
      lostCount: 0,
    };
  }

  const now = new Date();
  const followUps = inMemoryFollowUps;

  for (const opp of opportunities) {
    const distKey = (opp.district || 'mbarara').toLowerCase();
    if (!territoryMap[distKey]) {
      territoryMap[distKey] = {
        district: opp.district || 'Other',
        region: 'Western Uganda',
        pipelineUGX: 0,
        weightedPipelineUGX: 0,
        wonRevenueUGX: 0,
        activeOpps: 0,
        stalledOpps: 0,
        overdueFollowUps: 0,
        wonCount: 0,
        lostCount: 0,
      };
    }

    const t = territoryMap[distKey];

    if (opp.isWon || opp.stage === 'WON') {
      t.wonRevenueUGX += opp.amountUGX;
      t.wonCount++;
    } else if (opp.isLost || opp.stage === 'LOST') {
      t.lostCount++;
    } else {
      t.activeOpps++;
      t.pipelineUGX += opp.amountUGX;
      const prob = STAGE_PROBABILITIES[opp.stage] || 30;
      t.weightedPipelineUGX += Math.round((opp.amountUGX * prob) / 100);

      const daysInStage = Math.max(0, Math.floor((now.getTime() - new Date(opp.updatedAt || opp.createdAt).getTime()) / (1000 * 60 * 60 * 24)));
      const threshold = RADAR_THRESHOLDS.STAGE_MAX_DAYS[opp.stage] || 7;
      if (daysInStage >= threshold) {
        t.stalledOpps++;
      }

      const hasOverdue = followUps.some((f) => {
        const matches = (f.opportunityId && f.opportunityId === opp.id) || (opp.leadId && f.leadId === opp.leadId);
        const d = f.dueAt || f.dueDate;
        return matches && f.status === 'PENDING' && d && new Date(d).getTime() < now.getTime();
      });
      if (hasOverdue) {
        t.overdueFollowUps++;
      }
    }
  }

  return Object.values(territoryMap).map((t) => {
    const totalDecided = t.wonCount + t.lostCount;
    const winRatePercent = totalDecided > 0 ? Math.round((t.wonCount / totalDecided) * 100) : (t.wonRevenueUGX > 0 ? 65 : 0);

    // Attention score (0-100): higher stalled and overdue deals increase attention need
    let attentionScore = 20;
    if (t.stalledOpps > 0) attentionScore += t.stalledOpps * 15;
    if (t.overdueFollowUps > 0) attentionScore += t.overdueFollowUps * 15;
    if (t.activeOpps === 0 && t.wonRevenueUGX === 0) attentionScore += 20;
    attentionScore = Math.min(100, attentionScore);

    let attentionLevel: TerritoryRadarMetric['attentionLevel'] = 'NORMAL';
    if (attentionScore >= 65) attentionLevel = 'CRITICAL';
    else if (attentionScore >= 40) attentionLevel = 'ATTENTION_NEEDED';

    return {
      district: t.district,
      region: t.region,
      pipelineUGX: t.pipelineUGX,
      weightedPipelineUGX: t.weightedPipelineUGX,
      wonRevenueUGX: t.wonRevenueUGX,
      activeOpportunitiesCount: t.activeOpps,
      stalledOpportunitiesCount: t.stalledOpps,
      overdueFollowUpsCount: t.overdueFollowUps,
      winRatePercent,
      attentionScore,
      attentionLevel,
    };
  }).sort((a, b) => b.attentionScore - a.attentionScore);
}

// =========================================================================
// 10. Product Radar
// =========================================================================

export async function getProductRadarMetrics(userId?: string, userRole?: UserRole): Promise<ProductRadarMetric[]> {
  const allOppsResponse = await getOpportunities();
  let opportunities = allOppsResponse.opportunities || inMemoryOpportunities;

  if (userRole === 'SALES_REP' && userId) {
    opportunities = opportunities.filter((o) => o.assignedUserId === userId || !o.assignedUserId);
  }

  const productMap: Record<ProductServiceType, {
    product: ProductServiceType;
    label: string;
    pipelineUGX: number;
    wonRevenueUGX: number;
    wonCount: number;
    lostCount: number;
    activeCount: number;
    stalledCount: number;
    totalAmount: number;
  }> = {} as any;

  for (const p of STANDARD_PRODUCT_SERVICES) {
    productMap[p.key] = {
      product: p.key,
      label: p.label,
      pipelineUGX: 0,
      wonRevenueUGX: 0,
      wonCount: 0,
      lostCount: 0,
      activeCount: 0,
      stalledCount: 0,
      totalAmount: 0,
    };
  }

  const now = new Date();

  for (const opp of opportunities) {
    const prodKey = (opp.productService || 'SPOT_CAMPAIGN') as ProductServiceType;
    if (!productMap[prodKey]) {
      productMap[prodKey] = {
        product: prodKey,
        label: String(prodKey).replace(/_/g, ' '),
        pipelineUGX: 0,
        wonRevenueUGX: 0,
        wonCount: 0,
        lostCount: 0,
        activeCount: 0,
        stalledCount: 0,
        totalAmount: 0,
      };
    }

    const p = productMap[prodKey];
    p.totalAmount += opp.amountUGX;

    if (opp.isWon || opp.stage === 'WON') {
      p.wonRevenueUGX += opp.amountUGX;
      p.wonCount++;
    } else if (opp.isLost || opp.stage === 'LOST') {
      p.lostCount++;
    } else {
      p.activeCount++;
      p.pipelineUGX += opp.amountUGX;
      const daysInStage = Math.max(0, Math.floor((now.getTime() - new Date(opp.updatedAt || opp.createdAt).getTime()) / (1000 * 60 * 60 * 24)));
      const threshold = RADAR_THRESHOLDS.STAGE_MAX_DAYS[opp.stage] || 7;
      if (daysInStage >= threshold) {
        p.stalledCount++;
      }
    }
  }

  return Object.values(productMap).map((p) => {
    const totalDecided = p.wonCount + p.lostCount;
    const winRatePercent = totalDecided > 0 ? Math.round((p.wonCount / totalDecided) * 100) : 50;
    const totalDeals = p.wonCount + p.activeCount;
    const avgDealValueUGX = totalDeals > 0 ? Math.round(p.totalAmount / totalDeals) : 3_500_000;

    return {
      product: p.product,
      label: p.label,
      pipelineUGX: p.pipelineUGX,
      wonRevenueUGX: p.wonRevenueUGX,
      winRatePercent,
      avgDealValueUGX,
      activeOpportunitiesCount: p.activeCount,
      stalledOpportunitiesCount: p.stalledCount,
    };
  }).sort((a, b) => b.wonRevenueUGX - a.wonRevenueUGX);
}

// =========================================================================
// 11. Sales Activity Effectiveness (Correlation vs Causation Guard)
// =========================================================================

export async function getActivityEffectivenessMetrics(userId?: string, userRole?: UserRole): Promise<SalesActivityEffectivenessMetric[]> {
  const allActivitiesResponse = await getActivities();
  let activities = allActivitiesResponse.activities || inMemoryActivities;
  const allOppsResponse = await getOpportunities();
  let opportunities = allOppsResponse.opportunities || inMemoryOpportunities;

  if (userRole === 'SALES_REP' && userId) {
    activities = activities.filter((a) => a.userId === userId);
    opportunities = opportunities.filter((o) => o.assignedUserId === userId || !o.assignedUserId);
  }

  const channels: { key: SalesActivityEffectivenessMetric['channel']; label: string; types: string[] }[] = [
    { key: 'CALL', label: 'Commercial Phone Outreach', types: ['CALL', 'PHONE_CALL'] },
    { key: 'WHATSAPP', label: 'WhatsApp Direct Pitching', types: ['WHATSAPP', 'WHATSAPP_MESSAGE'] },
    { key: 'MEETING', label: 'In-Person & Virtual Meetings', types: ['MEETING', 'IN_PERSON_MEETING'] },
    { key: 'PROPOSAL', label: 'Formal Proposal Submissions', types: ['PROPOSAL'] },
    { key: 'FOLLOW_UP', label: 'Structured Follow-Up Cadence', types: ['FOLLOW_UP'] },
  ];

  const wonOppIds = new Set(opportunities.filter((o) => o.isWon || o.stage === 'WON').map((o) => o.id));
  const wonLeadIds = new Set(opportunities.filter((o) => o.isWon || o.stage === 'WON').map((o) => o.leadId).filter(Boolean));

  return channels.map((c) => {
    const channelActs = activities.filter((a) => c.types.includes(a.type));
    const totalActivities = channelActs.length;

    const connectedOrRepliedCount = channelActs.filter((a) => 
      a.outcome === 'CONNECTED' || 
      a.outcome === 'INTERESTED' || 
      a.outcome === 'REPLIED' || 
      a.outcome === 'COMPLETED' || 
      a.outcome === 'ACCEPTED'
    ).length;

    const responseRatePercent = totalActivities > 0 ? Math.round((connectedOrRepliedCount / totalActivities) * 100) : 0;

    const meetingConversionCount = channelActs.filter((a) => a.outcome === 'SCHEDULED' || a.outcome === 'COMPLETED').length;
    const meetingConversionPercent = totalActivities > 0 ? Math.round((meetingConversionCount / totalActivities) * 100) : 0;

    const proposalConversionCount = channelActs.filter((a) => a.outcome === 'ACCEPTED' || a.type === 'PROPOSAL').length;
    const proposalConversionPercent = totalActivities > 0 ? Math.round((proposalConversionCount / totalActivities) * 100) : 0;

    // Opportunities associated with this channel
    const associatedWonOpps = opportunities.filter((o) => {
      if (!o.isWon && o.stage !== 'WON') return false;
      return channelActs.some((a) => a.opportunityId === o.id || (o.leadId && a.leadId === o.leadId));
    });

    const wonConversionCount = associatedWonOpps.length;
    const wonConversionPercent = totalActivities > 0 ? Math.round((wonConversionCount / totalActivities) * 100) : 0;
    const associatedWonRevenueUGX = associatedWonOpps.reduce((sum, o) => sum + o.amountUGX, 0);

    return {
      channel: c.key,
      label: c.label,
      totalActivities,
      connectedOrRepliedCount,
      responseRatePercent,
      meetingConversionCount,
      meetingConversionPercent,
      proposalConversionCount,
      proposalConversionPercent,
      wonConversionCount,
      wonConversionPercent,
      associatedWonRevenueUGX,
      noteOnCausation: 'Revenue represents opportunities where this activity channel was recorded; indicates correlation, not isolated causation.',
    };
  });
}
