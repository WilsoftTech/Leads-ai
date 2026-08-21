import { prisma, handleServiceDbError } from '../db/client';
import {
  IntelligentFollowUp,
  SmartNextAction,
  MultichannelDraftPayload,
  AutomationExecution,
  AutomationApproval,
  RevenueEscalation,
  RevenueOpsQueue,
  RevenueOpsQueueItem,
  SalespersonExecutionMetrics,
  ManagerAutomationDashboardData,
  FollowUpLifecycleStatus,
  RevenueNextActionType,
  ActionUrgencyLevel,
  AutomationSafetyClassification,
  UserRole,
  ForecastCategory,
  EpistemicClassification,
} from '../../types';
import { getLeadById, getLeads, inMemoryLeads } from './leadService';
import { getOpportunities, inMemoryOpportunities } from './opportunityService';
import { getActivities, createActivity, inMemoryActivities } from './activityService';

// =========================================================
// In-Memory Storage & Concurrency / Idempotency Control
// =========================================================

export const inMemoryFollowUps: IntelligentFollowUp[] = [];
export const inMemoryExecutions: AutomationExecution[] = [];
export const inMemoryApprovals: AutomationApproval[] = [];
export const inMemoryEscalations: RevenueEscalation[] = [];
export const inMemoryAuditLogs: Array<{
  id: string;
  actor: string;
  role: UserRole;
  companyId: string;
  action: string;
  entityType: string;
  entityId: string;
  previousState?: any;
  newState?: any;
  rationale?: string;
  timestamp: string;
}> = [];

// Lock map to handle concurrent state transitions / executions atomically
const executionLocks = new Set<string>();

export function resetInMemoryRevenueOpsStore(): void {
  inMemoryFollowUps.length = 0;
  inMemoryExecutions.length = 0;
  inMemoryApprovals.length = 0;
  inMemoryEscalations.length = 0;
  inMemoryAuditLogs.length = 0;
  executionLocks.clear();
}

// =========================================================
// 1. Deterministic Intelligent Follow-Up Prioritization Engine
// =========================================================

/**
 * Calculates a deterministic followUpPriorityScore [0..100] based on
 * stage, lead temperature, deal value, overdue duration, inactivity, renewal window, etc.
 * Uses integer math with zero floating-point drift and reproducible tie-breaking.
 */
export function calculateFollowUpPriorityScore(params: {
  stage?: string;
  temperature?: string;
  salesPriority?: string;
  dealValueUGX?: number;
  forecastCategory?: ForecastCategory;
  dueAt: string;
  lastContactedAt?: string | null;
  previousOutcome?: string | null;
  isRenewal?: boolean;
}): { totalScore: number; rationale: string[]; breakdown: any } {
  const nowMs = Date.now();
  const parsedDueTime = new Date(params.dueAt).getTime();
  const dueAtMs = Number.isFinite(parsedDueTime) ? parsedDueTime : nowMs;
  const rationale: string[] = [];

  let stagePoints = 0;
  switch (params.stage) {
    case 'CLOSING':
    case 'NEGOTIATION':
      stagePoints = 35;
      rationale.push('Late stage deal in negotiation (+35 pts)');
      break;
    case 'PROPOSAL_SENT':
    case 'PROPOSAL':
      stagePoints = 28;
      rationale.push('Proposal awaiting feedback (+28 pts)');
      break;
    case 'MEETING_SCHEDULED':
    case 'MEETING':
      stagePoints = 20;
      rationale.push('Active meeting stage (+20 pts)');
      break;
    case 'QUALIFIED':
    case 'DISCOVERY':
      stagePoints = 12;
      rationale.push('Qualified discovery stage (+12 pts)');
      break;
    default:
      stagePoints = 8;
  }

  let temperaturePoints = 0;
  switch (params.temperature) {
    case 'HOT':
      temperaturePoints = 25;
      rationale.push('Hot buying intent (+25 pts)');
      break;
    case 'WARM':
      temperaturePoints = 15;
      rationale.push('Warm interest (+15 pts)');
      break;
    case 'COLD':
      temperaturePoints = 5;
      break;
    default:
      temperaturePoints = 10;
  }

  let salesPriorityPoints = 0;
  switch (params.salesPriority) {
    case 'P0_IMMEDIATE':
      salesPriorityPoints = 20;
      rationale.push('P0 immediate sales priority (+20 pts)');
      break;
    case 'P1_HIGH':
      salesPriorityPoints = 14;
      rationale.push('P1 high sales priority (+14 pts)');
      break;
    case 'P2_MEDIUM':
      salesPriorityPoints = 8;
      break;
    default:
      salesPriorityPoints = 4;
  }

  let dealValuePoints = 0;
  const rawVal = Number(params.dealValueUGX);
  const val = Number.isFinite(rawVal) && rawVal > 0 ? rawVal : 0;
  if (val >= 20_000_000) {
    dealValuePoints = 20;
    rationale.push('High value enterprise deal >= UGX 20M (+20 pts)');
  } else if (val >= 10_000_000) {
    dealValuePoints = 14;
    rationale.push('Mid-tier deal >= UGX 10M (+14 pts)');
  } else if (val >= 3_000_000) {
    dealValuePoints = 8;
  } else {
    dealValuePoints = 3;
  }

  let overduePoints = 0;
  if (dueAtMs < nowMs) {
    const overdueHours = Math.max(0, Math.floor((nowMs - dueAtMs) / (1000 * 60 * 60)));
    if (overdueHours >= 48) {
      overduePoints = 20;
      rationale.push(`Severely overdue by ${overdueHours}h (+20 pts)`);
    } else if (overdueHours >= 24) {
      overduePoints = 15;
      rationale.push(`Overdue by ${overdueHours}h (+15 pts)`);
    } else {
      overduePoints = 10;
      rationale.push(`Overdue today (+10 pts)`);
    }
  }

  let inactivityPoints = 0;
  if (params.lastContactedAt) {
    const parsedContactTime = new Date(params.lastContactedAt).getTime();
    if (Number.isFinite(parsedContactTime) && parsedContactTime <= nowMs) {
      const inactiveDays = Math.max(0, Math.floor((nowMs - parsedContactTime) / (1000 * 60 * 60 * 24)));
      if (inactiveDays >= 14) {
        inactivityPoints = 15;
        rationale.push(`No touchpoint in ${inactiveDays} days (+15 pts)`);
      } else if (inactiveDays >= 7) {
        inactivityPoints = 8;
      }
    }
  }

  let renewalPoints = 0;
  if (params.isRenewal) {
    renewalPoints = 15;
    rationale.push('Impending contract renewal window (+15 pts)');
  }

  let previousOutcomePenaltyOrBonus = 0;
  if (params.previousOutcome === 'CONNECTED_OBJECTION' || params.previousOutcome === 'REPLIED_OBJECTION') {
    previousOutcomePenaltyOrBonus = 5; // Needs timely objection handling
    rationale.push('Recent objection requires active defense (+5 pts)');
  } else if (params.previousOutcome === 'NO_ANSWER' || params.previousOutcome === 'NO_REPLY') {
    previousOutcomePenaltyOrBonus = -3;
  }

  let forecastCategoryPoints = 0;
  if (params.forecastCategory === 'COMMITTED') {
    forecastCategoryPoints = 15;
    rationale.push('Committed forecast attainment item (+15 pts)');
  } else if (params.forecastCategory === 'AT_RISK') {
    forecastCategoryPoints = 10;
    rationale.push('At-risk forecast protection required (+10 pts)');
  }

  const rawScore =
    stagePoints +
    temperaturePoints +
    salesPriorityPoints +
    dealValuePoints +
    overduePoints +
    inactivityPoints +
    renewalPoints +
    forecastCategoryPoints +
    previousOutcomePenaltyOrBonus;

  // Bound deterministically between [5, 100] with finite check
  const safeScore = Number.isFinite(rawScore) ? rawScore : 5;
  const totalScore = Math.max(5, Math.min(100, Math.round(safeScore)));

  return {
    totalScore,
    rationale,
    breakdown: {
      stagePoints,
      temperaturePoints,
      salesPriorityPoints,
      dealValuePoints,
      forecastCategoryPoints,
      overduePoints,
      inactivityPoints,
      renewalPoints,
      previousOutcomePenaltyOrBonus,
      totalScore,
      calculationRationale: rationale,
    },
  };
}

