import { z } from 'zod';

export const SalesExperimentSchema = z.object({
  id: z.string(),
  title: z.string(),
  hypothesis: z.string(),
  baseline: z.string(),
  metric: z.string(),
  target: z.string(),
  durationDays: z.number().int().positive(),
  ownerRole: z.enum(['SALES_REP', 'SALES_MANAGER', 'ADMIN']),
  status: z.enum(['PROPOSED', 'APPROVED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED']),
  rationale: z.string(),
  risks: z.string(),
  isReversible: z.boolean(),
});

export const AIOptimizationBriefSchema = z.object({
  id: z.string().optional(),
  generatedAt: z.string().optional(),
  period: z.string(),
  executiveSummary: z.string().min(10, 'Executive summary must be at least 10 characters'),
  observedPatterns: z.array(
    z.object({
      title: z.string(),
      evidence: z.string(),
      sampleSize: z.number().int().nonnegative(),
      period: z.string(),
      confidence: z.enum(['HIGH', 'MEDIUM', 'LOW']),
      limitation: z.string(),
    })
  ),
  performanceRisks: z.array(
    z.object({
      title: z.string(),
      severity: z.enum(['HIGH', 'MEDIUM', 'LOW']),
      evidence: z.string(),
      potentialImpact: z.string(),
      mitigation: z.string(),
    })
  ),
  optimizationOpportunities: z.array(
    z.object({
      title: z.string(),
      area: z.string(),
      rationale: z.string(),
      expectedLift: z.string(),
      prerequisite: z.string(),
    })
  ),
  hypotheses: z.array(
    z.object({
      statement: z.string(),
      dataPoints: z.array(z.string()),
      testMethod: z.string(),
    })
  ),
  recommendedExperiments: z.array(SalesExperimentSchema),
  uncertainties: z.array(z.string()),
  confidence: z.enum(['HIGH', 'MEDIUM', 'LOW']),
  isAdvisory: z.literal(true).default(true),
});

export type ValidatedAIOptimizationBrief = z.infer<typeof AIOptimizationBriefSchema>;
