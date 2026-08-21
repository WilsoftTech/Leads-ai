import { 
  ScoreBreakdown, 
  LeadTemperature, 
  SalesPriority, 
  TriggerUrgency, 
  PipelineStage,
  NextActionRecommendation,
  LeadSalesPriorityResult 
} from '../types';

export const WESTERN_UGANDA_CORE_DISTRICTS = [
  'mbarara', 'bushenyi', 'rukungiri', 'ntungamo', 'kabale', 'kisoro', 
  'fort portal', 'kabarole', 'kasese', 'hoima', 'ibanda', 'sheema', 
  'kanungu', 'rubirizi', 'isingiro', 'mitooma', 'buhweju', 'kiruhura'
];

export const WESTERN_UGANDA_PERIPHERAL_DISTRICTS = [
  'kagadi', 'kyenjojo', 'kamwenge', 'sembabule', 'kibaale', 'masindi', 'kyegegwa'
];

export const HIGH_B2C_INDUSTRIES = [
  'agribusiness', 'agriculture', 'fmcg', 'beverage', 'retail', 'education', 
  'school', 'university', 'healthcare', 'hospital', 'clinic', 'telecom', 
  'banking', 'sacco', 'microfinance', 'food processing', 'dairy'
];

export const MID_B2C_INDUSTRIES = [
  'solar', 'energy', 'construction', 'hardware', 'transport', 'logistics', 
  'hospitality', 'hotel', 'tourism', 'automotive', 'motorcycle', 'boda'
];

// =========================================================================
// 1. Seven-Dimension Deterministic Qualification Scoring (0 - 100)
// =========================================================================