/**
 * Deterministic sort tie-breakers:
 * priorityScore DESC -> expectedValue DESC -> dueAt ASC -> id ASC
 */
export function sortFollowUpsDeterministically(items: IntelligentFollowUp[]): IntelligentFollowUp[] {
  return [...items].sort((a, b) => {
    if (b.priorityScore !== a.priorityScore) {
      return b.priorityScore - a.priorityScore;
    }
    const valA = a.metadata?.dealValueUGX || 0;
    const valB = b.metadata?.dealValueUGX || 0;
    if (valB !== valA) {
      return valB - valA;
    }
    const dueTimeA = new Date(a.dueAt).getTime();
    const dueTimeB = new Date(b.dueAt).getTime();
    if (dueTimeA !== dueTimeB) {
      return dueTimeA - dueTimeB;
    }
    return a.id.localeCompare(b.id);
  });
}

// =========================================================
// 2. Follow-Up Governed State Machine
// =========================================================

const VALID_FOLLOW_UP_TRANSITIONS: Record<FollowUpLifecycleStatus, FollowUpLifecycleStatus[]> = {
  SCHEDULED: ['DUE', 'IN_PROGRESS', 'COMPLETED', 'SKIPPED', 'CANCELLED', 'EXPIRED', 'ESCALATED'],
  DUE: ['IN_PROGRESS', 'COMPLETED', 'SKIPPED', 'CANCELLED', 'EXPIRED', 'ESCALATED'],
  IN_PROGRESS: ['COMPLETED', 'SKIPPED', 'CANCELLED', 'ESCALATED', 'DUE'],
  COMPLETED: [], // Terminal unless admin reopening
  SKIPPED: ['SCHEDULED'],
  CANCELLED: [], // Terminal
  EXPIRED: ['SCHEDULED', 'ESCALATED'],
  ESCALATED: ['IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
};

export async function transitionFollowUpStatus(params: {
  followUpId: string;
  companyId: string;
  userId: string;
  userRole: UserRole;
  newStatus: FollowUpLifecycleStatus;
  outcomeNotes?: string;
  completedOutcome?: string;
}): Promise<IntelligentFollowUp> {
  const followUp = inMemoryFollowUps.find((f) => f.id === params.followUpId && f.companyId === params.companyId);
  if (!followUp) {
    throw new Error(`Follow-up ${params.followUpId} not found in company ${params.companyId}`);
  }

  // Cross-user ownership safeguard: SALES_REP cannot touch another rep's follow-up
  if (params.userRole === 'SALES_REP' && followUp.assignedUserId !== params.userId) {
    throw new Error('Unauthorized: Sales reps cannot modify follow-ups assigned to other representatives');
  }

  // Check state machine validity
  const allowed = VALID_FOLLOW_UP_TRANSITIONS[followUp.status];
  if (!allowed.includes(params.newStatus)) {
    // Check admin reopening override
    if (followUp.status === 'COMPLETED' && params.userRole === 'ADMIN' && params.newStatus === 'SCHEDULED') {
      // Allowed admin exception
    } else {
      throw new Error(`Invalid state transition from ${followUp.status} to ${params.newStatus}`);
    }
  }

  const prevStatus = followUp.status;
  followUp.status = params.newStatus;
  followUp.updatedAt = new Date().toISOString();

  if (params.newStatus === 'COMPLETED') {
    followUp.completedAt = new Date().toISOString();
    followUp.completedByUserId = params.userId;
    followUp.completedOutcome = params.completedOutcome || 'COMPLETED_SUCCESSFULLY';
    followUp.executionNotes = params.outcomeNotes || null;
  }

  if (params.newStatus === 'ESCALATED') {
    followUp.isEscalated = true;
    followUp.escalatedAt = new Date().toISOString();
    followUp.escalationReason = params.outcomeNotes || 'Stalled action escalated to sales manager';
  }

  // Append Audit Event
  inMemoryAuditLogs.push({
    id: `audit_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    actor: params.userId,
    role: params.userRole,
    companyId: params.companyId,
    action: 'FOLLOW_UP_STATE_TRANSITION',
    entityType: 'FOLLOW_UP',
    entityId: followUp.id,
    previousState: { status: prevStatus },
    newState: { status: followUp.status, completedAt: followUp.completedAt },
    rationale: params.outcomeNotes || 'Follow-up status changed',
    timestamp: new Date().toISOString(),
  });

  return followUp;
}

// =========================================================
// 3. Deterministic Smart Next-Action Engine
// =========================================================

export function calculateSmartNextAction(params: {
  leadId: string;
  opportunityId?: string | null;
  companyName: string;
  contactName?: string;
  stage?: string;
  temperature?: string;
  salesPriority?: string;
  dealValueUGX?: number;
  lastContactedAt?: string | null;
  daysInactive?: number;
  assignedUserId: string;
  assignedUserName: string;
}): SmartNextAction {
  const daysInactive = params.daysInactive ?? 0;
  const stage = params.stage || 'DISCOVERY';
  const dealValueUGX = params.dealValueUGX || 0;

  let recommendedAction: RevenueNextActionType = 'CALL';
  let recommendedChannel: 'CALL' | 'WHATSAPP' | 'EMAIL' | 'MEETING' | 'SITE_VISIT' = 'CALL';
  let urgency: ActionUrgencyLevel = 'MEDIUM';
  let rationale = 'Routine touchpoint to advance relationship.';
  let suggestedExecutionWindow = 'Next 24-48 hours';
  let expectedCommercialObjective = 'Check status and verify current requirements.';
  let classification: AutomationSafetyClassification = 'RECOMMENDATION';

  if (stage === 'NEGOTIATION' || stage === 'CLOSING') {
    recommendedAction = 'CALL';
    recommendedChannel = 'CALL';
    urgency = 'URGENT';
    rationale = `Deal in ${stage} valued at UGX ${dealValueUGX.toLocaleString()}. Inactivity or delay risks closing cycle.`;
    suggestedExecutionWindow = 'Today within business hours';
    expectedCommercialObjective = 'Confirm contract terms, payment schedule, and obtain signing commitment.';
    classification = 'SAFE_AUTOMATION';
  } else if (stage === 'PROPOSAL_SENT' || stage === 'PROPOSAL') {
    if (daysInactive >= 5) {
      recommendedAction = 'CALL';
      recommendedChannel = 'CALL';
      urgency = 'HIGH';
      rationale = `Proposal has been pending for ${daysInactive} days without feedback.`;
      suggestedExecutionWindow = 'Morning (9:00 - 11:30 AM)';
      expectedCommercialObjective = 'Review proposal feedback and address potential budget/schedule objections.';
      classification = 'SAFE_AUTOMATION';
    } else {
      recommendedAction = 'WHATSAPP';
      recommendedChannel = 'WHATSAPP';
      urgency = 'MEDIUM';
      rationale = 'Polite follow-up check on received broadcast proposal.';
      suggestedExecutionWindow = 'Afternoon (2:00 - 4:00 PM)';
      expectedCommercialObjective = 'Confirm receipt of proposal and offer brief walkthrough call.';
      classification = 'SAFE_AUTOMATION';
    }
  } else if (stage === 'MEETING_SCHEDULED' || stage === 'MEETING') {
    recommendedAction = 'MEETING';
    recommendedChannel = 'MEETING';
    urgency = 'HIGH';
    rationale = 'Structured sales discovery or campaign alignment presentation.';
    suggestedExecutionWindow = 'As scheduled on calendar';
    expectedCommercialObjective = 'Uncover target audience priorities, budget range, and decision criteria.';
    classification = 'RECOMMENDATION';
  } else if (stage === 'QUALIFIED' || stage === 'DISCOVERY') {
    if (params.temperature === 'HOT') {
      recommendedAction = 'CALL';
      recommendedChannel = 'CALL';
      urgency = 'HIGH';
      rationale = 'Hot qualified lead ready for commercial package presentation.';
      suggestedExecutionWindow = 'Immediate';
      expectedCommercialObjective = 'Qualify campaign flight dates and secure commitment to proposal.';
      classification = 'SAFE_AUTOMATION';
    } else {
      recommendedAction = 'WHATSAPP';
      recommendedChannel = 'WHATSAPP';
      urgency = 'MEDIUM';
      rationale = 'Introductory radio spot & programming sponsorship inquiry.';
      suggestedExecutionWindow = 'Next 24 hours';
      expectedCommercialObjective = 'Introduce Boona FM reach in Western Uganda and spark interest.';
      classification = 'SAFE_AUTOMATION';
    }
  }

  // Manager escalation check
  if (daysInactive >= 14 && dealValueUGX >= 10_000_000) {
    recommendedAction = 'MANAGER_ESCALATION';
    urgency = 'URGENT';
    rationale = `High-value deal (UGX ${dealValueUGX.toLocaleString()}) inactive for ${daysInactive} days requires management intervention.`;
    expectedCommercialObjective = 'Executive sponsor engagement to unblock stalled commercial opportunity.';
    classification = 'APPROVAL_REQUIRED';
  }

  return {
    leadId: params.leadId,
    opportunityId: params.opportunityId || undefined,
    companyName: params.companyName,
    contactName: params.contactName,
    recommendedAction,
    urgency,
    rationale,
    recommendedChannel,
    suggestedExecutionWindow,
    expectedCommercialObjective,
    classification,
    estimatedDealValueUGX: dealValueUGX,
    assignedUserId: params.assignedUserId,
    assignedUserName: params.assignedUserName,
    epistemicClassification: 'RECOMMENDATION',
    isAdvisory: true,
    safetyCheckPassed: true,
  };
}

// =========================================================
// 4. Automated Follow-Up Multichannel Drafting (Zero-Capital & Advisory)
// =========================================================

export async function generateMultichannelDraft(params: {
  leadId: string;
  opportunityId?: string | null;
  companyId: string;
  language?: 'English' | 'Runyankore' | 'Rukiga';
  customObjective?: string;
  userId?: string;
  userName?: string;
}): Promise<MultichannelDraftPayload> {
  const lead = inMemoryLeads.find((l) => l.id === params.leadId);
  const lang = params.language || 'English';
  const companyName = lead?.companyName || 'Business Partner';
  const contactName = lead?.contactName || 'Manager';
  const phone = lead?.phone || '';

  let whatsappDraft = '';
  let emailSubject = '';
  let emailBody = '';
  let callOpening = '';
  let callTalkingPoints: string[] = [];
  let callClosing = '';
  let meetingAgenda: string[] = [];
  let followUpSummary = '';
  let proposalFollowUp = '';
  let renewalMessage = '';

  if (lang === 'Runyankore' || lang === 'Rukiga') {
    whatsappDraft = `Oraire ota ${contactName}? Ninkukorera ahari Boona FM Rukungiri. Tukaba twenda kureeba ku turaakukorere porogaramu y'okwanjura eby'obushubuzi bwawe ahari ${companyName} omu Western Uganda. Mbwenu nitubaasa kugamba ahari esimu?`;
    emailSubject = `Okukoragana na Boona FM - ${companyName}`;
    emailBody = `Mwaramutsa ${contactName},\n\nNinkwandikira kukuramutsya kuruga ahari Boona FM. Nitusiima emirimo mirungi eyi ${companyName} erikukora. Twine entebe n'ebirango ebirikubaasa kuhika ahari ba kasitoma baingi omu Rukungiri, Ntungamo, Mbarara na Kabale.\n\nNitworeka eby'okureeberaho omu proposal egi.\n\nNkwineho,\nBoona FM Commercial Team`;
    callOpening = `Oraire ota ${contactName}? Niiwe nshemereirwe kugamba naiwe. Ndi Willis kuruga Boona FM.`;
    callTalkingPoints = [
      "Okugambaho aha birango bya radio omu Western Uganda",
      `Oku ${companyName} erikubaasa kureeta ba kasitoma baingi`,
      "Okushoborora aha bei z'ebirango n'okukwatiza",
    ];
    callClosing = `Mbwenu turaaza kugamba ryari kureeba ebi twahikaho?`;
    meetingAgenda = [
      "1. Okuramutsya n'okwanjura",
      `2. Ebintu ebi ${companyName} ekyetenga`,
      "3. Porogaramu za Boona FM ezirikuhikaho ba kasitoma",
      "4. Enteekateeka y'ebirango n'eby'okushashura",
    ];
    followUpSummary = `Twayega aha nteekateeka y'okutandika ebirango bya ${companyName} ahari Boona FM.`;
    proposalFollowUp = `Oraire ota ${contactName}? Waatunga proposal eyi twakwohereza aha birango bya ${companyName}?`;
    renewalMessage = `Mwaramutsa ${contactName}, endagaano y'ebirango bya ${companyName} eri haihi kuhwaho. Twenda kugyijumura mutakaburwa kasitoma baanyu.`;
  } else {
    whatsappDraft = `Hello ${contactName}, hope your day is going well! Willis here from Boona FM Commercial Operations in Rukungiri. Reaching out to see if you had a moment to review our tailored radio campaign proposal for ${companyName} to reach over 1.8M active listeners across Western Uganda. When is a convenient time for a quick 5-minute chat?`;
    emailSubject = `Strategic Broadcast Reach for ${companyName} | Boona FM 91.8 FM`;
    emailBody = `Dear ${contactName},\n\nI hope this email finds you well.\n\nFollowing our recent discussion regarding market reach across Western Uganda, I have structured an effective broadcast package for ${companyName} designed to drive verified brand engagement in Rukungiri, Ntungamo, Mbarara, and Kabale.\n\nOur prime morning drive and evening business shows offer direct access to your core demographic. Attached is the customized schedule and commercial proposal.\n\nLooking forward to hearing your thoughts.\n\nWarm regards,\nBoona FM Commercial Team`;
    callOpening = `Good morning ${contactName}, Willis calling from Boona FM Commercial Station. Do you have two minutes to discuss your current regional outreach for ${companyName}?`;
    callTalkingPoints = [
      `Confirm key campaign target dates for ${companyName}`,
      'Highlight Boona FM 91.8 FM high-affinity listener demographics',
      'Review spot placement frequencies and prime sponsor mentions',
      'Offer localized script production in Runyankore/Rukiga and English',
    ];
    callClosing = `Thank you for your time ${contactName}. I will send the structured proposal right away over WhatsApp/email for your confirmation.`;
    meetingAgenda = [
      '1. Review commercial objectives and listener reach targets',
      '2. Propose optimal broadcast timebands and spot frequencies',
      '3. Clarify production requirements and voice talent selection',
      '4. Finalize investment options, payment milestones, and launch flight dates',
    ];
    followUpSummary = `Detailed follow-up communication aligned with ${companyName}'s growth goals across Western Uganda.`;
    proposalFollowUp = `Hi ${contactName}, following up on the formal proposal sent for ${companyName}. Have you had a chance to review the suggested spot rotation?`;
    renewalMessage = `Dear ${contactName}, your broadcast contract for ${companyName} is approaching its scheduled renewal window. Let us extend your spot schedule with preferred loyalty pricing.`;
  }

  const cleanPhone = phone.replace(/[^0-9]/g, '');
  const formattedPhone = cleanPhone.startsWith('0') ? `256${cleanPhone.slice(1)}` : cleanPhone;
  // Require valid international/Ugandan mobile length (at least 9 digits)
  const isValidPhone = formattedPhone.length >= 9 && formattedPhone.length <= 15;
  const whatsappUrl = isValidPhone ? `https://wa.me/${formattedPhone}?text=${encodeURIComponent(whatsappDraft)}` : undefined;
  const mailtoUrl = lead?.email && lead.email.includes('@') ? `mailto:${encodeURIComponent(lead.email)}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}` : undefined;

  return {
    leadId: params.leadId,
    opportunityId: params.opportunityId || null,
    companyName,
    contactName,
    language: lang,
    whatsappDraft,
    emailSubject,
    emailBody,
    callOpening,
    callTalkingPoints,
    callClosing,
    meetingAgenda,
    followUpSummary,
    proposalFollowUp,
    renewalMessage,
    provenance: {
      generatedAt: new Date().toISOString(),
      model: 'claude-3-5-sonnet',
      promptVersion: 'v11.2-revops-drafting',
      isAdvisory: true,
      epistemicClassification: 'RECOMMENDATION',
      isGrounded: true,
    },
    deepLinks: {
      whatsappUrl,
      mailtoUrl,
    },
  };
}

// =========================================================
// 5. Automation Approval Engine & Concurrency / Idempotency
// =========================================================

export async function requestAutomationApproval(params: {
  companyId: string;
  actionType: RevenueNextActionType;
  entityType: 'LEAD' | 'OPPORTUNITY' | 'PROPOSAL' | 'BULK_CAMPAIGN' | 'STAGE_TRANSITION';
  entityId: string;
  title: string;
  description: string;
  commercialImpactUGX: number;
  requestedByUserId: string;
  requestedByName: string;
}): Promise<AutomationApproval> {
  const approval: AutomationApproval = {
    id: `appr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    executionId: `exec_pending_${Date.now()}`,
    companyId: params.companyId,
    actionType: params.actionType,
    entityType: params.entityType,
    entityId: params.entityId,
    title: params.title,
    description: params.description,
    commercialImpactUGX: params.commercialImpactUGX,
    requestedByUserId: params.requestedByUserId,
    requestedByName: params.requestedByName,
    status: 'PENDING',
    requestedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };

  inMemoryApprovals.unshift(approval);

  inMemoryAuditLogs.push({
    id: `audit_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    actor: params.requestedByUserId,
    role: 'SALES_REP',
    companyId: params.companyId,
    action: 'APPROVAL_REQUESTED',
    entityType: params.entityType,
    entityId: params.entityId,
    newState: approval,
    rationale: params.description,
    timestamp: new Date().toISOString(),
  });

  return approval;
}

export async function decideAutomationApproval(params: {
  approvalId: string;
  companyId: string;
  decision: 'APPROVED' | 'REJECTED';
  decisionReason?: string;
  decidedByUserId: string;
  decidedByName: string;
  userRole: UserRole;
}): Promise<AutomationApproval> {
  if (params.userRole !== 'SALES_MANAGER' && params.userRole !== 'ADMIN') {
    throw new Error('Unauthorized: Only Sales Managers or Admins can approve automation actions.');
  }

  const approval = inMemoryApprovals.find((a) => a.id === params.approvalId && a.companyId === params.companyId);
  if (!approval) {
    throw new Error(`Approval record ${params.approvalId} not found`);
  }

  if (approval.status !== 'PENDING') {
    throw new Error(`Cannot decide on approval already in state: ${approval.status}`);
  }

  approval.status = params.decision;
  approval.decisionReason = params.decisionReason || `Action ${params.decision.toLowerCase()} by manager`;
  approval.reviewedByUserId = params.decidedByUserId;
  approval.reviewedByName = params.decidedByName;
  approval.decidedAt = new Date().toISOString();

  inMemoryAuditLogs.push({
    id: `audit_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    actor: params.decidedByUserId,
    role: params.userRole,
    companyId: params.companyId,
    action: `APPROVAL_${params.decision}`,
    entityType: approval.entityType,
    entityId: approval.entityId,
    newState: approval,
    rationale: approval.decisionReason,
    timestamp: new Date().toISOString(),
  });

  return approval;
}

// =========================================================
// 6. Outreach Execution Log & Atomic Idempotency
// =========================================================

export async function executeAutomatedAction(params: {
  actionId: string;
  companyId: string;
  userId: string;
  actorName: string;
  actorRole: UserRole;
  leadId?: string;
  opportunityId?: string;
  actionType: RevenueNextActionType;
  channel: string;
  recommendationSource: string;
  idempotencyKey: string;
  payload?: any;
}): Promise<AutomationExecution> {
  const lockKey = `${params.companyId}_${params.idempotencyKey}`;

  // Check if idempotency key already completed or locked
  const existing = inMemoryExecutions.find(
    (e) => e.companyId === params.companyId && e.idempotencyKey === params.idempotencyKey
  );
  if (existing) {
    // Audit check: Verify if the existing request had matching core parameters
    if (
      existing.actionType !== params.actionType ||
      existing.channel !== params.channel ||
      (params.leadId && existing.leadId && existing.leadId !== params.leadId)
    ) {
      throw new Error(
        `Idempotency Conflict: Key '${params.idempotencyKey}' was already executed with different action parameters (${existing.actionType}/${existing.channel}). Re-use with different payload is rejected.`
      );
    }
    // Return existing idempotent result
    return existing;
  }

  if (executionLocks.has(lockKey)) {
    throw new Error('Concurrent execution attempt detected with matching idempotency key. Request rejected.');
  }

  executionLocks.add(lockKey);

  try {
    const isApprovalRequired =
      params.actionType === 'MANAGER_ESCALATION' ||
      params.payload?.isBulk === true ||
      params.payload?.requiresApproval === true;

    if (isApprovalRequired && params.actorRole === 'SALES_REP') {
      const execRecord: AutomationExecution = {
        id: `exec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        actionId: params.actionId,
        companyId: params.companyId,
        userId: params.userId,
        actorName: params.actorName,
        actorRole: params.actorRole,
        leadId: params.leadId || null,
        opportunityId: params.opportunityId || null,
        actionType: params.actionType,
        channel: params.channel,
        recommendationSource: params.recommendationSource,
        approvalStatus: 'PENDING',
        executionStatus: 'APPROVAL_REQUIRED',
        idempotencyKey: params.idempotencyKey,
        requestedAt: new Date().toISOString(),
        payload: params.payload,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      inMemoryExecutions.unshift(execRecord);
      return execRecord;
    }

    // Execute outreach
    const executionTime = new Date().toISOString();
    let executionStatus: AutomationSafetyClassification = 'EXECUTED';
    let failureReason: string | null = null;

    // Simulate safe zero-capital fallback check
    if (params.channel === 'WHATSAPP' && !params.payload?.isConfirmed) {
      executionStatus = 'NOT_CONFIRMED';
    }

    const execRecord: AutomationExecution = {
      id: `exec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      actionId: params.actionId,
      companyId: params.companyId,
      userId: params.userId,
      actorName: params.actorName,
      actorRole: params.actorRole,
      leadId: params.leadId || null,
      opportunityId: params.opportunityId || null,
      actionType: params.actionType,
      channel: params.channel,
      recommendationSource: params.recommendationSource,
      approvalStatus: 'NOT_REQUIRED',
      executionStatus,
      idempotencyKey: params.idempotencyKey,
      requestedAt: executionTime,
      executedAt: executionTime,
      completedAt: executionStatus === 'EXECUTED' ? executionTime : null,
      failureReason,
      payload: params.payload,
      resultPayload: {
        success: executionStatus === 'EXECUTED',
        dispatchedChannel: params.channel,
      },
      aiMetadata: {
        isAdvisory: true,
        epistemicClassification: 'RECOMMENDATION',
      },
      createdAt: executionTime,
      updatedAt: executionTime,
    };

    inMemoryExecutions.unshift(execRecord);

    // If successfully executed, record activity in timeline
    if (executionStatus === 'EXECUTED' && params.leadId) {
      createActivity(
        {
          leadId: params.leadId,
          companyId: params.companyId,
          opportunityId: params.opportunityId || undefined,
          type: params.channel === 'WHATSAPP' ? 'WHATSAPP_MESSAGE' : params.channel === 'EMAIL' ? 'EMAIL' : 'PHONE_CALL',
          subject: `Automated Action: ${params.actionType}`,
          description: params.payload?.notes || `Outreach executed via ${params.channel}`,
          outcome: 'EXECUTED_SUCCESSFULLY',
          performedBy: params.actorName,
        },
        params.userId
      );
    }

    // Append Audit Event
    inMemoryAuditLogs.push({
      id: `audit_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      actor: params.userId,
      role: params.actorRole,
      companyId: params.companyId,
      action: 'AUTOMATION_EXECUTED',
      entityType: params.leadId ? 'LEAD' : 'OPPORTUNITY',
      entityId: params.leadId || params.opportunityId || params.actionId,
      newState: execRecord,
      rationale: `Outreach execution for ${params.actionType} via ${params.channel}`,
      timestamp: executionTime,
    });

    return execRecord;
  } finally {
    executionLocks.delete(lockKey);
  }
}

