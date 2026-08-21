import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../auth/authMiddleware';
import {
  getKnowledgeItems,
  getKnowledgeItemById,
  createKnowledgeItem,
  updateKnowledgeItem,
  submitKnowledgeForReview,
  approveKnowledgeItem,
  archiveKnowledgeItem,
  validateKnowledgeItem,
  submitKnowledgeFeedback,
  getKnowledgeVersions,
  getKnowledgeGaps,
  getKnowledgeStats,
} from '../services/knowledgeService';
import { answerKnowledgeQuery } from '../services/knowledgeAIService';
import {
  KnowledgeType,
  EpistemicClassification,
  KnowledgeSourceType,
  KnowledgeStatus,
  KnowledgeValidationStatus,
} from '../../types';

export const knowledgeRouter = Router();

// Require authentication for all knowledge endpoints
knowledgeRouter.use(requireAuth);

// =========================================================================
// 1. List & Search Knowledge Items
// =========================================================================
knowledgeRouter.get('/', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  try {
    const {
      search,
      knowledgeType,
      epistemicClassification,
      sourceType,
      product,
      territory,
      businessType,
      status,
      minConfidence,
      minQualityScore,
      isStale,
      relatedCompanyId,
      relatedLeadId,
      page,
      limit,
      sortBy,
      sortOrder,
    } = req.query;

    const result = await getKnowledgeItems(
      {
        search: search as string | undefined,
        knowledgeType: knowledgeType as KnowledgeType | 'ALL' | undefined,
        epistemicClassification: epistemicClassification as EpistemicClassification | 'ALL' | undefined,
        sourceType: sourceType as KnowledgeSourceType | 'ALL' | undefined,
        product: product as string | undefined,
        territory: territory as string | undefined,
        businessType: businessType as string | undefined,
        status: status as KnowledgeStatus | 'ALL' | undefined,
        minConfidence: minConfidence ? Number(minConfidence) : undefined,
        minQualityScore: minQualityScore ? Number(minQualityScore) : undefined,
        isStale: isStale !== undefined ? isStale === 'true' : undefined,
        relatedCompanyId: relatedCompanyId as string | undefined,
        relatedLeadId: relatedLeadId as string | undefined,
        page: page ? Number(page) : 1,
        limit: limit ? Number(limit) : 20,
        sortBy: sortBy as any,
        sortOrder: sortOrder as any,
        companyId: req.user.companyId || 'comp_boona_fm_default',
      },
      {
        id: req.user.id,
        role: req.user.role,
        companyId: req.user.companyId || 'comp_boona_fm_default',
      }
    );

    res.json({
      success: true,
      ...result,
    });
  } catch (err: any) {
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({ error: err.name || 'Error', message: err.message });
  }
});

// =========================================================================
// 2. Knowledge Gaps Analysis
// =========================================================================
knowledgeRouter.get('/gaps', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  try {
    const gaps = await getKnowledgeGaps(req.user.companyId || 'comp_boona_fm_default');
    res.json({
      success: true,
      count: gaps.length,
      gaps,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'InternalServerError', message: err.message });
  }
});

// =========================================================================
// 3. Knowledge Metrics & Stats
// =========================================================================
knowledgeRouter.get('/stats', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  try {
    const stats = await getKnowledgeStats(req.user.companyId || 'comp_boona_fm_default');
    res.json({
      success: true,
      stats,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'InternalServerError', message: err.message });
  }
});

// =========================================================================
// 4. Get Knowledge Item by ID
// =========================================================================
knowledgeRouter.get('/:id', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  try {
    const item = await getKnowledgeItemById(req.params.id, {
      id: req.user.id,
      role: req.user.role,
      companyId: req.user.companyId || 'comp_boona_fm_default',
    });

    if (!item) {
      return res.status(404).json({ error: 'NotFound', message: `Knowledge item ${req.params.id} not found.` });
    }

    res.json({
      success: true,
      knowledgeItem: item,
    });
  } catch (err: any) {
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({ error: err.name || 'Error', message: err.message });
  }
});