export function calculateDeterministicScore(lead: {
  companyName: string;
  industry?: string;
  location?: string;
  district?: string;
  phone?: string;
  notes?: string;
  website?: string;
  contactsCount?: number;
  advertisingTrigger?: string;
  advertisingObjective?: string;
}): ScoreBreakdown {
  const evidence: string[] = [];
  const ind = (lead.industry || '').toLowerCase();
  const dist = (lead.district || '').toLowerCase();
  const loc = (lead.location || '').toLowerCase();
  const notes = (lead.notes || '').toLowerCase();
  const trigger = (lead.advertisingTrigger || '').toLowerCase();
  const obj = (lead.advertisingObjective || '').toLowerCase();

  // 1. Market Fit (0 - 20)
  let marketFit = 6;
  if (HIGH_B2C_INDUSTRIES.some(k => ind.includes(k))) {
    marketFit = 20;
    evidence.push('High B2C broadcast advertising fit for mass consumer reach');
  } else if (MID_B2C_INDUSTRIES.some(k => ind.includes(k))) {
    marketFit = 14;
    evidence.push('Moderate B2C/Regional trade alignment');
  } else if (ind) {
    marketFit = 9;
    evidence.push('Niche or specialized sector alignment');
  } else {
    marketFit = 4;
    evidence.push('Unclassified industry default baseline');
  }

  // 2. Advertising Need (0 - 20)
  let advertisingNeed = 10;
  if (
    notes.includes('intake') || 
    notes.includes('school') || 
    notes.includes('harvest') || 
    notes.includes('promo') || 
    notes.includes('agm') || 
    notes.includes('campaign') ||
    trigger.includes('intake') ||
    trigger.includes('launch') ||
    trigger.includes('season') ||
    trigger.includes('promo') ||
    trigger.includes('event') ||
    obj.includes('awareness') ||
    ind.includes('school') ||
    ind.includes('education') ||
    ind.includes('sacco') ||
    ind.includes('fmcg')
  ) {
    advertisingNeed = 20;
    evidence.push('High seasonal or recurring quarterly promotional demand detected');
  } else if (ind.includes('hospital') || ind.includes('hotel') || ind.includes('retail')) {
    advertisingNeed = 14;
    evidence.push('Continuous ongoing consumer brand awareness requirement');
  } else {
    advertisingNeed = 8;
    evidence.push('General event or baseline promotional potential');
  }

  // 3. Western Uganda Relevance (0 - 20)
  let westernUgandaRelevance = 6;
  if (WESTERN_UGANDA_CORE_DISTRICTS.some(d => dist.includes(d) || loc.includes(d))) {
    westernUgandaRelevance = 20;
    evidence.push(`Physical presence in core Boona FM territory (${lead.district || 'Western UG'})`);
  } else if (dist.includes('kampala') || loc.includes('kampala')) {
    westernUgandaRelevance = 18;
    evidence.push('Kampala enterprise targeting regional consumer distribution in Western Uganda');
  } else if (WESTERN_UGANDA_PERIPHERAL_DISTRICTS.some(d => dist.includes(d) || loc.includes(d))) {
    westernUgandaRelevance = 13;
    evidence.push('Adjacent / peripheral Western region commercial footprint');
  } else {
    westernUgandaRelevance = 7;
    evidence.push('National brand general coverage potential');
  }

  // 4. Company Potential (0 - 15)
  let companyPotential = 6;
  if (
    ind.includes('bank') || 
    ind.includes('telecom') || 
    notes.includes('national') || 
    notes.includes('multi-branch') ||
    ind.includes('fmcg') ||
    notes.includes('factory') ||
    notes.includes('large')
  ) {
    companyPotential = 15;
    evidence.push('Tier-1 institutional/enterprise budget capacity');
  } else if (
    ind.includes('sacco') || 
    ind.includes('hospital') || 
    ind.includes('hotel') || 
    ind.includes('processor') ||
    notes.includes('established')
  ) {
    companyPotential = 11;
    evidence.push('Tier-2 established regional SME capacity');
  } else {
    companyPotential = 6;
    evidence.push('Tier-3 single branch / emerging commercial scale');
  }

  // 5. Growth Signals (0 - 10)
  let growthSignals = 3;
  if (
    notes.includes('branch') || 
    notes.includes('expand') || 
    notes.includes('launch') || 
    notes.includes('new') ||
    notes.includes('grant') ||
    notes.includes('opening') ||
    trigger.includes('expansion') ||
    trigger.includes('launch') ||
    trigger.includes('opening')
  ) {
    growthSignals = 10;
    evidence.push('Active regional expansion or new product launch signal');
  } else if (notes.includes('hiring') || notes.includes('admission') || notes.includes('intake') || trigger.includes('intake')) {
    growthSignals = 7;
    evidence.push('Active recruitment or consumer intake campaign cycle');
  } else {
    growthSignals = 4;
    evidence.push('Stable operating business baseline');
  }

  // 6. Marketing Activity (0 - 10)
  let marketingActivity = 4;
  if (
    notes.includes('billboard') || 
    notes.includes('advertiser') || 
    notes.includes('radio') || 
    notes.includes('social') || 
    trigger.includes('radio') ||
    trigger.includes('advertiser') ||
    lead.website
  ) {
    marketingActivity = 10;
    evidence.push('Demonstrated prior marketing activity & media literacy');
  } else if (lead.phone && lead.phone.length > 8) {
    marketingActivity = 6;
    evidence.push('Active commercial contact channel available');
  } else {
    marketingActivity = 3;
    evidence.push('Minimal visible marketing footprint');
  }

  // 7. Contact Availability (0 - 5)
  let contactAvailability = 2;
  if (lead.phone && (lead.contactsCount || 0) > 0) {
    contactAvailability = 5;
    evidence.push('Verified direct decision-maker contact details on file');
  } else if (lead.phone) {
    contactAvailability = 4;
    evidence.push('Primary business telephone recorded');
  } else {
    contactAvailability = 1;
    evidence.push('Incomplete phone record; requires field verification');
  }

  const rawTotal = marketFit + advertisingNeed + westernUgandaRelevance + companyPotential + growthSignals + marketingActivity + contactAvailability;
  const totalScore = Math.max(0, Math.min(100, rawTotal));

  // Calculate confidence based on data completeness
  let filledPoints = 0;
  if (lead.phone) filledPoints += 25;
  if (lead.district) filledPoints += 20;
  if (lead.industry) filledPoints += 20;
  if ((lead.contactsCount || 0) > 0) filledPoints += 15;
  if (lead.notes || lead.website || lead.advertisingTrigger) filledPoints += 20;
  const confidence = Math.min(1.0, Math.max(0.3, filledPoints / 100));

  return {
    totalScore,
    marketFit,
    advertisingNeed,
    westernUgandaRelevance,
    companyPotential,
    growthSignals,
    marketingActivity,
    contactAvailability,
    confidence,
    evidence,
    calculatedAt: new Date().toISOString()
  };
}

// =========================================================================
// 2. Strict 3-Tier Lead Temperature (HOT = 80-100, WARM = 60-79, COLD = 0-59)
// =========================================================================

export function getTemperatureFromScore(score: number): LeadTemperature {
  if (score >= 80) return 'HOT';
  if (score >= 60) return 'WARM';
  return 'COLD';
}

// =========================================================================
// 3. Trigger Urgency Classification
// =========================================================================

