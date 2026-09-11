export type LeadStatus = 'NEW' | 'QUALIFIED' | 'CONTACTED' | 'RESPONDED' | 'UNQUALIFIED';
export type LeadTemperature = 'HOT' | 'WARM' | 'COLD';
export type SalesPriority = 'HIGH' | 'MEDIUM' | 'LOW';
export type TriggerUrgency = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'UNKNOWN';

export type RecommendedNextActionType =
  | 'CONTACT_NOW'
  | 'QUALIFY_AND_CALL'
  | 'FOLLOW_UP'
  | 'SCHEDULE_MEETING'
  | 'SEND_PROPOSAL'
  | 'PREPARE_PROPOSAL'
  | 'FOLLOW_UP_PROPOSAL'
  | 'PRIORITIZE_CLOSING'
  | 'CLOSE_DEAL'
  | 'ONBOARD_FULFILL'
  | 'CAMPAIGN_HANDOFF'
  | 'NO_ACTIVE_ACTION'
  | 'REACTIVATION_PLAN'
  | 'EXECUTE_OVERDUE_FOLLOWUP';

export interface NextActionRecommendation {
  action: RecommendedNextActionType;
  label: string;
  reason: string;
  urgency: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  suggestedChannel?: 'PHONE' | 'WHATSAPP' | 'IN_PERSON' | 'EMAIL' | 'PROPOSAL';
  dueDate?: string;
}

export interface LeadSalesPriorityResult {
  priority: SalesPriority;
  priorityScore: number; // 0-100
  reasons: string[];
  triggerUrgency: TriggerUrgency;
  recommendedNextAction: NextActionRecommendation;
}

export interface ScoreHistoryEntry {
  id: string;
  leadId: string;
  previousScore: number | null;
  newScore: number;
  breakdown: ScoreBreakdown;
  evidence: string[];
  calculatedBy: string;
  calculationSource: 'SYSTEM_ENGINE' | 'MANUAL_OVERRIDE' | 'IMPORT';
  createdAt: string;
}

export type PipelineStage = 
  | 'NEW' 
  | 'QUALIFIED' 
  | 'CONTACTED' 
  | 'RESPONDED' 
  | 'ENGAGED'
  | 'MEETING_SCHEDULED'
  | 'MEETING_COMPLETED'
  | 'MEETING' 
  | 'PROPOSAL_SENT'
  | 'PROPOSAL' 
  | 'NEGOTIATION' 
  | 'WON' 
  | 'LOST' 
  | 'RENEWAL';

export type DecisionRole = 'DECISION_MAKER' | 'INFLUENCER' | 'GATEKEEPER';
export type LeadSource = 'MANUAL_IMPORT' | 'CSV_IMPORT' | 'FIELD_SCOUT' | 'INBOUND' | 'REFERRAL';

export type ActivityType = 
  | 'CALL'
  | 'WHATSAPP'
  | 'MEETING'
  | 'PHONE_CALL' 
  | 'WHATSAPP_MESSAGE' 
  | 'IN_PERSON_MEETING' 
  | 'EMAIL' 
  | 'STATION_VISIT' 
  | 'NOTE'
  | 'SITE_VISIT'
  | 'PROPOSAL'
  | 'FOLLOW_UP'
  | 'OTHER';

export type StandardOutreachOutcome = 
  // Call Outcomes
  | 'CONNECTED'
  | 'NO_ANSWER'
  | 'INTERESTED'
  | 'NOT_INTERESTED'
  | 'CALLBACK_REQUESTED'
  | 'WRONG_NUMBER'
  // WhatsApp Outcomes
  | 'SENT'
  | 'DELIVERED'
  | 'REPLIED'
  | 'NO_RESPONSE'
  // Meeting Outcomes
  | 'SCHEDULED'
  | 'COMPLETED'
  | 'RESCHEDULED'
  | 'NO_SHOW'
  | 'CANCELLED'
  // Proposal Outcomes
  | 'VIEWED'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'NEGOTIATING'
  | 'PROPOSAL_REQUESTED';

export type StandardLossReason =
  | 'PRICE_TOO_HIGH'
  | 'NO_BUDGET'
  | 'COMPETITOR'
  | 'NOT_INTERESTED'
  | 'TIMING'
  | 'NO_RESPONSE'
  | 'BUSINESS_CLOSED'
  | 'WRONG_FIT'
  | 'INTERNAL_DECISION'
  | 'OTHER';

export type ProductServiceType =
  | 'SPOT_CAMPAIGN'
  | 'LIVE_PRESENTER_MENTION'
  | 'PROGRAM_SPONSORSHIP'
  | 'ROADSHOW_REMOTE_BROADCAST'
  | 'OUTSIDE_BROADCAST_OB'
  | 'OUTSIDE_BROADCAST'
  | 'OUTSIDE_BROADCAST_LIVE'
  | 'DIGITAL_PLUS_ON_AIR'
  | 'DIGITAL_SOCIAL_COMBO'
  | 'DIGITAL_SOCIAL_MEDIA_BUNDLE'
  | 'NEWS_BULLETIN_SPONSORSHIP'
  | 'SPECIAL_ANNOUNCEMENT'
  | 'TALKSHOW_FEATURE'
  | 'TALKSHOW_SPONSORSHIP'
  | 'SPORTS_DESK_SPONSORSHIP'
  | 'MORNING_DRIVE_PRIME_SPOT'
  | 'EVENING_DRIVE_SPOT'
  | 'ROTATIONAL_SPOT_BUNDLE'
  | 'CUSTOM_ACTIVATION_EVENT'
  | 'PRESENTER_ENDORSEMENT';

export type ProposalStatus = 'DRAFT' | 'SENT' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED';

// ==========================================
// Commercial Opportunity / Deal Model
// ==========================================
export interface Opportunity {
  id: string;
  leadId: string;
  companyId?: string | null;
  companyName: string;
  contactName?: string | null;
  contactPhone?: string | null;
  district?: string;
  title: string;
  name?: string;
  productService: ProductServiceType;
  amountUGX: number;
  probability: number; // 0 - 100
  weightedValueUGX?: number; // amountUGX * probability / 100
  stage: PipelineStage;
  expectedCloseDate?: string | null;
  actualCloseDate?: string | null;
  closeDate?: string | null;
  closedAt?: string | null;
  isWon?: boolean;
  isLost?: boolean;
  lossReason?: StandardLossReason | string | null;
  lossNotes?: string | null;
  currency?: string;
  assignedUserId?: string | null;
  assignedSalesperson: string;
  assignedTo?: string;
  assignedToName?: string;
  leadTemperature?: LeadTemperature;
  leadPriority?: SalesPriority;
  priorityScore?: number;
  lastActivityDate?: string | null;
  lastActivityOutcome?: string | null;
  recommendedNextAction?: NextActionRecommendation;
  notes?: string | null;
  packageTier?: string;
  campaignDetails?: {
    totalSpots?: number;
    dailyMentions?: number;
    flightStartDate?: string;
    flightEndDate?: string;
  };
  createdAt: string;
  updatedAt: string;
}

// ==========================================
// 1. Company Domain Model
// ==========================================
export interface Company {
  id: string;
  name: string;
  normalizedName: string;
  industry: string;
  website?: string | null;
  headquarters?: string | null;
  district?: string | null;
  region?: string | null;
  annualBudgetEstUGX?: number | null;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  // Computed / related data for views
  contactsCount?: number;
  leadsCount?: number;
  leadStatusSummary?: Record<LeadStatus, number>;
  contacts?: Contact[];
  leads?: Lead[];
}

// ==========================================
// 2. Contact Domain Model
// ==========================================
export interface Contact {
  id: string;
  companyId?: string | null;
  companyName?: string;
  name: string;
  jobTitle?: string | null;
  phone: string;
  normalizedPhone?: string;
  whatsapp?: string | null;
  email?: string | null;
  decisionRole: DecisionRole;
  preferredLanguage?: 'Runyankore-Rukiga' | 'English' | 'Luganda' | string | null;
  notes?: string | null;
  isArchived?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

// ==========================================
// 3. Lead Scoring & AI Snapshots
// ==========================================
export interface ScoreBreakdown {
  totalScore: number;
  marketFit: number; // 0-20
  advertisingNeed: number; // 0-20
  westernUgandaRelevance: number; // 0-20
  companyPotential: number; // 0-15
  growthSignals: number; // 0-10
  marketingActivity: number; // 0-10
  contactAvailability: number; // 0-5
  confidence: number; // 0-1.0 (e.g. 0.85)
  evidence: string[];
  isManualOverride?: boolean;
  manualOverrideReason?: string;
  calculatedAt: string;
}

export interface AILeadResearch {
  businessSummary: string;
  primaryOfferings: string[];
  targetAudience: string;
  westernUgandaFootprint: {
    hasPhysicalPresence: boolean;
    regionalLocations: string[];
    marketStrategy: string;
  };
  competitivePosition: string;
  estimatedRevenueTier: 'MICRO' | 'SME' | 'MID_MARKET' | 'ENTERPRISE';
  confidenceScore: number;
  generatedAt: string;
  provider: string;
}

// ==========================================
// Phase 4: Structured AI Sales Research Brief
// ==========================================
export type StatementClassification = 'FACT' | 'INFERENCE' | 'RECOMMENDATION' | 'UNKNOWN';
export type ConfidenceLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type SignalUrgency = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type OpportunitySignalType = 'CONFIRMED_SIGNAL' | 'POSSIBLE_SIGNAL' | 'NO_CLEAR_SIGNAL' | 'INSUFFICIENT_INFORMATION';
export type ResearchStatus = 'NOT_RESEARCHED' | 'RESEARCHING' | 'COMPLETED' | 'FAILED' | 'STALE';

export type SourceType =
  | 'OFFICIAL_WEBSITE'
  | 'PUBLIC_REGISTRY'
  | 'SOCIAL_MEDIA'
  | 'PUBLIC_DIRECTORY'
  | 'CRM_RECORD'
  | 'RADIO_MARKET_INTELLIGENCE'
  | 'FIELD_REPORT'
  | 'UNKNOWN';

export interface ResearchSource {
  url?: string;
  title?: string;
  sourceType: SourceType;
  accessedAt: string;
  claimSupported: string;
  confidence: ConfidenceLevel;
}

export interface BusinessSignal {
  signal: string;
  classification: StatementClassification;
  evidence: string;
  confidence: ConfidenceLevel;
}

export interface MarketingSignal {
  signal: string;
  classification: StatementClassification;
  evidence: string;
  confidence: ConfidenceLevel;
}

export interface AdvertisingOpportunityBrief {
  exists: boolean;
  signalType: OpportunitySignalType;
  rationale: string;
  urgency: SignalUrgency;
  confidence: ConfidenceLevel;
}

export interface BoonaFitBrief {
  rationale: string;
  targetAudienceInWesternUganda: string;
  keySubRegions: string[];
  confidence: ConfidenceLevel;
}

export interface RecommendedProductBrief {
  product: ProductServiceType;
  productName: string;
  rationale: string;
  confidence: ConfidenceLevel;
}

export interface DecisionMakerGuidance {
  role: string;
  suggestedTitle: string;
  name?: string;
  evidence: string;
  confidence: ConfidenceLevel;
  isConfirmedInCRM: boolean;
}

export interface AnticipatedObjection {
  objection: string;
  counterStrategy: string;
}

export interface RecommendedApproachBrief {
  objective: string;
  suggestedHooks: string[];
  talkingPoints: string[];
  anticipatedObjections: AnticipatedObjection[];
  nextActionRecommendation: string;
}

export interface StructuredSalesBrief {
  companyOverview: {
    summary: string;
    industry: string;
    locations: string[];
    targetCustomers: string;
  };
  businessSignals: BusinessSignal[];
  marketingSignals: MarketingSignal[];
  advertisingOpportunity: AdvertisingOpportunityBrief;
  boonaFit: BoonaFitBrief;
  recommendedProducts: RecommendedProductBrief[];
  decisionMakers: DecisionMakerGuidance[];
  recommendedApproach: RecommendedApproachBrief;
  uncertainties: string[];
  sources: ResearchSource[];
  overallConfidence: ConfidenceLevel;
}

export interface LeadResearchRecord {
  id: string;
  leadId: string;
  companyId?: string | null;
  companyName: string;
  status: ResearchStatus;
  researchedAt: string;
  model: string;
  brief: StructuredSalesBrief | null;
  confidence: ConfidenceLevel;
  isStale: boolean;
  staleAfterDays: number;
  version: number;
  errorReason?: string | null;
  createdAt: string;
  updatedAt: string;
}


export interface AIOpportunity {
  seasonalTriggers: {
    title: string;
    timingWindow: string;
    relevanceExplanation: string;
  }[];
  commercialTriggers: {
    event: string;
    urgencyLevel: 'HIGH' | 'MEDIUM' | 'LOW';
    suggestedHook: string;
  }[];
  recommendedBroadcastObjective: string;
}

export interface AICampaignPackage {
  campaignName: string;
  packageTier: 'STARTER_IMPACT' | 'GROWTH_BLITZ' | 'PRIME_DOMINANCE' | 'COMMUNITY_ROADSHOW';
  estimatedBudgetUGX: number;
  durationWeeks: number;
  dailyRecordedSpots: number;
  dailyLiveMentions: number;
  programSponsorships: string[];
  specialFeatures: string[];
  dayparts: { daypart: string; justification: string }[];
  valuePropositionPitch: string;
}

export interface AIPitchDraft {
  channel: 'WHATSAPP' | 'EMAIL' | 'CALL_SCRIPT';
  subjectOrHeadline: string;
  outreachDraft: string;
  openingHook: string;
  keyTalkingPoints: string[];
  anticipatedObjections: { objection: string; counterPitch: string }[];
  nextStepCallToAction: string;
}

// ==========================================
// 4. Activity & Follow-up Domain Models
// ==========================================
export interface Activity {
  id: string;
  leadId?: string | null;
  companyId?: string | null;
  opportunityId?: string | null;
  type: ActivityType;
  subject: string;
  description: string;
  outcome?: string | null;
  performedBy: string;
  userId?: string;
  durationMinutes?: number;
  performedAt: string;
  createdAt?: string;
}

export interface FollowUp {
  id: string;
  leadId: string;
  opportunityId?: string | null;
  companyName: string;
  title: string;
  dueAt: string;
  dueDate?: string;
  priority: 'URGENT' | 'HIGH' | 'NORMAL' | 'LOW';
  status: 'PENDING' | 'COMPLETED' | 'CANCELLED';
  assignedTo: string;
}

export interface ProposalLineItem {
  id: string;
  description: string;
  itemType: 'RECORDED_SPOT' | 'LIVE_MENTION' | 'SHOW_SPONSORSHIP' | 'ROADSHOW' | 'PRODUCTION';
  quantity: number;
  unitPriceUGX: number;
  totalPriceUGX: number;
}

export interface Proposal {
  id: string;
  proposalNumber: string;
  leadId: string;
  companyName: string;
  targetContact?: string;
  campaignTitle: string;
  grossAmountUGX: number;
  discountPercent: number;
  netAmountUGX: number;
  vatAmountUGX: number;
  totalAmountUGX: number;
  lineItems: ProposalLineItem[];
  paymentTerms: string;
  broadcastFlightDates: { start: string; end: string };
  status: ProposalStatus;
  validUntil: string;
  createdAt: string;
  createdByUser: string;
}

// ==========================================
// 5. Lead Domain Model
// ==========================================
export interface Lead {
  id: string;
  companyId?: string | null;
  companyName: string;
  contactName?: string | null;
  contactTitle?: string | null;
  industry: string;
  location: string;
  district: string;
  region: string;
  website?: string | null;
  phone: string;
  email?: string | null;
  socialMedia?: string | null;
  contacts: Contact[];
  source: LeadSource;
  status: LeadStatus;
  pipelineStage: PipelineStage;
  temperature: LeadTemperature;
  salesPriority?: SalesPriority;
  priorityScore?: number;
  priorityReasons?: string[];
  triggerUrgency?: TriggerUrgency;
  recommendedNextAction?: NextActionRecommendation;
  calculatedScore?: number;
  manualOverrideScore?: number | null;
  manualOverrideReason?: string | null;
  manualOverrideBy?: string | null;
  manualOverrideAt?: string | null;
  scoreHistory?: ScoreHistoryEntry[];
  score: ScoreBreakdown;
  targetAudience?: string;
  productsServices?: string;
  advertisingObjective?: string;
  advertisingTrigger?: string;
  advertisingTriggers?: string[];
  westernUgandaRelevance?: string;
  estimatedOpportunityUGX: number;
  lossReason?: string;
  assignedUserId?: string | null;
  assignedSalesperson: string;
  assignedTo?: string;
  assignedToName?: string;
  notes: string;
  isArchived?: boolean;
  lastContactedDate?: string;
  nextFollowUpDate?: string;
  createdAt: string;
  updatedAt: string;
  research?: AILeadResearch;
  opportunityRadar?: AIOpportunity;
  recommendedCampaign?: AICampaignPackage;
  generatedPitch?: AIPitchDraft;
}

// ==========================================
// 6. User & Authentication
// ==========================================
export type UserRole = 'SALES_REP' | 'SALES_MANAGER' | 'ADMIN';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  phone?: string | null;
  monthlyQuotaUGX?: number | null;
}

export type ActiveTab = 
  | 'dashboard' 
  | 'command-center'
  | 'planning'
  | 'execution'
  | 'performance'
  | 'commercial-performance'
  | 'executive'
  | 'radar'
  | 'sales-queue'
  | 'leads' 
  | 'companies' 
  | 'contacts' 
  | 'pipeline' 
  | 'activities' 
  | 'proposals' 
  | 'retention'
  | 'strategy'
  | 'analytics' 
  | 'experiments'
  | 'knowledge'
  | 'forecast'
  | 'settings' 
  | 'ai-assistant';

// ==========================================
// 7. CSV Import / Export Models
// ==========================================
export interface CsvImportRowData {
  companyName: string;
  industry?: string;
  location?: string;
  district?: string;
  region?: string;
  website?: string;
  phone?: string;
  email?: string;
  contactFirstName?: string;
  contactLastName?: string;
  contactName?: string;
  contactJobTitle?: string;
  contactPhone?: string;
  contactEmail?: string;
  leadTitle?: string;
  leadDescription?: string;
  leadSource?: string;
  leadStatus?: string;
  advertisingObjective?: string;
  advertisingTrigger?: string;
  estimatedValue?: number | string;
  notes?: string;
}

export interface CsvImportRowValidation {
  rowNumber: number;
  data: CsvImportRowData;
  status: 'VALID' | 'INVALID' | 'DUPLICATE';
  errors: string[];
  duplicates: {
    type: 'COMPANY' | 'CONTACT' | 'LEAD';
    message: string;
    existingId?: string;
  }[];
}

export interface CsvImportPreviewResponse {
  totalRows: number;
  validCount: number;
  invalidCount: number;
  duplicateCount: number;
  rows: CsvImportRowValidation[];
}

export interface CsvImportCommitResponse {
  success: boolean;
  importedCount: number;
  skippedDuplicatesCount: number;
  companiesCreated: number;
  contactsCreated: number;
  leadsCreated: number;
  errors: { rowNumber: number; message: string }[];
}

// ==========================================
// 8. Unified Activity & Event Timeline
// ==========================================
export type TimelineCategory = 'SYSTEM_EVENT' | 'HUMAN_ACTION' | 'COMMERCIAL_EVENT';

export interface UnifiedTimelineEvent {
  id: string;
  leadId: string;
  companyId?: string | null;
  opportunityId?: string | null;
  category: TimelineCategory;
  type: string; // 'QUALIFICATION_SCORED', 'SCORE_OVERRIDE', 'STAGE_TRANSITION', 'CALL', 'WHATSAPP', 'MEETING', 'PROPOSAL', 'DEAL_WON', 'DEAL_LOST', etc.
  title: string;
  description: string;
  performedBy: string;
  userRole?: UserRole;
  userId?: string;
  outcome?: string | null;
  previousValue?: string | number | null;
  newValue?: string | number | null;
  metadata?: Record<string, any>;
  timestamp: string;
}

// ==========================================
// 9. Revenue Attribution & Sales Intelligence
// ==========================================
export interface DistrictRevenueBreakdown {
  district: string;
  wonRevenueUGX: number;
  openPipelineUGX: number;
  weightedPipelineUGX: number;
  wonCount: number;
  opportunityCount: number;
  leadCount: number;
  topIndustry: string;
}

export interface RepSalesPerformance {
  userId: string;
  repName: string;
  role: UserRole;
  wonRevenueUGX: number;
  openPipelineUGX: number;
  weightedPipelineUGX: number;
  monthlyQuotaUGX: number;
  quotaAttainmentPercent: number;
  winRatePercent: number;
  wonDealsCount: number;
  openDealsCount: number;
  lostDealsCount: number;
  activitiesCount: number;
}

