import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../auth/authMiddleware';
import {
  executeSalesBrief,
  executePitchGeneration,
  executeCallPrep,
  executeMeetingPrep,
  executeObjectionAnalysis,
  executeFollowUpGeneration,
  executeMeetingNotesAnalysis,
  getLeadSalesArtifacts,
} from '../services/salesExecutionService';

export const salesExecutionRouter = Router({ mergeParams: true });

salesExecutionRouter.use(requireAuth);

/**
 * GET /api/leads/:id/ai/artifacts
 */
salesExecutionRouter.get('/:id/ai/artifacts', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const leadId = req.params.id;
    const type = req.query.type as any;
    const artifacts = await getLeadSalesArtifacts(leadId, type, req.user?.role, req.user?.id);
    res.json({ success: true, ...artifacts });
  } catch (error: any) {
    if (error.status === 403 || error.message?.includes('Forbidden')) {
      res.status(403).json({ success: false, error: 'Forbidden', message: error.message });
      return;
    }
    if (error.message?.includes('not found')) {
      res.status(404).json({ success: false, error: 'NotFound', message: error.message });
      return;
    }
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message });
  }
});

/**
 * POST /api/leads/:id/ai/sales-brief
 */
salesExecutionRouter.post('/:id/ai/sales-brief', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const leadId = req.params.id;
    const { forceRefresh } = req.body || {};
    const briefRecord = await executeSalesBrief(leadId, {
      forceRefresh: Boolean(forceRefresh),
      userRole: req.user?.role,
      userId: req.user?.id,
      userName: req.user?.name,
    });
    res.json({ success: true, record: briefRecord });
  } catch (error: any) {
    if (error.status === 403 || error.message?.includes('Forbidden')) {
      res.status(403).json({ success: false, error: 'Forbidden', message: error.message });
      return;
    }
    if (error.message?.includes('not found')) {
      res.status(404).json({ success: false, error: 'NotFound', message: error.message });
      return;
    }
    if (error.name === 'AIConfigurationError') {
      res.status(503).json({ success: false, error: 'ServiceUnavailable', message: error.message });
      return;
    }
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message });
  }
});

/**
 * POST /api/leads/:id/ai/pitch
 */
salesExecutionRouter.post('/:id/ai/pitch', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const leadId = req.params.id;
    const { format = 'PHONE_OPENING', selectedProduct, customObjective, targetContactName } = req.body || {};
    const record = await executePitchGeneration(leadId, format, {
      selectedProduct,
      customObjective,
      targetContactName,
      userRole: req.user?.role,
      userId: req.user?.id,
      userName: req.user?.name,
    });
    res.json({ success: true, record });
  } catch (error: any) {
    if (error.status === 403 || error.message?.includes('Forbidden')) {
      res.status(403).json({ success: false, error: 'Forbidden', message: error.message });
      return;
    }
    if (error.message?.includes('not found')) {
      res.status(404).json({ success: false, error: 'NotFound', message: error.message });
      return;
    }
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message });
  }
});

/**
 * POST /api/leads/:id/ai/whatsapp-draft
 */
salesExecutionRouter.post('/:id/ai/whatsapp-draft', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const leadId = req.params.id;
    const { selectedProduct, customObjective, targetContactName } = req.body || {};
    const record = await executePitchGeneration(leadId, 'WHATSAPP_DRAFT', {
      selectedProduct,
      customObjective,
      targetContactName,
      userRole: req.user?.role,
      userId: req.user?.id,
      userName: req.user?.name,
    });
    res.json({ success: true, record });
  } catch (error: any) {
    if (error.status === 403 || error.message?.includes('Forbidden')) {
      res.status(403).json({ success: false, error: 'Forbidden', message: error.message });
      return;
    }
    if (error.message?.includes('not found')) {
      res.status(404).json({ success: false, error: 'NotFound', message: error.message });
      return;
    }
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message });
  }
});

/**
 * POST /api/leads/:id/ai/email-draft
 */
salesExecutionRouter.post('/:id/ai/email-draft', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const leadId = req.params.id;
    const { selectedProduct, customObjective, targetContactName } = req.body || {};
    const record = await executePitchGeneration(leadId, 'EMAIL_DRAFT', {
      selectedProduct,
      customObjective,
      targetContactName,
      userRole: req.user?.role,
      userId: req.user?.id,
      userName: req.user?.name,
    });
    res.json({ success: true, record });
  } catch (error: any) {
    if (error.status === 403 || error.message?.includes('Forbidden')) {
      res.status(403).json({ success: false, error: 'Forbidden', message: error.message });
      return;
    }
    if (error.message?.includes('not found')) {
      res.status(404).json({ success: false, error: 'NotFound', message: error.message });
      return;
    }
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message });
  }
});

