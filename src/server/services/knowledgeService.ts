import { prisma, handleServiceDbError } from '../db/client';
import {
  KnowledgeItem,
  KnowledgeType,
  EpistemicClassification,
  KnowledgeSourceType,
  KnowledgeStatus,
  KnowledgeValidationStatus,
  KnowledgeSearchParams,
  KnowledgeVersion,
  KnowledgeFeedback,
  KnowledgeGapReport,
  UserRole,
} from '../../types';
import { INITIAL_KNOWLEDGE_ITEMS } from '../../data/knowledgeSeedData';

const DEFAULT_COMPANY_ID = 'comp_boona_fm_default';

// In-memory store fallback with initial seed items
export let inMemoryKnowledgeItems: KnowledgeItem[] = JSON.parse(
  JSON.stringify(INITIAL_KNOWLEDGE_ITEMS)
);
export let inMemoryKnowledgeVersions: KnowledgeVersion[] = [];
export let inMemoryKnowledgeFeedbacks: KnowledgeFeedback[] = [];

// Track initial version records for seeds
function ensureSeedVersions() {
  if (inMemoryKnowledgeVersions.length === 0) {
    INITIAL_KNOWLEDGE_ITEMS.forEach((item) => {
      inMemoryKnowledgeVersions.push({
        id: `ver_${item.id}_1`,
        knowledgeItemId: item.id,
        version: 1,
        authorId: item.authorId,
        authorName: item.authorName,
        authorRole: item.authorRole,
        title: item.title,
        summary: item.summary,
        content: item.content,
        changeSummary: 'Initial institutional knowledge formulation.',
        createdAt: item.createdAt,
      });
    });
  }
}
ensureSeedVersions();

export function resetInMemoryKnowledge(data?: KnowledgeItem[]): void {
  inMemoryKnowledgeItems = data
    ? JSON.parse(JSON.stringify(data))
    : JSON.parse(JSON.stringify(INITIAL_KNOWLEDGE_ITEMS));
  inMemoryKnowledgeVersions = [];
  inMemoryKnowledgeFeedbacks = [];
  ensureSeedVersions();
}

export function getInMemoryKnowledge(): KnowledgeItem[] {
  return inMemoryKnowledgeItems;
}

// ============================================================================
// 1. DETERMINISTIC QUALITY SCORING FORMULA
// ============================================================================
export function calculateKnowledgeQualityScore(item: Partial<KnowledgeItem>): number {
  if (!item) return 0;
  let score = 0;

  // 1. Evidence Strength (0-25 pts)
  const dataPoints = Array.isArray(item.evidence?.dataPoints) ? item.evidence!.dataPoints : [];
  const dataPointsCount = dataPoints.length;
  if (dataPointsCount >= 3) score += 20;
  else if (dataPointsCount >= 1) score += 10;

  if (
    item.evidence?.quantitativeMetrics &&
    typeof item.evidence.quantitativeMetrics === 'object' &&
    Object.keys(item.evidence.quantitativeMetrics).length > 0
  ) {
    score += 5;
  }

  // 2. Source Reliability (0-25 pts)
  switch (item.sourceType) {
    case 'EXPERIMENT':
    case 'CRM':
      score += 25;
      break;
    case 'ANALYTICS':
    case 'RESEARCH':
      score += 20;
      break;
    case 'OPPORTUNITY':
    case 'ACTIVITY':
      score += 18;
      break;
    case 'MANUAL':
      score += 14;
      break;
    case 'AI':
      score += 10;
      break;
    default:
      score += 10;
  }

  // 3. Sample Size (0-15 pts)
  const rawSampleSize = item.evidence?.sampleSize;
  const sampleSize = typeof rawSampleSize === 'number' && Number.isFinite(rawSampleSize)
    ? Math.max(0, Math.floor(rawSampleSize))
    : 0;
  if (sampleSize >= 15) score += 15;
  else if (sampleSize >= 6) score += 10;
  else if (sampleSize >= 1) score += 5;

  // 4. Human Validation & Governance (0-20 pts)
  if (item.validationStatus === 'CONFIRMED' || item.status === 'ACTIVE' || item.status === 'APPROVED') {
    score += 15;
  } else if (item.status === 'PENDING_REVIEW') {
    score += 8;
  }

  if (item.approvedByUserId) {
    score += 5;
  }

  // 5. Freshness / Staleness (0-15 pts)
  if (!item.isStale) {
    if (item.epistemicClassification === 'FACT') {
      score += 15; // Facts preserve perpetual freshness
    } else {
      const rawDays = item.daysUntilStale;
      const daysUntil = typeof rawDays === 'number' && Number.isFinite(rawDays) ? rawDays : 90;
      if (daysUntil > 45) score += 15;
      else if (daysUntil > 15) score += 10;
      else score += 5;
    }
  }

  if (isNaN(score) || !Number.isFinite(score)) {
    return 0;
  }

  return Math.min(100, Math.max(0, Math.round(score)));
}

