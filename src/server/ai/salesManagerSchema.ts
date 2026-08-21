import { z } from 'zod';

export const AISalesManagerBriefSchema = z.object({
  id: z.string().optional(),
  generatedAt: z.string().optional(),
  summary: z.string().min(10, 'Summary must be at least 10 characters'),
  priorities: z.array(
    z.object({
      title: z.string(),
      rationale: z.string(),
      targetAccount: z.string(),
      expectedValueUGX: z.number().optional(),
      suggestedAction: z.string(),
    })
  ).min(1, 'At least one priority is required'),
  risks: z.array(
    z.object({
      title: z.string(),
      severity: z.enum(['HIGH', 'MEDIUM', 'LOW']),
      accountOrTerritory: z.string(),
      evidence: z.string(),
      mitigationAdvice: z.string(),
    })
  ),
  opportunities: z.array(
    z.object({
      title: z.string(),
      potentialUGX: z.number(),
      targetAccount: z.string(),
      keyTrigger: z.string(),
      strategy: z.string(),
    })
  ),
  territoryInsights: z.array(
    z.object({
      territory: z.string(),
      status: z.string(),
      observation: z.string(),
      recommendation: z.string(),
    })
  ),
  activityInsights: z.array(
    z.object({
      observation: z.string(),
      metricContext: z.string(),
      recommendation: z.string(),
    })
  ),
  recommendations: z.array(
    z.object({
      category: z.enum(['COACHING', 'PIPELINE_HYGIENE', 'CLOSING_PUSH', 'TERRITORY_FOCUS']),
      action: z.string(),
      impact: z.string(),
      owner: z.string(),
    })
  ),
  uncertainties: z.array(z.string()),
  confidence: z.enum(['HIGH', 'MEDIUM', 'LOW']),
  isAdvisory: z.literal(true).default(true),
});

export type ValidatedAISalesManagerBrief = z.infer<typeof AISalesManagerBriefSchema>;
