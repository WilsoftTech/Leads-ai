import { z } from 'zod';
import { ProductServiceType } from '../../types';

export const StatementClassificationSchema = z.enum(['FACT', 'INFERENCE', 'RECOMMENDATION', 'UNKNOWN']);
export const ConfidenceLevelSchema = z.enum(['HIGH', 'MEDIUM', 'LOW']);
export const SignalUrgencySchema = z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']);
export const OpportunitySignalTypeSchema = z.enum([
  'CONFIRMED_SIGNAL',
  'POSSIBLE_SIGNAL',
  'NO_CLEAR_SIGNAL',
  'INSUFFICIENT_INFORMATION',
]);

export const SourceTypeSchema = z.enum([
  'OFFICIAL_WEBSITE',
  'PUBLIC_REGISTRY',
  'SOCIAL_MEDIA',
  'PUBLIC_DIRECTORY',
  'CRM_RECORD',
  'RADIO_MARKET_INTELLIGENCE',
  'FIELD_REPORT',
  'UNKNOWN',
]);

export const ProductServiceTypeSchema = z.enum([
  'SPOT_CAMPAIGN',
  'LIVE_PRESENTER_MENTION',
  'PROGRAM_SPONSORSHIP',
  'ROADSHOW_REMOTE_BROADCAST',
  'OUTSIDE_BROADCAST_OB',
  'OUTSIDE_BROADCAST',
  'OUTSIDE_BROADCAST_LIVE',
  'DIGITAL_PLUS_ON_AIR',
  'DIGITAL_SOCIAL_COMBO',
  'DIGITAL_SOCIAL_MEDIA_BUNDLE',
  'NEWS_BULLETIN_SPONSORSHIP',
  'SPECIAL_ANNOUNCEMENT',
  'TALKSHOW_FEATURE',
  'TALKSHOW_SPONSORSHIP',
  'SPORTS_DESK_SPONSORSHIP',
  'MORNING_DRIVE_PRIME_SPOT',
  'EVENING_DRIVE_SPOT',
  'ROTATIONAL_SPOT_BUNDLE',
  'CUSTOM_ACTIVATION_EVENT',
  'PRESENTER_ENDORSEMENT',
]);

export const ResearchSourceSchema = z.object({
  url: z.string().optional().or(z.literal('')),
  title: z.string().optional().or(z.literal('')),
  sourceType: SourceTypeSchema.default('UNKNOWN'),
  accessedAt: z.string(),
  claimSupported: z.string(),
  confidence: ConfidenceLevelSchema,
});

export const BusinessSignalSchema = z.object({
  signal: z.string(),
  classification: StatementClassificationSchema,
  evidence: z.string(),
  confidence: ConfidenceLevelSchema,
});

export const MarketingSignalSchema = z.object({
  signal: z.string(),
  classification: StatementClassificationSchema,
  evidence: z.string(),
  confidence: ConfidenceLevelSchema,
});

export const AdvertisingOpportunityBriefSchema = z.object({
  exists: z.boolean(),
  signalType: OpportunitySignalTypeSchema,
  rationale: z.string(),
  urgency: SignalUrgencySchema,
  confidence: ConfidenceLevelSchema,
});

export const BoonaFitBriefSchema = z.object({
  rationale: z.string(),
  targetAudienceInWesternUganda: z.string(),
  keySubRegions: z.array(z.string()).default([]),
  confidence: ConfidenceLevelSchema,
});

export const RecommendedProductBriefSchema = z.object({
  product: ProductServiceTypeSchema,
  productName: z.string(),
  rationale: z.string(),
  confidence: ConfidenceLevelSchema,
});

export const DecisionMakerGuidanceSchema = z.object({
  role: z.string(),
  suggestedTitle: z.string(),
  name: z.string().optional(),
  evidence: z.string(),
  confidence: ConfidenceLevelSchema,
  isConfirmedInCRM: z.boolean().default(false),
});

export const AnticipatedObjectionSchema = z.object({
  objection: z.string(),
  counterStrategy: z.string(),
});

export const RecommendedApproachBriefSchema = z.object({
  objective: z.string(),
  suggestedHooks: z.array(z.string()).default([]),
  talkingPoints: z.array(z.string()).default([]),
  anticipatedObjections: z.array(AnticipatedObjectionSchema).default([]),
  nextActionRecommendation: z.string(),
});

export const StructuredSalesBriefSchema = z.object({
  companyOverview: z.object({
    summary: z.string(),
    industry: z.string(),
    locations: z.array(z.string()).default([]),
    targetCustomers: z.string(),
  }),
  businessSignals: z.array(BusinessSignalSchema).default([]),
  marketingSignals: z.array(MarketingSignalSchema).default([]),
  advertisingOpportunity: AdvertisingOpportunityBriefSchema,
  boonaFit: BoonaFitBriefSchema,
  recommendedProducts: z.array(RecommendedProductBriefSchema).default([]),
  decisionMakers: z.array(DecisionMakerGuidanceSchema).default([]),
  recommendedApproach: RecommendedApproachBriefSchema,
  uncertainties: z.array(z.string()).default([]),
  sources: z.array(ResearchSourceSchema).default([]),
  overallConfidence: ConfidenceLevelSchema,
});

export type ValidatedSalesBrief = z.infer<typeof StructuredSalesBriefSchema>;

/**
 * Validates a raw JSON object against the StructuredSalesBriefSchema.
 * Throws a detailed ZodError if invalid.
 */
export function validateStructuredSalesBrief(rawJson: unknown): ValidatedSalesBrief {
  return StructuredSalesBriefSchema.parse(rawJson);
}