// ============================================================================
// 2. DYNAMIC STALENESS CALCULATOR
// ============================================================================
export function evaluateStaleness(item: Partial<KnowledgeItem>): { isStale: boolean; daysUntilStale: number | null } {
  if (!item) {
    return { isStale: false, daysUntilStale: null };
  }

  // Historical facts never auto-expire
  if (item.epistemicClassification === 'FACT' || item.ttlDays === null || item.ttlDays === undefined) {
    return { isStale: false, daysUntilStale: null };
  }

  const baseDateStr = item.validatedAt || item.createdAt;
  if (!baseDateStr) {
    return { isStale: false, daysUntilStale: null };
  }

  const baseTime = new Date(baseDateStr).getTime();
  if (isNaN(baseTime)) {
    return { isStale: false, daysUntilStale: null };
  }

  const safeTtlDays = Math.max(1, Number.isFinite(item.ttlDays) ? item.ttlDays : 90);
  const ttlMs = safeTtlDays * 24 * 60 * 60 * 1000;
  const expirationTime = baseTime + ttlMs;
  const now = Date.now();

  const remainingMs = expirationTime - now;
  const daysUntilStale = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
  const isStale = remainingMs <= 0;

  return { isStale, daysUntilStale: isStale ? 0 : Math.max(0, daysUntilStale) };
}

// ============================================================================
// 3. DUPLICATE DETECTION ENGINE
// ============================================================================
export function findPotentialDuplicates(
  item: Partial<KnowledgeItem>,
  companyId: string = DEFAULT_COMPANY_ID,
  excludeId?: string
): KnowledgeItem | null {
  const normalizedTitle = (item.title || '').toLowerCase().trim();
  const targetType = item.knowledgeType;
  const targetProducts = new Set(item.relatedProducts || []);
  const targetTerritories = new Set(item.relatedTerritories || []);

  const candidates = inMemoryKnowledgeItems.filter(
    (k) =>
      k.companyId === companyId &&
      k.id !== excludeId &&
      k.status !== 'ARCHIVED'
  );

  for (const candidate of candidates) {
    const candidateTitle = candidate.title.toLowerCase().trim();

    // Exact or near-exact title match
    if (candidateTitle === normalizedTitle && normalizedTitle.length > 5) {
      return candidate;
    }

    // High product, territory, and type overlap
    if (candidate.knowledgeType === targetType && targetType !== 'FAQ') {
      const productOverlap = candidate.relatedProducts.some((p) => targetProducts.has(p));
      const territoryOverlap = candidate.relatedTerritories.some((t) => targetTerritories.has(t));

      if (productOverlap && territoryOverlap) {
        // Check word similarity
        const candWords = new Set(candidateTitle.split(/\s+/).filter((w) => w.length > 3));
        const itemWords = normalizedTitle.split(/\s+/).filter((w) => w.length > 3);
        const matchCount = itemWords.filter((w) => candWords.has(w)).length;

        if (matchCount >= 3 || (candWords.size > 0 && matchCount / candWords.size > 0.6)) {
          return candidate;
        }
      }
    }
  }

  return null;
}