export interface SourceRevenueBreakdown {
  source: LeadSource;
  label: string;
  wonRevenueUGX: number;
  openPipelineUGX: number;
  winRatePercent: number;
  wonCount: number;
  totalCount: number;
}

export interface ProductRevenueBreakdown {
  product: ProductServiceType;
  label: string;
  wonRevenueUGX: number;
  openPipelineUGX: number;
  wonCount: number;
  totalCount: number;
}

export interface FunnelStageMetric {
  stage: PipelineStage;
  label: string;
  count: number;
  totalValueUGX: number;
  conversionRateFromPrevious: number; // percentage (0 - 100)
  dropoffRate: number; // percentage (0 - 100)
}

export interface LossReasonSummary {
  reason: StandardLossReason | string;
  label: string;
  count: number;
  lostValueUGX: number;
  percentageOfLosses: number;
}

export interface SalesIntelligenceMetrics {
  // Headline Commercial KPIs
  totalPipelineValueUGX: number;
  totalWeightedPipelineUGX: number;
  closedWonRevenueUGX: number;
  monthlyRevenueTargetUGX: number;
  monthlyTargetAttainmentPercent: number;
  winRatePercent: number;
  averageDealSizeUGX: number;
  averageSalesCycleDays: number;
  
  // Counts
  totalOpportunitiesCount: number;
  openOpportunitiesCount: number;
  wonOpportunitiesCount: number;
  lostOpportunitiesCount: number;
  
  // Urgency & Operational Alerts
  opportunitiesRequiringActionCount: number;
  overdueFollowUpsCount: number;
  dealsClosingSoonCount: number;
  hotLeadsUncontactedCount: number;
  
  // Velocity Metrics
  velocity: {
    avgDaysToFirstContact: number;
    avgDaysContactToMeeting: number;
    avgDaysMeetingToProposal: number;
    avgDaysProposalToClose: number;
  };

  // Funnel & Breakdowns
  funnel: FunnelStageMetric[];
  districtBreakdown: DistrictRevenueBreakdown[];
  repLeaderboard: RepSalesPerformance[];
  sourceBreakdown: SourceRevenueBreakdown[];
  productBreakdown: ProductRevenueBreakdown[];
  lossReasonBreakdown: LossReasonSummary[];
  temperatureAttribution: {
    hotRevenueUGX: number;
    warmRevenueUGX: number;
    coldRevenueUGX: number;
    hotWinRatePercent: number;
    warmWinRatePercent: number;
    coldWinRatePercent: number;
  };
  priorityAttribution: {
    highRevenueUGX: number;
    mediumRevenueUGX: number;
    lowRevenueUGX: number;
  };
}

// ==========================================
// 10. Phase 6: Opportunity Radar & AI Sales Manager
// ==========================================

export type RadarItemType =
  | 'HIGH_VALUE'
  | 'URGENT'
  | 'STALLING'
  | 'OVERDUE_FOLLOWUP'
  | 'HOT_LEAD'
  | 'RECENT_SIGNAL'
  | 'HIGH_CONVERSION_POTENTIAL'
  | 'RENEWAL_DUE'
  | 'PROPOSAL_AT_RISK'
  | 'NEGOTIATION_AT_RISK'
  | 'QUIET_HIGH_VALUE'
  | 'NEW_HIGH_POTENTIAL';

export type RadarPriorityLevel = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type RadarUrgency = 'IMMEDIATE' | 'TODAY' | 'THIS_WEEK' | 'MONITOR';

export interface RadarAction {
  type: 'CALL' | 'WHATSAPP' | 'MEETING' | 'FOLLOW_UP' | 'RESEARCH' | 'PROPOSAL';
  label: string;
  detail: string;
  suggestedChannel?: 'PHONE' | 'WHATSAPP' | 'MEETING' | 'EMAIL' | 'PROPOSAL';
}

export interface RadarItem {
  id: string;
  opportunityId?: string;
  leadId?: string;
  companyId?: string;
  companyName: string;
  contactName?: string;
  contactPhone?: string;
  type: RadarItemType;
  priorityScore: number; // 0 - 100 deterministic
  priorityLevel: RadarPriorityLevel;
  reason: string;
  evidence: string[];
  expectedValue: number; // in UGX
  urgency: RadarUrgency;
  ownerId: string;
  ownerName: string;
  territory: string;
  stage?: PipelineStage;
  daysInStage?: number;
  daysSinceActivity?: number;
  productService?: ProductServiceType;
  recommendedAction: RadarAction;
  trigger?: string;
}

export interface DailySalesPlanItem {
  rank: number; // 1 to 5
  radarItem: RadarItem;
  prospect: string;
  reason: string;
  expectedValue: number;
  recommendedAction: string;
  suggestedChannel: 'PHONE' | 'WHATSAPP' | 'MEETING' | 'EMAIL' | 'PROPOSAL';
  urgency: RadarUrgency;
  relatedOpportunityId?: string;
  leadId?: string;
  relevantResearchBrief?: string;
  existingFollowUpId?: string;
}

export interface DailySalesPlan {
  date: string;
  userId: string;
  userName: string;
  role: UserRole;
  topPriorities: DailySalesPlanItem[];
  overdueFollowUps: RadarItem[];
  atRiskDeals: RadarItem[];
  hotLeads: RadarItem[];
  todayStats: {
    totalExpectedValueUGX: number;
    actionsCount: number;
    urgentCount: number;
    stalledCount: number;
  };
}

export interface PipelineHealthMetrics {
  totalPipelineUGX: number;
  totalWeightedPipelineUGX: number;
  closedWonRevenueUGX: number;
  pipelineCoverageRatio: number;
  stageDistribution: {
    stage: PipelineStage;
    label: string;
    count: number;
    valueUGX: number;
    weightedUGX: number;
  }[];
  stalledOpportunitiesCount: number;
  stalledOpportunitiesValueUGX: number;
  avgDaysInStage: number;
  opportunitiesWithoutNextActionCount: number;
  opportunitiesWithOverdueFollowUpCount: number;
  highValueOpportunitiesCount: number;
  winRatePercent: number;
  avgDealSizeUGX: number;
}

export interface RevenueOutlookMetrics {
  openPipelineUGX: number;
  weightedPipelineUGX: number;
  closedWonMonthToDateUGX: number;
  expectedNearTermRevenueUGX: number;
  monthlyTargetUGX: number;
  targetAttainmentPercent: number;
  forecastedAttainmentPercent: number;
  projectedRevenueGapUGX: number;
  dealsClosingThisMonthCount: number;
}

export interface QuotaRiskMetrics {
  userId: string;
  repName: string;
  role: UserRole;
  monthlyQuotaUGX: number;
  closedWonRevenueUGX: number;
  remainingQuotaUGX: number;
  attainmentPercent: number;
  weightedPipelineUGX: number;
  pipelineCoverage: number; // weightedPipeline / remainingQuota
  expectedGapUGX: number; // remainingQuota - weightedPipeline
  opportunitiesNeeded: number;
  riskLevel: 'ON_TRACK' | 'MODERATE_RISK' | 'HIGH_RISK' | 'CRITICAL_RISK';
}

export interface TerritoryRadarMetric {
  district: string;
  region: string;
  pipelineUGX: number;
  weightedPipelineUGX: number;
  wonRevenueUGX: number;
  activeOpportunitiesCount: number;
  stalledOpportunitiesCount: number;
  overdueFollowUpsCount: number;
  winRatePercent: number;
  attentionScore: number; // 0-100 deterministic
  attentionLevel: 'NORMAL' | 'ATTENTION_NEEDED' | 'CRITICAL';
}

export interface ProductRadarMetric {
  product: ProductServiceType;
  label: string;
  pipelineUGX: number;
  wonRevenueUGX: number;
  winRatePercent: number;
  avgDealValueUGX: number;
  activeOpportunitiesCount: number;
  stalledOpportunitiesCount: number;
}

export interface SalesActivityEffectivenessMetric {
  channel: 'CALL' | 'WHATSAPP' | 'MEETING' | 'PROPOSAL' | 'FOLLOW_UP';
  label: string;
  totalActivities: number;
  connectedOrRepliedCount: number;
  responseRatePercent: number;
  meetingConversionCount: number;
  meetingConversionPercent: number;
  proposalConversionCount: number;
  proposalConversionPercent: number;
  wonConversionCount: number;
  wonConversionPercent: number;
  associatedWonRevenueUGX: number;
  noteOnCausation: string;
}

export interface AISalesManagerBrief {
  id: string;
  generatedAt: string;
  summary: string;
  priorities: {
    title: string;
    rationale: string;
    targetAccount: string;
    expectedValueUGX?: number;
    suggestedAction: string;
  }[];
  risks: {
    title: string;
    severity: 'HIGH' | 'MEDIUM' | 'LOW';
    accountOrTerritory: string;
    evidence: string;
    mitigationAdvice: string;
  }[];
  opportunities: {
    title: string;
    potentialUGX: number;
    targetAccount: string;
    keyTrigger: string;
    strategy: string;
  }[];
  territoryInsights: {
    territory: string;
    status: string;
    observation: string;
    recommendation: string;
  }[];
  activityInsights: {
    observation: string;
    metricContext: string;
    recommendation: string;
  }[];
  recommendations: {
    category: 'COACHING' | 'PIPELINE_HYGIENE' | 'CLOSING_PUSH' | 'TERRITORY_FOCUS';
    action: string;
    impact: string;
    owner: string;
  }[];
  uncertainties: string[];
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  isAdvisory: true;
}

// =========================================================================
// 12. Phase 7: Sales Performance Intelligence & Optimization Domain Models
// =========================================================================

export type DateRangePeriod = 
  | 'THIS_MONTH' 
  | 'LAST_MONTH' 
  | 'LAST_90_DAYS' 
  | 'LAST_6_MONTHS' 
  | 'YEAR_TO_DATE' 
  | 'ALL_TIME' 
  | 'CUSTOM';

export interface DateRangeFilter {
  period: DateRangePeriod;
  startDate?: string;
  endDate?: string;
}

export type DataSufficiencyStatus = 'SUFFICIENT' | 'INSUFFICIENT_DATA' | 'DIRECTIONAL_ONLY';

export type PerformanceInsightType = 'FACT' | 'OBSERVATION' | 'INFERENCE' | 'RECOMMENDATION';

export interface FunnelStagePerformance {
  stage: PipelineStage;
  label: string;
  order: number;
  countEntered: number;
  countProgressed: number;
  countDropped: number;
  conversionRatePercent: number;
  avgDaysInStage: number;
  medianDaysInStage: number;
  stageVelocity: number; // Avg days to progress or convert
  dropoffRatePercent: number;
  sampleSize: number;
  sufficiency: DataSufficiencyStatus;
}

export interface WinLossPerformance {
  totalClosedDeals: number;
  wonDealsCount: number;
  lostDealsCount: number;
  overallWinRatePercent: number;
  totalWonRevenueUGX: number;
  totalLostPipelineUGX: number;
  avgWonDealSizeUGX: number;
  avgLostDealSizeUGX: number;
  avgWonCycleDays: number;
  avgLostCycleDays: number;
  winFactors: {
    factor: string;
    wonCorrelationRate: number;
    lostCorrelationRate: number;
    sampleSize: number;
    note: string;
  }[];
  lossReasons: {
    key: string;
    label: string;
    count: number;
    percentage: number;
    totalLostUGX: number;
    avgDealSizeUGX: number;
    topTerritory?: string;
    topProduct?: string;
  }[];
  sampleSize: number;
  sufficiency: DataSufficiencyStatus;
}

export interface LeadScoreEffectivenessMetric {
  scoreRange: '0-40' | '41-60' | '61-75' | '76-100';
  label: string;
  leadCount: number;
  opportunitiesCount: number;
  wonCount: number;
  lostCount: number;
  observedWinRatePercent: number;
  totalWonRevenueUGX: number;
  avgDealValueUGX: number;
  conversionRatePercent: number; // Leads converted to Won Deals
  sampleSize: number;
  sufficiency: DataSufficiencyStatus;
}

export interface ScoringCalibrationReport {
  ranges: LeadScoreEffectivenessMetric[];
  totalEvaluatedLeads: number;
  totalEvaluatedWonDeals: number;
  calibrationObservation: string;
  isMonotonic: boolean;
  limitations: string[];
  optimizationOpportunities: string[];
}

export interface RadarPerformanceMetric {
  priorityLevel: 'HIGH' | 'MEDIUM' | 'LOW';
  totalDealsRanked: number;
  wonDealsCount: number;
  lostDealsCount: number;
  winRatePercent: number;
  totalWonRevenueUGX: number;
  avgDealSizeUGX: number;
  avgTimeToCloseDays: number;
  sampleSize: number;
  sufficiency: DataSufficiencyStatus;
}

export interface RadarSignalPerformance {
  signalType: 'TOP_5_RECOMMENDATION' | 'HIGH_VALUE_QUIET' | 'STALLED_PROPOSAL' | 'STALLED_NEGOTIATION' | 'OVERDUE_FOLLOWUP' | 'RENEWAL_ALERT';
  label: string;
  totalTriggeredCount: number;
  eventualWonCount: number;
  eventualLostCount: number;
  winRatePercent: number;
  evidentialSupport: 'STRONG_HISTORICAL_SUPPORT' | 'MODERATE_SUPPORT' | 'NOISY' | 'INSUFFICIENT_EVIDENCE';
  sampleSize: number;
  notes: string;
}

export interface ActivityEffectivenessDetail {
  activityType: ActivityType | 'ALL';
  label: string;
  totalActivitiesCount: number;
  associatedOppsCount: number;
  associatedMeetingsCount: number;
  associatedProposalsCount: number;
  associatedWinsCount: number;
  associatedRevenueUGX: number;
  avgDealSizeUGX: number;
  observedConversionRatePercent: number;
  correlationStatement: string;
  sampleSize: number;
  sufficiency: DataSufficiencyStatus;
}

export interface ProductPerformanceDetail {
  product: ProductServiceType;
  label: string;
  opportunitiesCount: number;
  pipelineValueUGX: number;
  wonCount: number;
  lostCount: number;
  winRatePercent: number;
  revenueUGX: number;
  avgDealSizeUGX: number;
  avgSalesCycleDays: number;
  productCategory: 'TOP_PRODUCT' | 'EMERGING_PRODUCT' | 'HIGH_VALUE_PRODUCT' | 'LOW_CONVERSION_PRODUCT' | 'CORE_STANDARD';
  territoryDistribution: {
    district: string;
    wonRevenueUGX: number;
    count: number;
  }[];
  sampleSize: number;
  sufficiency: DataSufficiencyStatus;
}

export interface TerritoryPerformanceDetail {
  district: string;
  region: string;
  leadsCount: number;
  qualifiedLeadsCount: number;
  opportunitiesCount: number;
  pipelineValueUGX: number;
  weightedPipelineUGX: number;
  wonCount: number;
  lostCount: number;
  revenueUGX: number;
  winRatePercent: number;
  avgDealSizeUGX: number;
  avgSalesCycleDays: number;
  overdueFollowUpsCount: number;
  stalledOpportunitiesCount: number;
  sampleSize: number;
  sufficiency: DataSufficiencyStatus;
}

export interface SalespersonPerformanceDetail {
  userId: string;
  name: string;
  role: UserRole;
  quotaUGX: number;
  closedRevenueUGX: number;
  quotaAttainmentPercent: number;
  pipelineValueUGX: number;
  weightedPipelineUGX: number;
  wonCount: number;
  lostCount: number;
  winRatePercent: number;
  avgDealSizeUGX: number;
  avgSalesCycleDays: number;
  activityCount: number;
  meetingsCount: number;
  proposalsCount: number;
  followUpsCompletedCount: number;
  followUpsOverdueCount: number;
  stalledDealsCount: number;
  territoriesCovered: string[];
  dealMixTopProducts: string[];
  sampleSize: number;
  sufficiency: DataSufficiencyStatus;
}

export interface SalesCycleBottleneckMetric {
  fromStage: PipelineStage;
  toStage: PipelineStage;
  label: string;
  avgDurationDays: number;
  medianDurationDays: number;
  sampleSize: number;
  isBottleneck: boolean;
  bottleneckSeverity: 'CRITICAL' | 'MODERATE' | 'NORMAL';
  observation: string;
}

export interface FollowUpEffectivenessMetric {
  totalFollowUpsScheduled: number;
  completedCount: number;
  overdueCount: number;
  completionRatePercent: number;
  avgFollowUpsPerOpportunity: number;
  wonWithFollowUpCount: number;
  wonWithoutFollowUpCount: number;
  highValueDealsWithNoNextAction: {
    id: string;
    title: string;
    companyName: string;
    amountUGX: number;
    stage: PipelineStage;
  }[];
  opportunitiesWithLongResponseGaps: {
    id: string;
    title: string;
    companyName: string;
    daysSilent: number;
    amountUGX: number;
  }[];
  repeatedlyOverdueCount: number;
  sampleSize: number;
  sufficiency: DataSufficiencyStatus;
}

export interface DeterministicManagementObservation {
  id: string;
  type: PerformanceInsightType; // FACT | OBSERVATION | INFERENCE | RECOMMENDATION
  title: string;
  metric: string;
  value: string | number;
  comparison?: string;
  sampleSize: number;
  period: string;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  limitation: string;
  actionableNextStep?: string;
}

export interface SalesExperiment {
  id: string;
  title: string;
  hypothesis: string;
  baseline: string;
  metric: string;
  target: string;
  durationDays: number;
  ownerRole: UserRole;
  status: 'PROPOSED' | 'APPROVED' | 'IN_PROGRESS' | 'COMPLETED' | 'REJECTED';
  rationale: string;
  risks: string;
  isReversible: boolean;
}

export interface AIOptimizationBrief {
  id: string;
  generatedAt: string;
  period: string;
  executiveSummary: string;
  observedPatterns: {
    title: string;
    evidence: string;
    sampleSize: number;
    period: string;
    confidence: 'HIGH' | 'MEDIUM' | 'LOW';
    limitation: string;
  }[];
  performanceRisks: {
    title: string;
    severity: 'HIGH' | 'MEDIUM' | 'LOW';
    evidence: string;
    potentialImpact: string;
    mitigation: string;
  }[];
  optimizationOpportunities: {
    title: string;
    area: string;
    rationale: string;
    expectedLift: string;
    prerequisite: string;
  }[];
  hypotheses: {
    statement: string;
    dataPoints: string[];
    testMethod: string;
  }[];
  recommendedExperiments: SalesExperiment[];
  uncertainties: string[];
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  isAdvisory: true;
}

export interface CompletePerformanceSummary {
  period: DateRangePeriod;
  dateRange: { startDate: string; endDate: string };
  headline: {
    totalRevenueUGX: number;
    stationQuotaUGX: number;
    quotaAttainmentPercent: number;
    activePipelineUGX: number;
    weightedPipelineUGX: number;
    closedDealsCount: number;
    wonDealsCount: number;
    winRatePercent: number;
    avgWonDealSizeUGX: number;
    avgSalesCycleDays: number;
  };
  funnel: FunnelStagePerformance[];
  winLoss: WinLossPerformance;
  scoringCalibration: ScoringCalibrationReport;
  radarPerformance: {
    priorityBuckets: RadarPerformanceMetric[];
    signalPerformance: RadarSignalPerformance[];
  };
  activityEffectiveness: ActivityEffectivenessDetail[];
  productPerformance: ProductPerformanceDetail[];
  territoryPerformance: TerritoryPerformanceDetail[];
  salespersonPerformance: SalespersonPerformanceDetail[];
  salesCycleBottlenecks: SalesCycleBottleneckMetric[];
  followUpEffectiveness: FollowUpEffectivenessMetric;
  managementObservations: DeterministicManagementObservation[];
  financialReconciliation: {
    totalClosedWonRevenueUGX: number;
    sumRepRevenueUGX: number;
    sumTerritoryRevenueUGX: number;
    sumProductRevenueUGX: number;
    discrepancyUGX: number;
    isBalanced: boolean;
  };
}

// =========================================================================
// Phase 8: Controlled Sales Optimization & Experimentation Models
// =========================================================================

export type ExperimentType =
  | 'RESPONSE_TIME'
  | 'FOLLOW_UP_TIMING'
  | 'OUTREACH_CHANNEL'
  | 'PITCH_VARIANT'
  | 'PITCH_MESSAGING'
  | 'PRICING_STRUCTURE'
  | 'DISCOUNT_THRESHOLD'
  | 'SALES_CADENCE'
  | 'PRODUCT_RECOMMENDATION'
  | 'PROPOSAL_TIMING'
  | 'MEETING_STRATEGY'
  | 'TERRITORY_STRATEGY'
  | 'PRIORITIZATION_STRATEGY';

