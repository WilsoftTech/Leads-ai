import { z } from 'zod';
import {
  StatementClassificationSchema,
  ConfidenceLevelSchema,
  SignalUrgencySchema,
  OpportunitySignalTypeSchema,
  ProductServiceTypeSchema,
  ResearchSourceSchema,
} from './schema';

export const PitchFormatSchema = z.enum([
  'PHONE_OPENING',
  'WHATSAPP_DRAFT',
  'EMAIL_DRAFT',
  'MEETING_OPENING',
  'FOLLOW_UP_DRAFT',
]);
export type PitchFormat = z.infer<typeof PitchFormatSchema>;

export const ObjectionCategorySchema = z.enum([
  'PRICE',
  'ALREADY_ADVERTISE_ELSEWHERE',
  'NOT_INTERESTED',
  'SEND_RATE_CARD',
  'NEED_TO_THINK',
  'CALL_LATER',
  'NO_BUDGET',
  'BAD_TIMING',
  'NEED_OWNER_APPROVAL',
  'ALREADY_HAVE_AGENCY',
  'OTHER',
]);
export type ObjectionCategory = z.infer<typeof ObjectionCategorySchema>;

export const DiscoveryCategorySchema = z.enum([
  'BUSINESS_OBJECTIVE',
  'AUDIENCE',
  'MARKETING',
  'TIMING',
  'CURRENT_CHANNELS',
  'CAMPAIGN',
  'REGIONAL_REACH',
  'DECISION_PROCESS',
]);
export type DiscoveryCategory = z.infer<typeof DiscoveryCategorySchema>;

export const DiscoveryQuestionItemSchema = z.object({
  category: DiscoveryCategorySchema,
  question: z.string(),
  rationale: z.string(),
  targetDiscoveryGoal: z.string(),
});
export type DiscoveryQuestionItem = z.infer<typeof DiscoveryQuestionItemSchema>;

export const PitchArtifactSchema = z.object({
  format: PitchFormatSchema,
  channel: z.enum(['PHONE', 'WHATSAPP', 'EMAIL', 'MEETING', 'IN_PERSON']),
  objective: z.string(),
  subject: z.string().optional(),
  opening: z.string(),
  body: z.string(),
  callToAction: z.string(),
  signature: z.string().optional(),
  recommendedProduct: ProductServiceTypeSchema.optional(),
  talkingPoints: z.array(z.string()).default([]),
  supportingFacts: z.array(z.string()).default([]),
  uncertainties: z.array(z.string()).default([]),
  confidence: ConfidenceLevelSchema,
});
export type PitchArtifact = z.infer<typeof PitchArtifactSchema>;

export const CallPreparationArtifactSchema = z.object({
  objective: z.string(),
  whyThisLead: z.string(),
  whyNow: z.string(),
  keyFacts: z.array(z.string()).default([]),
  recommendedProduct: ProductServiceTypeSchema,
  recommendedProductName: z.string(),
  openingLine: z.string(),
  discoveryQuestions: z.array(z.string()).default([]),
  likelyObjections: z.array(
    z.object({
      objection: z.string(),
      responseStrategy: z.string(),
      suggestedResponse: z.string(),
    })
  ).default([]),
  desiredNextStep: z.string(),
  confidence: ConfidenceLevelSchema,
});
export type CallPreparationArtifact = z.infer<typeof CallPreparationArtifactSchema>;

export const MeetingPreparationArtifactSchema = z.object({
  meetingObjective: z.string(),
  prospectSummary: z.string(),
  businessNeeds: z.array(z.string()).default([]),
  recommendedAgenda: z.array(
    z.object({
      stepNumber: z.number(),
      topic: z.string(),
      durationMinutes: z.number(),
      objective: z.string(),
    })
  ).default([]),
  discoveryQuestions: z.array(DiscoveryQuestionItemSchema).default([]),
  recommendedProducts: z.array(
    z.object({
      product: ProductServiceTypeSchema,
      productName: z.string(),
      rationale: z.string(),
    })
  ).default([]),
  likelyObjections: z.array(
    z.object({
      category: ObjectionCategorySchema,
      objection: z.string(),
      responseStrategy: z.string(),
      suggestedResponse: z.string(),
      followUpQuestion: z.string(),
    })
  ).default([]),
  desiredOutcome: z.string(),
  nextStepRecommendation: z.string(),
  confidence: ConfidenceLevelSchema,
});
export type MeetingPreparationArtifact = z.infer<typeof MeetingPreparationArtifactSchema>;

export const ObjectionAnalysisArtifactSchema = z.object({
  objectionCategory: ObjectionCategorySchema,
  isRecordedInCRM: z.boolean(),
  objectionText: z.string(),
  likelyMeaning: z.string(),
  responseStrategy: z.string(),
  suggestedResponse: z.string(),
  followUpQuestion: z.string(),
  confidence: ConfidenceLevelSchema,
});
export type ObjectionAnalysisArtifact = z.infer<typeof ObjectionAnalysisArtifactSchema>;