// =========================================================================
// 5. Create Knowledge Item (Draft)
// =========================================================================
knowledgeRouter.post('/', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  const {
    title,
    summary,
    content,
    knowledgeType,
    epistemicClassification,
    sourceType,
    sourceId,
    sourceProvenance,
    evidence,
    confidence,
    tags,
    relatedProducts,
    relatedTerritories,
    relatedBusinessTypes,
    relatedCompanyId,
    relatedLeadId,
    relatedOpportunityId,
    relatedExperimentId,
    pitchDetails,
    objectionDetails,
    ttlDays,
    isAIGenerated,
    submitForReview,
  } = req.body;

  if (!title || !summary || !content || !knowledgeType || !epistemicClassification || !sourceType) {
    return res.status(400).json({
      error: 'BadRequest',
      message: 'Missing required fields: title, summary, content, knowledgeType, epistemicClassification, sourceType.',
    });
  }

  try {
    const item = await createKnowledgeItem(
      {
        title,
        summary,
        content,
        knowledgeType,
        epistemicClassification,
        sourceType,
        sourceId,
        sourceProvenance,
        evidence,
        confidence,
        tags,
        relatedProducts,
        relatedTerritories,
        relatedBusinessTypes,
        relatedCompanyId,
        relatedLeadId,
        relatedOpportunityId,
        relatedExperimentId,
        pitchDetails,
        objectionDetails,
        ttlDays,
        isAIGenerated,
        submitForReview,
      },
      {
        id: req.user.id,
        name: req.user.name,
        role: req.user.role,
        companyId: req.user.companyId || 'comp_boona_fm_default',
      }
    );

    res.status(201).json({
      success: true,
      message: 'Knowledge item created successfully.',
      knowledgeItem: item,
    });
  } catch (err: any) {
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({ error: err.name || 'Error', message: err.message });
  }
});

// =========================================================================
// 6. Update Knowledge Item (Creates New Version)
// =========================================================================
knowledgeRouter.patch('/:id', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  const { changeSummary, ...updates } = req.body;

  try {
    const updated = await updateKnowledgeItem(
      req.params.id,
      updates,
      {
        id: req.user.id,
        name: req.user.name,
        role: req.user.role,
        companyId: req.user.companyId || 'comp_boona_fm_default',
      },
      changeSummary
    );

    res.json({
      success: true,
      message: 'Knowledge item updated successfully.',
      knowledgeItem: updated,
    });
  } catch (err: any) {
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({ error: err.name || 'Error', message: err.message });
  }
});

// =========================================================================
// 7. Submit Knowledge Draft for Review
// =========================================================================
knowledgeRouter.post('/:id/submit', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  const { note } = req.body;

  try {
    const item = await submitKnowledgeForReview(
      req.params.id,
      {
        id: req.user.id,
        name: req.user.name,
        role: req.user.role,
        companyId: req.user.companyId || 'comp_boona_fm_default',
      },
      note
    );

    res.json({
      success: true,
      message: 'Knowledge item submitted for manager review.',
      knowledgeItem: item,
    });
  } catch (err: any) {
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({ error: err.name || 'Error', message: err.message });
  }
});

// =========================================================================
// 8. Approve Knowledge Item (Manager / Admin)
// =========================================================================
knowledgeRouter.post('/:id/approve', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  if (req.user.role !== 'SALES_MANAGER' && req.user.role !== 'ADMIN') {
    return res.status(403).json({
      error: 'Forbidden',
      message: 'Forbidden: Only Sales Managers and Admins can approve institutional knowledge.',
    });
  }

  const { approvalNote } = req.body;

  try {
    const item = await approveKnowledgeItem(
      req.params.id,
      {
        id: req.user.id,
        name: req.user.name,
        role: req.user.role,
        companyId: req.user.companyId || 'comp_boona_fm_default',
      },
      approvalNote
    );

    res.json({
      success: true,
      message: 'Knowledge item approved and activated.',
      knowledgeItem: item,
    });
  } catch (err: any) {
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({ error: err.name || 'Error', message: err.message });
  }
});

