import { z } from 'zod';

export const AIKnowledgeAssistantSourceSchema = z.object({
  knowledgeId: z.string(),
  title: z.string(),
  knowledgeType: z.enum([
    'SALES_PLAYBOOK',
    'SUCCESSFUL_PITCH',
    'OBJECTION_RESPONSE',
    'PRODUCT_INSIGHT',
    'TERRITORY_INSIGHT',
    'CUSTOMER_INSIGHT',
    'WIN_PATTERN',
    'LOSS_PATTERN',
    'EXPERIMENT_LEARNING',
    'RESEARCH_INSIGHT',
    'PROCESS_GUIDANCE',
    'FAQ',
  ]),
  epistemicClassification: z.enum(['FACT', 'OBSERVATION', 'INFERENCE', 'RECOMMENDATION']),
  sourceType: z.string(),
  sourceId: z.string().nullable().optional(),
  confidence: z.number().min(0).max(100),
  provenance: z.string().nullable().optional(),
});

export const AIKnowledgeAssistantResponseSchema = z.object({
  answer: z.string(),
  evidence: z.array(z.string()),
  sources: z.array(AIKnowledgeAssistantSourceSchema),
  confidenceScore: z.number().min(0).max(100),
  limitations: z.string(),
  isGrounded: z.boolean().default(true),
  insufficientEvidence: z.boolean().default(false),
  suggestedActions: z.array(z.string()).default([]),
  relatedGaps: z.array(z.string()).default([]),
  isAdvisory: z.literal(true).default(true),
});

export type ValidatedAIKnowledgeAssistantResponse = z.infer<typeof AIKnowledgeAssistantResponseSchema>;