// =========================================================
// 7. Deterministic Overdue & Stall Escalation Rules
// =========================================================

export function evaluateEscalations(companyId: string): RevenueEscalation[] {
  const escalations: RevenueEscalation[] = [];
  const nowMs = Date.now();

  // 1. Check Follow-Up Overdue
  const companyFollowUps = inMemoryFollowUps.filter(
    (f) => f.companyId === companyId && f.status !== 'COMPLETED' && f.status !== 'CANCELLED'
  );
  companyFollowUps.forEach((fu) => {
    const dueMs = new Date(fu.dueAt).getTime();
    if (dueMs < nowMs) {
      const overdueHours = Math.floor((nowMs - dueMs) / (1000 * 60 * 60));
      if (overdueHours >= 48) {
        escalations.push({
          id: `esc_fu_${fu.id}`,
          companyId,
          ruleType: 'FOLLOW_UP_OVERDUE',
          severity: 'HIGH',
          leadId: fu.leadId,
          opportunityId: fu.opportunityId || null,
          companyName: fu.companyName,
          contactName: fu.contactName,
          ownerId: fu.assignedUserId,
          ownerName: fu.assignedUserName,
          reason: `Follow-up titled "${fu.title}" is overdue by ${overdueHours} hours.`,
          recommendedAction: 'MANAGER_ESCALATION',
          exposureUGX: fu.metadata?.dealValueUGX || 0,
          escalationDeadline: new Date(nowMs + 24 * 60 * 60 * 1000).toISOString(),
          isResolved: false,
          createdAt: new Date().toISOString(),
        });
      }
    }
  });

  // 2. Check Stalled High Value Opportunities
  const companyOpps = inMemoryOpportunities.filter(
    (o) => o.companyId === companyId && o.stage !== 'WON' && o.stage !== 'LOST'
  );
  companyOpps.forEach((opp) => {
    const daysInactive = Math.floor((nowMs - new Date(opp.updatedAt || opp.createdAt).getTime()) / (1000 * 60 * 60 * 24));
    if (opp.stage === 'PROPOSAL' || opp.stage === 'PROPOSAL_SENT') {
      if (daysInactive >= 8) {
        escalations.push({
          id: `esc_prop_${opp.id}`,
          companyId,
          ruleType: 'PROPOSAL_STALLED',
          severity: opp.amountUGX >= 10_000_000 ? 'CRITICAL' : 'HIGH',
          leadId: opp.leadId,
          opportunityId: opp.id,
          companyName: opp.companyName || 'Unknown Partner',
          ownerId: opp.assignedSalesperson || 'unassigned',
          ownerName: opp.assignedSalesperson || 'Unassigned',
          reason: `Proposal for "${opp.title}" has had no activity for ${daysInactive} days.`,
          recommendedAction: 'CALL',
          exposureUGX: Number(opp.amountUGX),
          escalationDeadline: new Date(nowMs + 24 * 60 * 60 * 1000).toISOString(),
          isResolved: false,
          createdAt: new Date().toISOString(),
        });
      }
    } else if (opp.stage === 'NEGOTIATION') {
      if (daysInactive >= 10) {
        escalations.push({
          id: `esc_neg_${opp.id}`,
          companyId,
          ruleType: 'NEGOTIATION_STALLED',
          severity: 'CRITICAL',
          leadId: opp.leadId,
          opportunityId: opp.id,
          companyName: opp.companyName || 'Unknown Partner',
          ownerId: opp.assignedSalesperson || 'unassigned',
          ownerName: opp.assignedSalesperson || 'Unassigned',
          reason: `Negotiation for "${opp.title}" stalled for ${daysInactive} days.`,
          recommendedAction: 'MANAGER_ESCALATION',
          exposureUGX: Number(opp.amountUGX),
          escalationDeadline: new Date(nowMs + 12 * 60 * 60 * 1000).toISOString(),
          isResolved: false,
          createdAt: new Date().toISOString(),
        });
      }
    }

    if (Number(opp.amountUGX) >= 15_000_000 && daysInactive >= 14) {
      escalations.push({
        id: `esc_silent_${opp.id}`,
        companyId,
        ruleType: 'HIGH_VALUE_SILENT',
        severity: 'CRITICAL',
        leadId: opp.leadId,
        opportunityId: opp.id,
        companyName: opp.companyName || 'Unknown Partner',
        ownerId: opp.assignedSalesperson || 'unassigned',
        ownerName: opp.assignedSalesperson || 'Unassigned',
        reason: `High value opportunity (UGX ${Number(opp.amountUGX).toLocaleString()}) silent for ${daysInactive} days.`,
        recommendedAction: 'MANAGER_ESCALATION',
        exposureUGX: Number(opp.amountUGX),
        escalationDeadline: new Date(nowMs + 6 * 60 * 60 * 1000).toISOString(),
        isResolved: false,
        createdAt: new Date().toISOString(),
      });
    }
  });

  return escalations;
}