export function classifyTriggerUrgency(
  trigger?: string | null, 
  notes?: string | null, 
  advertisingObjective?: string | null
): TriggerUrgency {
  const combined = `${trigger || ''} ${notes || ''} ${advertisingObjective || ''}`.toLowerCase().trim();

  if (!combined) {
    return 'UNKNOWN';
  }

  // Critical: immediate event, deadline closing, product launch this month, annual general meeting, crisis
  if (
    combined.includes('launch') ||
    combined.includes('opening') ||
    combined.includes('deadline') ||
    combined.includes('flash promo') ||
    combined.includes('agm') ||
    combined.includes('expo') ||
    combined.includes('trade show') ||
    combined.includes('imminent')
  ) {
    return 'CRITICAL';
  }

  // High: seasonal campaigns, back to school, harvest season, holiday promo, new branch expansion
  if (
    combined.includes('intake') ||
    combined.includes('school') ||
    combined.includes('admission') ||
    combined.includes('harvest') ||
    combined.includes('holiday') ||
    combined.includes('festive') ||
    combined.includes('quarterly') ||
    combined.includes('branch') ||
    combined.includes('expansion') ||
    combined.includes('campaign')
  ) {
    return 'HIGH';
  }

  // Medium: brand awareness, ongoing consumer reach, recruitment, product promo
  if (
    combined.includes('awareness') ||
    combined.includes('promotion') ||
    combined.includes('marketing') ||
    combined.includes('recruitment') ||
    combined.includes('hiring') ||
    combined.includes('visibility') ||
    combined.includes('radio') ||
    combined.includes('advertiser')
  ) {
    return 'MEDIUM';
  }

  // Low: routine presence, general listing
  if (
    combined.includes('general') ||
    combined.includes('routine') ||
    combined.includes('directory') ||
    combined.includes('listing') ||
    combined.includes('maintenance')
  ) {
    return 'LOW';
  }

  return 'UNKNOWN';
}

// =========================================================================
// 4. Deterministic Next-Action Recommendation Engine
// =========================================================================

export function getRecommendedNextAction(
  stage: PipelineStage | string,
  context?: {
    lastContactedDate?: string | null;
    nextFollowUpDate?: string | null;
    triggerUrgency?: TriggerUrgency;
    notes?: string | null;
  }
): NextActionRecommendation {
  const normalizedStage = (stage || 'NEW').toUpperCase() as PipelineStage;
  const urgency = context?.triggerUrgency || 'MEDIUM';

  switch (normalizedStage) {
    case 'NEW':
      return {
        action: 'QUALIFY_AND_CALL',
        label: 'Qualify & Discovery Call',
        reason: 'New lead requiring initial qualification, business verification, and discovery call.',
        urgency: urgency === 'CRITICAL' ? 'CRITICAL' : 'HIGH'
      };
    case 'CONTACTED':
      return {
        action: 'FOLLOW_UP',
        label: 'Follow Up Outreach',
        reason: 'Initial outreach made; follow up via call/WhatsApp to confirm decision-maker interest.',
        urgency: 'HIGH'
      };
    case 'RESPONDED':
      return {
        action: 'SCHEDULE_MEETING',
        label: 'Schedule Pitch Meeting',
        reason: 'Prospect showed active interest; lock in date for broadcast advertising presentation.',
        urgency: 'HIGH'
      };
    case 'QUALIFIED':
      return {
        action: 'PREPARE_PROPOSAL',
        label: 'Prepare Media Schedule & Proposal',
        reason: 'Lead qualified with budget; generate custom spot frequency and Boona FM rate card proposal.',
        urgency: 'HIGH'
      };
    case 'PROPOSAL':
      return {
        action: 'FOLLOW_UP_PROPOSAL',
        label: 'Follow Up on Submitted Proposal',
        reason: 'Media proposal delivered; follow up to address objections and finalize commercial package.',
        urgency: 'HIGH'
      };
    case 'NEGOTIATION':
      return {
        action: 'CLOSE_DEAL',
        label: 'Finalize Contract & Close Deal',
        reason: 'Final commercial negotiation; obtain signed advertising contract and broadcast authorization.',
        urgency: 'CRITICAL'
      };
    case 'WON':
      return {
        action: 'CAMPAIGN_HANDOFF',
        label: 'Production & Traffic Handoff',
        reason: 'Deal closed won; submit script to audio production studio and schedule spots on traffic log.',
        urgency: 'LOW'
      };
    case 'LOST':
      return {
        action: 'REACTIVATION_PLAN',
        label: 'Schedule Future Reactivation',
        reason: 'Deal lost; archive current cycle reason and queue for review next quarter or seasonal window.',
        urgency: 'LOW'
      };
    default:
      return {
        action: 'QUALIFY_AND_CALL',
        label: 'Qualify Lead',
        reason: 'Standard review and outreach required.',
        urgency: 'MEDIUM'
      };
  }
}

