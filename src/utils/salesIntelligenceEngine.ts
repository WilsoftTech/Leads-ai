import { 
  Lead, 
  Opportunity, 
  Activity, 
  FollowUp, 
  PipelineStage, 
  NextActionRecommendation, 
  RecommendedNextActionType,
  StandardLossReason,
  ProductServiceType
} from '../types';

// =========================================================================
// 1. Standard Dictionaries & Mappings
// =========================================================================

export const STANDARD_LOSS_REASONS: { key: StandardLossReason; label: string; description: string }[] = [
  { key: 'PRICE_TOO_HIGH', label: 'Rate / Price Too High', description: 'Client considers CPM/spot pricing above their budget ceiling.' },
  { key: 'NO_BUDGET', label: 'No Marketing Budget', description: 'Client has no allocated marketing or advertising funds this quarter.' },
  { key: 'COMPETITOR', label: 'Chose Competitor Station', description: 'Client signed with another regional radio station, TV, or digital agency.' },
  { key: 'NOT_INTERESTED', label: 'Not Interested in Radio', description: 'Client relies solely on direct retail / word-of-mouth promotion.' },
  { key: 'TIMING', label: 'Timing / Season Passed', description: 'Missed marketing window (e.g. school intake or agricultural planting ended).' },
  { key: 'NO_RESPONSE', label: 'Unresponsive / Ghosted', description: 'Repeated follow-ups produced no reply or engagement.' },
  { key: 'BUSINESS_CLOSED', label: 'Business Inactive / Relocated', description: 'Business closed, restructured, or relocated out of Western Uganda.' },
  { key: 'WRONG_FIT', label: 'Wrong Market Fit', description: 'Demographic listenership does not match client target audience.' },
  { key: 'INTERNAL_DECISION', label: 'Internal Decision / Deferred', description: 'Management put all advertising campaigns on indefinite internal hold.' },
  { key: 'OTHER', label: 'Other Reason', description: 'Custom reason detailed in commercial notes.' },
];

export const STANDARD_PRODUCT_SERVICES: { key: ProductServiceType; label: string; typicalPriceUGX: number; description: string }[] = [
  { key: 'SPOT_CAMPAIGN', label: 'Prime Recorded Commercial Spots (30s/45s)', typicalPriceUGX: 3500000, description: 'High-frequency recorded commercials across Morning Express & Evening Drive.' },
  { key: 'LIVE_PRESENTER_MENTION', label: 'Live Presenter Mentions (LPMs)', typicalPriceUGX: 2500000, description: 'Organic 45-60s on-air presenter endorsements during top-rated shows.' },
  { key: 'PROGRAM_SPONSORSHIP', label: 'Signature Show Sponsorship', typicalPriceUGX: 6000000, description: 'Exclusive naming rights, show intros/outros for Agribusiness or Sports shows.' },
  { key: 'ROADSHOW_REMOTE_BROADCAST', label: 'Community Roadshow & Activation', typicalPriceUGX: 12000000, description: 'On-ground live stage, PA sound truck, DJ, and regional market day broadcast.' },
  { key: 'OUTSIDE_BROADCAST_OB', label: 'Outside Broadcast (OB Van)', typicalPriceUGX: 8500000, description: 'Live mobile broadcast from client retail store, hospital, or plant launch.' },
  { key: 'DIGITAL_PLUS_ON_AIR', label: 'On-Air + Digital Social Bundle', typicalPriceUGX: 4500000, description: 'Combined radio flight with Boona FM Facebook/X live streams and WhatsApp blasts.' },
  { key: 'NEWS_BULLETIN_SPONSORSHIP', label: 'Top-of-the-Hour News Sponsorship', typicalPriceUGX: 5000000, description: 'Exclusive sponsor tag before Runyankore/English hourly news bulletins.' },
  { key: 'SPECIAL_ANNOUNCEMENT', label: 'Public Announcement / Notice', typicalPriceUGX: 1200000, description: 'Short-flight community notice, event alert, or statutory announcement.' },
];

// Default Stage Probabilities (0-100%)
export const STAGE_PROBABILITIES: Record<PipelineStage, number> = {
  NEW: 10,
  QUALIFIED: 20,
  CONTACTED: 30,
  RESPONDED: 40,
  ENGAGED: 45,
  MEETING_SCHEDULED: 50,
  MEETING: 55,
  MEETING_COMPLETED: 60,
  PROPOSAL_SENT: 70,
  PROPOSAL: 70,
  NEGOTIATION: 85,
  WON: 100,
  LOST: 0,
  RENEWAL: 90,
};

// =========================================================================
// 2. Stage Transition Matrix & Rules
// =========================================================================

/**
 * Validates whether a proposed stage transition is permitted according to commercial sales rules.
 */