export type ExperimentStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'ACTIVE'
  | 'PAUSED'
  | 'COMPLETED'
  | 'CANCELLED';

export type ExperimentDecision =
  | 'ADOPT'
  | 'REJECT'
  | 'CONTINUE'
  | 'INCONCLUSIVE';

export type PrimaryMetricType =
  | 'LEAD_TO_QUALIFIED_CONVERSION'
  | 'CONTACT_TO_MEETING_CONVERSION'
  | 'MEETING_TO_PROPOSAL_CONVERSION'
  | 'PROPOSAL_TO_WON_CONVERSION'
  | 'OVERALL_WIN_RATE'
  | 'AVG_DEAL_SIZE_UGX'
  | 'REVENUE_PER_QUALIFIED_LEAD'
  | 'TIME_TO_FIRST_CONTACT_HOURS'
  | 'SALES_CYCLE_DURATION_DAYS'
  | 'STAGE_VELOCITY_DAYS'
  | 'FOLLOW_UP_COMPLETION_RATE';

export interface ExperimentAuditLogEntry {
  id: string;
  experimentId: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action:
    | 'CREATE'
    | 'UPDATE'
    | 'SUBMIT_FOR_APPROVAL'
    | 'APPROVE'
    | 'ACTIVATE'
    | 'PAUSE'
    | 'RESUME'
    | 'CANCEL'
    | 'COMPLETE'
    | 'RECORD_DECISION';
  previousState: string;
  newState: string;
  rationale: string;
  timestamp: string;
}

export interface ExperimentAssignment {
  id: string;
  experimentId: string;
  companyId: string;
  entityType: 'OPPORTUNITY' | 'LEAD';
  entityId: string;
  group: 'CONTROL' | 'TREATMENT';
  assignedAt: string;
  assignmentMethod: 'DETERMINISTIC_HASH' | 'MATCHED_COHORT' | 'TERRITORY_SPLIT' | 'TIME_WINDOW';
  metadata?: Record<string, any>;
}

export interface Experiment {
  id: string;
  companyId: string;
  name: string;
  description: string;
  hypothesis: string;
  objective: string;
  experimentType: ExperimentType;
  status: ExperimentStatus;
  ownerId: string;
  ownerName: string;
  ownerRole: UserRole;
  startDate: string | null;
  endDate: string | null;
  populationDefinition: string;
  treatmentDefinition: string;
  controlDefinition: string;
  primaryMetric: PrimaryMetricType;
  primaryMetricLabel: string;
  primaryMetricNumerator: string;
  primaryMetricDenominator: string;
  secondaryMetrics: string[];
  baselineValue: number;
  baselinePeriod: string;
  baselineSampleSize: number;
  targetValue: number;
  expectedDirection: 'INCREASE' | 'DECREASE';
  minimumSampleSize: number;
  confidenceRequirement: 'DIRECTIONAL' | 'STATISTICALLY_SUFFICIENT';
  targetTerritories?: string[];
  targetProducts?: string[];
  createdAt: string;
  updatedAt: string;
  approvedAt: string | null;
  approvedByUserId: string | null;
  approvedByUserName: string | null;
  completedAt: string | null;
  completedByUserId: string | null;
  completedByUserName: string | null;
  decision: ExperimentDecision | null;
  decisionRationale: string | null;
  decisionRecordedAt: string | null;
  decisionRecordedByUserId: string | null;
  auditTrail: ExperimentAuditLogEntry[];
}

export interface ExperimentCohortMetrics {
  sampleSize: number;
  successes: number;
  conversionRatePercent: number;
  totalRevenueUGX: number;
  avgDealSizeUGX: number;
  avgCycleDays: number;
}

export interface ExperimentResultSummary {
  experimentId: string;
  experimentName: string;
  status: ExperimentStatus;
  primaryMetric: PrimaryMetricType;
  primaryMetricLabel: string;
  baseline: {
    value: number;
    period: string;
    sampleSize: number;
  };
  control: ExperimentCohortMetrics;
  treatment: ExperimentCohortMetrics;
  comparison: {
    absoluteDifference: number;
    relativeDifferencePercent: number;
    revenueDifferenceUGX: number;
    cycleDurationDifferenceDays: number;
  };
  statisticalClassification: DataSufficiencyStatus; // INSUFFICIENT_DATA | DIRECTIONAL_ONLY | SUFFICIENT
  deterministicRecommendation: ExperimentDecision;
  recommendationRationale: string;
  isStatisticallyConclusive: boolean;
  calculatedAt: string;
  financialIntegrity: {
    controlRevenueUGX: number;
    treatmentRevenueUGX: number;
    totalExperimentRevenueUGX: number;
    totalReconciledRevenueUGX: number;
    discrepancyUGX: number;
    isStrictlyReconciled: boolean;
    isAttributionValid: boolean;
    noDoubleCounting: boolean;
    noDoubleCountingConfirmed: boolean;
  };
  learningHighlights: string[];
}

// ============================================================================
// PHASE 9: SALES KNOWLEDGE & INSTITUTIONAL INTELLIGENCE TYPES
// ============================================================================

export type KnowledgeType =
  | 'SALES_PLAYBOOK'
  | 'SUCCESSFUL_PITCH'
  | 'OBJECTION_RESPONSE'
  | 'PRODUCT_INSIGHT'
  | 'TERRITORY_INSIGHT'
  | 'CUSTOMER_INSIGHT'
  | 'WIN_PATTERN'
  | 'LOSS_PATTERN'
  | 'EXPERIMENT_LEARNING'
  | 'RESEARCH_INSIGHT'
  | 'PROCESS_GUIDANCE'
  | 'FAQ';

export type EpistemicClassification =
  | 'FACT'           // Empirical data, verified transaction, confirmed historical action
  | 'OBSERVATION'    // Aggregated empirical pattern without claiming definitive causality
  | 'INFERENCE'      // Deductive/inductive hypothesis derived from observed patterns
  | 'RECOMMENDATION';// Actionable guidance for future sales execution

export type KnowledgeSourceType =
  | 'CRM'
  | 'ACTIVITY'
  | 'OPPORTUNITY'
  | 'RESEARCH'
  | 'EXPERIMENT'
  | 'ANALYTICS'
  | 'MANUAL'
  | 'AI';

export type KnowledgeStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'ACTIVE'
  | 'STALE'
  | 'ARCHIVED';

export type ObjectionFrequencyTier =
  | 'COMMON'
  | 'EMERGING'
  | 'RARE'
  | 'HIGH_RISK';

export type KnowledgeValidationStatus =
  | 'CONFIRMED'
  | 'NEEDS_REVIEW'
  | 'OUTDATED'
  | 'REJECTED';

export interface KnowledgeEvidence {
  sampleSize: number;
  timeframe: string;
  dataPoints: string[];
  limitations: string | null;
  quantitativeMetrics?: Record<string, any> | null;
  relatedIds?: string[];
}

export interface PitchDetails {
  businessType: string;
  territory: string;
  product: string;
  customerNeed: string;
  openingHook: string;
  coreValueProposition: string;
  proofPoint: string;
  primaryObjection: string;
  recommendedResponse: string;
  callToAction: string;
  observedOutcome: string;
  winRatePercent?: number | null;
  avgDealSizeUGX?: number | null;
}

export interface ObjectionDetails {
  objectionCategory: string;
  frequencyTier: ObjectionFrequencyTier;
  frequencyCount: number;
  objectionQuote: string;
  rootCause: string;
  recommendedResponses: string[];
  avoidResponses: string[];
  associatedProducts: string[];
  associatedTerritories: string[];
  associatedStages: string[];
  resolutionRatePercent?: number | null;
}

export interface KnowledgeFeedbackSummary {
  helpfulCount: number;
  notHelpfulCount: number;
  outdatedCount: number;
  incorrectCount: number;
}

export interface KnowledgeItem {
  id: string;
  companyId: string;
  title: string;
  summary: string;
  content: string;
  knowledgeType: KnowledgeType;
  epistemicClassification: EpistemicClassification;
  sourceType: KnowledgeSourceType;
  sourceId: string | null;
  sourceProvenance: string | null;
  evidence: KnowledgeEvidence;
  confidence: number; // 0-100
  qualityScore: number; // 0-100 deterministic quality score
  status: KnowledgeStatus;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  approvedByUserId: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  validatedAt: string | null;
  validatedByUserId: string | null;
  validatedByName: string | null;
  validationReason: string | null;
  validationStatus: KnowledgeValidationStatus | null;
  createdAt: string;
  updatedAt: string;
  expiresAt: string | null;
  ttlDays: number | null;
  isStale: boolean;
  daysUntilStale: number | null;
  version: number;
  isAIGenerated: boolean;
  isAIGrounded: boolean;
  possibleDuplicateOfId: string | null;
  tags: string[];
  relatedProducts: string[];
  relatedTerritories: string[];
  relatedBusinessTypes: string[];
  relatedCompanyId: string | null;
  relatedLeadId: string | null;
  relatedOpportunityId: string | null;
  relatedExperimentId: string | null;
  pitchDetails: PitchDetails | null;
  objectionDetails: ObjectionDetails | null;
  feedbackSummary: KnowledgeFeedbackSummary;
}

export interface KnowledgeVersion {
  id: string;
  knowledgeItemId: string;
  version: number;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  title: string;
  summary: string;
  content: string;
  changeSummary: string;
  createdAt: string;
}

export interface KnowledgeFeedback {
  id: string;
  knowledgeItemId: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  type: 'HELPFUL' | 'NOT_HELPFUL' | 'OUTDATED' | 'INCORRECT';
  comment: string | null;
  createdAt: string;
}

export interface KnowledgeSearchParams {
  search?: string;
  knowledgeType?: KnowledgeType | 'ALL';
  epistemicClassification?: EpistemicClassification | 'ALL';
  sourceType?: KnowledgeSourceType | 'ALL';
  product?: string;
  territory?: string;
  businessType?: string;
  status?: KnowledgeStatus | 'ALL';
  minConfidence?: number;
  minQualityScore?: number;
  isStale?: boolean;
  relatedCompanyId?: string;
  relatedLeadId?: string;
  page?: number;
  limit?: number;
  sortBy?: 'relevance' | 'confidence' | 'qualityScore' | 'createdAt' | 'updatedAt' | 'validatedAt';
  sortOrder?: 'asc' | 'desc';
  companyId?: string;
}

export interface KnowledgeGapReport {
  id: string;
  gapType: 'PRODUCT' | 'TERRITORY' | 'OBJECTION' | 'BUSINESS_TYPE';
  targetEntity: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  description: string;
  currentEvidenceCount: number;
  recommendedAction: string;
}

export interface AIKnowledgeAssistantRequest {
  query: string;
  contextTerritory?: string | null;
  contextProduct?: string | null;
  contextBusinessType?: string | null;
  contextCompanyId?: string | null;
  contextLeadId?: string | null;
}

export interface AIKnowledgeAssistantSource {
  knowledgeId: string;
  title: string;
  knowledgeType: KnowledgeType;
  epistemicClassification: EpistemicClassification;
  sourceType: string;
  sourceId: string | null;
  confidence: number;
  provenance: string | null;
}

export interface AIKnowledgeAssistantResponse {
  answer: string;
  evidence: string[];
  sources: AIKnowledgeAssistantSource[];
  confidenceScore: number;
  limitations: string;
  isGrounded: boolean;
  insufficientEvidence: boolean;
  suggestedActions: string[];
  relatedGaps: string[];
}

export interface InstitutionalKnowledgeStats {
  totalItems: number;
  activeCount: number;
  pendingReviewCount: number;
  draftCount: number;
  staleCount: number;
  archivedCount: number;
  avgQualityScore: number;
  byEpistemicClassification: Record<EpistemicClassification, number>;
  byKnowledgeType: Record<KnowledgeType, number>;
  topTerritories: Array<{ name: string; count: number }>;
  topProducts: Array<{ name: string; count: number }>;
  gapCount: number;
}

// ============================================================================
// PHASE 10: REVENUE FORECASTING & EXECUTIVE DECISION INTELLIGENCE TYPES
// ============================================================================

export type ForecastPeriodType = 'THIS_MONTH' | 'NEXT_MONTH' | 'THIS_QUARTER' | 'YEAR_TO_DATE' | 'CUSTOM';

export type ForecastCategory = 'COMMITTED' | 'LIKELY' | 'UPSIDE' | 'AT_RISK' | 'EXCLUDED';

export type ForecastRiskType = 
  | 'STALLED_DEAL'
  | 'OVERDUE_FOLLOW_UP'
  | 'LOW_ACTIVITY'
  | 'STAGE_OVERDUE'
  | 'HIGH_VALUE_AT_RISK'
  | 'PROPOSAL_SLIP'
  | 'NEGOTIATION_SLIP'
  | 'RENEWAL_RISK'
  | 'QUOTA_SHORTFALL'
  | 'LOW_PIPELINE_COVERAGE';

export type ForecastRiskSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export type ScenarioType = 'BASE_CASE' | 'UPSIDE' | 'DOWNSIDE' | 'STRESS_TEST' | 'CUSTOM';

export interface ForecastRiskItem {
  id: string;
  type: ForecastRiskType;
  severity: ForecastRiskSeverity;
  opportunityId?: string;
  opportunityTitle?: string;
  assignedSalesperson?: string;
  territory?: string;
  product?: string;
  dealValueUGX: number;
  financialExposureUGX: number;
  evidence: string[];
  recommendedAction: string;
  detectedAt: string;
}

export interface OpportunityForecastContribution {
  opportunityId: string;
  title: string;
  companyName: string;
  assignedUserId?: string | null;
  assignedSalesperson: string;
  district: string;
  productService: ProductServiceType;
  stage: PipelineStage;
  amountUGX: number;
  baseProbability: number;
  effectiveProbability: number;
  weightedValueUGX: number;
  forecastCategory: ForecastCategory;
  expectedCloseDate: string | null;
  daysInStage: number;
  opportunityAgeDays: number;
  isStalled: boolean;
  hasOverdueFollowUp: boolean;
  radarPriority: string;
  riskCount: number;
  risks: ForecastRiskType[];
  calculationExplanation: string;
}

export interface RepForecastBreakdown {
  repId: string;
  repName: string;
  monthlyQuotaUGX: number;
  closedWonRevenueUGX: number;
  openPipelineUGX: number;
  weightedPipelineUGX: number;
  committedForecastUGX: number;
  likelyForecastUGX: number;
  upsideForecastUGX: number;
  atRiskRevenueUGX: number;
  projectedRevenueUGX: number;
  projectedAttainmentPercentage: number;
  projectedQuotaGapUGX: number;
  requiredAdditionalRevenueUGX: number;
  pipelineCoverageRatio: number;
  gapCoverageRatio: number;
  dealCount: number;
  atRiskDealCount: number;
  isOnTrajectory: boolean;
}

export interface TerritoryForecastBreakdown {
  territory: string;
  quotaUGX: number;
  closedWonRevenueUGX: number;
  openPipelineUGX: number;
  weightedPipelineUGX: number;
  projectedRevenueUGX: number;
  projectedAttainmentPercentage: number;
  forecastGapUGX: number;
  atRiskRevenueUGX: number;
  dealCount: number;
}

export interface ProductForecastBreakdown {
  product: ProductServiceType | string;
  productLabel: string;
  quotaUGX: number;
  closedWonRevenueUGX: number;
  openPipelineUGX: number;
  weightedPipelineUGX: number;
  projectedRevenueUGX: number;
  projectedAttainmentPercentage: number;
  forecastGapUGX: number;
  atRiskRevenueUGX: number;
  dealCount: number;
}

export interface DeterministicForecastSummary {
  period: ForecastPeriodType;
  periodLabel: string;
  startDate: string;
  endDate: string;
  companyId: string;
  
  // High-Level Financial Metrics (all integer UGX)
  stationQuotaUGX: number;
  closedWonRevenueUGX: number;
  rawOpenPipelineUGX: number;
  weightedPipelineUGX: number;
  committedForecastUGX: number;
  likelyForecastUGX: number;
  upsideForecastUGX: number;
  atRiskPipelineUGX: number;
  projectedRevenueUGX: number;
  
  // Attainment & Gap Analysis
  projectedAttainmentPercentage: number;
  forecastGapUGX: number;
  pipelineCoverageRatio: number;
  gapCoverageRatio: number;
  
  // Deal counts
  totalOpenDeals: number;
  committedDealsCount: number;
  likelyDealsCount: number;
  upsideDealsCount: number;
  atRiskDealsCount: number;
  closedWonDealsCount: number;
  
  // Waterfall steps
  waterfallSteps: Array<{
    step: string;
    valueUGX: number;
    cumulativeUGX: number;
    type: 'QUOTA' | 'CLOSED' | 'WEIGHTED_PIPELINE' | 'RISK_DEDUCTION' | 'PROJECTED';
  }>;
  
  explainability: {
    baseMethodology: string;
    closedWonRule: string;
    probabilityWeightsRule: string;
    atRiskDeductionsSummary: string;
    reconciliationCheck: boolean;
  };
}

export interface ForecastSimulationInput {
  scenarioType?: ScenarioType;
  probabilityModifierPercent?: number;
  excludeDealIds?: string[];
  forceWonDealIds?: string[];
  customProbabilityOverrides?: Record<string, number>;
  simulatedDelayDealIds?: string[];
}

export interface ForecastSimulationResult {
  scenarioType: ScenarioType;
  originalForecastUGX: number;
  simulatedForecastUGX: number;
  deltaUGX: number;
  originalAttainmentPercentage: number;
  simulatedAttainmentPercentage: number;
  attainmentDeltaPercentage: number;
  originalGapUGX: number;
  simulatedGapUGX: number;
  gapDeltaUGX: number;
  affectedReps: Array<{ repName: string; originalUGX: number; simulatedUGX: number; deltaUGX: number }>;
  affectedTerritories: Array<{ territory: string; originalUGX: number; simulatedUGX: number; deltaUGX: number }>;
  affectedProducts: Array<{ product: string; originalUGX: number; simulatedUGX: number; deltaUGX: number }>;
  simulationNotes: string[];
  isEphemeral: true;
}

export interface ForecastSnapshot {
  id: string;
  companyId: string;
  snapshotDate: string;
  forecastPeriod: ForecastPeriodType;
  periodStartDate: string;
  periodEndDate: string;
  totalPipelineUGX: number;
  weightedForecastUGX: number;
  committedForecastUGX: number;
  upsideForecastUGX: number;
  atRiskAmountUGX: number;
  closedRevenueUGX: number;
  quotaUGX: number;
  projectedAttainmentPercentage: number;
  forecastGapUGX: number;
  dealCount: number;
  createdByUserId?: string;
  createdByName?: string;
  notes?: string;
  createdAt: string;
}

export interface ForecastAccuracyMetrics {
  sampleSize: number;
  isSufficientData: boolean;
  averageVarianceUGX: number;
  averageAccuracyPercentage: number;
  overForecastCount: number;
  underForecastCount: number;
  forecastBias: 'OVER_ESTIMATING' | 'UNDER_ESTIMATING' | 'BALANCED' | 'INSUFFICIENT_DATA';
  categoryAccuracy: {
    committedAccuracyPercentage: number;
    likelyAccuracyPercentage: number;
    upsideAccuracyPercentage: number;
  };
  historicalComparisons: Array<{
    snapshotId: string;
    snapshotDate: string;
    period: string;
    predictedUGX: number;
    actualClosedUGX: number;
    varianceUGX: number;
    accuracyPercentage: number;
  }>;
}

export interface AIExecutiveForecastBrief {
  forecastHeadline: string;
  executiveSummary: string;
  quotaRisk: {
    status: 'ON_TRACK' | 'AT_RISK' | 'CRITICAL_SHORTFALL';
    projectedShortfallUGX: number;
    probabilityOfAttainment: number;
    keyDriver: string;
  };
  majorRevenueDrivers: Array<{
    title: string;
    contributionUGX: number;
    epistemicClassification: EpistemicClassification;
    reason: string;
  }>;
  majorRevenueRisks: Array<{
    title: string;
    exposureUGX: number;
    severity: ForecastRiskSeverity;
    epistemicClassification: EpistemicClassification;
    impact: string;
    recommendedMitigation: string;
  }>;
  territoryInsights: Array<{
    territory: string;
    observation: string;
    action: string;
  }>;
  productInsights: Array<{
    product: string;
    observation: string;
    action: string;
  }>;
  representativeInsights: Array<{
    repName: string;
    status: 'LEADER' | 'ON_TRACK' | 'NEEDS_COACHING' | 'AT_RISK';
    observation: string;
    recommendation: string;
  }>;
  recommendedInterventions: Array<{
    priority: 'URGENT' | 'HIGH' | 'MEDIUM';
    target: string;
    action: string;
    expectedRevenueImpactUGX: number;
    epistemicClassification: EpistemicClassification;
  }>;
  scenarioObservations: {
    downsideRiskUGX: number;
    upsidePotentialUGX: number;
    stressTestAssessment: string;
  };
  confidence: number;
  isAdvisory: true;
  isGrounded: boolean;
  insufficientEvidence: boolean;
  evidenceReferences: string[];
  uncertainties: string[];
}

