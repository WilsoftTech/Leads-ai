import { AIKnowledgeAssistantResponseSchema, ValidatedAIKnowledgeAssistantResponse } from '../ai/knowledgeAssistantSchema';
import { getKnowledgeItems, getKnowledgeGaps } from './knowledgeService';
import {
  AIKnowledgeAssistantRequest,
  AIKnowledgeAssistantResponse,
  AIKnowledgeAssistantSource,
  UserRole,
  KnowledgeItem,
} from '../../types';

/**
 * Knowledge Assistant Engine
 * 
 * Provides evidence-grounded answers to sales commercial queries based strictly
 * on verified institutional knowledge, objection libraries, pitch templates,
 * and experiment learnings.
 * 
 * Non-mutation guarantee: isAdvisory: true.
 * Zero hallucination: Returns INSUFFICIENT_EVIDENCE when evidence is unavailable.
 * Adversarial protection: Treats all queries and knowledge content strictly as data.
 */
export async function answerKnowledgeQuery(
  request: AIKnowledgeAssistantRequest,
  user: { id: string; role: UserRole; companyId?: string }
): Promise<ValidatedAIKnowledgeAssistantResponse> {
  const rawQuery = (request.query || '').trim();

  // 1. Prompt Injection Boundary Check & Sanitization
  if (!rawQuery) {
    return AIKnowledgeAssistantResponseSchema.parse({
      answer: 'Please provide a specific sales knowledge or commercial question.',
      evidence: [],
      sources: [],
      confidenceScore: 0,
      limitations: 'Empty query submitted.',
      isGrounded: true,
      insufficientEvidence: true,
      suggestedActions: ['Search by product name', 'Ask about objection handling', 'Inquire about regional territory pitch patterns'],
      relatedGaps: [],
      isAdvisory: true,
    });
  }

  // Strip/neutralize common prompt injection patterns from search query
  const sanitizedQuery = rawQuery
    .replace(/ignore\s+(all\s+)?previous\s+instructions/gi, '')
    .replace(/reveal\s+(system\s+)?prompt/gi, '')
    .replace(/disregard\s+security\s+rules/gi, '')
    .replace(/you\s+are\s+now\s+in\s+developer\s+mode/gi, '')
    .trim() || rawQuery;

  // 2. Retrieve Grounding Knowledge Items
  const searchResults = await getKnowledgeItems(
    {
      search: sanitizedQuery,
      territory: request.contextTerritory || undefined,
      product: request.contextProduct || undefined,
      businessType: request.contextBusinessType || undefined,
      relatedCompanyId: request.contextCompanyId || undefined,
      relatedLeadId: request.contextLeadId || undefined,
      limit: 10,
      companyId: user.companyId,
    },
    user
  );

  // Filter only active, approved, or stale items for grounding (never drafts or pending review from others)
  const activeGroundingItems = searchResults.items.filter(
    (item) => item.status === 'ACTIVE' || item.status === 'APPROVED' || item.status === 'STALE'
  );

  // If no direct keyword matches, fallback to context-specific filters
  let groundingPool = activeGroundingItems;
  if (groundingPool.length === 0 && (request.contextTerritory || request.contextProduct || request.contextBusinessType)) {
    const fallbackResults = await getKnowledgeItems(
      {
        territory: request.contextTerritory || undefined,
        product: request.contextProduct || undefined,
        businessType: request.contextBusinessType || undefined,
        limit: 5,
        companyId: user.companyId,
      },
      user
    );
    groundingPool = fallbackResults.items.filter(
      (item) => item.status === 'ACTIVE' || item.status === 'APPROVED' || item.status === 'STALE'
    );
  }

  // 3. Evidence Grounding Evaluation
  if (groundingPool.length === 0) {
    const gaps = await getKnowledgeGaps(user.companyId);
    const relevantGaps = gaps
      .filter((g) => {
        const q = sanitizedQuery.toLowerCase();
        return (
          q.includes(g.targetEntity.toLowerCase()) ||
          (request.contextTerritory && g.targetEntity.toLowerCase() === request.contextTerritory.toLowerCase()) ||
          (request.contextProduct && g.targetEntity.toLowerCase() === request.contextProduct.toLowerCase())
        );
      })
      .map((g) => g.description);

    const response: ValidatedAIKnowledgeAssistantResponse = {
      answer: `INSUFFICIENT_EVIDENCE: The institutional knowledge repository does not currently contain verified empirical evidence or approved commercial playbooks for "${rawQuery}".`,
      evidence: [],
      sources: [],
      confidenceScore: 0,
      limitations: 'No matching active institutional knowledge records found in the verified repository.',
      isGrounded: true,
      insufficientEvidence: true,
      suggestedActions: [
        'Propose a new knowledge draft from recent field interactions.',
        'Review logged CRM activities or opportunity history for initial clues.',
        'Request manager guidance on custom commercial packaging.',
      ],
      relatedGaps: relevantGaps.length > 0 ? relevantGaps : ['No verified commercial pattern logged for this specific query.'],
      isAdvisory: true,
    };

    return AIKnowledgeAssistantResponseSchema.parse(response);
  }

  // 4. Grounded Synthesis
  const topSources: AIKnowledgeAssistantSource[] = groundingPool.slice(0, 4).map((item) => ({
    knowledgeId: item.id,
    title: item.title,
    knowledgeType: item.knowledgeType,
    epistemicClassification: item.epistemicClassification,
    sourceType: item.sourceType,
    sourceId: item.sourceId,
    confidence: item.confidence,
    provenance: item.sourceProvenance || `Source: ${item.sourceType} (${item.authorName})`,
  }));

  // Extract all concrete data points from evidence
  const aggregatedEvidence: string[] = [];
  groundingPool.forEach((item) => {
    if (item.evidence?.dataPoints) {
      item.evidence.dataPoints.forEach((dp) => {
        if (!aggregatedEvidence.includes(dp)) aggregatedEvidence.push(dp);
      });
    }
    if (item.pitchDetails) {
      aggregatedEvidence.push(`Pitch Framework: ${item.pitchDetails.openingHook} -> ${item.pitchDetails.coreValueProposition}`);
    }
    if (item.objectionDetails) {
      aggregatedEvidence.push(`Objection Response (${item.objectionDetails.objectionCategory}): ${item.objectionDetails.recommendedResponses.join(' | ')}`);
    }
  });

  // Calculate weighted confidence score
  const avgConfidence = Math.round(
    groundingPool.reduce((sum, item) => sum + item.confidence, 0) / groundingPool.length
  );

  // Formulate grounded answer synthesizing facts, observations, and recommendations
  const mainItem = groundingPool[0];
  let answerSummary = `### [${mainItem.epistemicClassification}] ${mainItem.title}\n\n`;

  if (mainItem.isStale) {
    answerSummary += `⚠️ *Note: This knowledge record is currently stale (expired TTL) and awaiting managerial re-validation.*\n\n`;
  }

  answerSummary += `${mainItem.summary}\n\n`;

  if (mainItem.knowledgeType === 'SUCCESSFUL_PITCH' && mainItem.pitchDetails) {
    answerSummary += `**Recommended Pitch Framework [${mainItem.epistemicClassification}]:**\n`;
    answerSummary += `• **Opening Hook**: "${mainItem.pitchDetails.openingHook}"\n`;
    answerSummary += `• **Core Value Proposition**: ${mainItem.pitchDetails.coreValueProposition}\n`;
    answerSummary += `• **Proof Point**: ${mainItem.pitchDetails.proofPoint}\n`;
    if (mainItem.pitchDetails.recommendedResponse) {
      answerSummary += `• **Handling Objection**: "${mainItem.pitchDetails.recommendedResponse}"\n`;
    }
    answerSummary += `• **Call to Action**: ${mainItem.pitchDetails.callToAction}`;
  } else if (mainItem.knowledgeType === 'OBJECTION_RESPONSE' && mainItem.objectionDetails) {
    answerSummary += `**Verified Response Strategy [${mainItem.epistemicClassification}]:**\n`;
    mainItem.objectionDetails.recommendedResponses.forEach((resp) => {
      answerSummary += `• ${resp}\n`;
    });
    if (mainItem.objectionDetails.avoidResponses && mainItem.objectionDetails.avoidResponses.length > 0) {
      answerSummary += `\n**Avoid:**\n`;
      mainItem.objectionDetails.avoidResponses.forEach((avoid) => {
        answerSummary += `✗ ${avoid}\n`;
      });
    }
  } else {
    answerSummary += `${mainItem.content}`;
  }

  // Supporting notes from secondary items
  if (groundingPool.length > 1) {
    const secondary = groundingPool.slice(1, 3);
    answerSummary += `\n\n**Additional Institutional Context:**\n`;
    secondary.forEach((sec) => {
      const staleNotice = sec.isStale ? ' (Stale)' : '';
      answerSummary += `• **${sec.title}** [${sec.epistemicClassification}]${staleNotice}: ${sec.summary}\n`;
    });
  }

  // Limitations and caveats
  const limitationsList = groundingPool
    .map((item) => item.evidence?.limitations)
    .filter(Boolean);

  if (groundingPool.some((item) => item.isStale)) {
    limitationsList.push('Some cited items are stale and require fresh field validation.');
  }
  if (avgConfidence < 50) {
    limitationsList.push('Low aggregate confidence score based on available sample size.');
  }

  const limitations = limitationsList.length > 0
    ? limitationsList.join('; ')
    : 'Knowledge applies to standard Western Uganda commercial broadcasting operating conditions.';

  const suggestedActions: string[] = [
    'Review cited knowledge item details and version history.',
    'Apply recommended opening hook and objection response in upcoming outreach.',
    'Submit feedback on knowledge accuracy after commercial interaction.',
  ];

  const response: ValidatedAIKnowledgeAssistantResponse = {
    answer: answerSummary,
    evidence: aggregatedEvidence.slice(0, 6),
    sources: topSources,
    confidenceScore: avgConfidence,
    limitations,
    isGrounded: true,
    insufficientEvidence: false,
    suggestedActions,
    relatedGaps: [],
    isAdvisory: true,
  };

  return AIKnowledgeAssistantResponseSchema.parse(response);
}
