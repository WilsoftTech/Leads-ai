import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../auth/authMiddleware';
import {
  getCompletePerformanceSummary,
  getFunnelPerformance,
  getWinLossIntelligence,
  getLeadScoringEffectiveness,
  getOpportunityRadarPerformance,
  getSalesActivityEffectiveness,
  getProductPerformance,
  getTerritoryPerformance,
  getSalespersonPerformance,
  getSalesCycleBottlenecks,
  getFollowUpEffectiveness,
  getDeterministicManagementObservations,
} from '../services/salesAnalyticsService';
import { getAIOptimizationBrief } from '../services/salesOptimizationAIService';
import { DateRangeFilter, DateRangePeriod, UserRole } from '../../types';

export const analyticsRouter = Router();

// Require authentication for all analytics endpoints
analyticsRouter.use(requireAuth);

function parseDateRangeFilter(query: any): DateRangeFilter {
  const period = (query.period as DateRangePeriod) || 'ALL_TIME';
  return {
    period,
    startDate: query.startDate as string,
    endDate: query.endDate as string,
  };
}

/**
 * GET /api/analytics/performance-summary
 * Get complete end-to-end performance intelligence summary with financial reconciliation
 */
analyticsRouter.get('/performance-summary', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });

    const filter = parseDateRangeFilter(req.query);
    const summary = await getCompletePerformanceSummary({
      filter,
      userRole: user.role,
      currentUserId: user.id,
    });

    res.json({ success: true, summary });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch performance summary' });
  }
});

/**
 * GET /api/analytics/funnel
 * Stage progression, conversion rates, cycle velocity & bottlenecks
 */
analyticsRouter.get('/funnel', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });

    const filter = parseDateRangeFilter(req.query);
    const funnel = await getFunnelPerformance({
      filter,
      userRole: user.role,
      currentUserId: user.id,
    });

    res.json({ success: true, funnel });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch funnel metrics' });
  }
});

/**
 * GET /api/analytics/win-loss
 * Win/loss ratios, cycle duration, key win factors, and standardized loss reasons
 */
analyticsRouter.get('/win-loss', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });

    const filter = parseDateRangeFilter(req.query);
    const winLoss = await getWinLossIntelligence({
      filter,
      userRole: user.role,
      currentUserId: user.id,
    });

    res.json({ success: true, winLoss });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch win/loss intelligence' });
  }
});

/**
 * GET /api/analytics/scoring-effectiveness
 * Lead score calibration, conversion monotonicity, and optimization opportunities
 */
analyticsRouter.get('/scoring-effectiveness', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });

    const filter = parseDateRangeFilter(req.query);
    const calibration = await getLeadScoringEffectiveness({
      filter,
      userRole: user.role,
      currentUserId: user.id,
    });

    res.json({ success: true, calibration });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch scoring calibration' });
  }
});

/**
 * GET /api/analytics/radar-performance
 * Opportunity Radar priority bucket accuracy and signal effectiveness
 */
analyticsRouter.get('/radar-performance', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });

    const filter = parseDateRangeFilter(req.query);
    const radarPerf = await getOpportunityRadarPerformance({
      filter,
      userRole: user.role,
      currentUserId: user.id,
    });

    res.json({ success: true, ...radarPerf });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch radar performance' });
  }
});

/**
 * GET /api/analytics/activity-effectiveness
 * Channel-level activity volume and observed win correlation
 */
analyticsRouter.get('/activity-effectiveness', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });

    const filter = parseDateRangeFilter(req.query);
    const activities = await getSalesActivityEffectiveness({
      filter,
      userRole: user.role,
      currentUserId: user.id,
    });

    res.json({ success: true, activities });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch activity effectiveness' });
  }
});

/**
 * GET /api/analytics/products
 * Broadcast advertising product performance, deal sizes & territory distribution
 */
analyticsRouter.get('/products', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });

    const filter = parseDateRangeFilter(req.query);
    const products = await getProductPerformance({
      filter,
      userRole: user.role,
      currentUserId: user.id,
    });

    res.json({ success: true, products });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch product performance' });
  }
});

/**
 * GET /api/analytics/territories
 * Regional territory breakdown across Western Uganda districts
 */
analyticsRouter.get('/territories', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });

    const filter = parseDateRangeFilter(req.query);
    const territories = await getTerritoryPerformance({
      filter,
      userRole: user.role,
      currentUserId: user.id,
    });

    res.json({ success: true, territories });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch territory performance' });
  }
});

/**
 * GET /api/analytics/salespeople
 * Sales representative performance with strict RBAC scoping
 */
analyticsRouter.get('/salespeople', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });

    const filter = parseDateRangeFilter(req.query);
    const reps = await getSalespersonPerformance({
      filter,
      userRole: user.role,
      currentUserId: user.id,
    });

    res.json({ success: true, salespeople: reps });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch salesperson performance' });
  }
});

/**
 * GET /api/analytics/sales-cycle
 * Sales cycle bottlenecks and stage transition durations
 */
analyticsRouter.get('/sales-cycle', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });

    const filter = parseDateRangeFilter(req.query);
    const bottlenecks = await getSalesCycleBottlenecks({
      filter,
      userRole: user.role,
      currentUserId: user.id,
    });

    res.json({ success: true, bottlenecks });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch sales cycle metrics' });
  }
});

/**
 * GET /api/analytics/follow-ups
 * Task completion and deals requiring next action
 */
analyticsRouter.get('/follow-ups', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });

    const filter = parseDateRangeFilter(req.query);
    const followUps = await getFollowUpEffectiveness({
      filter,
      userRole: user.role,
      currentUserId: user.id,
    });

    res.json({ success: true, followUps });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch follow-up effectiveness' });
  }
});

/**
 * GET /api/analytics/management-observations
 * Deterministic management observations categorized by FACT, OBSERVATION, INFERENCE, RECOMMENDATION
 */
analyticsRouter.get('/management-observations', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });

    const filter = parseDateRangeFilter(req.query);
    const observations = await getDeterministicManagementObservations({
      filter,
      userRole: user.role,
      currentUserId: user.id,
    });

    res.json({ success: true, observations });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch management observations' });
  }
});

/**
 * POST /api/analytics/ai-optimization-brief
 * Generates an advisory AI Sales Performance Optimization Brief with hypotheses & experiments
 */
analyticsRouter.post('/ai-optimization-brief', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });

    const { filter, forceRefresh } = req.body;
    const dateFilter = filter || { period: 'ALL_TIME' };

    const result = await getAIOptimizationBrief({
      filter: dateFilter,
      userRole: user.role,
      currentUserId: user.id,
      forceRefresh: Boolean(forceRefresh),
    });

    res.json({ success: true, ...result });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to generate optimization brief' });
  }
});
