import { z } from 'zod';

export const ExperimentTypeEnum = z.enum([
  'RESPONSE_TIME',
  'FOLLOW_UP_TIMING',
  'OUTREACH_CHANNEL',
  'PITCH_VARIANT',
  'PRODUCT_RECOMMENDATION',
  'PROPOSAL_TIMING',
  'MEETING_STRATEGY',
  'TERRITORY_STRATEGY',
  'PRIORITIZATION_STRATEGY',
]);

export const PrimaryMetricTypeEnum = z.enum([
  'LEAD_TO_QUALIFIED_CONVERSION',
  'CONTACT_TO_MEETING_CONVERSION',
  'MEETING_TO_PROPOSAL_CONVERSION',
  'PROPOSAL_TO_WON_CONVERSION',
  'OVERALL_WIN_RATE',
  'AVG_DEAL_SIZE_UGX',
  'REVENUE_PER_QUALIFIED_LEAD',
  'TIME_TO_FIRST_CONTACT_HOURS',
  'SALES_CYCLE_DURATION_DAYS',
  'FOLLOW_UP_COMPLETION_RATE',
]);

export const AIExperimentDesignProposalSchema = z.object({
  name: z.string().min(5, 'Name must be at least 5 characters'),
  description: z.string().min(10, 'Description must be at least 10 characters'),
  hypothesis: z.string().min(15, 'Hypothesis must be a clear, testable assertion'),
  objective: z.string().min(10, 'Objective must state clear commercial purpose'),
  experimentType: ExperimentTypeEnum,
  populationDefinition: z.string().min(10, 'Must clearly specify eligible subjects'),
  treatmentDefinition: z.string().min(10, 'Must specify exact treatment action'),
  controlDefinition: z.string().min(10, 'Must specify exact baseline control standard'),
  primaryMetric: PrimaryMetricTypeEnum,
  primaryMetricLabel: z.string(),
  primaryMetricNumerator: z.string(),
  primaryMetricDenominator: z.string(),
  secondaryMetrics: z.array(z.string()).default([]),
  baselineValue: z.number().nonnegative(),
  baselinePeriod: z.string(),
  baselineSampleSize: z.number().int().nonnegative(),
  targetValue: z.number().nonnegative(),
  expectedDirection: z.enum(['INCREASE', 'DECREASE']),
  durationDays: z.number().int().positive().default(30),
  minimumSampleSize: z.number().int().positive().default(10),
  confidenceRequirement: z.enum(['DIRECTIONAL', 'STATISTICALLY_SUFFICIENT']).default('DIRECTIONAL'),
  risks: z.array(z.string()).min(1),
  uncertainties: z.array(z.string()).default([]),
  learningValue: z.string(),
  isAdvisory: z.literal(true).default(true),
});

export type ValidatedAIExperimentDesignProposal = z.infer<typeof AIExperimentDesignProposalSchema>;