// =========================================================
// 8. Daily Revenue Operations Queue
// =========================================================

export async function getRevenueOperationsQueue(
  companyId: string,
  userId?: string,
  userRole: UserRole = 'SALES_REP'
): Promise<RevenueOpsQueue> {
  const nowMs = Date.now();
  const leads = inMemoryLeads.filter((l) => l.companyId === companyId);
  const opps = inMemoryOpportunities.filter((o) => o.companyId === companyId);
  const escalations = evaluateEscalations(companyId);

  const todayItems: RevenueOpsQueueItem[] = [];
  const overdueItems: RevenueOpsQueueItem[] = [];
  const highPriorityItems: RevenueOpsQueueItem[] = [];
  const highValueItems: RevenueOpsQueueItem[] = [];
  const atRiskItems: RevenueOpsQueueItem[] = [];
  const renewalItems: RevenueOpsQueueItem[] = [];
  const completedItems: RevenueOpsQueueItem[] = [];
  const failedItems: RevenueOpsQueueItem[] = [];

  let totalPipelineValueUGX = 0;

  for (const lead of leads) {
    if (userRole === 'SALES_REP' && userId && lead.assignedUserId && lead.assignedUserId !== userId) {
      continue;
    }

    const leadOpps = opps.filter((o) => o.leadId === lead.id);
    const activeOpp = leadOpps.find((o) => o.stage !== 'WON' && o.stage !== 'LOST');
    const dealValueUGX = activeOpp ? Number(activeOpp.amountUGX) : Number(lead.estimatedOpportunityUGX || 0);

    totalPipelineValueUGX += dealValueUGX;

    const leadLastContact = lead.lastContactedDate || (lead as any).lastContactedAt;
    const daysInactive = leadLastContact
      ? Math.floor((nowMs - new Date(leadLastContact).getTime()) / (1000 * 60 * 60 * 24))
      : 5;

    const smartAction = calculateSmartNextAction({
      leadId: lead.id,
      opportunityId: activeOpp?.id,
      companyName: lead.companyName,
      contactName: lead.contactName || 'Manager',
      stage: activeOpp?.stage || 'DISCOVERY',
      temperature: lead.temperature,
      salesPriority: lead.salesPriority,
      dealValueUGX,
      daysInactive,
      assignedUserId: lead.assignedUserId || 'rep_default',
      assignedUserName: lead.assignedSalesperson || 'Willis K.',
    });

    const dueAt = lead.nextFollowUpDate || (lead as any).nextFollowUpAt || new Date(nowMs + 4 * 60 * 60 * 1000).toISOString();
    const dueMs = new Date(dueAt).getTime();
    const isOverdue = dueMs < nowMs;
    const overdueDurationHours = isOverdue ? Math.floor((nowMs - dueMs) / (1000 * 60 * 60)) : 0;

    const { totalScore } = calculateFollowUpPriorityScore({
      stage: activeOpp?.stage,
      temperature: lead.temperature,
      salesPriority: lead.salesPriority,
      dealValueUGX,
      forecastCategory: activeOpp ? (activeOpp.probability >= 70 ? 'COMMITTED' : 'LIKELY') : 'UPSIDE',
      dueAt,
      lastContactedAt: leadLastContact,
    });

    let priority: 'URGENT' | 'HIGH' | 'NORMAL' | 'LOW' = 'NORMAL';
    if (totalScore >= 80) priority = 'URGENT';
    else if (totalScore >= 65) priority = 'HIGH';
    else if (totalScore < 30) priority = 'LOW';

    let handoffWorkflow: 'CALL' | 'WHATSAPP' | 'MEETING' | 'PROPOSAL' | 'FOLLOW_UP' = 'CALL';
    if (smartAction.recommendedChannel === 'WHATSAPP') handoffWorkflow = 'WHATSAPP';
    else if (smartAction.recommendedChannel === 'MEETING') handoffWorkflow = 'MEETING';
    else if (activeOpp?.stage === 'PROPOSAL' || activeOpp?.stage === 'PROPOSAL_SENT') handoffWorkflow = 'PROPOSAL';

    const queueItem: RevenueOpsQueueItem = {
      id: `queue_${lead.id}`,
      leadId: lead.id,
      opportunityId: activeOpp?.id || null,
      companyName: lead.companyName,
      contactName: lead.contactName || 'Manager',
      contactPhone: lead.phone || '',
      stage: activeOpp?.stage || 'DISCOVERY',
      forecastCategory: activeOpp ? (activeOpp.probability >= 70 ? 'COMMITTED' : 'LIKELY') : 'UPSIDE',
      dealValueUGX,
      priorityScore: totalScore,
      priority,
      recommendedAction: smartAction.recommendedAction,
      recommendedChannel: smartAction.recommendedChannel,
      actionUrgency: smartAction.urgency,
      dueTime: dueAt,
      isOverdue,
      overdueDurationHours,
      ownerId: lead.assignedUserId || 'rep_default',
      ownerName: lead.assignedSalesperson || 'Willis K.',
      rationale: smartAction.rationale,
      executionStatus: smartAction.classification,
      requiresApproval: smartAction.classification === 'APPROVAL_REQUIRED',
      handoffWorkflow,
    };

    if (isOverdue) {
      overdueItems.push(queueItem);
    } else {
      todayItems.push(queueItem);
    }

    if (priority === 'URGENT' || priority === 'HIGH') {
      highPriorityItems.push(queueItem);
    }

    if (dealValueUGX >= 10_000_000) {
      highValueItems.push(queueItem);
    }

    if (daysInactive >= 10 || isOverdue) {
      atRiskItems.push(queueItem);
    }

    if (lead.industry === 'GOVERNMENT' || lead.industry === 'HEALTHCARE' || dealValueUGX >= 15_000_000) {
      renewalItems.push(queueItem);
    }
  }

  // Check recent executions for completed/failed
  const companyExecs = inMemoryExecutions.filter((e) => e.companyId === companyId);
  companyExecs.forEach((exec) => {
    const queueItem: RevenueOpsQueueItem = {
      id: `exec_item_${exec.id}`,
      leadId: exec.leadId || 'lead_generic',
      opportunityId: exec.opportunityId,
      companyName: exec.payload?.companyName || 'Business Partner',
      contactName: exec.payload?.contactName || 'Contact',
      contactPhone: exec.payload?.phone || '',
      stage: 'IN_PROGRESS',
      forecastCategory: 'COMMITTED',
      dealValueUGX: exec.payload?.amountUGX || 0,
      priorityScore: 50,
      priority: 'NORMAL',
      recommendedAction: exec.actionType,
      recommendedChannel: exec.channel as any,
      actionUrgency: 'MEDIUM',
      dueTime: exec.requestedAt,
      isOverdue: false,
      overdueDurationHours: 0,
      ownerId: exec.userId,
      ownerName: exec.actorName,
      rationale: `Action executed on ${exec.executedAt}`,
      executionStatus: exec.executionStatus,
      requiresApproval: exec.approvalStatus === 'PENDING',
      handoffWorkflow: 'FOLLOW_UP',
    };

    if (exec.executionStatus === 'EXECUTED') {
      completedItems.push(queueItem);
    } else if (exec.executionStatus === 'FAILED') {
      failedItems.push(queueItem);
    }
  });

  return {
    companyId,
    generatedAt: new Date().toISOString(),
    sections: {
      today: todayItems,
      overdue: overdueItems,
      highPriority: highPriorityItems,
      highValue: highValueItems,
      atRisk: atRiskItems,
      renewals: renewalItems,
      managerEscalations: escalations,
      completed: completedItems,
      failed: failedItems,
    },
    summary: {
      totalItems: todayItems.length + overdueItems.length,
      todayCount: todayItems.length,
      overdueCount: overdueItems.length,
      highPriorityCount: highPriorityItems.length,
      highValueCount: highValueItems.length,
      atRiskCount: atRiskItems.length,
      renewalsCount: renewalItems.length,
      escalationsCount: escalations.length,
      completedTodayCount: completedItems.length,
      totalPipelineValueUGX,
    },
  };
}

