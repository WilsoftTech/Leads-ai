import { ProductServiceType, SalesPriority, LeadTemperature } from '../../types';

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
  keySubRegions: string[]; // e.g. ["Ankole", "Kigezi", "Bunyoro"]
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

export interface LeadResearchContext {
  leadId: string;
  companyId?: string | null;
  companyName: string;
  industry: string;
  district: string;
  region?: string;
  location?: string | null;
  website?: string | null;
  phone?: string | null;
  email?: string | null;
  notes?: string | null;
  advertisingObjective?: string | null;
  advertisingTrigger?: string | null;
  deterministicScore?: number;
  temperature?: LeadTemperature;
  salesPriority?: SalesPriority;
  existingContacts?: Array<{ name: string; jobTitle?: string | null; phone: string; decisionRole: string }>;
  previousActivities?: Array<{ type: string; subject: string; outcome?: string | null; performedAt: string }>;
}

export interface ResearchExecutionResult {
  brief: StructuredSalesBrief;
  model: string;
  tokensUsed?: { promptTokens?: number; completionTokens?: number; totalTokens?: number };
  durationMs: number;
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