// ============================================================================
// 4. KNOWLEDGE RETRIEVAL WITH RBAC & FILTERS
// ============================================================================
export async function getKnowledgeItems(
  params: KnowledgeSearchParams = {},
  user?: { id: string; role: UserRole; companyId?: string }
): Promise<{ items: KnowledgeItem[]; total: number; page: number; limit: number; totalPages: number }> {
  ensureSeedVersions();
  const companyId = user?.companyId || params.companyId || DEFAULT_COMPANY_ID;
  const role = user?.role || 'SALES_REP';
  const userId = user?.id || '';

  // Fetch all in-memory items for tenant
  let items = inMemoryKnowledgeItems.filter((k) => k.companyId === companyId);

  // Apply RBAC access filtering
  // SALES_REP can view ACTIVE, APPROVED, or items they authored (DRAFT, PENDING_REVIEW)
  if (role === 'SALES_REP') {
    items = items.filter(
      (k) =>
        k.status === 'ACTIVE' ||
        k.status === 'APPROVED' ||
        k.status === 'STALE' ||
        k.authorId === userId
    );
  }

  // Update dynamic staleness on the fly
  items = items.map((k) => {
    const staleness = evaluateStaleness(k);
    const updated = {
      ...k,
      isStale: staleness.isStale,
      daysUntilStale: staleness.daysUntilStale,
      status: (staleness.isStale && k.status === 'ACTIVE' ? 'STALE' : k.status) as KnowledgeStatus,
    };
    updated.qualityScore = calculateKnowledgeQualityScore(updated);
    return updated;
  });

  // Apply Filters
  const relevanceMap = new Map<string, number>();

  const GENERIC_STOPWORDS = new Set([
    'boona',
    'radio',
    'station',
    'advertising',
    'rates',
    'rate',
    'uganda',
    'commercial',
    'sales',
    'item',
    'items',
    'with',
    'from',
    'what',
    'when',
    'where',
    'which',
    'about',
    'how',
    'does',
    'have',
    'and',
    'the',
    'for',
    'our',
    'their',
    'exist',
    'exists',
  ]);

  if (params.search && params.search.trim()) {
    const rawQ = params.search.toLowerCase().trim();
    const allTokens = rawQ.split(/\s+/).filter((t) => t.length > 2);
    const nonStopTokens = allTokens.filter((t) => !GENERIC_STOPWORDS.has(t));
    const activeTokens = nonStopTokens.length > 0 ? nonStopTokens : allTokens;

    items = items.filter((k) => {
      const fullText = [
        k.title,
        k.summary,
        k.content,
        ...k.tags,
        ...k.relatedProducts,
        ...k.relatedTerritories,
        ...k.relatedBusinessTypes,
        k.pitchDetails?.openingHook,
        k.pitchDetails?.coreValueProposition,
        k.pitchDetails?.recommendedResponse,
        k.objectionDetails?.objectionQuote,
        ...(k.objectionDetails?.recommendedResponses || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      let score = 0;
      if (fullText.includes(rawQ)) score += 100;
      if (k.title.toLowerCase().includes(rawQ)) score += 80;

      let matchedDistinctTokens = 0;
      activeTokens.forEach((t) => {
        let tokenMatched = false;
        if (k.title.toLowerCase().includes(t)) {
          score += 30;
          tokenMatched = true;
        }
        if (k.tags.some((tag) => tag.toLowerCase().includes(t))) {
          score += 25;
          tokenMatched = true;
        }
        if (k.relatedProducts.some((p) => p.toLowerCase().includes(t))) {
          score += 20;
          tokenMatched = true;
        }
        if (k.relatedTerritories.some((terr) => terr.toLowerCase().includes(t))) {
          score += 20;
          tokenMatched = true;
        }
        if (k.relatedBusinessTypes.some((b) => b.toLowerCase().includes(t))) {
          score += 20;
          tokenMatched = true;
        }
        if (fullText.includes(t)) {
          score += 10;
          tokenMatched = true;
        }
        if (tokenMatched) matchedDistinctTokens++;
      });

      // Require at least one non-stopword token match or exact phrase
      if (score >= 100 || (matchedDistinctTokens > 0 && score >= 20)) {
        relevanceMap.set(k.id, score);
        return true;
      }
      return false;
    });
  }

  if (params.knowledgeType && params.knowledgeType !== 'ALL') {
    items = items.filter((k) => k.knowledgeType === params.knowledgeType);
  }

  if (params.epistemicClassification && params.epistemicClassification !== 'ALL') {
    items = items.filter((k) => k.epistemicClassification === params.epistemicClassification);
  }

  if (params.sourceType && params.sourceType !== 'ALL') {
    items = items.filter((k) => k.sourceType === params.sourceType);
  }

  if (params.status && params.status !== 'ALL') {
    items = items.filter((k) => k.status === params.status);
  }

  if (params.product) {
    items = items.filter((k) => k.relatedProducts.includes(params.product!));
  }

  if (params.territory) {
    items = items.filter((k) => k.relatedTerritories.includes(params.territory!));
  }

  if (params.businessType) {
    items = items.filter((k) => k.relatedBusinessTypes.includes(params.businessType!));
  }

  if (params.relatedCompanyId) {
    items = items.filter((k) => k.relatedCompanyId === params.relatedCompanyId);
  }

  if (params.relatedLeadId) {
    items = items.filter((k) => k.relatedLeadId === params.relatedLeadId);
  }

  if (params.isStale !== undefined) {
    items = items.filter((k) => k.isStale === params.isStale);
  }

  if (params.minConfidence !== undefined) {
    items = items.filter((k) => k.confidence >= params.minConfidence!);
  }

  if (params.minQualityScore !== undefined) {
    items = items.filter((k) => k.qualityScore >= params.minQualityScore!);
  }

  // Sorting
  const sortBy = params.sortBy || (params.search ? 'relevance' : 'qualityScore');
  const sortOrder = params.sortOrder || 'desc';

  items.sort((a, b) => {
    let comparison = 0;
    if (sortBy === 'relevance') {
      const aRel = (relevanceMap.get(a.id) || 0) * 10 + a.qualityScore;
      const bRel = (relevanceMap.get(b.id) || 0) * 10 + b.qualityScore;
      comparison = aRel - bRel;
    } else if (sortBy === 'qualityScore') comparison = a.qualityScore - b.qualityScore;
    else if (sortBy === 'confidence') comparison = a.confidence - b.confidence;
    else if (sortBy === 'createdAt') comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    else if (sortBy === 'updatedAt') comparison = new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
    else if (sortBy === 'validatedAt') {
      const aVal = a.validatedAt ? new Date(a.validatedAt).getTime() : 0;
      const bVal = b.validatedAt ? new Date(b.validatedAt).getTime() : 0;
      comparison = aVal - bVal;
    } else {
      comparison = a.qualityScore - b.qualityScore;
    }
    return sortOrder === 'asc' ? comparison : -comparison;
  });

  // Pagination
  const total = items.length;
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(100, Math.max(1, params.limit || 20));
  const totalPages = Math.ceil(total / limit) || 1;
  const offset = (page - 1) * limit;
  const paginatedItems = items.slice(offset, offset + limit);

  return {
    items: paginatedItems,
    total,
    page,
    limit,
    totalPages,
  };
}

// ============================================================================
// 5. GET KNOWLEDGE ITEM BY ID
// ============================================================================
export async function getKnowledgeItemById(
  id: string,
  user?: { id: string; role: UserRole; companyId?: string }
): Promise<KnowledgeItem | null> {
  ensureSeedVersions();
  const companyId = user?.companyId || DEFAULT_COMPANY_ID;
  const item = inMemoryKnowledgeItems.find((k) => k.id === id && k.companyId === companyId);

  if (!item) return null;

  // RBAC Guard
  if (user?.role === 'SALES_REP') {
    if (
      item.status !== 'ACTIVE' &&
      item.status !== 'APPROVED' &&
      item.status !== 'STALE' &&
      item.authorId !== user.id
    ) {
      const error: any = new Error('Forbidden: Sales reps can only view active, approved, or self-authored knowledge.');
      error.statusCode = 403;
      throw error;
    }
  }

  const staleness = evaluateStaleness(item);
  const enriched: KnowledgeItem = {
    ...item,
    isStale: staleness.isStale,
    daysUntilStale: staleness.daysUntilStale,
    status: (staleness.isStale && item.status === 'ACTIVE' ? 'STALE' : item.status) as KnowledgeStatus,
  };
  enriched.qualityScore = calculateKnowledgeQualityScore(enriched);
  return enriched;
}

// ============================================================================
// 6. CREATE KNOWLEDGE ITEM (DRAFT)
// ============================================================================
export async function createKnowledgeItem(
  data: {
    title: string;
    summary: string;
    content: string;
    knowledgeType: KnowledgeType;
    epistemicClassification: EpistemicClassification;
    sourceType: KnowledgeSourceType;
    sourceId?: string | null;
    sourceProvenance?: string | null;
    evidence?: Partial<KnowledgeItem['evidence']>;
    confidence?: number;
    tags?: string[];
    relatedProducts?: string[];
    relatedTerritories?: string[];
    relatedBusinessTypes?: string[];
    relatedCompanyId?: string | null;
    relatedLeadId?: string | null;
    relatedOpportunityId?: string | null;
    relatedExperimentId?: string | null;
    pitchDetails?: KnowledgeItem['pitchDetails'];
    objectionDetails?: KnowledgeItem['objectionDetails'];
    ttlDays?: number | null;
    isAIGenerated?: boolean;
    submitForReview?: boolean;
  },
  actor: { id: string; name: string; role: UserRole; companyId?: string }
): Promise<KnowledgeItem> {
  ensureSeedVersions();
  const companyId = actor.companyId || DEFAULT_COMPANY_ID;
  const now = new Date().toISOString();
  const id = `know_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  // Default TTL rules based on knowledge type
  let defaultTtlDays: number | null = 90;
  if (data.epistemicClassification === 'FACT') {
    defaultTtlDays = null;
  } else if (data.knowledgeType === 'RESEARCH_INSIGHT') {
    defaultTtlDays = 14;
  } else if (data.knowledgeType === 'EXPERIMENT_LEARNING') {
    defaultTtlDays = 60;
  } else if (data.knowledgeType === 'PROCESS_GUIDANCE' || data.knowledgeType === 'SALES_PLAYBOOK') {
    defaultTtlDays = 90;
  }
  const ttlDays = data.ttlDays !== undefined ? data.ttlDays : defaultTtlDays;
  const expiresAt = ttlDays ? new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000).toISOString() : null;

  // Duplicate Check
  const duplicate = findPotentialDuplicates(
    {
      title: data.title,
      knowledgeType: data.knowledgeType,
      relatedProducts: data.relatedProducts || [],
      relatedTerritories: data.relatedTerritories || [],
    },
    companyId
  );

  const initialStatus: KnowledgeStatus = data.submitForReview ? 'PENDING_REVIEW' : 'DRAFT';

  const newItem: KnowledgeItem = {
    id,
    companyId,
    title: data.title,
    summary: data.summary,
    content: data.content,
    knowledgeType: data.knowledgeType,
    epistemicClassification: data.epistemicClassification,
    sourceType: data.sourceType,
    sourceId: data.sourceId || null,
    sourceProvenance: data.sourceProvenance || null,
    evidence: {
      sampleSize: data.evidence?.sampleSize || 1,
      timeframe: data.evidence?.timeframe || 'Current Period',
      dataPoints: data.evidence?.dataPoints || [data.summary],
      limitations: data.evidence?.limitations || null,
      quantitativeMetrics: data.evidence?.quantitativeMetrics || null,
      relatedIds: data.evidence?.relatedIds || [],
    },
    confidence: data.confidence !== undefined ? Math.min(100, Math.max(0, data.confidence)) : 80,
    qualityScore: 0, // Calculated below
    status: initialStatus,
    authorId: actor.id,
    authorName: actor.name,
    authorRole: actor.role,
    approvedByUserId: null,
    approvedByName: null,
    approvedAt: null,
    validatedAt: null,
    validatedByUserId: null,
    validatedByName: null,
    validationReason: null,
    validationStatus: data.submitForReview ? 'NEEDS_REVIEW' : null,
    createdAt: now,
    updatedAt: now,
    expiresAt,
    ttlDays,
    isStale: false,
    daysUntilStale: ttlDays,
    version: 1,
    isAIGenerated: Boolean(data.isAIGenerated),
    isAIGrounded: true,
    possibleDuplicateOfId: duplicate ? duplicate.id : null,
    tags: data.tags || [],
    relatedProducts: data.relatedProducts || [],
    relatedTerritories: data.relatedTerritories || [],
    relatedBusinessTypes: data.relatedBusinessTypes || [],
    relatedCompanyId: data.relatedCompanyId || null,
    relatedLeadId: data.relatedLeadId || null,
    relatedOpportunityId: data.relatedOpportunityId || null,
    relatedExperimentId: data.relatedExperimentId || null,
    pitchDetails: data.pitchDetails || null,
    objectionDetails: data.objectionDetails || null,
    feedbackSummary: {
      helpfulCount: 0,
      notHelpfulCount: 0,
      outdatedCount: 0,
      incorrectCount: 0,
    },
  };

  newItem.qualityScore = calculateKnowledgeQualityScore(newItem);
  inMemoryKnowledgeItems.unshift(newItem);

  // Create Version 1 record
  inMemoryKnowledgeVersions.unshift({
    id: `ver_${id}_1`,
    knowledgeItemId: id,
    version: 1,
    authorId: actor.id,
    authorName: actor.name,
    authorRole: actor.role,
    title: newItem.title,
    summary: newItem.summary,
    content: newItem.content,
    changeSummary: 'Initial formulation of institutional knowledge.',
    createdAt: now,
  });

  return newItem;
}

// ============================================================================
// 7. UPDATE KNOWLEDGE ITEM (VERSIONED)
// ============================================================================
export async function updateKnowledgeItem(
  id: string,
  updates: Partial<KnowledgeItem>,
  actor: { id: string; name: string; role: UserRole; companyId?: string },
  changeSummary: string = 'Updated knowledge content and evidence.'
): Promise<KnowledgeItem> {
  ensureSeedVersions();
  const companyId = actor.companyId || DEFAULT_COMPANY_ID;
  const index = inMemoryKnowledgeItems.findIndex((k) => k.id === id && k.companyId === companyId);

  if (index === -1) {
    const error: any = new Error(`Knowledge item ${id} not found.`);
    error.statusCode = 404;
    throw error;
  }

  const existing = inMemoryKnowledgeItems[index];

  // RBAC Guard: Sales Reps can only edit their own DRAFT or PENDING_REVIEW items
  if (actor.role === 'SALES_REP') {
    if (existing.authorId !== actor.id) {
      const error: any = new Error('Forbidden: Sales reps cannot modify knowledge items authored by other users.');
      error.statusCode = 403;
      throw error;
    }
    if (existing.status !== 'DRAFT' && existing.status !== 'PENDING_REVIEW') {
      const error: any = new Error('Forbidden: Sales reps cannot directly modify approved or active institutional knowledge.');
      error.statusCode = 403;
      throw error;
    }
  }

  const now = new Date().toISOString();
  const newVersionNumber = existing.version + 1;

  const updatedItem: KnowledgeItem = {
    ...existing,
    ...updates,
    id: existing.id,
    companyId: existing.companyId,
    authorId: existing.authorId,
    authorName: existing.authorName,
    authorRole: existing.authorRole,
    version: newVersionNumber,
    updatedAt: now,
  };

  updatedItem.qualityScore = calculateKnowledgeQualityScore(updatedItem);
  inMemoryKnowledgeItems[index] = updatedItem;

  // Create Version Record
  inMemoryKnowledgeVersions.unshift({
    id: `ver_${id}_${newVersionNumber}`,
    knowledgeItemId: id,
    version: newVersionNumber,
    authorId: actor.id,
    authorName: actor.name,
    authorRole: actor.role,
    title: updatedItem.title,
    summary: updatedItem.summary,
    content: updatedItem.content,
    changeSummary,
    createdAt: now,
  });

  return updatedItem;
}

// ============================================================================
// 8. SUBMIT FOR REVIEW
// ============================================================================
export async function submitKnowledgeForReview(
  id: string,
  actor: { id: string; name: string; role: UserRole; companyId?: string },
  note?: string
): Promise<KnowledgeItem> {
  const companyId = actor.companyId || DEFAULT_COMPANY_ID;
  const item = await getKnowledgeItemById(id, actor);

  if (!item) {
    const error: any = new Error(`Knowledge item ${id} not found.`);
    error.statusCode = 404;
    throw error;
  }

  if (item.status !== 'DRAFT') {
    const error: any = new Error(`Cannot submit knowledge item with status ${item.status}. Only DRAFT items can be submitted.`);
    error.statusCode = 400;
    throw error;
  }

  if (actor.role === 'SALES_REP' && item.authorId !== actor.id) {
    const error: any = new Error('Forbidden: You can only submit your own drafts for review.');
    error.statusCode = 403;
    throw error;
  }

  return updateKnowledgeItem(
    id,
    { status: 'PENDING_REVIEW', validationStatus: 'NEEDS_REVIEW' },
    actor,
    note || 'Submitted knowledge draft for managerial review.'
  );
}

// ============================================================================
// 9. APPROVE KNOWLEDGE ITEM (MANAGEMENT / ADMIN)
// ============================================================================
export async function approveKnowledgeItem(
  id: string,
  actor: { id: string; name: string; role: UserRole; companyId?: string },
  approvalNote: string = 'Approved for institutional sales usage.'
): Promise<KnowledgeItem> {
  if (actor.role !== 'SALES_MANAGER' && actor.role !== 'ADMIN') {
    const error: any = new Error('Forbidden: Only Sales Managers and Admins can approve institutional knowledge.');
    error.statusCode = 403;
    throw error;
  }

  const companyId = actor.companyId || DEFAULT_COMPANY_ID;
  const item = await getKnowledgeItemById(id, actor);

  if (!item) {
    const error: any = new Error(`Knowledge item ${id} not found.`);
    error.statusCode = 404;
    throw error;
  }

  if (item.status !== 'PENDING_REVIEW' && item.status !== 'DRAFT') {
    const error: any = new Error(`Cannot approve knowledge item with status ${item.status}. Must be PENDING_REVIEW or DRAFT.`);
    error.statusCode = 400;
    throw error;
  }

  const now = new Date().toISOString();

  return updateKnowledgeItem(
    id,
    {
      status: 'ACTIVE',
      approvedByUserId: actor.id,
      approvedByName: actor.name,
      approvedAt: now,
      validatedAt: now,
      validatedByUserId: actor.id,
      validatedByName: actor.name,
      validationStatus: 'CONFIRMED',
      validationReason: approvalNote,
      isStale: false,
    },
    actor,
    `Approved by ${actor.name}: ${approvalNote}`
  );
}

// ============================================================================
// 10. ARCHIVE KNOWLEDGE ITEM
// ============================================================================
export async function archiveKnowledgeItem(
  id: string,
  actor: { id: string; name: string; role: UserRole; companyId?: string },
  reason: string = 'Archived by management.'
): Promise<KnowledgeItem> {
  if (actor.role !== 'SALES_MANAGER' && actor.role !== 'ADMIN') {
    const error: any = new Error('Forbidden: Only Sales Managers and Admins can archive institutional knowledge.');
    error.statusCode = 403;
    throw error;
  }

  const item = await getKnowledgeItemById(id, actor);
  if (!item) {
    const error: any = new Error(`Knowledge item ${id} not found.`);
    error.statusCode = 404;
    throw error;
  }

  return updateKnowledgeItem(
    id,
    { status: 'ARCHIVED' },
    actor,
    `Archived: ${reason}`
  );
}

// ============================================================================
// 11. RE-VALIDATE KNOWLEDGE ITEM (STALENESS REFRESH & QUALITY AUDIT)
// ============================================================================
export async function validateKnowledgeItem(
  id: string,
  validationStatus: KnowledgeValidationStatus,
  reason: string,
  actor: { id: string; name: string; role: UserRole; companyId?: string }
): Promise<KnowledgeItem> {
  if (actor.role !== 'SALES_MANAGER' && actor.role !== 'ADMIN') {
    const error: any = new Error('Forbidden: Only Sales Managers and Admins can validate institutional knowledge.');
    error.statusCode = 403;
    throw error;
  }

  const item = await getKnowledgeItemById(id, actor);
  if (!item) {
    const error: any = new Error(`Knowledge item ${id} not found.`);
    error.statusCode = 404;
    throw error;
  }

  const now = new Date().toISOString();
  const updates: Partial<KnowledgeItem> = {
    validatedAt: now,
    validatedByUserId: actor.id,
    validatedByName: actor.name,
    validationReason: reason,
    validationStatus,
  };

  // If re-confirmed, revive stale item back to active
  if (validationStatus === 'CONFIRMED') {
    updates.status = 'ACTIVE';
    updates.isStale = false;
    if (item.ttlDays) {
      updates.expiresAt = new Date(Date.now() + item.ttlDays * 24 * 60 * 60 * 1000).toISOString();
      updates.daysUntilStale = item.ttlDays;
    }
  } else if (validationStatus === 'OUTDATED') {
    updates.status = 'STALE';
    updates.isStale = true;
    updates.daysUntilStale = 0;
  } else if (validationStatus === 'REJECTED') {
    updates.status = 'ARCHIVED';
  }

  return updateKnowledgeItem(
    id,
    updates,
    actor,
    `Validation status set to ${validationStatus}: ${reason}`
  );
}

// ============================================================================
// 12. SUBMIT USER FEEDBACK
// ============================================================================
export async function submitKnowledgeFeedback(
  knowledgeItemId: string,
  feedback: { type: 'HELPFUL' | 'NOT_HELPFUL' | 'OUTDATED' | 'INCORRECT'; comment?: string },
  user: { id: string; name: string; role: UserRole; companyId?: string }
): Promise<KnowledgeFeedback> {
  ensureSeedVersions();
  const companyId = user.companyId || DEFAULT_COMPANY_ID;
  const itemIndex = inMemoryKnowledgeItems.findIndex((k) => k.id === knowledgeItemId && k.companyId === companyId);

  if (itemIndex === -1) {
    const error: any = new Error(`Knowledge item ${knowledgeItemId} not found.`);
    error.statusCode = 404;
    throw error;
  }

  const item = inMemoryKnowledgeItems[itemIndex];
  const now = new Date().toISOString();
  const feedbackEntry: KnowledgeFeedback = {
    id: `fb_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    knowledgeItemId,
    userId: user.id,
    userName: user.name,
    userRole: user.role,
    type: feedback.type,
    comment: feedback.comment || null,
    createdAt: now,
  };

  inMemoryKnowledgeFeedbacks.unshift(feedbackEntry);

  // Update summary counters on item
  const currentSummary = item.feedbackSummary || {
    helpfulCount: 0,
    notHelpfulCount: 0,
    outdatedCount: 0,
    incorrectCount: 0,
  };

  if (feedback.type === 'HELPFUL') currentSummary.helpfulCount++;
  else if (feedback.type === 'NOT_HELPFUL') currentSummary.notHelpfulCount++;
  else if (feedback.type === 'OUTDATED') currentSummary.outdatedCount++;
  else if (feedback.type === 'INCORRECT') currentSummary.incorrectCount++;

  inMemoryKnowledgeItems[itemIndex] = {
    ...item,
    feedbackSummary: currentSummary,
  };

  return feedbackEntry;
}

// ============================================================================
// 13. VERSION HISTORY (WITH RBAC & TENANT ISOLATION)
// ============================================================================
export async function getKnowledgeVersions(
  knowledgeItemId: string,
  user?: { id: string; role: UserRole; companyId?: string }
): Promise<KnowledgeVersion[]> {
  ensureSeedVersions();
  const companyId = user?.companyId || DEFAULT_COMPANY_ID;
  const item = inMemoryKnowledgeItems.find((k) => k.id === knowledgeItemId && k.companyId === companyId);

  if (!item) {
    return [];
  }

  // RBAC Guard for Sales Reps
  if (user?.role === 'SALES_REP') {
    if (
      item.status !== 'ACTIVE' &&
      item.status !== 'APPROVED' &&
      item.status !== 'STALE' &&
      item.authorId !== user.id
    ) {
      const error: any = new Error('Forbidden: Sales reps cannot view versions of private or unapproved knowledge items.');
      error.statusCode = 403;
      throw error;
    }
  }

  return inMemoryKnowledgeVersions.filter((v) => v.knowledgeItemId === knowledgeItemId);
}

// ============================================================================
// 14. KNOWLEDGE GAPS ANALYZER
// ============================================================================
export async function getKnowledgeGaps(companyId: string = DEFAULT_COMPANY_ID): Promise<KnowledgeGapReport[]> {
  ensureSeedVersions();
  const items = inMemoryKnowledgeItems.filter(
    (k) => k.companyId === companyId && k.status !== 'ARCHIVED'
  );

  const baseDistricts = ['Mbarara', 'Kabale', 'Rukungiri', 'Ntungamo', 'Bushenyi', 'Sheema', 'Isingiro', 'Kasese'];
  const baseProducts = ['SPOT_CAMPAIGN', 'PROGRAM_SPONSORSHIP', 'LIVE_PRESENTER_MENTION', 'OUTSIDE_BROADCAST_OB', 'DIGITAL_BUNDLE'];
  const baseBusinessTypes = ['Agribusiness', 'Retail', 'Education', 'Healthcare', 'Hospitality', 'Telecom', 'Financial Services'];

  // Dynamically include any custom territories/products found in items
  const allDistricts = Array.from(new Set([...baseDistricts, ...items.flatMap((k) => k.relatedTerritories)]));
  const allProducts = Array.from(new Set([...baseProducts, ...items.flatMap((k) => k.relatedProducts)]));
  const allBusinessTypes = Array.from(new Set([...baseBusinessTypes, ...items.flatMap((k) => k.relatedBusinessTypes)]));

  const gaps: KnowledgeGapReport[] = [];

  // Check Territory Coverage
  allDistricts.forEach((district) => {
    const matchingCount = items.filter((k) => k.relatedTerritories.includes(district)).length;
    if (matchingCount < 2) {
      gaps.push({
        id: `gap_terr_${district.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
        gapType: 'TERRITORY',
        targetEntity: district,
        severity: matchingCount === 0 ? 'HIGH' : 'MEDIUM',
        description: `Insufficient institutional knowledge documented for ${district} territory (${matchingCount} active records).`,
        currentEvidenceCount: matchingCount,
        recommendedAction: `Capture pitch learnings and objection logs from sales reps operating in ${district}.`,
      });
    }
  });

  // Check Product Coverage
  allProducts.forEach((product) => {
    const matchingCount = items.filter((k) => k.relatedProducts.includes(product)).length;
    if (matchingCount < 2) {
      gaps.push({
        id: `gap_prod_${product.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
        gapType: 'PRODUCT',
        targetEntity: product,
        severity: matchingCount === 0 ? 'HIGH' : 'MEDIUM',
        description: `Limited commercial playbooks and pitch templates for product ${product} (${matchingCount} active records).`,
        currentEvidenceCount: matchingCount,
        recommendedAction: `Document objection responses and packaged rate cards for ${product}.`,
      });
    }
  });

  // Check Business Type Coverage
  allBusinessTypes.forEach((bType) => {
    const matchingCount = items.filter((k) => k.relatedBusinessTypes.includes(bType)).length;
    if (matchingCount < 1) {
      gaps.push({
        id: `gap_btype_${bType.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
        gapType: 'BUSINESS_TYPE',
        targetEntity: bType,
        severity: 'LOW',
        description: `No dedicated pitch patterns registered for business sector ${bType}.`,
        currentEvidenceCount: matchingCount,
        recommendedAction: `Analyze won deals in ${bType} to formulate sector-specific value propositions.`,
      });
    }
  });

  return gaps;
}

// ============================================================================
// 15. INSTITUTIONAL INTELLIGENCE STATS & METRICS
// ============================================================================
export async function getKnowledgeStats(companyId: string = DEFAULT_COMPANY_ID): Promise<{
  totalItems: number;
  activeCount: number;
  pendingReviewCount: number;
  draftCount: number;
  staleCount: number;
  archivedCount: number;
  avgQualityScore: number;
  byEpistemicClassification: Record<EpistemicClassification, number>;
  byKnowledgeType: Record<KnowledgeType, number>;
  topTerritories: Array<{ territory: string; count: number }>;
  topProducts: Array<{ product: string; count: number }>;
  gapCount: number;
}> {
  ensureSeedVersions();
  const items = inMemoryKnowledgeItems.filter((k) => k.companyId === companyId);

  const byEpistemic: Record<EpistemicClassification, number> = {
    FACT: 0,
    OBSERVATION: 0,
    INFERENCE: 0,
    RECOMMENDATION: 0,
  };

  const byType: Record<KnowledgeType, number> = {
    SALES_PLAYBOOK: 0,
    SUCCESSFUL_PITCH: 0,
    OBJECTION_RESPONSE: 0,
    PRODUCT_INSIGHT: 0,
    TERRITORY_INSIGHT: 0,
    CUSTOMER_INSIGHT: 0,
    WIN_PATTERN: 0,
    LOSS_PATTERN: 0,
    EXPERIMENT_LEARNING: 0,
    RESEARCH_INSIGHT: 0,
    PROCESS_GUIDANCE: 0,
    FAQ: 0,
  };

  const territoryCounts: Record<string, number> = {};
  const productCounts: Record<string, number> = {};

  let totalQuality = 0;
  let activeCount = 0;
  let pendingCount = 0;
  let draftCount = 0;
  let staleCount = 0;
  let archivedCount = 0;

  items.forEach((k) => {
    const staleness = evaluateStaleness(k);
    const effectiveStatus = staleness.isStale && k.status === 'ACTIVE' ? 'STALE' : k.status;

    if (effectiveStatus === 'ACTIVE') activeCount++;
    else if (effectiveStatus === 'PENDING_REVIEW') pendingCount++;
    else if (effectiveStatus === 'DRAFT') draftCount++;
    else if (effectiveStatus === 'STALE') staleCount++;
    else if (effectiveStatus === 'ARCHIVED') archivedCount++;

    if (k.epistemicClassification && byEpistemic[k.epistemicClassification] !== undefined) {
      byEpistemic[k.epistemicClassification]++;
    }

    if (k.knowledgeType && byType[k.knowledgeType] !== undefined) {
      byType[k.knowledgeType]++;
    }

    k.relatedTerritories.forEach((t) => {
      territoryCounts[t] = (territoryCounts[t] || 0) + 1;
    });

    k.relatedProducts.forEach((p) => {
      productCounts[p] = (productCounts[p] || 0) + 1;
    });

    totalQuality += k.qualityScore;
  });

  const topTerritories = Object.entries(territoryCounts)
    .map(([territory, count]) => ({ territory, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const topProducts = Object.entries(productCounts)
    .map(([product, count]) => ({ product, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const gaps = await getKnowledgeGaps(companyId);

  return {
    totalItems: items.length,
    activeCount,
    pendingReviewCount: pendingCount,
    draftCount,
    staleCount,
    archivedCount,
    avgQualityScore: items.length > 0 ? Math.round(totalQuality / items.length) : 0,
    byEpistemicClassification: byEpistemic,
    byKnowledgeType: byType,
    topTerritories,
    topProducts,
    gapCount: gaps.length,
  };
}