// =========================================================
// 12. Phase 11 Revenue Operations Automation & Intelligent Follow-Up
// =========================================================

export type FollowUpLifecycleStatus = 
  | 'SCHEDULED' 
  | 'DUE' 
  | 'IN_PROGRESS' 
  | 'COMPLETED' 
  | 'SKIPPED' 
  | 'CANCELLED' 
  | 'EXPIRED' 
  | 'ESCALATED';

export type RevenueNextActionType = 
  | 'CALL' 
  | 'WHATSAPP' 
  | 'EMAIL' 
  | 'MEETING' 
  | 'SEND_PROPOSAL' 
  | 'FOLLOW_UP' 
  | 'SITE_VISIT' 
  | 'RENEWAL_CONTACT' 
  | 'MANAGER_ESCALATION';

export type ActionUrgencyLevel = 'URGENT' | 'HIGH' | 'MEDIUM' | 'LOW';

export type AutomationSafetyClassification = 
  | 'RECOMMENDATION' 
  | 'APPROVAL_REQUIRED' 
  | 'SAFE_AUTOMATION' 
  | 'EXECUTED' 
  | 'FAILED' 
  | 'CANCELLED' 
  | 'EXPIRED' 
  | 'NOT_CONFIRMED';

export interface FollowUpPriorityBreakdown {
  stagePoints: number;
  temperaturePoints: number;
  salesPriorityPoints: number;
  dealValuePoints: number;
  forecastCategoryPoints: number;
  overduePoints: number;
  inactivityPoints: number;
  renewalPoints: number;
  previousOutcomePenaltyOrBonus: number;
  totalScore: number;
  calculationRationale: string[];
}