export function validateStageTransition(
  currentStage: PipelineStage,
  targetStage: PipelineStage,
  context?: {
    amountUGX?: number;
    lossReason?: string;
    lossNotes?: string;
  }
): { isValid: boolean; error?: string } {
  // Transition to same stage is always valid (no-op)
  if (currentStage === targetStage) {
    return { isValid: true };
  }

  // 1. Transitioning to WON requires a positive contract amount
  if (targetStage === 'WON') {
    if (context?.amountUGX !== undefined && context.amountUGX <= 0) {
      return {
        isValid: false,
        error: 'Cannot mark deal as WON without a positive contract amount (amountUGX > 0).',
      };
    }
  }

  // 2. Transitioning to LOST requires a valid loss reason
  if (targetStage === 'LOST') {
    if (!context?.lossReason || !context.lossReason.trim()) {
      return {
        isValid: false,
        error: 'A standardized loss reason is required to mark an opportunity as LOST.',
      };
    }
  }

  // 3. Re-opening a closed deal
  if (currentStage === 'WON' || currentStage === 'LOST') {
    // Permitted to re-open to NEGOTIATION, PROPOSAL, or RENEWAL with explicit action
    const allowedReopenStages: PipelineStage[] = ['NEGOTIATION', 'PROPOSAL', 'PROPOSAL_SENT', 'RENEWAL'];
    if (!allowedReopenStages.includes(targetStage)) {
      return {
        isValid: false,
        error: `Cannot transition closed deal from ${currentStage} directly to ${targetStage}. Reopen via Proposal or Negotiation first.`,
      };
    }
  }

  // General permissible progression map
  return { isValid: true };
}

// =========================================================================
// 3. Deterministic Next Action Engine (Non-LLM Rule Matrix)
// =========================================================================

export interface NextActionContext {
  lead: Lead;
  opportunity?: Opportunity | null;
  activities?: Activity[];
  followUps?: FollowUp[];
}

/**
 * Evaluates the full context of a lead, its opportunities, activity history, and tasks
 * to return a strictly deterministic, explainable next action recommendation.
 */