// =========================================================================
// 5. Dedicated Deterministic Lead Sales Priority Engine
// =========================================================================

export interface LeadPriorityInput {
  id?: string;
  companyName: string;
  qualificationScore: number;
  pipelineStage: PipelineStage;
  advertisingTrigger?: string | null;
  advertisingObjective?: string | null;
  notes?: string | null;
  lastContactedDate?: string | null;
  nextFollowUpDate?: string | null;
  phone?: string | null;
  contactsCount?: number;
  estimatedOpportunityUGX?: number | null;
  createdAt?: string | null;
}

export function calculateLeadSalesPriority(lead: LeadPriorityInput): LeadSalesPriorityResult {
  const reasons: string[] = [];
  let priorityScore = 0;

  // Factor 1: Qualification Score Contribution (0 - 30 points)
  // High qualification leads deserve higher priority weighting
  const scoreFactor = Math.round((lead.qualificationScore / 100) * 30);
  priorityScore += scoreFactor;
  if (lead.qualificationScore >= 80) {
    reasons.push(`High qualification match (${lead.qualificationScore}/100 HOT)`);
  } else if (lead.qualificationScore >= 60) {
    reasons.push(`Solid qualification match (${lead.qualificationScore}/100 WARM)`);
  }

  // Factor 2: Trigger Urgency Contribution (0 - 25 points)
  const triggerUrgency = classifyTriggerUrgency(
    lead.advertisingTrigger, 
    lead.notes, 
    lead.advertisingObjective
  );

  if (triggerUrgency === 'CRITICAL') {
    priorityScore += 25;
    reasons.push('Critical time-sensitive advertising trigger (imminent launch, event, or deadline)');
  } else if (triggerUrgency === 'HIGH') {
    priorityScore += 20;
    reasons.push('High seasonal or expansion trigger (intake, harvest, or branch opening)');
  } else if (triggerUrgency === 'MEDIUM') {
    priorityScore += 10;
    reasons.push('Active promotional or brand awareness trigger');
  } else if (triggerUrgency === 'LOW') {
    priorityScore += 5;
    reasons.push('General baseline awareness need');
  } else {
    // UNKNOWN: 0 points (no positive assumption when evidence missing)
  }

  // Factor 3: Follow-Up Timing & Due Dates (0 - 25 points)
  const now = new Date();
  let hasFollowUpDate = false;

  if (lead.nextFollowUpDate) {
    hasFollowUpDate = true;
    const followUpDate = new Date(lead.nextFollowUpDate);
    const diffMs = followUpDate.getTime() - now.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMs < 0) {
      // Overdue
      priorityScore += 25;
      reasons.push(`Follow-up is overdue since ${lead.nextFollowUpDate.split('T')[0]}`);
    } else if (diffDays === 0) {
      // Due Today
      priorityScore += 22;
      reasons.push('Follow-up scheduled for today');
    } else if (diffDays <= 3) {
      // Due Soon
      priorityScore += 15;
      reasons.push(`Follow-up due soon in ${diffDays} day(s)`);
    } else {
      // Future
      priorityScore += 5;
      reasons.push(`Scheduled follow-up on ${lead.nextFollowUpDate.split('T')[0]}`);
    }
  }

  // Factor 4: Contact Recency & Lifecycle Stage Actionability (0 - 15 points)
  if (!lead.lastContactedDate) {
    if (lead.pipelineStage === 'NEW' || lead.pipelineStage === 'QUALIFIED') {
      priorityScore += 15;
      reasons.push('Never contacted: fresh unengaged prospect requiring immediate discovery');
    } else {
      priorityScore += 10;
    }
  } else {
    const lastContact = new Date(lead.lastContactedDate);
    const daysSinceContact = Math.floor((now.getTime() - lastContact.getTime()) / (1000 * 60 * 60 * 24));

    if (daysSinceContact > 14 && lead.pipelineStage !== 'WON' && lead.pipelineStage !== 'LOST') {
      priorityScore += 15;
      reasons.push(`Inactive: no outreach in ${daysSinceContact} days`);
    } else if (daysSinceContact > 7 && lead.pipelineStage !== 'WON' && lead.pipelineStage !== 'LOST') {
      priorityScore += 10;
      reasons.push(`Stale: last contacted ${daysSinceContact} days ago`);
    } else if (daysSinceContact <= 1 && !hasFollowUpDate) {
      // Very recently contacted and awaiting response -> lower immediate urgency
      priorityScore += 2;
      reasons.push('Recently contacted; awaiting client feedback');
    } else {
      priorityScore += 5;
    }
  }

  // Factor 5: Opportunity Value / Stage Progression (0 - 5 points)
  if (lead.pipelineStage === 'NEGOTIATION' || lead.pipelineStage === 'PROPOSAL') {
    priorityScore += 5;
    reasons.push(`Active deal in ${lead.pipelineStage} stage`);
  } else if ((lead.estimatedOpportunityUGX || 0) >= 5000000) {
    priorityScore += 5;
    reasons.push(`High opportunity value (${((lead.estimatedOpportunityUGX || 0) / 1000000).toFixed(1)}M UGX)`);
  }

  // Cap priority score between 0 and 100
  priorityScore = Math.max(0, Math.min(100, priorityScore));

  // Special lifecycle rules: WON and LOST deals are low priority
  let priority: SalesPriority = 'LOW';
  if (lead.pipelineStage === 'WON' || lead.pipelineStage === 'LOST') {
    priority = 'LOW';
    priorityScore = Math.min(priorityScore, 30);
  } else if (priorityScore >= 70 || triggerUrgency === 'CRITICAL') {
    priority = 'HIGH';
  } else if (priorityScore >= 40) {
    priority = 'MEDIUM';
  } else {
    priority = 'LOW';
  }

  const recommendedNextAction = getRecommendedNextAction(lead.pipelineStage, {
    lastContactedDate: lead.lastContactedDate,
    nextFollowUpDate: lead.nextFollowUpDate,
    triggerUrgency,
    notes: lead.notes
  });

  return {
    priority,
    priorityScore,
    reasons: reasons.length > 0 ? reasons : ['Standard priority based on general lead indicators'],
    triggerUrgency,
    recommendedNextAction
  };
}