export interface IntelligentFollowUp {
  id: string;
  companyId: string;
  leadId: string;
  opportunityId?: string | null;
  companyName: string;
  contactName?: string;
  contactPhone?: string;
  title: string;
  actionType: RevenueNextActionType;
  dueAt: string;
  scheduledAt: string;
  status: FollowUpLifecycleStatus;
  priority: 'URGENT' | 'HIGH' | 'NORMAL' | 'LOW';
  priorityScore: number;
  priorityBreakdown: FollowUpPriorityBreakdown;
  assignedUserId: string;
  assignedUserName: string;
  completedAt?: string | null;
  completedByUserId?: string | null;
  completedOutcome?: string | null;
  executionNotes?: string | null;
  isEscalated: boolean;
  escalatedAt?: string | null;
  escalationReason?: string | null;
  requiresApproval: boolean;
  approvalStatus?: 'NOT_REQUIRED' | 'PENDING' | 'APPROVED' | 'REJECTED';
  metadata?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface SmartNextAction {
  leadId?: string;
  opportunityId?: string;
  companyName: string;
  contactName?: string;
  recommendedAction: RevenueNextActionType;
  urgency: ActionUrgencyLevel;
  rationale: string;
  recommendedChannel: 'CALL' | 'WHATSAPP' | 'EMAIL' | 'MEETING' | 'SITE_VISIT';
  suggestedExecutionWindow: string;
  expectedCommercialObjective: string;
  classification: AutomationSafetyClassification;
  estimatedDealValueUGX: number;
  assignedUserId: string;
  assignedUserName: string;
  epistemicClassification: EpistemicClassification;
  isAdvisory: true;
  safetyCheckPassed: boolean;
}

export interface MultichannelDraftPayload {
  leadId: string;
  opportunityId?: string | null;
  companyName: string;
  contactName: string;
  language: 'English' | 'Runyankore' | 'Rukiga';
  whatsappDraft: string;
  emailSubject: string;
  emailBody: string;
  callOpening: string;
  callTalkingPoints: string[];
  callClosing: string;
  meetingAgenda: string[];
  followUpSummary: string;
  proposalFollowUp: string;
  renewalMessage: string;
  provenance: {
    generatedAt: string;
    model: string;
    promptVersion: string;
    isAdvisory: true;
    epistemicClassification: EpistemicClassification;
    isGrounded: boolean;
  };
  deepLinks: {
    whatsappUrl?: string;
    mailtoUrl?: string;
  };
}

export interface AutomationExecution {
  id: string;
  actionId: string;
  companyId: string;
  userId: string;
  actorName: string;
  actorRole: UserRole;
  leadId?: string | null;
  opportunityId?: string | null;
  actionType: RevenueNextActionType;
  channel: string;
  recommendationSource: string;
  approvalStatus: 'NOT_REQUIRED' | 'PENDING' | 'APPROVED' | 'REJECTED';
  executionStatus: AutomationSafetyClassification;
  idempotencyKey: string;
  requestedAt: string;
  approvedAt?: string | null;
  approvedByUserId?: string | null;
  executedAt?: string | null;
  completedAt?: string | null;
  failureReason?: string | null;
  payload?: any;
  resultPayload?: any;
  aiMetadata?: {
    model?: string;
    promptVersion?: string;
    isAdvisory: true;
    epistemicClassification?: EpistemicClassification;
    confidence?: number;
    insufficientEvidence?: boolean;
  };
  createdAt: string;
  updatedAt: string;
}

export interface AutomationApproval {
  id: string;
  executionId: string;
  companyId: string;
  actionType: RevenueNextActionType;
  entityType: 'LEAD' | 'OPPORTUNITY' | 'PROPOSAL' | 'BULK_CAMPAIGN' | 'STAGE_TRANSITION';
  entityId: string;
  title: string;
  description: string;
  commercialImpactUGX: number;
  requestedByUserId: string;
  requestedByName: string;
  reviewedByUserId?: string | null;
  reviewedByName?: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  decisionReason?: string | null;
  requestedAt: string;
  decidedAt?: string | null;
  createdAt: string;
}

export type RevenueEscalationRuleType = 
  | 'FOLLOW_UP_OVERDUE' 
  | 'PROPOSAL_STALLED' 
  | 'NEGOTIATION_STALLED' 
  | 'HIGH_VALUE_SILENT' 
  | 'RENEWAL_APPROACHING' 
  | 'NO_CONTACT_ATTEMPT' 
  | 'MULTIPLE_FAILED_ATTEMPTS';

export interface RevenueEscalation {
  id: string;
  companyId: string;
  ruleType: RevenueEscalationRuleType;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  leadId?: string | null;
  opportunityId?: string | null;
  companyName: string;
  contactName?: string;
  ownerId: string;
  ownerName: string;
  reason: string;
  recommendedAction: RevenueNextActionType;
  exposureUGX: number;
  escalationDeadline: string;
  isResolved: boolean;
  resolvedAt?: string | null;
  resolvedByUserId?: string | null;
  resolvedByName?: string | null;
  resolutionNotes?: string | null;
  createdAt: string;
}

export interface RevenueOpsQueueItem {
  id: string;
  followUpId?: string;
  leadId: string;
  opportunityId?: string | null;
  companyName: string;
  contactName: string;
  contactPhone: string;
  stage: string;
  forecastCategory: ForecastCategory;
  dealValueUGX: number;
  priorityScore: number;
  priority: 'URGENT' | 'HIGH' | 'NORMAL' | 'LOW';
  recommendedAction: RevenueNextActionType;
  recommendedChannel: 'CALL' | 'WHATSAPP' | 'EMAIL' | 'MEETING' | 'SITE_VISIT';
  actionUrgency: ActionUrgencyLevel;
  dueTime: string;
  isOverdue: boolean;
  overdueDurationHours: number;
  ownerId: string;
  ownerName: string;
  rationale: string;
  executionStatus: AutomationSafetyClassification;
  requiresApproval: boolean;
  handoffWorkflow: 'CALL' | 'WHATSAPP' | 'MEETING' | 'PROPOSAL' | 'FOLLOW_UP';
}

export interface RevenueOpsQueue {
  companyId: string;
  generatedAt: string;
  sections: {
    today: RevenueOpsQueueItem[];
    overdue: RevenueOpsQueueItem[];
    highPriority: RevenueOpsQueueItem[];
    highValue: RevenueOpsQueueItem[];
    atRisk: RevenueOpsQueueItem[];
    renewals: RevenueOpsQueueItem[];
    managerEscalations: RevenueEscalation[];
    completed: RevenueOpsQueueItem[];
    failed: RevenueOpsQueueItem[];
  };
  summary: {
    totalItems: number;
    todayCount: number;
    overdueCount: number;
    highPriorityCount: number;
    highValueCount: number;
    atRiskCount: number;
    renewalsCount: number;
    escalationsCount: number;
    completedTodayCount: number;
    totalPipelineValueUGX: number;
  };
}

export interface SalespersonExecutionMetrics {
  repId: string;
  repName: string;
  totalAssignedFollowUps: number;
  completedFollowUps: number;
  followUpCompletionRate: number;
  onTimeCompletedCount: number;
  onTimeCompletionRate: number;
  overdueCount: number;
  overdueFollowUpRate: number;
  averageResponseTimeHours: number;
  actionCompletionVolume: number;
  highPriorityTotal: number;
  highPriorityCompleted: number;
  highPriorityCompletionRate: number;
  executionPace: 'EXEMPLARY' | 'ON_TRACK' | 'SLUGGISH' | 'CRITICAL_LAG';
}

export interface ManagerAutomationDashboardData {
  companyId: string;
  generatedAt: string;
  kpis: {
    actionsDueTodayCount: number;
    overdueActionsCount: number;
    completedActionsCount: number;
    failedActionsCount: number;
    automationSuccessRate: number;
    approvalBacklogCount: number;
    escalationCount: number;
    highValueUnattendedCount: number;
    followUpCompletionRate: number;
    averageResponseTimeHours: number;
    repExecutionRate: number;
  };
  repPerformance: SalespersonExecutionMetrics[];
  territoryPerformance: Array<{
    district: string;
    totalActions: number;
    completedActions: number;
    completionRate: number;
    overdueActions: number;
    atRiskValueUGX: number;
  }>;
  automationFailures: AutomationExecution[];
  approvalQueue: AutomationApproval[];
  stalledOpportunities: Array<{
    opportunityId: string;
    leadId: string;
    title: string;
    companyName: string;
    amountUGX: number;
    stage: string;
    daysInactive: number;
    ownerName: string;
    recommendedIntervention: string;
  }>;
  renewalRisks: Array<{
    leadId: string;
    opportunityId?: string;
    companyName: string;
    contractValueUGX: number;
    daysUntilRenewal: number;
    status: 'URGENT_RENEWAL' | 'RENEWAL_WINDOW_OPEN' | 'OVERDUE_RENEWAL';
    ownerName: string;
  }>;
}

// =========================================================
// 16. Phase 12: Customer Retention, Renewal & Account Expansion
// =========================================================

export type AccountLifecycleState =
  | 'PROSPECT'
  | 'WON'
  | 'ACTIVE_CUSTOMER'
  | 'RENEWAL_UPCOMING'
  | 'RENEWAL_IN_PROGRESS'
  | 'RENEWED'
  | 'EXPANSION_OPPORTUNITY'
  | 'EXPANDED'
  | 'CHURN_RISK'
  | 'CHURNED';

export type RenewalWindowStatus =
  | 'RENEWAL_NOT_YET_DUE'    // > 90 days
  | 'RENEWAL_PLANNING'       // 61-90 days
  | 'RENEWAL_PREPARATION'    // 31-60 days
  | 'RENEWAL_URGENT'         // 8-30 days
  | 'RENEWAL_CRITICAL'       // 0-7 days
  | 'RENEWAL_OVERDUE';       // past renewal date (< 0 days)

export type CustomerHealthCategory = 'HEALTHY' | 'STABLE' | 'WATCH' | 'AT_RISK' | 'CRITICAL';

export interface CustomerHealthBreakdown {
  revenueValueScore: number;         // max 20
  engagementRecencyScore: number;     // max 20
  renewalProximityScore: number;      // max 20
  productUtilizationScore: number;    // max 15
  relationshipStrengthScore: number;  // max 10
  activityConsistencyScore: number;   // max 10
  expansionSignalsScore: number;      // max 5
  totalHealthScore: number;           // 0 - 100
  category: CustomerHealthCategory;
  dimensionsEvidence: Record<string, string[]>;
}

export type ChurnRiskSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'NONE';

export type ChurnRiskSignalType =
  | 'RENEWAL_OVERDUE'
  | 'PROLONGED_INACTIVITY'
  | 'DECLINING_INTERACTION'
  | 'UNRESOLVED_OBJECTION'
  | 'DECLINING_COMMERCIAL_ENGAGEMENT'
  | 'MISSED_FOLLOW_UPS'
  | 'STALLED_RENEWAL'
  | 'KEY_CONTACT_LOSS'
  | 'COMPETITOR_PRESSURE'
  | 'HISTORICAL_CHURN_INDICATOR';

export interface ChurnRiskSignal {
  id: string;
  customerId: string;
  companyId: string;
  signalType: ChurnRiskSignalType;
  severity: ChurnRiskSeverity;
  title: string;
  evidence: string[];
  detectionRule: string;
  detectedAt: string;
  recommendedAction: string;
}

export type ExpansionOpportunityType =
  | 'CROSS_SELL_PRODUCT'
  | 'TERRITORY_EXPANSION'
  | 'SEASONAL_CAMPAIGN'
  | 'SPONSORSHIP_UPGRADE'
  | 'DIGITAL_ADD_ON'
  | 'FREQUENCY_INCREASE'
  | 'ADD_ON_SERVICES';

export type ExpansionStage =
  | 'IDENTIFIED'
  | 'QUALIFIED'
  | 'ENGAGED'
  | 'PROPOSED'
  | 'PROPOSAL'
  | 'NEGOTIATION'
  | 'WON'
  | 'LOST';

export type ExpansionPriority = 'HIGH' | 'MEDIUM' | 'LOW';

export interface ExpansionOpportunity {
  id: string;
  customerId: string;
  companyId: string;
  companyName: string;
  opportunityId?: string | null;
  expansionType: ExpansionOpportunityType;
  productService: ProductServiceType;
  potentialAmountUGX: number;
  probability: number;
  stage: ExpansionStage;
  priority: ExpansionPriority;
  evidence: string[];
  rationale: string;
  recommendedAction: string;
  assignedUserId: string;
  assignedSalesperson: string;
  createdAt: string;
  updatedAt: string;
}

export type RenewalStage =
  | 'IDENTIFIED'
  | 'PLANNING'
  | 'CONTACTED'
  | 'IN_DISCUSSION'
  | 'REVIEW_MEETING'
  | 'RENEWAL_PROPOSAL'
  | 'NEGOTIATION'
  | 'RENEWED'
  | 'LOST';

export interface RenewalCycle {
  id: string;
  customerId: string;
  companyId: string;
  companyName: string;
  originalOpportunityId?: string | null;
  renewalOpportunityId?: string | null;
  cycleNumber: number;
  contractStartDate: string;
  contractEndDate: string;
  renewalDate: string;
  renewalWindowStatus: RenewalWindowStatus;
  daysUntilRenewal: number;
  currentContractValueUGX: number;
  targetRenewalValueUGX: number;
  actualRenewedValueUGX?: number | null;
  stage: RenewalStage;
  renewalProbability: number;
  lossReason?: string | null;
  assignedUserId: string;
  assignedSalesperson: string;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerCommercialProfile {
  id: string;
  companyId: string;
  companyName: string;
  industry: string;
  district: string;
  region: string;
  assignedUserId: string;
  assignedSalesperson: string;
  lifecycleState: AccountLifecycleState;
  contractStartDate?: string | null;
  contractEndDate?: string | null;
  renewalDate?: string | null;
  renewalWindowStatus: RenewalWindowStatus;
  daysUntilRenewal: number;
  originalContractValueUGX: number;
  currentContractValueUGX: number;
  renewalValueUGX: number;
  revenueAtRiskUGX: number;
  totalLifetimeRevenueUGX: number;
  closedDealsCount: number;
  renewalCount: number;
  expansionCount: number;
  productsPurchased: ProductServiceType[];
  territories: string[];
  healthScore: number;
  healthCategory: CustomerHealthCategory;
  healthBreakdown: CustomerHealthBreakdown;
  churnRiskSeverity: ChurnRiskSeverity;
  churnSignals: ChurnRiskSignal[];
  expansionOpportunities: ExpansionOpportunity[];
  activeRenewalCycle?: RenewalCycle | null;
  lastInteractionDate?: string | null;
  nextScheduledFollowUpDate?: string | null;
  isArchived?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerRetentionQueueItem {
  id: string;
  customerId: string;
  companyId: string;
  companyName: string;
  contactName: string;
  contactPhone: string;
  lifecycleState: AccountLifecycleState;
  healthScore: number;
  healthCategory: CustomerHealthCategory;
  churnRiskSeverity: ChurnRiskSeverity;
  renewalWindowStatus: RenewalWindowStatus;
  daysUntilRenewal: number;
  revenueAtRiskUGX: number;
  currentContractValueUGX: number;
  expansionPotentialUGX: number;
  recommendedAction: string;
  recommendedChannel: string;
  actionUrgency: ActionUrgencyLevel;
  rationale: string;
  ownerId: string;
  ownerName: string;
  priorityRank: number;
}

export interface CustomerRetentionOverview {
  companyId: string;
  generatedAt: string;
  activeCustomersCount: number;
  totalContractValueUGX: number;
  annualizedRunRateUGX: number;
  upcomingRenewalRevenueUGX: number;
  revenueAtRiskUGX: number;
  churnRiskAccountsCount: number;
  criticalRenewalsCount: number;
  overdueRenewalsCount: number;
  expansionPipelineUGX: number;
  expansionOpportunitiesCount: number;
  historicalRenewalRatePercent: number;
  averageCustomerHealthScore: number;
  healthDistribution: Record<CustomerHealthCategory, number>;
  churnDistribution: Record<ChurnRiskSeverity, number>;
  renewalWindowDistribution: Record<RenewalWindowStatus, number>;
}

// =========================================================
// Phase 13: Customer Lifetime Value, Portfolio Economics & Strategic Account Intelligence
// =========================================================

export type EconomicValueTier =
  | 'STRATEGIC'
  | 'HIGH_VALUE'
  | 'GROWTH'
  | 'CORE'
  | 'LOW_VALUE'
  | 'AT_RISK_VALUE';

export type AccountPenetrationType =
  | 'SINGLE_PRODUCT'
  | 'MODERATELY_PENETRATED'
  | 'MULTI_PRODUCT'
  | 'MULTI_TERRITORY'
  | 'DEEPLY_PENETRATED'
  | 'UNDERPENETRATED'
  | 'EXPANSION_READY';

export type PortfolioConcentrationLevel =
  | 'LOW_CONCENTRATION'
  | 'MODERATE_CONCENTRATION'
  | 'HIGH_CONCENTRATION'
  | 'CRITICAL_CONCENTRATION';

export type StrategicTier =
  | 'TIER_1_STRATEGIC'
  | 'TIER_2_HIGH_IMPACT'
  | 'TIER_3_CORE'
  | 'TIER_3_DEVELOPING'
  | 'TIER_4_OPPORTUNISTIC'
  | 'STANDARD_ACCOUNT'
  | 'TIER_1_ENTERPRISE'
  | 'TIER_2_REGIONAL_COMMERCIAL'
  | 'TIER_3_CORE_COMMERCIAL'
  | 'TIER_4_LOCAL_RETAIL';

export type PortfolioSegment =
  | 'HIGH_VALUE_LOW_RISK'
  | 'HIGH_VALUE_HIGH_RISK'
  | 'HIGH_VALUE_HIGH_EXPANSION'
  | 'LOW_VALUE_HIGH_EXPANSION'
  | 'LOW_VALUE_LOW_EXPANSION'
  | 'HIGH_REVENUE_UNDERPENETRATED'
  | 'HIGH_REVENUE_OVERCONCENTRATED'
  | 'RENEWAL_CRITICAL'
  | 'CHURN_RISK'
  | 'STRATEGIC_ACCOUNT';

export type CustomerValueMovementState =
  | 'EXPANDING'
  | 'STABLE'
  | 'CONTRACTING'
  | 'CHURNED'
  | 'REACTIVATED';

export type RevenueValueType =
  | 'REALIZED_VALUE'
  | 'EXPECTED_VALUE'
  | 'PROJECTED_VALUE';

export interface CustomerLifetimeValueBreakdown {
  customerId: string;
  totalRealizedRevenueUGX?: number;
  realizedHistoricalRevenueUGX: number; // REALIZED_VALUE
  currentContractValueUGX: number; // REALIZED_VALUE contracted
  renewalValueUGX: number;
  renewalProbability: number; // 0..1
  expectedRenewalValueUGX: number; // EXPECTED_VALUE (renewalValue * probability)
  expansionValueUGX: number;
  expansionProbability: number; // 0..1
  expectedExpansionValueUGX: number; // EXPECTED_VALUE (expansionValue * probability)
  expectedRelationshipYears?: number;
  expectedFutureValueUGX: number; // PROJECTED_VALUE (expectedRenewal + expectedExpansion)
  estimatedCLV_UGX: number; // PROJECTED_VALUE (realizedHistorical + expectedFuture)
  clvConfidenceTier?: 'HIGH_CONFIDENCE' | 'MODERATE_CONFIDENCE' | 'LOW_CONFIDENCE';
  methodology: {
    modelType: string;
    renewalWeightingFormula: string;
    expansionWeightingFormula: string;
    lifespanProxyFormula: string;
    uncertaintyDisclaimers: string[];
  };
}

export interface AccountPenetrationReport {
  customerId: string;
  companyId: string;
  companyName: string;
  penetrationType: AccountPenetrationType;
  productsPurchased: ProductServiceType[];
  productsUnpurchased: ProductServiceType[];
  unadoptedProducts?: ProductServiceType[];
  adoptedProductsCount?: number;
  districtsServed: string[];
  districtsUnserved: string[];
  campaignFrequency: number;
  contractFrequency: number;
  hasDigitalAdoption: boolean;
  hasSponsorshipAdoption: boolean;
  hasActivationAdoption: boolean;
  hasOutsideBroadcastAdoption: boolean;
  catalogAdoptionRate: number; // 0..1
  groundedExpansionRecommendations: Array<{
    productService: ProductServiceType;
    rationale: string;
    estimatedPotentialUGX?: number;
  }>;
}

export interface StrategicAccountProfile {
  customerId?: string;
  companyName?: string;
  isStrategic: boolean;
  strategicScore: number; // 0..100
  strategicTier: StrategicTier;
  reasons: string[];
  strengths: string[];
  risks: string[];
  recommendedManagementAttention: string;
}

export interface CustomerValueMovementProfile {
  movementState: CustomerValueMovementState;
  previousContractValueUGX: number;
  currentContractValueUGX: number;
  renewalUpliftUGX: number;
  expansionUpliftUGX: number;
  contractionUGX: number;
  churnLossUGX: number;
  netMovementUGX: number;
  netValueChangeUGX?: number;
  growthPercentage?: number;
  historicalTrajectory: Array<{
    date: string;
    dealTitle: string;
    amountUGX: number;
    product: ProductServiceType;
  }>;
}

export interface CustomerEconomicProfile {
  customerId: string;
  customerName?: string;
  companyId: string;
  companyName: string;
  industry: string;
  district: string;
  region: string;
  assignedUserId: string;
  assignedSalesperson: string;
  assignedSalespersonId?: string;
  salesRepId?: string;
  salesRepName?: string;
  tier?: string;
  primaryProduct?: string;
  totalHistoricalRevenueUGX: number;
  currentContractValueUGX: number;
  renewalRevenueUGX: number;
  expansionRevenueUGX: number;
  revenueAtRiskUGX: number;
  activeContractCount: number;
  completedCampaignCount: number;
  productCount: number;
  territoryCount: number;
  averageContractValueUGX: number;
  highestContractValueUGX: number;
  firstWonDate: string | null;
  mostRecentWonDate: string | null;
  customerAgeDays: number;
  renewalCount: number;
  successfulRenewalCount: number;
  renewalRate: number; // 0..1
  expansionCount: number;
  lastInteractionDate: string | null;
  daysSinceLastInteraction: number;
  currentHealthScore: number;
  healthCategory: CustomerHealthCategory;
  churnRisk: ChurnRiskSeverity;
  expansionPotentialUGX: number;
  economicValueTier: EconomicValueTier;
  clv: CustomerLifetimeValueBreakdown;
  penetration: AccountPenetrationReport;
  portfolioSegment: PortfolioSegment;
  strategicAccountData: StrategicAccountProfile;
  valueMovement: CustomerValueMovementProfile;
  retention?: any;
  economics?: any;
}

export interface PortfolioConcentrationMetrics {
  totalRealizedRevenueUGX: number;
  topCustomerRevenueShare: {
    customerId: string;
    customerName: string;
    revenueUGX: number;
    sharePercent: number;
  };
  top5CustomersRevenueSharePercent: number;
  top5RevenueUGX: number;
  top10CustomersRevenueSharePercent: number;
  top10RevenueUGX: number;
  concentrationLevel: PortfolioConcentrationLevel;
  warnings: string[];
  territoryConcentration: Array<{
    territory: string;
    revenueUGX: number;
    sharePercent: number;
    customerCount: number;
  }>;
  productConcentration: Array<{
    product: ProductServiceType;
    revenueUGX: number;
    sharePercent: number;
    customerCount: number;
  }>;
  salespersonConcentration: Array<{
    userId: string;
    userName: string;
    revenueUGX: number;
    sharePercent: number;
    customerCount: number;
  }>;
  renewalConcentration: {
    topRenewalCustomerSharePercent: number;
    totalUpcomingRenewalUGX: number;
  };
  revenueAtRiskConcentration: {
    topRiskCustomerSharePercent: number;
    totalRevenueAtRiskUGX: number;
  };
}

export interface PortfolioEconomicsReport {
  companyId: string;
  generatedAt: string;
  totalRealizedCustomerRevenueUGX: number;
  activeCustomerRevenueUGX: number;
  expectedRenewalRevenueUGX: number;
  expectedExpansionRevenueUGX: number;
  revenueAtRiskUGX: number;
  projectedCustomerRevenueUGX: number;
  estimatedPortfolioCLV_UGX: number;
  averageCustomerRevenueUGX: number;
  medianCustomerRevenueUGX: number;
  customerCount: number;
  activeCustomerCount: number;
  renewedCustomerCount: number;
  churnedCustomerCount: number;
  expansionCustomerCount: number;
  strategicCustomerCount: number;
  tierBreakdown: Record<EconomicValueTier, { count: number; revenueUGX: number; percentOfTotal: number }>;
  segmentBreakdown: Record<PortfolioSegment, { count: number; revenueUGX: number; percentOfTotal: number }>;
  breakdowns: {
    byTerritory: Array<{ name: string; revenueUGX: number; customerCount: number; activeCount: number }>;
    byDistrict: Array<{ name: string; revenueUGX: number; customerCount: number; activeCount: number }>;
    byProduct: Array<{ product: ProductServiceType; revenueUGX: number; customerCount: number }>;
    bySalesperson: Array<{ userId: string; name: string; revenueUGX: number; customerCount: number; activeCount: number }>;
  };
  concentration: PortfolioConcentrationMetrics;
  financialReconciliation: {
    authoritativeWonRevenueUGX: number;
    authoritativeClosedWonSumUGX?: number;
    sumCustomerRevenueUGX: number;
    isReconciled: boolean;
    deltaUGX: number;
    discrepancyUGX?: number;
    territorySumUGX: number;
    productSumUGX: number;
    salespersonSumUGX: number;
    isMultiDimensionReconciled: boolean;
  };
}

export interface AICustomerAdvisorBrief {
  customerId: string;
  companyName: string;
  renewalStrategy: {
    keyObjective: string;
    talkingPoints: string[];
    proposedPackage: string;
    proposedValueUGX: number;
  };
  churnRiskAnalysis: {
    primaryRiskFactor: string;
    interventionPlan: string;
    urgencyLevel: string;
  };
  expansionRecommendations: Array<{
    recommendedProduct: ProductServiceType;
    rationale: string;
    estimatedPotentialUGX: number;
    salesHook: string;
  }>;
  meetingAgenda: Array<{
    item: string;
    durationMinutes: number;
    objective: string;
  }>;
  anticipatedObjections: Array<{
    objection: string;
    counterResponse: string;
  }>;
  claims: Array<{
    type: EpistemicClassification;
    statement: string;
    groundingEvidence?: string;
  }>;
  isAdvisory: true;
  isGrounded: boolean;
  confidence: number;
  insufficientEvidence: boolean;
  generatedAt: string;
}

export interface AIStrategicAccountBrief {
  customerId: string;
  companyName: string;
  accountSummary: string;
  strategicInterpretation: string;
  retentionPriorities: string[];
  expansionOpportunities: string[];
  portfolioRisks: string[];
  recommendedManagementActions: string[];
  accountReviewAgenda: Array<{
    item: string;
    durationMinutes: number;
    objective: string;
  }>;
  executiveTalkingPoints: string[];
  claims: Array<{
    type: EpistemicClassification;
    statement: string;
    groundingEvidence?: string;
  }>;
  isAdvisory: true;
  isGrounded: boolean;
  confidence: number;
  insufficientEvidence: boolean;
  generatedAt: string;
}

// =========================================================
// Phase 14: Commercial Portfolio Strategy & Executive Growth Planning
// =========================================================

export type StrategicPortfolioSegment =
  | 'DEFEND'
  | 'RETAIN'
  | 'EXPAND'
  | 'ACCELERATE'
  | 'DEVELOP'
  | 'MONITOR'
  | 'DEPRIORITIZE';

export type GrowthLeverType =
  | 'RETENTION'
  | 'CROSS_SELL'
  | 'UPSELL'
  | 'REACTIVATION'
  | 'TERRITORY_EXPANSION'
  | 'PRODUCT_EXPANSION'
  | 'NEW_ACCOUNT_ACQUISITION'
  | 'PRICING_VALUE_PACKAGING'
  | 'DIGITAL_EXTENSION'
  | 'SPONSORSHIP_EXPANSION';

export type TerritoryStrategyClassification =
  | 'ACCELERATE'
  | 'GROW'
  | 'DEFEND'
  | 'RECOVER'
  | 'MONITOR';

export type ProductStrategyClassification =
  | 'CORE_REVENUE_PRODUCT'
  | 'GROWTH_PRODUCT'
  | 'CROSS_SELL_PRODUCT'
  | 'EMERGING_PRODUCT'
  | 'UNDERPERFORMING_PRODUCT'
  | 'INSUFFICIENT_DATA';

export type ResourceRecommendationSafety =
  | 'RECOMMENDATION'
  | 'SAFE_AUTOMATION'
  | 'APPROVAL_REQUIRED';

export type StrategicInitiativeStatus =
  | 'DRAFT'
  | 'PROPOSED'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'IN_PROGRESS'
  | 'ACTIVE'
  | 'BLOCKED'
  | 'PAUSED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REJECTED';

export type StrategicTimeHorizon =
  | 'NEXT_30_DAYS'
  | 'DAYS_31_60'
  | 'DAYS_61_90';

export interface StrategicOpportunityScoreBreakdown {
  totalScore: number; // 0-100
  realizedRevenueScore: number; // 0-15 (15% weight)
  clvScore: number; // 0-15 (15% weight)
  healthRiskScore: number; // 0-15 (15% weight)
  expansionPotentialScore: number; // 0-15 (15% weight)
  renewalUrgencyScore: number; // 0-10 (10% weight)
  territoryMomentumScore: number; // 0-10 (10% weight)
  productPenetrationScore: number; // 0-10 (10% weight)
  strategicTierScore: number; // 0-10 (10% weight)
  weights: {
    realizedRevenue: number; // 0.15
    clv: number; // 0.15
    healthRisk: number; // 0.15
    expansionPotential: number; // 0.15
    renewalUrgency: number; // 0.10
    territoryMomentum: number; // 0.10
    productPenetration: number; // 0.10
    strategicTier: number; // 0.10
    totalWeight: number; // 1.0 (100%)
  };
}

export interface StrategicPriorityQueueItem {
  id: string;
  customerId: string;
  companyName: string;
  district: string;
  territory: string;
  assignedSalesperson: string;
  assignedUserId?: string;
  priorityScore: number; // 0-100
  scoreBreakdown: StrategicOpportunityScoreBreakdown;
  strategyClassification: StrategicPortfolioSegment;
  realizedRevenueUGX: number;
  revenueAtRiskUGX: number;
  incrementalRevenuePotentialUGX: number;
  clvUGX: number;
  healthCategory: CustomerHealthCategory;
  renewalStatus: RenewalWindowStatus;
  urgency: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  primaryGrowthLever: GrowthLeverType;
  supportingEvidence: string[];
  recommendedAction: string;
  resourceAllocation: {
    actionType: string;
    targetRole: UserRole;
    safetyLevel: ResourceRecommendationSafety;
    description: string;
  };
  rank: number;
}

export interface TerritoryStrategySummary {
  territory: string;
  district: string;
  realizedRevenueUGX: number;
  forecastRevenueUGX: number;
  revenueAtRiskUGX: number;
  customerCount: number;
  activeCustomerCount: number;
  churnRiskCustomerCount: number;
  averageCLV_UGX: number;
  expansionPotentialUGX: number;
  productPenetrationRate: number;
  pipelineCoverageRatio: number;
  strategicOpportunityScore: number;
  strategicClassification: TerritoryStrategyClassification;
  topCustomers: Array<{
    customerId: string;
    companyName: string;
    revenueUGX: number;
    strategicSegment: StrategicPortfolioSegment;
  }>;
  recommendedStrategy: string;
  whitespaceCount: number;
}

export interface ProductStrategySummary {
  product: ProductServiceType | string;
  realizedRevenueUGX: number;
  forecastRevenueUGX: number;
  customerAdoptionCount: number;
  penetrationRate: number;
  averageDealValueUGX: number;
  renewalRate: number;
  expansionPotentialUGX: number;
  revenueConcentrationPercent: number;
  territoryAdoptionCount: number;
  whitespaceCount: number;
  strategicClassification: ProductStrategyClassification;
  strategicRecommendations: string[];
}

export interface GrowthLeverSummary {
  lever: GrowthLeverType;
  label: string;
  description: string;
  addressableAccountsCount: number;
  currentRevenueUGX: number;
  potentialIncrementalRevenueUGX: number;
  riskExposureUGX: number;
  confidenceScore: number; // 0-100
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  supportingEvidence: string[];
  recommendedPlaybook: string;
}

export interface StrategicInitiativeHistoryEntry {
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  previousState: StrategicInitiativeStatus;
  newState: StrategicInitiativeStatus;
  timestamp: string;
  rationale: string;
}

export interface StrategicInitiative {
  id: string;
  initiativeId: string;
  companyId: string;
  title: string;
  objective?: string;
  horizon: StrategicTimeHorizon;
  strategicCategory: string;
  initiativeType?: StrategicInitiativeType;
  targetAccounts: string[];
  targetTerritories: string[];
  targetProducts: Array<ProductServiceType | string>;
  expectedIncrementalRevenueUGX: number;
  expectedRevenueImpactUGX?: number;
  revenueAtRiskUGX: number;
  realizedRevenueImpactUGX?: number;
  confidence: number;
  priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  rationale: string;
  requiredAction: string;
  ownerId?: string;
  ownerName?: string;
  ownerRole: UserRole;
  sponsorId?: string;
  sponsorName?: string;
  sponsorRole?: UserRole;
  dueDate?: string;
  sourceIntelligence?: string;
  isSensitive?: boolean;
  sensitivityReason?: string;
  approvalMetadata?: {
    approvalStatus?: 'PENDING' | 'APPROVED' | 'REJECTED';
    requiredRole?: UserRole;
    requestedAt?: string;
    requestedBy?: { id: string; name: string; role: UserRole; timestamp?: string };
    approvedBy?: { id: string; name: string; role: UserRole; timestamp?: string };
    rejectedBy?: { id: string; name: string; role: UserRole; timestamp?: string };
    rejectionReason?: string;
    approvalNotes?: string;
  };
  status: StrategicInitiativeStatus;
  history: StrategicInitiativeHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface Executive306090Plan {
  next30Days: {
    horizon: 'NEXT_30_DAYS';
    title: string;
    focusTheme: string;
    targetIncrementalUGX: number;
    riskToDefendUGX: number;
    initiatives: StrategicInitiative[];
  };
  days31to60: {
    horizon: 'DAYS_31_60';
    title: string;
    focusTheme: string;
    targetIncrementalUGX: number;
    riskToDefendUGX: number;
    initiatives: StrategicInitiative[];
  };
  days61to90: {
    horizon: 'DAYS_61_90';
    title: string;
    focusTheme: string;
    targetIncrementalUGX: number;
    riskToDefendUGX: number;
    initiatives: StrategicInitiative[];
  };
  totalPlannedIncrementalUGX: number;
  totalRiskMitigatedUGX: number;
  activeInitiativeCount: number;
}

export type StrategicScenarioType =
  | 'RETENTION_FIRST'
  | 'EXPANSION_FIRST'
  | 'TERRITORY_GROWTH'
  | 'PRODUCT_CROSS_SELL'
  | 'DEFENSIVE'
  | 'BALANCED';

export interface StrategicScenarioSimulationInput {
  scenarioType: StrategicScenarioType;
  retentionUpliftPercent?: number; // e.g. 10 means +10%
  churnReductionPercent?: number; // e.g. 20 means -20% churn risk
  expansionUpliftPercent?: number; // e.g. 15 means +15%
  crossSellAdoptionRatePercent?: number; // e.g. 25%
  territoryExpansionTargets?: string[];
  targetProductFocus?: ProductServiceType[];
}

export interface StrategicScenarioSimulationResult {
  scenarioType: StrategicScenarioType;
  isSimulated: true;
  baseline: {
    realizedRevenueUGX: number;
    forecastRevenueUGX: number;
    revenueAtRiskUGX: number;
    potentialIncrementalRevenueUGX: number;
    totalPortfolioCLV_UGX: number;
  };
  simulated: {
    realizedRevenueUGX: number; // constant baseline invariant
    forecastRevenueUGX: number;
    simulatedRevenueAtRiskUGX: number;
    simulatedIncrementalRevenueUGX: number;
    projectedTotalPortfolioValueUGX: number;
    riskMitigatedUGX: number;
    netRevenueUpliftUGX: number;
  };
  deltas: {
    incrementalUpliftUGX: number;
    riskMitigationUGX: number;
    netPortfolioValueDeltaUGX: number;
    percentageGrowth: number;
  };
  growthLeverImpacts: Array<{
    lever: GrowthLeverType;
    baselineUGX: number;
    simulatedUGX: number;
    deltaUGX: number;
  }>;
  keyAssumptions: string[];
  recommendedExecutionSteps: string[];
  simulatedAt: string;
}

export interface AIExecutiveStrategyBrief {
  companyId: string;
  portfolioSummary: string;
  strategicPriorities: string[];
  growthOpportunities: string[];
  criticalRisks: string[];
  executiveMeetingAgenda: Array<{
    item: string;
    durationMinutes: number;
    objective: string;
  }>;
  managementQuestions: string[];
  recommendedInterventions: string[];
  tradeOffAnalysis: Array<{
    lever: string;
    upside: string;
    downsideRisk: string;
  }>;
  claims: Array<{
    type: EpistemicClassification;
    statement: string;
    groundingEvidence?: string;
  }>;
  isAdvisory: true;
  isGrounded: boolean;
  confidence: number;
  insufficientEvidence: boolean;
  generatedAt: string;
}

export interface CommercialPortfolioStrategyReport {
  companyId: string;
  generatedAt: string;
  reconciliation: {
    authoritativeWonRevenueUGX: number;
    sumCustomerRevenueUGX: number;
    sumTerritoryRevenueUGX: number;
    sumProductRevenueUGX: number;
    isReconciled: boolean;
    discrepancyUGX: number;
  };
  metrics: {
    totalRealizedRevenueUGX: number;
    totalForecastRevenueUGX: number;
    totalRevenueAtRiskUGX: number;
    totalPotentialIncrementalRevenueUGX: number;
    totalPortfolioCLV_UGX: number;
    totalCustomerCount: number;
    activeCustomerCount: number;
    atRiskCustomerCount: number;
    expansionReadyCount: number;
    strategicAccountCount: number;
  };
  segmentationSummary: Record<StrategicPortfolioSegment, {
    count: number;
    revenueUGX: number;
    revenueAtRiskUGX: number;
    incrementalPotentialUGX: number;
  }>;
  priorityQueue: StrategicPriorityQueueItem[];
  plan306090: Executive306090Plan;
  territoryStrategies: TerritoryStrategySummary[];
  productStrategies: ProductStrategySummary[];
  growthLevers: GrowthLeverSummary[];
  initiatives: StrategicInitiative[];
}

// =========================================================
// Phase 15: Strategic Portfolio Execution & Executive Action Management
// =========================================================

export type StrategicInitiativeType =
  | 'RETAIN_KEY_ACCOUNT'
  | 'RECOVER_AT_RISK_ACCOUNT'
  | 'RENEW_HIGH_VALUE_ACCOUNT'
  | 'EXPAND_ACCOUNT'
  | 'CROSS_SELL_PRODUCT'
  | 'DEFEND_REVENUE'
  | 'REDUCE_CONCENTRATION_RISK'
  | 'DEVELOP_TERRITORY'
  | 'IMPROVE_PRODUCT_MIX'
  | 'REACTIVATE_DORMANT_ACCOUNT'
  | 'EXPANSION'
  | 'CREDIT_RISK'
  | 'RATE_CARD_DISCOUNT'
  | 'COMMISSION_EXCEPTION'
  | 'GRASSROOTS_ACTIVATION'
  | 'PRIME_TIME_SPONSORSHIP'
  | 'OUTSIDE_BROADCAST'
  | (string & {});

export type StrategicInitiativePriority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface StrategicActionScoreBreakdown {
  totalScore: number; // 0-100
  revenueImpactScore?: number; // 0-25
  strategicImportanceScore?: number; // 0-20
  urgencyScore?: number; // 0-15
  healthRiskScore?: number; // 0-15
  executionFeasibilityScore?: number; // 0-15
  resourceEffortScore?: number; // 0-10
  blockedPenalty?: number; // 0 or 20
  isActionable?: boolean;
  revenueAtRiskScore: number; // 0-20 (20% weight)
  expectedImpactScore: number; // 0-20 (20% weight)
  clvScore: number; // 0-15 (15% weight)
  strategicTierScore: number; // 0-10 (10% weight)
  renewalUrgencyScore: number; // 0-10 (10% weight)
  churnRiskScore: number; // 0-10 (10% weight)
  expansionScore: number; // 0-5 (5% weight)
  concentrationRiskScore: number; // 0-5 (5% weight)
  executionUrgencyScore: number; // 0-5 (5% weight)
  weights: {
    revenueAtRisk: number; // 0.20
    expectedImpact: number; // 0.20
    clv: number; // 0.15
    strategicTier: number; // 0.10
    renewalUrgency: number; // 0.10
    churnRisk: number; // 0.10
    expansion: number; // 0.05
    concentrationRisk: number; // 0.05
    executionUrgency: number; // 0.05
    totalWeight: number; // 1.0 (100%)
  };
}

export type ExecutiveActionCategory =
  | 'RETENTION'
  | 'RENEWAL'
  | 'EXPANSION'
  | 'STRATEGIC_ACCOUNT'
  | 'CONCENTRATION_RISK'
  | 'TERRITORY'
  | 'PRODUCT_MIX'
  | 'BLOCKED_INITIATIVE'
  | 'OVERDUE_ACTION';

export interface ExecutiveActionQueueItem {
  id: string;
  initiativeId?: string;
  companyId: string;
  title: string;
  category: ExecutiveActionCategory;
  actionType?: string;
  actionScore?: number;
  urgencyHorizon?: string;
  priorityScore: number; // 0-100
  scoreBreakdown: StrategicActionScoreBreakdown;
  priority: StrategicInitiativePriority;
  whyThisMatters: string;
  whatShouldHappen: string;
  whoOwnsIt: {
    id: string;
    name: string;
    role: UserRole;
  };
  whenItShouldHappen: string; // timeline / deadline description
  expectedCommercialImpactUGX: number;
  revenueAtRiskUGX: number;
  riskIfIgnored: string;
  targetCustomer?: {
    id: string;
    name: string;
    district?: string;
  };
  targetTerritory?: string;
  targetProduct?: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'BLOCKED' | 'COMPLETED' | 'ESCALATED';
  rank: number;
}

export interface ExecutionTrackingMetrics {
  plannedActionsCount: number;
  completedActionsCount: number;
  overdueActionsCount: number;
  blockedActionsCount: number;
  completionRate: number; // 0..1
  completionRatePercent: number; // 0..100
  averageExecutionTimeDays: number;
  initiativeSuccessRate: number; // 0..1
  totalExpectedImpactUGX: number;
  totalRealizedImpactUGX: number;
  varianceUGX: number; // realized - expected
  realizationRate: number; // realized / expected (0 if expected = 0)
  revenueProtectedUGX: number;
  revenueExpandedUGX: number;
  revenueRecoveredUGX: number;
}

export interface InitiativePerformanceItem {
  id: string;
  initiativeId: string;
  title: string;
  initiativeType: StrategicInitiativeType | string;
  status: StrategicInitiativeStatus;
  expectedRevenueImpactUGX: number;
  realizedRevenueImpactUGX: number;
  varianceUGX: number;
  realizationRate: number;
  completionTimeDays?: number;
  isOverdue: boolean;
  blockerReason?: string;
}

export interface InitiativePerformanceAnalysis {
  status: 'SUCCESS' | 'INSUFFICIENT_DATA';
  hasSufficientData: boolean;
  totalInitiatives: number;
  completedCount: number;
  activeCount: number;
  blockedCount: number;
  totalExpectedRevenueImpactUGX: number;
  totalRealizedRevenueImpactUGX: number;
  roiPercentage: number;
  authoritativeWonRevenueUGX: number;
  isReconciled: boolean;
  discrepancyUGX: number;
  metrics: ExecutionTrackingMetrics;
  initiativesEvaluatedCount: number;
  completedInitiativesCount: number;
  topPerformingInitiatives: InitiativePerformanceItem[];
  underperformingInitiatives: InitiativePerformanceItem[];
  disclaimers: string[];
}

export type EscalationSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM';
export type EscalationStatus = 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
export type EscalationType = 'BLOCKED_INITIATIVE' | 'SEVERE_CHURN_RISK' | 'OVERDUE_ACTION' | 'OVERDUE_RENEWAL';

export interface ManagementEscalation {
  escalationId: string;
  companyId: string;
  escalationType?: EscalationType;
  severity: EscalationSeverity;
  reason: string;
  description: string;
  revenueAtRiskUGX?: number;
  affectedAccount?: string;
  affectedTerritory?: string;
  affectedInitiativeId?: string;
  owner: {
    id: string;
    name: string;
    role: UserRole;
  };
  requiredDecision: string;
  recommendedDeadline: string;
  triggeredAt: string;
  status: EscalationStatus;
  acknowledgedBy?: {
    id: string;
    name: string;
    role: UserRole;
    timestamp: string;
  };
  resolutionNotes?: string;
}

export type ApprovalActionType =
  | 'PRICING_CONCESSION'
  | 'MAJOR_ACCOUNT_COMMITMENT'
  | 'BULK_CUSTOMER_CAMPAIGN'
  | 'STRATEGIC_ACCOUNT_OVERRIDE'
  | 'LARGE_COMMERCIAL_COMMITMENT'
  | 'TERRITORY_WIDE_INTERVENTION';

export interface ApprovalRequest {
  requestId: string;
  initiativeId: string;
  companyId: string;
  type: ApprovalActionType;
  title: string;
  financialCommitmentUGX: number;
  rationale: string;
  requiredRole?: UserRole;
  requestedBy: {
    id: string;
    name: string;
    role: UserRole;
    timestamp: string;
  };
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewedBy?: {
    id: string;
    name: string;
    role: UserRole;
    timestamp: string;
  };
  reviewNotes?: string;
}

export interface AIExecutiveExecutionAdvisorBrief {
  companyId: string;
  executiveSummary: string;
  prioritySequencing: Array<{
    rank: number;
    initiativeTitle: string;
    timing: string;
    rationale: string;
  }>;
  criticalRisksAndBlockers: Array<{
    risk: string;
    affectedInitiative: string;
    mitigationStep: string;
  }>;
  managementAttentionAreas: string[];
  commercialImpactSummary: {
    totalExpectedRevenueImpactUGX: number;
    totalRevenueAtRiskUGX: number;
    expectedRealizationConfidencePercent: number;
  };
  recommendedDecisions: Array<{
    decision: string;
    requiredRole: UserRole;
    urgency: 'IMMEDIATE' | 'THIS_WEEK' | 'THIS_MONTH';
  }>;
  recommendedInterventions: Array<{
    title: string;
    action?: string;
    rationale?: string;
    priority?: StrategicInitiativePriority;
    owner?: string;
    expectedImpactUGX: number;
  }>;
  claims: Array<{
    tag: string;
    type?: EpistemicClassification;
    statement: string;
    groundingEvidence?: string;
  }>;
  isAdvisory: true;
  isGrounded: boolean;
  confidence: number;
  insufficientEvidence: boolean;
  generatedAt: string;
}

export interface CommercialExecutionReport {
  companyId: string;
  generatedAt: string;
  reconciliation: {
    authoritativeWonRevenueUGX: number;
    totalExpectedExecutionImpactUGX: number;
    totalRealizedExecutionImpactUGX: number;
    isFinancialInvariantPreserved: boolean;
  };
  actionQueue: ExecutiveActionQueueItem[];
  initiatives: StrategicInitiative[];
  performance: InitiativePerformanceAnalysis;
  escalations: ManagementEscalation[];
  pendingApprovals: ApprovalRequest[];
  advisorBrief?: AIExecutiveExecutionAdvisorBrief;
}

// ============================================================================
// PHASE 16: EXECUTIVE COMMAND CENTER & COMMERCIAL DECISION AUTOMATION TYPES
// ============================================================================

export type CommercialHealthClassification =
  | 'EXCELLENT'
  | 'HEALTHY'
  | 'WATCH'
  | 'AT_RISK'
  | 'CRITICAL';

export interface CommercialHealthFactorBreakdown {
  revenueAttainmentScore: number;       // 0-100 (Weight: 25%)
  forecastConfidenceScore: number;      // 0-100 (Weight: 20%)
  pipelineHealthScore: number;          // 0-100 (Weight: 15%)
  retentionStabilityScore: number;      // 0-100 (Weight: 15%)
  strategicAccountHealthScore: number;  // 0-100 (Weight: 10%)
  salesExecutionScore: number;          // 0-100 (Weight: 10%)
  initiativeProgressScore: number;      // 0-100 (Weight: 5%)
}

export interface CommercialHealthScore {
  overallScore: number;                 // 0-100 bounded
  classification: CommercialHealthClassification;
  factors: CommercialHealthFactorBreakdown;
  summary: string;
  strengths: string[];
  vulnerabilities: string[];
}

export interface ExecutiveKPIItem {
  id: string;
  label: string;
  value: number | string;
  formattedValue: string;
  period: string;
  source: string;
  trendDirection?: 'UP' | 'DOWN' | 'STABLE';
  variancePercent?: number;
  confidence?: number;
  status?: 'ON_TRACK' | 'WARNING' | 'CRITICAL' | 'NEUTRAL';
}

export interface ExecutiveKPIScorecard {
  actualClosedWonRevenueUGX: number;
  forecastRevenueUGX: number;
  revenueGapUGX: number;
  quotaUGX: number;
  quotaAttainmentPercentage: number;
  pipelineValueUGX: number;
  weightedPipelineUGX: number;
  pipelineCoverageRatio: number;
  revenueAtRiskUGX: number;
  renewalRevenueAtRiskUGX: number;
  expansionPotentialUGX: number;
  strategicAccountExposureUGX: number;
  openHighPriorityOpportunitiesCount: number;
  overdueFollowUpsCount: number;
  stalledDealsCount: number;
  activeStrategicInitiativesCount: number;
  blockedStrategicInitiativesCount: number;
  completedStrategicInitiativesCount: number;
  kpis: ExecutiveKPIItem[];
}

export interface ExecutiveRevenueOutlook {
  period: ForecastPeriodType | string;
  periodLabel: string;
  actualRevenueUGX: number;
  committedForecastUGX: number;
  likelyForecastUGX: number;
  upsideForecastUGX: number;
  atRiskPipelineUGX: number;
  quotaUGX: number;
  gapUGX: number;
  coverageRatio: number;
  projectedAttainmentPercent: number;
  historicalAccuracyPercent: number;
  directionalBias: 'CONSERVATIVE' | 'ACCURATE' | 'AGGRESSIVE' | 'UNKNOWN';
}

export type ExecutiveRiskCategory =
  | 'REVENUE'
  | 'PIPELINE'
  | 'CUSTOMERS'
  | 'RENEWALS'
  | 'STRATEGIC_ACCOUNTS'
  | 'SALES_EXECUTION'
  | 'STRATEGIC_INITIATIVES';

export interface ExecutiveRiskItem {
  id: string;
  category: ExecutiveRiskCategory;
  entityId: string;
  entityName: string;
  title: string;
  reason: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  financialExposureUGX: number;
  probabilityRiskIndicator: number; // 0-100
  owner: {
    id: string;
    name: string;
    role: UserRole;
  };
  recommendedIntervention: string;
  sourceEngine: string;
  dueAt?: string;
}

export interface ExecutiveRiskMatrix {
  totalRisksCount: number;
  criticalRisksCount: number;
  highRisksCount: number;
  mediumRisksCount: number;
  lowRisksCount: number;
  totalFinancialExposureUGX: number;
  risksByCategory: Record<ExecutiveRiskCategory, { count: number; exposureUGX: number }>;
  items: ExecutiveRiskItem[];
}

export interface ExecutiveCustomerRetentionSummary {
  renewalOverdueCount: number;
  renewalCriticalCount: number;
  renewalUrgentCount: number;
  upcomingRenewalsCount: number;
  revenueAtRiskUGX: number;
  churnRiskUGX: number;
  expansionOpportunitiesCount: number;
  expansionPotentialUGX: number;
  strategicAccountsAtRiskCount: number;
  healthDistribution: {
    thriving: number;
    healthy: number;
    watch: number;
    atRisk: number;
    critical: number;
  };
  totalActiveCLVUGX: number;
  clvAtRiskUGX: number;
}

export interface ExecutiveStrategicPortfolioSummary {
  tier1AccountsCount: number;
  tier2AccountsCount: number;
  tier3AccountsCount: number;
  tier4AccountsCount: number;
  totalPortfolioValueUGX: number;
  hhiConcentrationIndex: number;
  concentrationRiskLevel: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
  top5ConcentrationPercentage: number;
  topCustomerRevenueShareUGX: number;
  totalWhitespaceOpportunitiesCount: number;
  totalWhitespacePotentialUGX: number;
  activeInitiativesCount: number;
  blockedInitiativesCount: number;
  completedInitiativesCount: number;
}

export interface ExecutiveSalesExecutionSummary {
  followUpCompletionRate: number;
  overdueFollowUpsCount: number;
  nextBestActionsPendingCount: number;
  channelActivityCounts: Record<string, number>;
  conversionRatePercent: number;
  repAttainmentSummary: Array<{
    repId: string;
    repName: string;
    quotaUGX: number;
    closedWonUGX: number;
    attainmentPercent: number;
    pipelineUGX: number;
    openDealsCount: number;
    overdueFollowUpsCount: number;
  }>;
  executionBottlenecks: string[];
}

export interface ExecutiveTerritoryProductSummary {
  territories: Array<{
    territoryName: string;
    revenueUGX: number;
    quotaUGX: number;
    attainmentPercent: number;
    pipelineUGX: number;
    forecastUGX: number;
    revenueAtRiskUGX: number;
    activeDealsCount: number;
    healthScore: number;
  }>;
  products: Array<{
    productType: ProductServiceType | string;
    productName: string;
    revenueUGX: number;
    quotaUGX: number;
    attainmentPercent: number;
    pipelineUGX: number;
    dealCount: number;
    shareOfTotalRevenuePercent: number;
  }>;
}

export type ExecutiveActionSafetyLevel =
  | 'INFORMATION_ONLY'
  | 'RECOMMENDATION'
  | 'SAFE_AUTOMATION'
  | 'APPROVAL_REQUIRED';

export interface PrioritizedExecutiveAction {
  actionId: string;
  source:
    | 'OPPORTUNITY_RADAR'
    | 'REVENUE_OPERATIONS'
    | 'RETENTION'
    | 'STRATEGIC_ACCOUNTS'
    | 'STRATEGIC_INITIATIVES'
    | 'FORECAST_RISK'
    | 'CUSTOMER_ECONOMICS';
  entityId: string;
  entityType: 'OPPORTUNITY' | 'LEAD' | 'CUSTOMER' | 'INITIATIVE' | 'RENEWAL' | 'TERRITORY';
  title: string;
  rationale: string;
  priorityScore: number; // 0-100
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  financialImpactUGX: number;
  owner: {
    id: string;
    name: string;
    role: UserRole;
  };
  recommendedChannel?: 'PHONE' | 'WHATSAPP' | 'MEETING' | 'INTERNAL_ESCALATION' | 'PROPOSAL_REVIEW';
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'DISMISSED';
  safetyClassification: ExecutiveActionSafetyLevel;
  existingWorkflowTarget: {
    module: 'radar' | 'leads' | 'retention' | 'strategy' | 'proposals' | 'activities';
    targetId: string;
    action?: string;
  };
  dueAt: string;
  createdAt: string;
}

export interface AIExecutiveCommandBrief {
  companyId: string;
  period: string;
  executiveSummary: string;
  revenuePosition: string;
  forecastOutlook: string;
  criticalRisks: Array<{
    risk: string;
    exposureUGX?: number;
    mitigation: string;
  }>;
  strategicAccountRisks: Array<{
    account: string;
    issue: string;
    recommendation: string;
  }>;
  retentionExposure: string;
  growthOpportunities: Array<{
    opportunity: string;
    potentialUGX?: number;
    action: string;
  }>;
  salesExecutionIssues: string[];
  strategicInitiativeRisks: Array<{
    initiative: string;
    status: string;
    roadblock: string;
  }>;
  recommendedExecutiveActions: Array<{
    action: string;
    urgency: 'IMMEDIATE' | 'THIS_WEEK' | 'THIS_MONTH';
    ownerRole: UserRole;
    financialImpactUGX?: number;
  }>;
  claims: Array<{
    tag: string;
    type: EpistemicClassification;
    statement: string;
    groundingEvidence?: string;
  }>;
  isAdvisory: true;
  isGrounded: true;
  confidence: number;
  insufficientEvidence: boolean;
  generatedAt: string;
}

export interface ExecutiveSnapshot {
  id: string;
  companyId: string;
  snapshotDate: string;
  period: string;
  commercialHealthScore: number;
  commercialHealthClassification: CommercialHealthClassification;
  actualClosedWonRevenueUGX: number;
  quotaUGX: number;
  attainmentPercentage: number;
  forecastRevenueUGX: number;
  pipelineValueUGX: number;
  revenueAtRiskUGX: number;
  retentionExposureUGX: number;
  strategicPortfolioConcentrationHHI: number;
  actionBacklogCount: number;
  metrics?: any;
  createdByUserId?: string;
  createdByName?: string;
  notes?: string;
  createdAt: string;
}

export interface ExecutiveSnapshotComparison {
  current: ExecutiveSnapshot;
  previous: ExecutiveSnapshot | null;
  revenueVarianceUGX: number;
  revenueVariancePercent: number;
  attainmentVariancePoints: number;
  healthScoreVariancePoints: number;
  pipelineVarianceUGX: number;
  riskVarianceUGX: number;
  directionalTrend: 'IMPROVING' | 'STABLE' | 'DETERIORATING';
}

export interface ExecutiveCommandCenterOverview {
  companyId: string;
  period: ForecastPeriodType | string;
  asOfDate: string;
  health: CommercialHealthScore;
  scorecard: ExecutiveKPIScorecard;
  revenueOutlook: ExecutiveRevenueOutlook;
  riskMatrix: ExecutiveRiskMatrix;
  customerRetention: ExecutiveCustomerRetentionSummary;
  strategicPortfolio: ExecutiveStrategicPortfolioSummary;
  salesExecution: ExecutiveSalesExecutionSummary;
  territoryProduct: ExecutiveTerritoryProductSummary;
  actionQueue: PrioritizedExecutiveAction[];
  snapshots: {
    latest: ExecutiveSnapshot | null;
    previous: ExecutiveSnapshot | null;
    comparison: ExecutiveSnapshotComparison | null;
  };
  financialInvariants: {
    authoritativeWonRevenueUGX: number;
    sumOfWonDealsUGX: number;
    isFinancialInvariantPreserved: boolean;
    discrepancyUGX: number;
  };
  aiBrief?: AIExecutiveCommandBrief;
}

// ============================================================================
// PHASE 17: COMMERCIAL PLANNING, BUDGET ALLOCATION & GROWTH OPTIMIZATION
// ============================================================================

export type CommercialPlanPeriod = 'MONTHLY' | 'QUARTERLY' | 'ANNUAL' | 'CUSTOM';

export type CommercialPlanStatus =
  | 'DRAFT'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'ACTIVE'
  | 'ARCHIVED';

export type TargetAllocationMethod =
  | 'EQUAL'
  | 'HISTORICAL_REVENUE_WEIGHTED'
  | 'PIPELINE_WEIGHTED'
  | 'STRATEGIC_GROWTH_WEIGHTED'
  | 'CUSTOM_APPROVED';

export type CommercialGrowthScenarioType =
  | 'CONSERVATIVE'
  | 'BASE_PLAN'
  | 'ACCELERATED_GROWTH'
  | 'AGGRESSIVE_STRETCH'
  | 'CUSTOM_SIMULATION';

export type CommercialPlanningTrajectory =
  | 'AHEAD_OF_TARGET'
  | 'ON_TRACK'
  | 'MODERATE_LAG'
  | 'CRITICAL_DEFICIT';

export interface CommercialPlanTargetRequirement {
  targetRevenueUGX: number;
  realizedRevenueUGX: number;
  forecastRevenueUGX: number;
  remainingGapUGX: number;
  attainmentPercent: number;
  forecastAttainmentPercent: number;
  
  // Pipeline & Conversion Math
  historicalWinRatePercent: number;
  requiredWinRatePercent: number;
  historicalAverageDealSizeUGX: number;
  requiredAverageDealSizeUGX: number;
  activePipelineUGX: number;
  requiredPipelineUGX: number;
  pipelineCoverageRatio: number;
  requiredPipelineCoverageRatio: number;
  
  // Win & Activity Math
  requiredWinsCount: number;
  currentWonCount: number;
  remainingWinsCount: number;
  requiredSalesActivitiesCount: number;
  requiredMeetingsCount: number;
  requiredProposalsCount: number;
  requiredCallsCount: number;
  
  // Trajectory & Run-Rate
  daysElapsedInPeriod: number;
  totalDaysInPeriod: number;
  dailyRequiredRunRateUGX: number;
  dailyActualRunRateUGX: number;
  projectedPeriodAttainmentPercent: number;
  projectedPeriodEndRevenueUGX: number;
  attainmentTrajectory: CommercialPlanningTrajectory;
}

export interface TerritoryTargetAllocation {
  district: string;
  region: string;
  allocatedTargetUGX: number;
  historicalRevenueUGX: number;
  pipelineUGX: number;
  realizedRevenueUGX: number;
  forecastRevenueUGX: number;
  gapUGX: number;
  attainmentPercent: number;
  shareOfTotalTargetPercent: number;
  allocationMethod: TargetAllocationMethod;
  assignedReps: string[];
  growthOpportunityIndex: number; // 0 - 100
  recommendedPriority: 'EXPEDITE' | 'EXPAND' | 'DEFEND' | 'MONITOR';
}

export interface ProductTargetAllocation {
  productService: ProductServiceType | string;
  productName: string;
  allocatedTargetUGX: number;
  historicalRevenueUGX: number;
  pipelineUGX: number;
  realizedRevenueUGX: number;
  forecastRevenueUGX: number;
  gapUGX: number;
  attainmentPercent: number;
  shareOfTotalTargetPercent: number;
  allocationMethod: TargetAllocationMethod;
  dealCountRequired: number;
  historicalWinRatePercent: number;
  productGrowthLever: string;
}

export interface SalespersonTargetAllocation {
  userId: string;
  repName: string;
  role: UserRole;
  monthlyQuotaUGX: number;
  allocatedTargetUGX: number;
  historicalRevenueUGX: number;
  pipelineUGX: number;
  realizedRevenueUGX: number;
  forecastRevenueUGX: number;
  gapUGX: number;
  attainmentPercent: number;
  capacityUtilizationPercent: number;
  requiredWeeklyCalls: number;
  requiredWeeklyMeetings: number;
  requiredWeeklyProposals: number;
  allocationMethod: TargetAllocationMethod;
  pacingStatus: 'ON_TRACK' | 'AHEAD' | 'BEHIND';
}

export interface StrategicAccountTargetAllocation {
  customerId: string;
  companyName: string;
  district: string;
  strategicTier: string;
  allocatedTargetUGX: number;
  currentRealizedUGX: number;
  expansionPotentialUGX: number;
  renewalExposureUGX: number;
  assignedRepName: string;
  targetInitiatives: string[];
}

export interface TargetAllocationReconciliation {
  parentTargetUGX: number;
  sumTerritoryTargetsUGX: number;
  sumProductTargetsUGX: number;
  sumSalespersonTargetsUGX: number;
  isTerritoryReconciled: boolean;
  isProductReconciled: boolean;
  isSalespersonReconciled: boolean;
  isStrictlyReconciled: boolean;
  territoryDiscrepancyUGX: number;
  productDiscrepancyUGX: number;
  salespersonDiscrepancyUGX: number;
}

export interface RepCapacityDetail {
  repId: string;
  repName: string;
  role: UserRole;
  maxDealsHandled: number;
  activeDealsCount: number;
  utilizationPercentage: number;
  capacityStatus: 'AVAILABLE' | 'OPTIMAL' | 'OVERLOADED' | 'UNDERUTILIZED';
  revenueCapacityUGX: number;
  historicalMonthlyRevenueUGX: number;
  quotaCoverageRatio: number;
  weeklyAvailableHours: number;
  weeklyRequiredActivityHours: number;
}

export interface CommercialCapacityPlan {
  totalSalesCapacityUGX: number;
  targetRevenueUGX: number;
  capacitySurplusOrDeficitUGX: number; // capacity - target
  aggregateCapacityUtilizationPercent: number;
  activeRepCount: number;
  recommendedRepsNeeded: number;
  repHourlyDeficitOrSurplus: number;
  repDetails: RepCapacityDetail[];
  capacityBottlenecks: string[];
}

export interface CommercialBudgetItem {
  categoryId: string;
  categoryName: string;
  allocatedBudgetUGX: number;
  shareOfTotalBudgetPercent: number;
  expectedRevenueMultiplier: number; // e.g. 8x return
  projectedRevenueImpactUGX: number;
  roas: number;
  costOfSalePercent: number;
  commercialObjective: string;
  status: 'PLANNED' | 'APPROVED' | 'DEPLOYED';
}

export interface CommercialBudgetPlan {
  totalCommercialBudgetUGX: number;
  targetRevenueUGX: number;
  overallCostOfSalePercent: number; // budget / target * 100
  overallProjectedROAS: number; // target / budget
  categories: CommercialBudgetItem[];
  budgetEfficiencyRating: 'OPTIMAL' | 'ACCEPTABLE' | 'HIGH_SPEND' | 'UNDER_INVESTED';
  recommendations: string[];
}

export interface CommercialGrowthScenario {
  scenarioId: string;
  scenarioType: CommercialGrowthScenarioType;
  scenarioName: string;
  description: string;
  projectedRevenueUGX: number;
  targetAttainmentPercent: number;
  assumptions: {
    winRateModifierPercent: number; // e.g. -5%, 0%, +8%
    dealSizeModifierPercent: number; // e.g. -10%, 0%, +15%
    cycleDurationModifierPercent: number; // e.g. +20%, 0%, -15%
    pipelineGenerationMultiplier: number; // e.g. 0.8x, 1.0x, 1.3x
    churnRatePercent: number;
  };
  financialOutcome: {
    expectedRevenueUGX: number;
    downsideRiskUGX: number;
    upsidePotentialUGX: number;
    projectedGapUGX: number;
    probabilityOfAchievementPercent: number;
  };
  feasibilityScore: number; // 0 - 100
  recommendedStrategicActions: string[];
}

export interface SensitivityMatrixRow {
  variable: 'WIN_RATE' | 'AVG_DEAL_SIZE' | 'PIPELINE_VOLUME' | 'SALES_CYCLE_TIME' | 'CHURN_RATE';
  label: string;
  changePercent: number; // -20%, -10%, +10%, +20%
  resultingRevenueUGX: number;
  deltaRevenueUGX: number;
  deltaAttainmentPercent: number;
  sensitivityRank: 'HIGH' | 'MEDIUM' | 'LOW';
}

export interface SensitivityAnalysisResult {
  basePlanRevenueUGX: number;
  targetRevenueUGX: number;
  sensitivityMatrix: SensitivityMatrixRow[];
  mostSensitiveLever: string;
  leastSensitiveLever: string;
}

export interface AICommercialPlanningBrief {
  companyId: string;
  period: string;
  executiveSummary: string;
  planFeasibilityAssessment: string;
  topStrategicPriorities: Array<{
    priority: string;
    impactUGX: number;
    owner: string;
    action: string;
  }>;
  targetAllocationCritique: string;
  capacityAndHeadcountAdvice: string;
  budgetAllocationOptimization: string;
  keyScenarioTradeoffs: string;
  recommendedExecutiveDecisions: Array<{
    decision: string;
    urgency: 'IMMEDIATE' | 'THIS_WEEK' | 'THIS_MONTH';
    financialImpactUGX?: number;
    riskIfIgnored: string;
  }>;
  claims: Array<{
    tag: string;
    type: EpistemicClassification;
    statement: string;
    groundingEvidence?: string;
  }>;
  isAdvisory: true;
  isGrounded: true;
  confidence: number;
  insufficientEvidence: boolean;
  generatedAt: string;
}

export interface CommercialPlanSnapshot {
  id: string;
  companyId: string;
  planId: string;
  version: number;
  snapshotDate: string;
  period: string;
  status: CommercialPlanStatus;
  targetRevenueUGX: number;
  realizedRevenueUGX: number;
  forecastRevenueUGX: number;
  projectedGapUGX: number;
  requiredPipelineUGX: number;
  totalCapacityUGX: number;
  totalBudgetUGX: number;
  createdByUserId?: string;
  createdByName?: string;
  notes?: string;
  createdAt: string;
}

export interface CommercialPlanComparison {
  current: CommercialPlanSnapshot;
  previous: CommercialPlanSnapshot | null;
  targetVarianceUGX: number;
  gapVarianceUGX: number;
  capacityVarianceUGX: number;
  budgetVarianceUGX: number;
  trend: 'EXPANDING_TARGET' | 'OPTIMIZING_EFFICIENCY' | 'DEFICIT_RECOVERY' | 'STABLE';
}

export interface CommercialPlanningOverview {
  companyId: string;
  period: ForecastPeriodType | string;
  planStatus: CommercialPlanStatus;
  asOfDate: string;
  requirements: CommercialPlanTargetRequirement;
  allocations: {
    territories: TerritoryTargetAllocation[];
    products: ProductTargetAllocation[];
    salespeople: SalespersonTargetAllocation[];
    strategicAccounts: StrategicAccountTargetAllocation[];
    reconciliation: TargetAllocationReconciliation;
  };
  capacity: CommercialCapacityPlan;
  budget: CommercialBudgetPlan;
  scenarios: {
    list: CommercialGrowthScenario[];
    sensitivity: SensitivityAnalysisResult;
  };
  snapshots: {
    latest: CommercialPlanSnapshot | null;
    previous: CommercialPlanSnapshot | null;
    comparison: CommercialPlanComparison | null;
  };
  aiBrief?: AICommercialPlanningBrief;
  financialInvariants: {
    authoritativeWonRevenueUGX: number;
    isFinancialInvariantPreserved: boolean;
    targetReconciliationDiscrepancyUGX: number;
  };
}

// ============================================================================
// PHASE 18: COMMERCIAL EXECUTION & PLAN-TO-REVENUE AUTOMATION DOMAIN TYPES
// ============================================================================

export type CommercialExecutionPlanStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'APPROVED'
  | 'ACTIVE'
  | 'PAUSED'
  | 'COMPLETED'
  | 'CANCELLED';

export type ExecutionCommitmentType =
  | 'SALESPERSON'
  | 'TERRITORY'
  | 'PRODUCT'
  | 'STRATEGIC_ACCOUNT';

export type CommitmentPacingStatus =
  | 'ON_TRACK'
  | 'WATCH'
  | 'BEHIND'
  | 'CRITICAL'
  | 'COMPLETED';

export type ExecutionTaskType =
  | 'PROSPECTING'
  | 'FOLLOW_UP'
  | 'CALL'
  | 'WHATSAPP'
  | 'MEETING'
  | 'SITE_VISIT'
  | 'PROPOSAL'
  | 'RENEWAL'
  | 'EXPANSION'
  | 'ACCOUNT_REVIEW'
  | 'COLLECTION_OF_COMMERCIAL_REQUIREMENTS';

export type ExecutionTaskStatus =
  | 'PENDING'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'OVERDUE';

export type ExecutionSafetyClassification =
  | 'INFORMATION_ONLY'
  | 'RECOMMENDATION'
  | 'SAFE_AUTOMATION'
  | 'APPROVAL_REQUIRED'
  | 'SAFE_TO_EXECUTE';

export type ExecutionPriority =
  | 'URGENT'
  | 'HIGH'
  | 'NORMAL'
  | 'LOW';

export type ExecutionEscalationStatus =
  | 'NONE'
  | 'PENDING'
  | 'ESCALATED'
  | 'RESOLVED';

export type ExecutionVarianceType =
  | 'TARGET_MISSED'
  | 'REVENUE_PACING_BEHIND'
  | 'ACTIVITY_DEFICIT'
  | 'PIPELINE_COVERAGE_LOW'
  | 'HIGH_VALUE_TARGET_UNTOUCHED'
  | 'FOLLOW_UP_BACKLOG'
  | 'RENEWAL_EXECUTION_RISK'
  | 'TERRITORY_UNDERPERFORMANCE'
  | 'PRODUCT_UNDERPERFORMANCE'
  | 'REP_CAPACITY_CONSTRAINT'
  | 'STRATEGIC_ACCOUNT_EXECUTION_RISK';

export type ExecutionVarianceSeverity =
  | 'CRITICAL'
  | 'HIGH'
  | 'MEDIUM'
  | 'LOW';

export interface ExecutionActivityRequirement {
  prospectingCallsRequired: number;
  clientMeetingsRequired: number;
  proposalsRequired: number;
  stationOrSiteVisitsRequired: number;
  renewalReviewsRequired: number;
  estimatedHoursRequired: number;
}

export interface ExecutionCommitment {
  id: string;
  planId: string;
  companyId: string;
  commitmentType: ExecutionCommitmentType;
  entityId: string;
  entityName: string;
  targetUGX: number;
  realizedUGX: number;
  remainingUGX: number;
  pipelineContributionUGX: number;
  activityRequirement: ExecutionActivityRequirement;
  progressPercent: number;
  pacingPercent: number;
  varianceUGX: number;
  status: CommitmentPacingStatus;
  duePeriod: string;
  dueAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExecutionTask {
  id: string;
  planId: string;
  commitmentId?: string;
  companyId: string;
  ownerId: string;
  ownerName: string;
  targetEntityId?: string;
  targetEntityType?: 'LEAD' | 'OPPORTUNITY' | 'ACCOUNT' | 'TERRITORY';
  targetEntityName?: string;
  taskType: ExecutionTaskType;
  title: string;
  description: string;
  dueDate: string;
  priority: ExecutionPriority;
  financialImpactUGX: number;
  status: ExecutionTaskStatus;
  safetyClassification: ExecutionSafetyClassification;
  completedAt?: string;
  completedByUserId?: string;
  completedByUserName?: string;
  escalationStatus: ExecutionEscalationStatus;
  auditMetadata?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface ExecutionPlanApprovalMetadata {
  approvedByUserId: string;
  approvedByUserName: string;
  approvedByUserRole: UserRole;
  approvedAt: string;
  approvalNotes?: string;
}

export interface CommercialExecutionPlan {
  id: string;
  companyId: string;
  planningPeriod: ForecastPeriodType | string;
  sourcePlanId?: string;
  sourceSnapshotId?: string;
  status: CommercialExecutionPlanStatus;
  ownerId: string;
  ownerName: string;
  targetRevenueUGX: number;
  realizedRevenueUGX: number;
  remainingUGX: number;
  pacingPercent: number;
  version: number;
  executionStart: string;
  executionEnd: string;
  approvalMetadata?: ExecutionPlanApprovalMetadata;
  notes?: string;
  commitmentsCount: number;
  tasksCount: number;
  completedTasksCount: number;
  taskCompletionPercent: number;
  createdAt: string;
  updatedAt: string;
}

export interface ExecutionPacingMetric {
  dimension: 'STATION' | 'TERRITORY' | 'SALESPERSON' | 'PRODUCT' | 'STRATEGIC_ACCOUNT';
  dimensionId: string;
  dimensionName: string;
  targetUGX: number;
  expectedToDateUGX: number;
  realizedUGX: number;
  varianceToDateUGX: number;
  pacingPercent: number;
  status: CommitmentPacingStatus;
  daysElapsed: number;
  daysRemaining: number;
  totalDays: number;
  requiredDailyRunRateUGX: number;
  currentDailyRunRateUGX: number;
  pipelineCoverageRatio: number;
  projectedPeriodOutcomeUGX: number;
  isProjectedToHitTarget: boolean;
}

export interface ExecutionPacingSummary {
  companyId: string;
  period: string;
  asOfDate: string;
  stationPacing: ExecutionPacingMetric;
  territoryPacing: ExecutionPacingMetric[];
  salespersonPacing: ExecutionPacingMetric[];
  productPacing: ExecutionPacingMetric[];
  strategicAccountPacing: ExecutionPacingMetric[];
  aggregateHealthStatus: CommitmentPacingStatus;
}

export interface ReconciliationDimensionRow {
  dimension: 'STATION' | 'TERRITORY' | 'SALESPERSON' | 'PRODUCT' | 'STRATEGIC_ACCOUNT';
  id: string;
  name: string;
  plannedUGX: number;
  actualUGX: number;
  varianceUGX: number;
  variancePercent: number;
  pacingPercent: number;
  reconciled: boolean;
  sourceMetadata: {
    closedWonDealCount: number;
    pipelineOpportunitiesCount: number;
    verifiedClosedWonRevenueUGX: number;
  };
}

export interface PlanVsActualReconciliation {
  companyId: string;
  period: string;
  totalPlannedRevenueUGX: number;
  totalAuthoritativeActualRevenueUGX: number;
  totalVarianceUGX: number;
  netAttainmentPercent: number;
  isStrictlyReconciled: boolean;
  reconciliationDiscrepancyUGX: number;
  breakdown: {
    station: ReconciliationDimensionRow;
    territories: ReconciliationDimensionRow[];
    salespeople: ReconciliationDimensionRow[];
    products: ReconciliationDimensionRow[];
    strategicAccounts: ReconciliationDimensionRow[];
  };
}

export interface ExecutionVarianceSignal {
  id: string;
  planId: string;
  companyId: string;
  ruleId: string;
  varianceType: ExecutionVarianceType;
  severity: ExecutionVarianceSeverity;
  financialImpactUGX: number;
  sourceEntity: string;
  description: string;
  recommendedAction: string;
  safetyClassification: ExecutionSafetyClassification;
  resolved: boolean;
  detectedAt: string;
  resolvedAt?: string;
  linkedEngine: 'OPPORTUNITY_RADAR' | 'REVENUE_OPS' | 'FOLLOW_UP' | 'RETENTION' | 'STRATEGY' | 'COMMAND_CENTER';
}

export interface ExecutionCorrectiveAction {
  id: string;
  varianceSignalId: string;
  title: string;
  category: 'PIPELINE_ACCELERATION' | 'TERRITORY_INTERVENTION' | 'PRODUCT_BLITZ' | 'RETENTION_GUARD' | 'ACTIVITY_CADENCE';
  description: string;
  targetAccountOrRep: string;
  financialImpactUGX: number;
  urgency: 'IMMEDIATE' | 'THIS_WEEK' | 'THIS_MONTH';
  safetyClassification: ExecutionSafetyClassification;
  requiresApproval: boolean;
  assignedOwner: string;
  upstreamHandoff: {
    targetModule: 'RADAR' | 'QUEUE' | 'RETENTION' | 'STRATEGY';
    actionPayload: Record<string, any>;
  };
}

export interface ExecutionEscalationItem {
  id: string;
  planId: string;
  companyId: string;
  reason: string;
  severity: ExecutionVarianceSeverity;
  financialExposureUGX: number;
  originatingEntity: string;
  assignedEscalationOwner: string;
  status: ExecutionEscalationStatus;
  resolution?: string;
  timestamp: string;
}

export interface ExecutionAuditLogEntry {
  id: string;
  planId: string;
  companyId: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: 'PLAN' | 'COMMITMENT' | 'TASK' | 'VARIANCE' | 'ESCALATION';
  entityId: string;
  previousState?: Record<string, any> | null;
  newState?: Record<string, any> | null;
  reason?: string;
  idempotencyKey?: string;
  timestamp: string;
}

export interface AICommercialExecutionBrief {
  companyId: string;
  period: string;
  executiveSummary: string;
  executionVelocityAssessment: string;
  criticalPacingRisks: Array<{
    area: string;
    gapUGX: number;
    severity: ExecutionVarianceSeverity;
    remediation: string;
  }>;
  accountabilityAndRepFocus: string;
  priorityExecutionDirectives: Array<{
    directive: string;
    targetRepOrTerritory: string;
    impactUGX: number;
    urgency: 'IMMEDIATE' | 'THIS_WEEK' | 'THIS_MONTH';
  }>;
  crossModuleInterventions: string;
  claims: Array<{
    tag: string;
    type: EpistemicClassification;
    statement: string;
    groundingEvidence?: string;
  }>;
  isAdvisory: true;
  isGrounded: true;
  confidence: number;
  insufficientEvidence: boolean;
  generatedAt: string;
}

export interface CommercialExecutionOverview {
  companyId: string;
  period: ForecastPeriodType | string;
  asOfDate: string;
  activePlan: CommercialExecutionPlan | null;
  allPlans: CommercialExecutionPlan[];
  commitments: ExecutionCommitment[];
  tasks: ExecutionTask[];
  pacing: ExecutionPacingSummary;
  reconciliation: PlanVsActualReconciliation;
  variances: ExecutionVarianceSignal[];
  correctiveActions: ExecutionCorrectiveAction[];
  escalations: ExecutionEscalationItem[];
  recentAuditLogs: ExecutionAuditLogEntry[];
  aiBrief?: AICommercialExecutionBrief;
  roleScopedSummary: {
    userRole: UserRole;
    userId: string;
    myPendingTasksCount: number;
    myOverdueTasksCount: number;
    myCompletedTasksCount: number;
    myCommitmentTargetUGX: number;
    myCommitmentRealizedUGX: number;
    myPacingPercent: number;
    myPacingStatus: CommitmentPacingStatus;
  };
  financialInvariants: {
    authoritativeWonRevenueUGX: number;
    executionRealizedRevenueUGX: number;
    isFinancialInvariantPreserved: boolean;
    reconciliationDiscrepancyUGX: number;
  };
}

// ============================================================================
// Phase 19: Commercial Performance Operating System & Continuous Optimization
// ============================================================================

export type PerformanceCycleStatus =
  | 'OPEN'
  | 'IN_REVIEW'
  | 'DIAGNOSED'
  | 'ACTION_REQUIRED'
  | 'ACTION_IN_PROGRESS'
  | 'VALIDATING'
  | 'CLOSED'
  | 'REOPENED';

export type PerformanceCadence = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'QUARTERLY';

export type ScorecardDimensionKey =
  | 'revenueAttainment'
  | 'pipelineCoverage'
  | 'pipelineVelocity'
  | 'forecastAccuracy'
  | 'executionCompletion'
  | 'followUpDiscipline'
  | 'customerRetention'
  | 'expansionPerformance'
  | 'strategicAccountHealth'
  | 'productMixHealth'
  | 'territoryCoverage';

export type PerformanceScoreGrade =
  | 'EXCELLENT'
  | 'GOOD'
  | 'ADEQUATE'
  | 'UNDERPERFORMING'
  | 'CRITICAL'
  | 'EXEMPLARY'
  | 'HEALTHY'
  | 'WATCH';
export type PerformanceTrendDirection = 'IMPROVING' | 'STABLE' | 'DETERIORATING';

export interface ScorecardDimensionMetric {
  key: ScorecardDimensionKey;
  name: string;
  score: number; // [0, 100]
  weight: number; // 0.0 - 1.0
  weightedScore: number;
  grade: PerformanceScoreGrade;
  sourceModule: string;
  rawMetrics: Record<string, number | string | boolean>;
  description: string;
}

export interface CommercialPerformanceScorecard {
  overallScore: number; // [0, 100]
  overallPerformanceScore?: number;
  grade: PerformanceScoreGrade;
  trend: PerformanceTrendDirection;
  dimensions: Record<ScorecardDimensionKey, ScorecardDimensionMetric>;
  weights: Record<ScorecardDimensionKey, number>;
  asOfDate: string;
  period: string;
  companyId: string;
  realizedRevenueUGX?: number;
  targetQuotaUGX?: number;
  reconciliation?: {
    crmWonRevenueUGX: number;
    scorecardAttainmentRevenueUGX: number;
    reconciliationDiscrepancyUGX: number;
    isReconciled: boolean;
  };
}

export type RootCauseClassification =
  | 'LOW_PIPELINE'
  | 'LOW_CONVERSION'
  | 'LONG_SALES_CYCLE'
  | 'FOLLOW_UP_FAILURE'
  | 'PROPOSAL_STALL'
  | 'NEGOTIATION_STALL'
  | 'TERRITORY_UNDERPERFORMANCE'
  | 'PRODUCT_UNDERPERFORMANCE'
  | 'REP_CAPACITY'
  | 'CUSTOMER_CHURN'
  | 'RENEWAL_FAILURE'
  | 'BUDGET_CONSTRAINT'
  | 'FORECAST_ERROR'
  | 'EXECUTION_GAP'
  | 'STRATEGIC_INITIATIVE_BLOCKED';

export interface RootCauseDiagnosis {
  id: string;
  classification: RootCauseClassification;
  title: string;
  targetEntityType: 'SALESPERSON' | 'TERRITORY' | 'PRODUCT' | 'ACCOUNT' | 'PIPELINE' | 'STATION';
  targetEntityId: string;
  targetEntityName: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  confidence: number; // [0, 100]
  financialImpactUGX: number;
  evidence: string[];
  sourceModule: string;
  recommendedRemediation: string;
  epistemicClassification: EpistemicClassification;
  detectedAt: string;
}

export type CorrectiveActionPlanStatus =
  | 'PROPOSED'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

export type InterventionEffectiveness =
  | 'EFFECTIVE'
  | 'HIGHLY_EFFECTIVE'
  | 'PARTIALLY_EFFECTIVE'
  | 'INEFFECTIVE'
  | 'INCONCLUSIVE'
  | 'INSUFFICIENT_DATA';

export interface PerformanceCorrectiveAction {
  id: string;
  cycleId?: string;
  companyId: string;
  rootCauseId?: string;
  sourceVarianceId?: string;
  executionTaskId?: string;
  title: string;
  description: string;
  ownerId: string;
  ownerName: string;
  priority: ExecutionPriority;
  dueDate: string;
  expectedImpactUGX: number;
  financialExposureUGX: number;
  safetyClassification: ExecutionSafetyClassification;
  status: CorrectiveActionPlanStatus | 'PLANNED' | 'OPEN';
  originatingModule: 'RADAR' | 'RETENTION' | 'STRATEGY' | 'EXECUTION' | 'FORECAST' | 'SALES_ANALYTICS';
  interventionType: string;
  baselineMetrics: Record<string, number | string>;
  outcomeMetrics?: Record<string, number | string> | null;
  actualOutcomeMetrics?: Record<string, any> | null;
  effectiveness?: InterventionEffectiveness;
  effectivenessResult: InterventionEffectiveness;
  effectivenessNotes?: string;
  completedAt?: string;
  completedByUserId?: string;
  createdAt: string;
  updatedAt: string;
}

export type ManagementInterventionStatus = 'ACTIVE' | 'UNDER_REVIEW' | 'RESOLVED' | 'CLOSED';

export interface ManagementIntervention {
  id: string;
  cycleId?: string;
  companyId: string;
  title: string;
  reason: string;
  justification: string;
  managerId: string;
  managerName: string;
  targetEntityId: string;
  targetEntityType: 'SALESPERSON' | 'TERRITORY' | 'PRODUCT' | 'ACCOUNT' | 'INITIATIVE' | 'STATION';
  targetEntityName: string;
  financialExposureUGX: number;
  expectedOutcome: string;
  startDate: string;
  deadline: string;
  status: ManagementInterventionStatus;
  resultClassification: InterventionEffectiveness;
  resolutionNotes?: string;
  evidence: string[];
  auditTrail: Array<{
    actorId: string;
    actorName: string;
    action: string;
    timestamp: string;
    notes?: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface DailyCommercialControlRoom {
  companyId: string;
  asOfDate: string;
  period: string;
  remainingDaysInMonth?: number;
  dailyRequiredRunRateUGX?: number;
  revenue: {
    actualRevenueUGX: number;
    targetToDateUGX: number;
    revenueGapUGX: number;
    dailyRequiredRunRateUGX: number;
    pacingPercent: number;
    pacingStatus: CommitmentPacingStatus;
  };
  pipeline: {
    activePipelineUGX: number;
    weightedPipelineUGX: number;
    pipelineCoverageRatio: number;
    stalledOpportunitiesCount: number;
    stalledOpportunitiesValueUGX: number;
    overdueFollowUpsCount: number;
  };
  execution: {
    tasksDueTodayCount: number;
    overdueTasksCount: number;
    completionRatePercent: number;
    criticalExecutionBlockersCount: number;
  };
  retention: {
    renewalsApproaching30DaysCount: number;
    renewalsOverdueCount: number;
    revenueAtRiskUGX: number;
    expansionOpportunitiesCount: number;
    expansionPipelineUGX: number;
  };
  strategic: {
    blockedInitiativesCount: number;
    criticalAccountsAtRiskCount: number;
    executiveActionsCount: number;
  };
  forecast: {
    currentForecastUGX: number;
    quotaGapUGX: number;
    forecastConfidenceScore: number;
    forecastMovementUGX: number;
    movementDirection: 'UP' | 'DOWN' | 'NEUTRAL';
  };
  topUrgentActions: PerformanceCorrectiveAction[];
}

export interface WeeklyBusinessReviewSummary {
  id: string;
  cycleId: string;
  companyId: string;
  period: string;
  reviewType: 'WEEKLY_BUSINESS_REVIEW' | 'MONTHLY_REVIEW' | 'CADENCE_SYNC';
  status: 'DRAFT' | 'IN_REVIEW' | 'FINALIZED';
  reviewedByUserId?: string;
  reviewedByName?: string;
  reviewedByUserRole?: UserRole;
  reviewedAt?: string;
  revenuePerformance: {
    weeklyProRataTargetUGX: number;
    weeklyRealizedUGX: number;
    weeklyAttainmentPercent: number;
    weeklyGapUGX: number;
    pacingStatus: CommitmentPacingStatus;
  };
  pipelineMovement: {
    startPipelineUGX: number;
    currentPipelineUGX: number;
    deltaPipelineUGX: number;
    newOpportunitiesCount: number;
    stagedProgressionCount: number;
  };
  forecastMovement: {
    previousForecastUGX: number;
    currentForecastUGX: number;
    movementUGX: number;
    confidenceScore: number;
  };
  executionVelocity: {
    tasksAssignedCount: number;
    tasksCompletedCount: number;
    velocityCompletionRate: number;
    overdueBacklogCount: number;
  };
  keyWins: Array<{
    opportunityId: string;
    title: string;
    clientName: string;
    amountUGX: number;
    repName: string;
    closedAt: string;
  }>;
  keyLosses: Array<{
    opportunityId: string;
    title: string;
    clientName: string;
    amountUGX: number;
    reason: string;
    repName: string;
  }>;
  stalledDeals: Array<{
    opportunityId: string;
    title: string;
    clientName: string;
    amountUGX: number;
    stage: string;
    daysInStage: number;
    recoveryAction: string;
  }>;
  renewalRisks: Array<{
    accountId: string;
    accountName: string;
    exposureUGX: number;
    riskLevel: string;
    nextAction: string;
  }>;
  expansionWins: Array<{
    accountId: string;
    accountName: string;
    addedValueUGX: number;
    product: string;
  }>;
  territoryDeltas: Array<{
    territory: string;
    targetUGX: number;
    quotaUGX?: number;
    realizedUGX: number;
    actualUGX?: number;
    varianceUGX?: number;
    attainmentPercent: number;
    pacingStatus: string;
  }>;
  productDeltas: Array<{
    product: string;
    targetUGX: number;
    quotaUGX?: number;
    realizedUGX: number;
    actualUGX?: number;
    varianceUGX?: number;
    attainmentPercent: number;
    pipelineUGX: number;
  }>;
  repLeaderboard: Array<{
    repId: string;
    repName: string;
    quotaUGX: number;
    targetUGX?: number;
    realizedUGX: number;
    actualUGX?: number;
    wonRevenueUGX?: number;
    attainmentPercent: number;
    executionScore: number;
    pacingStatus: string;
  }>;
  strategicAccountHealth: Array<{
    accountId: string;
    accountName: string;
    healthScore: number;
    revenueUGX: number;
    status: string;
  }>;
  unresolvedInterventions: Array<{
    id: string;
    title: string;
    manager: string;
    deadline: string;
    exposureUGX: number;
  }>;
  notes?: string;
  finalizedSnapshotId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExecutiveAttentionItem {
  id: string;
  category:
    | 'CRITICAL_REVENUE_GAP'
    | 'FORECAST_FAILURE'
    | 'HIGH_REVENUE_AT_RISK'
    | 'STRATEGIC_ACCOUNT_RISK'
    | 'RENEWAL_RISK'
    | 'PIPELINE_COLLAPSE'
    | 'TERRITORY_FAILURE'
    | 'PRODUCT_DECLINE'
    | 'EXECUTION_FAILURE'
    | 'STRATEGIC_INITIATIVE_BLOCKED'
    | 'CAPACITY_CONSTRAINT';
  title: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  financialImpactUGX: number;
  urgency: 'IMMEDIATE' | 'THIS_WEEK' | 'THIS_MONTH';
  dueAt: string;
  targetEntityId: string;
  targetEntityType: string;
  targetEntityName: string;
  evidence: string;
  recommendedAction: string;
  assignedOwner: string;
  sourceModule: string;
}

export interface CommercialPerformanceHeatmap {
  territories: Array<{
    territory: string;
    territoryName?: string;
    targetUGX: number;
    quotaUGX?: number;
    realizedUGX: number;
    remainingUGX: number;
    varianceUGX: number;
    pipelineUGX: number;
    forecastUGX: number;
    executionRatePercent: number;
    pacingStatus: CommitmentPacingStatus;
  }>;
  products: Array<{
    product: ProductServiceType | string;
    productName: string;
    targetUGX: number;
    realizedUGX: number;
    pipelineUGX: number;
    conversionPercent: number;
    growthPercent: number;
    pacingStatus: CommitmentPacingStatus;
  }>;
  salespeople: Array<{
    repId: string;
    repName: string;
    quotaUGX: number;
    realizedUGX: number;
    attainmentPercent: number;
    pipelineUGX: number;
    taskCompletionPercent: number;
    forecastUGX: number;
    pacingStatus: CommitmentPacingStatus;
  }>;
  strategicAccounts: Array<{
    accountId: string;
    accountName: string;
    realizedUGX: number;
    renewalRiskLevel: string;
    expansionPotentialUGX: number;
    clvUGX: number;
    healthScore: number;
    status: string;
  }>;
}

export interface PerformanceAnomalySignal {
  id: string;
  anomalyType:
    | 'SUDDEN_REVENUE_DROP'
    | 'PIPELINE_COLLAPSE'
    | 'CONVERSION_DEVIATION'
    | 'SALES_CYCLE_SURGE'
    | 'EXECUTION_BACKLOG_SPIKE'
    | 'TERRITORY_STALL'
    | 'PRODUCT_MIX_SHIFT'
    | 'FORECAST_DIVERGENCE';
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  targetEntityId: string;
  targetEntityType: string;
  targetEntityName: string;
  baselineValue: number;
  observedValue: number;
  deviationPercent: number;
  thresholdPercent: number;
  financialRelevanceUGX: number;
  description: string;
  recommendedRemediation: string;
  detectedAt: string;
  acknowledged: boolean;
}

export interface ForecastFeedbackSignal {
  companyId?: string;
  period: string;
  historicalForecastUGX: number;
  actualRealizedUGX: number;
  forecastUGX?: number;
  realizedWonUGX?: number;
  varianceUGX?: number;
  forecastDeviationPercent: number;
  direction: 'OVERESTIMATED' | 'UNDERESTIMATED' | 'ACCURATE';
  pipelineConversionDeviation: number;
  salesCycleDeviationDays: number;
  recommendedForecastCalibrationFactor: number;
  notes: string;
}

export interface PlanAmendmentRecommendation {
  planId?: string;
  isAmendmentRecommended?: boolean;
  recommendationType:
    | 'NO_CHANGE'
    | 'MONITOR'
    | 'OPERATIONAL_CORRECTION'
    | 'PLAN_AMENDMENT'
    | 'BUDGET_REALLOCATION'
    | 'TARGET_REALLOCATION'
    | 'TERRITORY_INTERVENTION'
    | 'PRODUCT_STRATEGY_ADJUSTMENT';
  confidence: number;
  rationale: string;
  proposedModifications: string[];
  financialImpactUGX: number;
  requiresApproval: boolean;
  isAdvisoryOnly: true;
}

export interface AIPerformanceAdvisorBrief {
  companyId: string;
  period: string;
  executivePerformanceSummary: string;
  executiveSummary?: string;
  summary?: string;
  advisoryDisclaimer?: string;
  scorecardDiagnosis?: string;
  rootCauseSyntheses: Array<{
    classification: string;
    entity: string;
    impactUGX: number;
    evidence: string;
  }>;
  rootCauseAnalysis?: Array<{
    classification: string;
    entity: string;
    impactUGX: number;
    evidence: string;
  }>;
  priorityInterventions: Array<{
    title: string;
    owner: string;
    deadline: string;
    impactUGX: number;
    urgency: string;
  }>;
  wbrHighlights: string;
  forecastAndPlanGuidance: string;
  claims: Array<{
    tag: string;
    type: EpistemicClassification;
    statement: string;
    groundingEvidence?: string;
  }>;
  keyFindings?: Array<{
    epistemicStatus: string;
    statement?: string;
    text?: string;
    groundedEvidence?: string[];
  }>;
  recommendedActions?: Array<{
    epistemicStatus: string;
    title?: string;
    action?: string;
  }>;
  isAdvisory: true;
  isAdvisoryOnly?: boolean;
  isGrounded: true;
  confidence: number;
  insufficientEvidence: boolean;
  generatedAt: string;
}

export interface CommercialPerformanceCycleRecord {
  id: string;
  companyId: string;
  cadence: PerformanceCadence;
  period: string;
  startDate: string;
  endDate: string;
  status: PerformanceCycleStatus;
  ownerId: string;
  ownerName: string;
  overallScore: number;
  targetRevenueUGX: number;
  realizedRevenueUGX: number;
  remainingUGX: number;
  gapUGX: number;
  forecastRevenueUGX: number;
  pipelineCoverageRatio: number;
  executionCompletionRate: number;
  version: number;
  metadata?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface CommercialPerformanceOverview {
  companyId: string;
  period: string;
  cadence: PerformanceCadence;
  asOfDate: string;
  activeCycle: CommercialPerformanceCycleRecord | null;
  currentCycle?: CommercialPerformanceCycleRecord | null;
  allCycles: CommercialPerformanceCycleRecord[];
  scorecard: CommercialPerformanceScorecard;
  dailyControlRoom: DailyCommercialControlRoom;
  weeklyBusinessReview: WeeklyBusinessReviewSummary | null;
  weeklyReview?: WeeklyBusinessReviewSummary | null;
  rootCauses: RootCauseDiagnosis[];
  correctiveActions: PerformanceCorrectiveAction[];
  interventions: ManagementIntervention[];
  executiveAttentionQueue: ExecutiveAttentionItem[];
  heatmap: CommercialPerformanceHeatmap;
  anomalies: PerformanceAnomalySignal[];
  forecastFeedback: ForecastFeedbackSignal;
  amendmentRecommendation: PlanAmendmentRecommendation;
  planAmendmentRecommendation?: PlanAmendmentRecommendation;
  aiBrief?: AIPerformanceAdvisorBrief;
  advisorBrief?: AIPerformanceAdvisorBrief;
  roleScopedData: {
    userRole: UserRole;
    userId: string;
    myScore: number;
    myAttainmentPercent: number;
    myActiveActionsCount: number;
    myInterventionsCount: number;
  };
  financialInvariants: {
    authoritativeWonRevenueUGX: number;
    performanceRealizedRevenueUGX: number;
    isFinancialInvariantPreserved: boolean;
    discrepancyUGX: number;
  };
}