// =========================================================================
// 9. Archive Knowledge Item (Manager / Admin)
// =========================================================================
knowledgeRouter.post('/:id/archive', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  if (req.user.role !== 'SALES_MANAGER' && req.user.role !== 'ADMIN') {
    return res.status(403).json({
      error: 'Forbidden',
      message: 'Forbidden: Only Sales Managers and Admins can archive institutional knowledge.',
    });
  }

  const { reason } = req.body;

  try {
    const item = await archiveKnowledgeItem(
      req.params.id,
      {
        id: req.user.id,
        name: req.user.name,
        role: req.user.role,
        companyId: req.user.companyId || 'comp_boona_fm_default',
      },
      reason
    );

    res.json({
      success: true,
      message: 'Knowledge item archived successfully.',
      knowledgeItem: item,
    });
  } catch (err: any) {
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({ error: err.name || 'Error', message: err.message });
  }
});

// =========================================================================
// 10. Re-Validate Knowledge Item (Staleness Refresh & Quality Check)
// =========================================================================
knowledgeRouter.post('/:id/validate', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  if (req.user.role !== 'SALES_MANAGER' && req.user.role !== 'ADMIN') {
    return res.status(403).json({
      error: 'Forbidden',
      message: 'Forbidden: Only Sales Managers and Admins can validate institutional knowledge.',
    });
  }

  const { validationStatus, reason } = req.body;

  if (!validationStatus || !reason) {
    return res.status(400).json({
      error: 'BadRequest',
      message: 'Missing required fields: validationStatus (CONFIRMED, NEEDS_REVIEW, OUTDATED, REJECTED) and reason.',
    });
  }

  try {
    const item = await validateKnowledgeItem(
      req.params.id,
      validationStatus as KnowledgeValidationStatus,
      reason,
      {
        id: req.user.id,
        name: req.user.name,
        role: req.user.role,
        companyId: req.user.companyId || 'comp_boona_fm_default',
      }
    );

    res.json({
      success: true,
      message: `Knowledge item validation updated to ${validationStatus}.`,
      knowledgeItem: item,
    });
  } catch (err: any) {
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({ error: err.name || 'Error', message: err.message });
  }
});

// =========================================================================
// 11. Get Version History
// =========================================================================
knowledgeRouter.get('/:id/versions', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  try {
    const versions = await getKnowledgeVersions(req.params.id, {
      id: req.user.id,
      role: req.user.role,
      companyId: req.user.companyId || 'comp_boona_fm_default',
    });

    res.json({
      success: true,
      count: versions.length,
      versions,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'InternalServerError', message: err.message });
  }
});

// =========================================================================
// 12. Submit User Feedback
// =========================================================================
knowledgeRouter.post('/:id/feedback', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  const { type, comment } = req.body;

  if (!type || !['HELPFUL', 'NOT_HELPFUL', 'OUTDATED', 'INCORRECT'].includes(type)) {
    return res.status(400).json({
      error: 'BadRequest',
      message: 'Invalid feedback type. Must be HELPFUL, NOT_HELPFUL, OUTDATED, or INCORRECT.',
    });
  }

  try {
    const feedback = await submitKnowledgeFeedback(
      req.params.id,
      { type, comment },
      {
        id: req.user.id,
        name: req.user.name,
        role: req.user.role,
        companyId: req.user.companyId || 'comp_boona_fm_default',
      }
    );

    res.status(201).json({
      success: true,
      message: 'Feedback recorded successfully.',
      feedback,
    });
  } catch (err: any) {
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({ error: err.name || 'Error', message: err.message });
  }
});

// =========================================================================
// 13. Grounded AI Knowledge Assistant
// =========================================================================
knowledgeRouter.post('/ai/assistant', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  const { query, contextTerritory, contextProduct, contextBusinessType, contextCompanyId, contextLeadId } = req.body;

  if (!query || typeof query !== 'string') {
    return res.status(400).json({
      error: 'BadRequest',
      message: 'Query string is required.',
    });
  }

  try {
    const answer = await answerKnowledgeQuery(
      {
        query,
        contextTerritory,
        contextProduct,
        contextBusinessType,
        contextCompanyId,
        contextLeadId,
      },
      {
        id: req.user.id,
        role: req.user.role,
        companyId: req.user.companyId || 'comp_boona_fm_default',
      }
    );

    res.json({
      success: true,
      response: answer,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'InternalServerError', message: err.message });
  }
});