// =========================================================================
// 6. Deterministic Sales Queue Ranking & Sorting
// =========================================================================

export function rankLeadsForSalesQueue<T extends {
  id: string;
  salesPriority?: SalesPriority;
  priorityScore?: number;
  temperature?: LeadTemperature;
  score?: { totalScore: number } | number;
  triggerUrgency?: TriggerUrgency;
  nextFollowUpDate?: string | null;
  estimatedOpportunityUGX?: number;
  createdAt?: string;
}>(leads: T[]): T[] {
  const priorityWeight: Record<SalesPriority, number> = {
    HIGH: 3,
    MEDIUM: 2,
    LOW: 1
  };

  const urgencyWeight: Record<TriggerUrgency, number> = {
    CRITICAL: 5,
    HIGH: 4,
    MEDIUM: 3,
    LOW: 2,
    UNKNOWN: 1
  };

  return [...leads].sort((a, b) => {
    // 1. Sales Priority (HIGH > MEDIUM > LOW)
    const prioA = priorityWeight[a.salesPriority || 'LOW'];
    const prioB = priorityWeight[b.salesPriority || 'LOW'];
    if (prioA !== prioB) return prioB - prioA;

    // 2. Priority Score descending
    const pScoreA = a.priorityScore || 0;
    const pScoreB = b.priorityScore || 0;
    if (pScoreA !== pScoreB) return pScoreB - pScoreA;

    // 3. Qualification Score descending
    const qScoreA = typeof a.score === 'number' ? a.score : (a.score?.totalScore || 0);
    const qScoreB = typeof b.score === 'number' ? b.score : (b.score?.totalScore || 0);
    if (qScoreA !== qScoreB) return qScoreB - qScoreA;

    // 4. Trigger Urgency
    const urgA = urgencyWeight[a.triggerUrgency || 'UNKNOWN'];
    const urgB = urgencyWeight[b.triggerUrgency || 'UNKNOWN'];
    if (urgA !== urgB) return urgB - urgA;

    // 5. Follow-up urgency: overdue/due sooner first
    const dateA = a.nextFollowUpDate ? new Date(a.nextFollowUpDate).getTime() : Infinity;
    const dateB = b.nextFollowUpDate ? new Date(b.nextFollowUpDate).getTime() : Infinity;
    if (dateA !== dateB) return dateA - dateB;

    // 6. Opportunity Value descending
    const oppA = a.estimatedOpportunityUGX || 0;
    const oppB = b.estimatedOpportunityUGX || 0;
    if (oppA !== oppB) return oppB - oppA;

    // 7. Stable deterministic tie-breaker (ID string comparison)
    return a.id.localeCompare(b.id);
  });
}