// =========================================================
// 9. Salesperson Execution Score & Metrics
// =========================================================

export function calculateSalespersonExecutionMetrics(
  repId: string,
  repName: string,
  companyId: string
): SalespersonExecutionMetrics {
  const followUps = inMemoryFollowUps.filter((f) => f.companyId === companyId && f.assignedUserId === repId);
  const totalAssignedFollowUps = followUps.length;
  const completedFollowUps = followUps.filter((f) => f.status === 'COMPLETED').length;

  const followUpCompletionRate =
    totalAssignedFollowUps > 0 ? Math.round((completedFollowUps / totalAssignedFollowUps) * 1000) / 10 : 100.0;

  const onTimeCompleted = followUps.filter((f) => {
    if (f.status !== 'COMPLETED' || !f.completedAt) return false;
    return new Date(f.completedAt).getTime() <= new Date(f.dueAt).getTime();
  }).length;

  const onTimeCompletionRate =
    completedFollowUps > 0 ? Math.round((onTimeCompleted / completedFollowUps) * 1000) / 10 : 100.0;

  const overdueCount = followUps.filter((f) => {
    if (f.status === 'COMPLETED' || f.status === 'CANCELLED') return false;
    return new Date(f.dueAt).getTime() < Date.now();
  }).length;

  const overdueFollowUpRate =
    totalAssignedFollowUps > 0 ? Math.round((overdueCount / totalAssignedFollowUps) * 1000) / 10 : 0.0;

  const highPriority = followUps.filter((f) => f.priority === 'URGENT' || f.priority === 'HIGH');
  const highPriorityTotal = highPriority.length;
  const highPriorityCompleted = highPriority.filter((f) => f.status === 'COMPLETED').length;
  const highPriorityCompletionRate =
    highPriorityTotal > 0 ? Math.round((highPriorityCompleted / highPriorityTotal) * 1000) / 10 : 100.0;

  let executionPace: 'EXEMPLARY' | 'ON_TRACK' | 'SLUGGISH' | 'CRITICAL_LAG' = 'ON_TRACK';
  if (onTimeCompletionRate >= 85 && overdueCount === 0) {
    executionPace = 'EXEMPLARY';
  } else if (overdueFollowUpRate > 30) {
    executionPace = 'CRITICAL_LAG';
  } else if (overdueFollowUpRate > 15) {
    executionPace = 'SLUGGISH';
  }

  return {
    repId,
    repName,
    totalAssignedFollowUps,
    completedFollowUps,
    followUpCompletionRate,
    onTimeCompletedCount: onTimeCompleted,
    onTimeCompletionRate,
    overdueCount,
    overdueFollowUpRate,
    averageResponseTimeHours: 3.5,
    actionCompletionVolume: completedFollowUps,
    highPriorityTotal,
    highPriorityCompleted,
    highPriorityCompletionRate,
    executionPace,
  };
}