export function determineNextAction(context: NextActionContext): NextActionRecommendation {
  const { lead, opportunity, activities = [], followUps = [] } = context;
  const now = Date.now();
  const stage = opportunity?.stage || lead.pipelineStage || 'NEW';
  const temperature = lead.temperature;
  const score = lead.manualOverrideScore ?? lead.score?.totalScore ?? 0;

  // Rule 1: Check for pending overdue follow-up reminders
  const pendingFollowUps = followUps.filter(f => f.status === 'PENDING');
  const overdueFollowUp = pendingFollowUps.find(f => new Date(f.dueAt).getTime() < now);
  if (overdueFollowUp) {
    return {
      action: 'EXECUTE_OVERDUE_FOLLOWUP',
      label: `Overdue Task: ${overdueFollowUp.title}`,
      reason: `Follow-up was scheduled for ${new Date(overdueFollowUp.dueAt).toLocaleDateString()} and is now overdue.`,
      urgency: 'CRITICAL',
      suggestedChannel: 'PHONE',
      dueDate: overdueFollowUp.dueAt,
    };
  }

  // Rule 2: Closed WON State
  if (stage === 'WON' || opportunity?.isWon) {
    return {
      action: 'ONBOARD_FULFILL',
      label: 'Campaign Handoff & Production Booking',
      reason: 'Deal is Closed Won. Initiate Runyankore script writing, voice-over recording, and traffic schedule booking.',
      urgency: 'MEDIUM',
      suggestedChannel: 'IN_PERSON',
    };
  }

  // Rule 3: Closed LOST State
  if (stage === 'LOST' || opportunity?.isLost) {
    return {
      action: 'NO_ACTIVE_ACTION',
      label: 'Archived Loss / Nurture Track',
      reason: `Opportunity marked lost (${opportunity?.lossReason || lead.lossReason || 'Budget/Timing'}). Re-evaluate in 90 days for next seasonal intake.`,
      urgency: 'LOW',
    };
  }

  // Rule 4: Active Negotiation with approaching close date (<= 7 days)
  if (stage === 'NEGOTIATION') {
    const isClosingSoon = opportunity?.expectedCloseDate 
      ? (new Date(opportunity.expectedCloseDate).getTime() - now) <= 7 * 24 * 60 * 60 * 1000 
      : false;

    return {
      action: 'PRIORITIZE_CLOSING',
      label: isClosingSoon ? 'Urgent: Close Deal & Sign Contract' : 'Finalize Contract Terms',
      reason: isClosingSoon 
        ? 'Target close date is within 7 days. Address final rate objections, secure signed insertion order.' 
        : 'In active commercial negotiation. Confirm broadcast flight dates and deposit terms.',
      urgency: isClosingSoon ? 'CRITICAL' : 'HIGH',
      suggestedChannel: 'IN_PERSON',
    };
  }

  // Rule 5: Proposal Sent - Follow-up needed
  if (stage === 'PROPOSAL_SENT' || stage === 'PROPOSAL') {
    const proposalActivities = activities.filter(a => a.type === 'PROPOSAL' || a.subject.toLowerCase().includes('proposal') || a.subject.toLowerCase().includes('quote'));
    const lastProposalTime = proposalActivities.length > 0 
      ? new Date(proposalActivities[0].performedAt).getTime() 
      : (opportunity?.updatedAt ? new Date(opportunity.updatedAt).getTime() : now - (48 * 3600 * 1000));
    
    const hoursSinceProposal = (now - lastProposalTime) / (3600 * 1000);

    return {
      action: 'FOLLOW_UP_PROPOSAL',
      label: hoursSinceProposal > 48 ? 'Follow Up on Sent Rate Card Proposal' : 'Awaiting Proposal Review',
      reason: hoursSinceProposal > 48 
        ? `Quotation sent over 48 hours ago. Call decision-maker to confirm receipt and answer package questions.`
        : 'Proposal recently delivered. Monitor for client feedback or requested revisions.',
      urgency: hoursSinceProposal > 48 ? 'HIGH' : 'MEDIUM',
      suggestedChannel: 'WHATSAPP',
    };
  }

  // Rule 6: Meeting Completed -> Send Proposal
  if (stage === 'MEETING_COMPLETED' || (stage === 'MEETING' && activities.some(a => a.type === 'IN_PERSON_MEETING' && a.outcome === 'COMPLETED'))) {
    return {
      action: 'SEND_PROPOSAL',
      label: 'Prepare & Deliver Broadcast Proposal',
      reason: 'Pitch meeting concluded successfully. Send customized broadcast schedule with spot frequency & volume discounts.',
      urgency: 'HIGH',
      suggestedChannel: 'PROPOSAL',
    };
  }

  // Rule 7: Meeting Scheduled -> Prepare Meeting
  if (stage === 'MEETING_SCHEDULED' || stage === 'MEETING') {
    return {
      action: 'SCHEDULE_MEETING',
      label: 'Confirm & Conduct Pitch Meeting',
      reason: 'Scheduled pitch meeting. Prepare Western Uganda demographic coverage map and sample voice audio scripts.',
      urgency: 'HIGH',
      suggestedChannel: 'IN_PERSON',
    };
  }

  // Rule 8: Engaged / Responded -> Lock in Meeting
  if (stage === 'ENGAGED' || stage === 'RESPONDED' || lead.status === 'RESPONDED') {
    return {
      action: 'SCHEDULE_MEETING',
      label: 'Lock in In-Person or Phone Pitch',
      reason: 'Prospect expressed positive interest. Schedule a 15-minute meeting with decision maker before interest cools.',
      urgency: 'HIGH',
      suggestedChannel: 'PHONE',
    };
  }

  // Rule 9: Contacted but no response (last contact > 48h) -> Follow-up
  if (stage === 'CONTACTED' || lead.status === 'CONTACTED') {
    const lastContactTime = lead.lastContactedDate ? new Date(lead.lastContactedDate).getTime() : now - (72 * 3600 * 1000);
    const hoursSinceContact = (now - lastContactTime) / (3600 * 1000);

    return {
      action: 'FOLLOW_UP',
      label: hoursSinceContact > 48 ? 'Second Touchpoint: WhatsApp / Call' : 'Awaiting Initial Feedback',
      reason: hoursSinceContact > 48 
        ? `Initial contact was over 48 hours ago. Send WhatsApp follow-up with radio commercial example.`
        : 'Initial contact made. Give client 24-48 hours before follow-up.',
      urgency: hoursSinceContact > 48 ? 'HIGH' : 'MEDIUM',
      suggestedChannel: 'WHATSAPP',
    };
  }

  // Rule 10: HOT Lead without contact -> Immediate Contact
  if (temperature === 'HOT' || score >= 80) {
    return {
      action: 'CONTACT_NOW',
      label: 'Urgent Initial Outreach (HOT Lead)',
      reason: `High qualification score (${score}/100) with active commercial trigger. Reach out immediately via phone or WhatsApp.`,
      urgency: 'CRITICAL',
      suggestedChannel: 'PHONE',
    };
  }

  // Rule 11: WARM Lead -> Qualify & Call
  if (temperature === 'WARM' || (score >= 60 && score < 80)) {
    return {
      action: 'QUALIFY_AND_CALL',
      label: 'Warm Outreach & Needs Discovery',
      reason: `Solid market fit score (${score}/100). Initiate introductory call to identify quarterly marketing budget.`,
      urgency: 'HIGH',
      suggestedChannel: 'PHONE',
    };
  }

  // Rule 12: Default Cold / New Lead
  return {
    action: 'QUALIFY_AND_CALL',
    label: 'Initial Outreach Call',
    reason: `Standard lead in queue. Verify key decision-maker contact and introduce Boona FM advertising solutions.`,
    urgency: 'MEDIUM',
    suggestedChannel: 'PHONE',
  };
}

// =========================================================================
// 4. Currency & Formatting Helpers
// =========================================================================

export function formatUGX(amount: number | null | undefined): string {
  if (!amount || amount <= 0) return 'UGX 0';
  if (amount >= 1000000000) return `UGX ${(amount / 1000000000).toFixed(2)}B`;
  if (amount >= 1000000) return `UGX ${(amount / 1000000).toFixed(1)}M`;
  if (amount >= 1000) return `UGX ${(amount / 1000).toFixed(0)}K`;
  return `UGX ${Math.round(amount).toLocaleString()}`;
}
