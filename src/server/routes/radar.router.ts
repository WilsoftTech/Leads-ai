import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../auth/authMiddleware';
import {
  getDeterministicRadarItems,
  getDailySalesPlan,
  getFollowUpRisks,
  getStalledOpportunities,
  getPipelineHealthMetrics,
  getRevenueOutlook,
  getQuotaRiskMetrics,
  getTerritoryRadarMetrics,
  getProductRadarMetrics,
  getActivityEffectivenessMetrics,
} from '../services/opportunityRadarService';
import { executeSalesManagerBrief } from '../services/salesManagerAIService';
import { RadarItemType } from '../../types';

export const radarRouter = Router();

// Require authentication across all radar endpoints
radarRouter.use(requireAuth);

/**
 * GET /api/radar/today
 * Returns Today's Sales Plan (Top 5 Priorities, overdue follow-ups, at-risk deals)
 */
radarRouter.get('/today', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const plan = await getDailySalesPlan(user.id, user.role);
    res.json({ success: true, plan });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch daily sales plan' });
  }
});

/**
 * GET /api/radar/items
 * Returns ranked deterministic radar items with optional type and district filters
 */
radarRouter.get('/items', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const district = req.query.district as string | undefined;
    const type = req.query.type as RadarItemType | undefined;
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : undefined;

    const items = await getDeterministicRadarItems({
      userId: user.id,
      userRole: user.role,
      district,
      type,
      limit,
    });

    res.json({ success: true, count: items.length, items });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch radar items' });
  }
});

/**
 * GET /api/radar/follow-up-risks
 * Returns overdue or immediately due follow-up risks
 */
radarRouter.get('/follow-up-risks', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const followUpRisks = await getFollowUpRisks(user.id, user.role);
    res.json({ success: true, count: followUpRisks.length, followUpRisks });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch follow-up risks' });
  }
});

/**
 * GET /api/radar/stalled
 * Returns stalled opportunities across pipeline stages
 */
radarRouter.get('/stalled', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const stalledOpportunities = await getStalledOpportunities(user.id, user.role);
    res.json({ success: true, count: stalledOpportunities.length, stalledOpportunities });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch stalled opportunities' });
  }
});

/**
 * GET /api/radar/pipeline-health
 * Returns deterministic pipeline health and velocity metrics
 */
radarRouter.get('/pipeline-health', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const pipelineHealth = await getPipelineHealthMetrics(user.id, user.role);
    res.json({ success: true, pipelineHealth });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch pipeline health metrics' });
  }
});

/**
 * GET /api/radar/revenue-outlook
 * Returns transparent probability-weighted revenue outlook
 */
radarRouter.get('/revenue-outlook', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const revenueOutlook = await getRevenueOutlook(user.id, user.role);
    res.json({ success: true, revenueOutlook });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch revenue outlook' });
  }
});

/**
 * GET /api/radar/quota-risk
 * Returns salesperson quota attainment, pipeline coverage, and gap metrics
 */
radarRouter.get('/quota-risk', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const quotaRisk = await getQuotaRiskMetrics(user.id, user.role);
    res.json({ success: true, quotaRisk });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch quota risk metrics' });
  }
});

/**
 * GET /api/radar/territories
 * Returns regional and district radar analytics
 */
radarRouter.get('/territories', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const territories = await getTerritoryRadarMetrics(user.id, user.role);
    res.json({ success: true, count: territories.length, territories });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch territory radar metrics' });
  }
});

/**
 * GET /api/radar/products
 * Returns broadcast product mix pipeline and revenue performance
 */
radarRouter.get('/products', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const products = await getProductRadarMetrics(user.id, user.role);
    res.json({ success: true, count: products.length, products });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch product radar metrics' });
  }
});

/**
 * GET /api/radar/activity-effectiveness
 * Returns conversion analytics by outreach channel with correlation guardrails
 */
radarRouter.get('/activity-effectiveness', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const activityEffectiveness = await getActivityEffectivenessMetrics(user.id, user.role);
    res.json({ success: true, count: activityEffectiveness.length, activityEffectiveness });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch activity effectiveness metrics' });
  }
});

/**
 * POST /api/radar/ai-brief and POST /api/ai/sales-manager-brief
 * Generates an advisory executive AI Sales Manager Daily Brief
 */
radarRouter.post('/ai-brief', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const forceRefresh = Boolean(req.body?.forceRefresh);
    const brief = await executeSalesManagerBrief({
      userId: user.id,
      userRole: user.role,
      forceRefresh,
    });
    res.json({ success: true, brief });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'AIExecutionError', message: error.message || 'Failed to generate AI sales manager brief' });
  }
});
