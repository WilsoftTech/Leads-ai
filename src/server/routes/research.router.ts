import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../auth/authMiddleware';
import {
  getLeadResearchHistory,
  executeLeadResearch,
} from '../services/leadResearchService';

export const researchRouter = Router({ mergeParams: true });

// Require authentication for all research endpoints
researchRouter.use(requireAuth);

/**
 * GET /api/leads/:id/research
 * Returns latest research brief and version history.
 */
researchRouter.get('/:id/research', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const leadId = req.params.id;
    const history = await getLeadResearchHistory(leadId, req.user?.role, req.user?.id);
    res.json({
      success: true,
      latest: history.latest,
      history: history.history,
    });
  } catch (error: any) {
    if (error.status === 403 || error.message?.includes('Forbidden')) {
      res.status(403).json({ success: false, error: 'Forbidden', message: error.message });
      return;
    }
    if (error.message?.includes('not found')) {
      res.status(404).json({ success: false, error: 'NotFound', message: error.message });
      return;
    }
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch research' });
  }
});

/**
 * POST /api/leads/:id/research
 * Triggers or retrieves business research for the lead.
 */
researchRouter.post('/:id/research', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const leadId = req.params.id;
    const research = await executeLeadResearch(leadId, {
      forceRefresh: false,
      userRole: req.user?.role,
      userId: req.user?.id,
      userName: req.user?.name,
    });
    res.json({
      success: true,
      research,
    });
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
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to execute research' });
  }
});

/**
 * POST /api/leads/:id/research/refresh
 * Forces a fresh research run for the lead.
 */
researchRouter.post('/:id/research/refresh', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const leadId = req.params.id;
    const research = await executeLeadResearch(leadId, {
      forceRefresh: true,
      userRole: req.user?.role,
      userId: req.user?.id,
      userName: req.user?.name,
    });
    res.json({
      success: true,
      research,
    });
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
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to refresh research' });
  }
});