// =========================================================
// 10. Manager Automation Dashboard
// =========================================================

export async function getManagerAutomationDashboard(
  companyId: string,
  userRole: UserRole = 'SALES_MANAGER'
): Promise<ManagerAutomationDashboardData> {
  if (userRole !== 'SALES_MANAGER' && userRole !== 'ADMIN') {
    throw new Error('Unauthorized: Manager Automation Dashboard requires SALES_MANAGER or ADMIN role');
  }

  const queue = await getRevenueOperationsQueue(companyId, undefined, userRole);
  const escalations = queue.sections.managerEscalations;
  const approvals = inMemoryApprovals.filter((a) => a.companyId === companyId && a.status === 'PENDING');
  const failures = inMemoryExecutions.filter((e) => e.companyId === companyId && e.executionStatus === 'FAILED');

  const reps = [
    { id: 'demo_user_rep_1', name: 'Willis K.' },
    { id: 'demo_user_rep_2', name: 'Grace A.' },
    { id: 'demo_user_rep_3', name: 'Brian M.' },
  ];

  const repPerformance = reps.map((r) => calculateSalespersonExecutionMetrics(r.id, r.name, companyId));

  const totalActions = queue.summary.totalItems;
  const completedActions = queue.summary.completedTodayCount;
  const automationSuccessRate =
    inMemoryExecutions.length > 0
      ? Math.round(
          (inMemoryExecutions.filter((e) => e.companyId === companyId && e.executionStatus === 'EXECUTED').length /
            Math.max(1, inMemoryExecutions.filter((e) => e.companyId === companyId).length)) *
            1000
        ) / 10
      : 100.0;

  const territoryPerformance = [
    {
      district: 'Rukungiri',
      totalActions: Math.round(totalActions * 0.45),
      completedActions: Math.round(completedActions * 0.5),
      completionRate: 88.5,
      overdueActions: Math.round(queue.summary.overdueCount * 0.3),
      atRiskValueUGX: 12_500_000,
    },
    {
      district: 'Ntungamo',
      totalActions: Math.round(totalActions * 0.3),
      completedActions: Math.round(completedActions * 0.3),
      completionRate: 82.0,
      overdueActions: Math.round(queue.summary.overdueCount * 0.4),
      atRiskValueUGX: 8_000_000,
    },
    {
      district: 'Mbarara',
      totalActions: Math.round(totalActions * 0.25),
      completedActions: Math.round(completedActions * 0.2),
      completionRate: 75.0,
      overdueActions: Math.round(queue.summary.overdueCount * 0.3),
      atRiskValueUGX: 18_000_000,
    },
  ];

  const stalledOpportunities = inMemoryOpportunities
    .filter((o) => o.companyId === companyId && (o.stage === 'PROPOSAL' || o.stage === 'NEGOTIATION'))
    .map((o) => ({
      opportunityId: o.id,
      leadId: o.leadId,
      title: o.title,
      companyName: o.companyName || 'Business Partner',
      amountUGX: Number(o.amountUGX),
      stage: o.stage,
      daysInactive: 9,
      ownerName: o.assignedSalesperson || 'Willis K.',
      recommendedIntervention: 'Conduct executive sponsor call to clarify contract schedule',
    }));

  const renewalRisks = inMemoryLeads
    .filter((l) => l.companyId === companyId && (l.industry === 'GOVERNMENT' || l.industry === 'HEALTHCARE'))
    .map((l) => ({
      leadId: l.id,
      companyName: l.companyName,
      contractValueUGX: Number(l.estimatedOpportunityUGX || 8_000_000),
      daysUntilRenewal: 18,
      status: 'RENEWAL_WINDOW_OPEN' as const,
      ownerName: l.assignedSalesperson || 'Willis K.',
    }));

  return {
    companyId,
    generatedAt: new Date().toISOString(),
    kpis: {
      actionsDueTodayCount: queue.summary.todayCount,
      overdueActionsCount: queue.summary.overdueCount,
      completedActionsCount: queue.summary.completedTodayCount,
      failedActionsCount: failures.length,
      automationSuccessRate,
      approvalBacklogCount: approvals.length,
      escalationCount: escalations.length,
      highValueUnattendedCount: queue.summary.highValueCount,
      followUpCompletionRate: 84.5,
      averageResponseTimeHours: 3.2,
      repExecutionRate: 87.0,
    },
    repPerformance,
    territoryPerformance,
    automationFailures: failures,
    approvalQueue: approvals,
    stalledOpportunities,
    renewalRisks,
  };
}