/**
 * POST /api/leads/:id/ai/call-prep
 */
salesExecutionRouter.post('/:id/ai/call-prep', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const leadId = req.params.id;
    const record = await executeCallPrep(leadId, {
      userRole: req.user?.role,
      userId: req.user?.id,
      userName: req.user?.name,
    });
    res.json({ success: true, record });
  } catch (error: any) {
    if (error.status === 403 || error.message?.includes('Forbidden')) {
      res.status(403).json({ success: false, error: 'Forbidden', message: error.message });
      return;
    }
    if (error.message?.includes('not found')) {
      res.status(404).json({ success: false, error: 'NotFound', message: error.message });
      return;
    }
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message });
  }
});

/**
 * POST /api/leads/:id/ai/meeting-prep
 */
salesExecutionRouter.post('/:id/ai/meeting-prep', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const leadId = req.params.id;
    const record = await executeMeetingPrep(leadId, {
      userRole: req.user?.role,
      userId: req.user?.id,
      userName: req.user?.name,
    });
    res.json({ success: true, record });
  } catch (error: any) {
    if (error.status === 403 || error.message?.includes('Forbidden')) {
      res.status(403).json({ success: false, error: 'Forbidden', message: error.message });
      return;
    }
    if (error.message?.includes('not found')) {
      res.status(404).json({ success: false, error: 'NotFound', message: error.message });
      return;
    }
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message });
  }
});

/**
 * POST /api/leads/:id/ai/objection
 */
salesExecutionRouter.post('/:id/ai/objection', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const leadId = req.params.id;
    const { objectionText, category } = req.body || {};
    if (!objectionText || typeof objectionText !== 'string' || objectionText.trim().length === 0) {
      res.status(400).json({ success: false, error: 'BadRequest', message: 'objectionText is required' });
      return;
    }
    const record = await executeObjectionAnalysis(leadId, objectionText.trim(), category, {
      userRole: req.user?.role,
      userId: req.user?.id,
      userName: req.user?.name,
    });
    res.json({ success: true, record });
  } catch (error: any) {
    if (error.status === 403 || error.message?.includes('Forbidden')) {
      res.status(403).json({ success: false, error: 'Forbidden', message: error.message });
      return;
    }
    if (error.message?.includes('not found')) {
      res.status(404).json({ success: false, error: 'NotFound', message: error.message });
      return;
    }
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message });
  }
});

/**
 * POST /api/leads/:id/ai/follow-up
 */
salesExecutionRouter.post('/:id/ai/follow-up', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const leadId = req.params.id;
    const { channel, lastInteractionNotes } = req.body || {};
    const record = await executeFollowUpGeneration(leadId, {
      channel,
      lastInteractionNotes,
      userRole: req.user?.role,
      userId: req.user?.id,
      userName: req.user?.name,
    });
    res.json({ success: true, record });
  } catch (error: any) {
    if (error.status === 403 || error.message?.includes('Forbidden')) {
      res.status(403).json({ success: false, error: 'Forbidden', message: error.message });
      return;
    }
    if (error.message?.includes('not found')) {
      res.status(404).json({ success: false, error: 'NotFound', message: error.message });
      return;
    }
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message });
  }
});

/**
 * POST /api/leads/:id/ai/meeting-notes
 */
salesExecutionRouter.post('/:id/ai/meeting-notes', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const leadId = req.params.id;
    const { notes } = req.body || {};
    if (!notes || typeof notes !== 'string' || notes.trim().length === 0) {
      res.status(400).json({ success: false, error: 'BadRequest', message: 'Meeting notes string is required' });
      return;
    }
    const record = await executeMeetingNotesAnalysis(leadId, notes.trim(), {
      userRole: req.user?.role,
      userId: req.user?.id,
      userName: req.user?.name,
    });
    res.json({ success: true, record });
  } catch (error: any) {
    if (error.status === 403 || error.message?.includes('Forbidden')) {
      res.status(403).json({ success: false, error: 'Forbidden', message: error.message });
      return;
    }
    if (error.message?.includes('not found')) {
      res.status(404).json({ success: false, error: 'NotFound', message: error.message });
      return;
    }
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message });
  }
});