export const FollowUpDraftArtifactSchema = z.object({
  followUpObjective: z.string(),
  recommendedChannel: z.enum(['WHATSAPP', 'EMAIL', 'PHONE', 'IN_PERSON']),
  recommendedTiming: z.string(),
  subject: z.string().optional(),
  messageDraft: z.string(),
  keyPointReinforced: z.string(),
  desiredOutcome: z.string(),
  confidence: ConfidenceLevelSchema,
});
export type FollowUpDraftArtifact = z.infer<typeof FollowUpDraftArtifactSchema>;

export const MeetingNotesAnalysisArtifactSchema = z.object({
  summary: z.string(),
  recordedFacts: z.array(z.string()).default([]),
  inferredNeeds: z.array(z.string()).default([]),
  objectionsRaised: z.array(
    z.object({
      objection: z.string(),
      sentiment: z.enum(['HARD_BLOCK', 'NEGOTIABLE', 'INFORMATION_REQUEST']),
      context: z.string(),
    })
  ).default([]),
  commitmentsMade: z.array(
    z.object({
      byWhom: z.enum(['SALESPERSON', 'PROSPECT']),
      commitment: z.string(),
      timeline: z.string().optional(),
    })
  ).default([]),
  actionItems: z.array(
    z.object({
      item: z.string(),
      assignee: z.string(),
      urgency: SignalUrgencySchema,
    })
  ).default([]),
  openQuestions: z.array(z.string()).default([]),
  recommendedNextAction: z.string(),
  suggestedFollowUpDraft: z.string(),
  confidence: ConfidenceLevelSchema,
});
export type MeetingNotesAnalysisArtifact = z.infer<typeof MeetingNotesAnalysisArtifactSchema>;

export const AISalesExecutionBriefSchema = z.object({
  prospectSummary: z.string(),
  whyThisLead: z.string(),
  whyNow: z.object({
    urgency: SignalUrgencySchema,
    triggers: z.array(z.string()).default([]),
    evidence: z.string(),
  }),
  whatToSell: z.object({
    primaryProduct: ProductServiceTypeSchema,
    primaryProductName: z.string(),
    rationale: z.string(),
    secondaryProducts: z.array(
      z.object({
        product: ProductServiceTypeSchema,
        productName: z.string(),
        rationale: z.string(),
      })
    ).default([]),
  }),
  whoToApproach: z.object({
    contactName: z.string().optional(),
    recommendedRole: z.string(),
    suggestedTitle: z.string(),
    isConfirmedInCRM: z.boolean(),
    approachGuidance: z.string(),
    confidence: ConfidenceLevelSchema,
  }),
  whatToSay: z.object({
    personalizedOpening: z.string(),
    coreValueProposition: z.string(),
    keyTalkingPoints: z.array(z.string()).default([]),
  }),
  whatToAsk: z.array(DiscoveryQuestionItemSchema).default([]),
  whatCouldGoWrong: z.array(
    z.object({
      category: ObjectionCategorySchema,
      objection: z.string(),
      likelyMeaning: z.string(),
      responseStrategy: z.string(),
      suggestedResponse: z.string(),
      followUpQuestion: z.string(),
      isRecordedInCRM: z.boolean().default(false),
    })
  ).default([]),
  whatNext: z.object({
    recommendedNextAction: z.string(),
    reason: z.string(),
    urgency: SignalUrgencySchema,
    suggestedChannel: z.enum(['PHONE', 'WHATSAPP', 'EMAIL', 'MEETING', 'IN_PERSON']),
  }),
  uncertainties: z.array(z.string()).default([]),
  sources: z.array(ResearchSourceSchema).default([]),
  confidence: ConfidenceLevelSchema,
});
export type AISalesExecutionBrief = z.infer<typeof AISalesExecutionBriefSchema>;

export const SalesExecutionArtifactTypeSchema = z.enum([
  'SALES_BRIEF',
  'PITCH',
  'CALL_PREP',
  'MEETING_PREP',
  'OBJECTION_ANALYSIS',
  'FOLLOW_UP_DRAFT',
  'MEETING_NOTES_ANALYSIS',
]);
export type SalesExecutionArtifactType = z.infer<typeof SalesExecutionArtifactTypeSchema>;

export const SalesExecutionRecordSchema = z.object({
  id: z.string(),
  leadId: z.string(),
  companyId: z.string().nullable().optional(),
  companyName: z.string(),
  artifactType: SalesExecutionArtifactTypeSchema,
  promptVersion: z.string(),
  model: z.string(),
  createdAt: z.string(),
  generatedByUserId: z.string().optional(),
  generatedByUserName: z.string().optional(),
  content: z.union([
    AISalesExecutionBriefSchema,
    PitchArtifactSchema,
    CallPreparationArtifactSchema,
    MeetingPreparationArtifactSchema,
    ObjectionAnalysisArtifactSchema,
    FollowUpDraftArtifactSchema,
    MeetingNotesAnalysisArtifactSchema,
  ]),
  version: z.number().default(1),
  isLatest: z.boolean().default(true),
});
export type SalesExecutionRecord = z.infer<typeof SalesExecutionRecordSchema>;
