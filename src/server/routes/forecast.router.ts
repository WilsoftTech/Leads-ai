import { Router, Request, Response } from 'express';
import {
  calculateDeterministicRevenueForecast,
  simulateForecastScenario,
  createForecastSnapshot,
  getForecastSnapshots,
  calculateForecastAccuracy,
} from '../services/revenueForecastingService';
import { ForecastPeriodType } from '../../types';
import { generateAIExecutiveForecastBrief } from '../services/executiveForecastAIService';
import { requireAuth, requireRole } from '../auth/authMiddleware';

export const forecastRouter = Router();

// Apply authentication middleware to all forecast routes
forecastRouter.use(requireAuth);

/**
 * GET /api/forecast/summary
 * Returns deterministic revenue forecast summary with waterfall, quota progress, and explainability
 */
forecastRouter.get('/summary', async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const period = (req.query.period as ForecastPeriodType) || 'THIS_MONTH';
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;
    const companyId = user?.companyId || 'comp_boona_fm_default';

    const result = await calculateDeterministicRevenueForecast({
      period,
      startDate,
      endDate,
      companyId,
      userRole: user?.role,
      currentUserId: user?.id,
    });

    res.json({
      success: true,
      data: result.summary,
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: 'ForecastCalculationError',
      message: err.message || 'Failed to calculate revenue forecast summary',
    });
  }
});

/**
 * GET /api/forecast/pipeline-contributions
 * Returns all opportunities with their stage dwell times, probability adjustments, risk counts, and categories
 */
forecastRouter.get('/pipeline-contributions', async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const period = (req.query.period as ForecastPeriodType) || 'THIS_MONTH';
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;
    const companyId = user?.companyId || 'comp_boona_fm_default';

    const result = await calculateDeterministicRevenueForecast({
      period,
      startDate,
      endDate,
      companyId,
      userRole: user?.role,
      currentUserId: user?.id,
    });

    res.json({
      success: true,
      data: {
        contributions: result.contributions,
        totalCount: result.contributions.length,
      },
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: 'PipelineContributionsError',
      message: err.message || 'Failed to fetch pipeline forecast contributions',
    });
  }
});

/**
 * GET /api/forecast/risks
 * Returns prioritized deterministic risk items with financial exposure and actionable remediation
 */
forecastRouter.get('/risks', async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const period = (req.query.period as ForecastPeriodType) || 'THIS_MONTH';
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;
    const companyId = user?.companyId || 'comp_boona_fm_default';

    const result = await calculateDeterministicRevenueForecast({
      period,
      startDate,
      endDate,
      companyId,
      userRole: user?.role,
      currentUserId: user?.id,
    });

    res.json({
      success: true,
      data: {
        risks: result.risks,
        totalCount: result.risks.length,
      },
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: 'ForecastRisksError',
      message: err.message || 'Failed to evaluate forecast risks',
    });
  }
});

/**
 * GET /api/forecast/quota-breakdown
 * Returns rep, territory, and product forecast breakdowns
 */
forecastRouter.get('/quota-breakdown', async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const period = (req.query.period as ForecastPeriodType) || 'THIS_MONTH';
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;
    const companyId = user?.companyId || 'comp_boona_fm_default';

    const result = await calculateDeterministicRevenueForecast({
      period,
      startDate,
      endDate,
      companyId,
      userRole: user?.role,
      currentUserId: user?.id,
    });

    res.json({
      success: true,
      data: {
        representatives: result.repBreakdown,
        territories: result.territoryBreakdown,
        products: result.productBreakdown,
      },
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: 'QuotaBreakdownError',
      message: err.message || 'Failed to aggregate quota breakdown',
    });
  }
});

/**
 * POST /api/forecast/simulate
 * Simulates forecast scenarios (BASE_CASE, UPSIDE, DOWNSIDE, STRESS_TEST, deal slippages)
 * Strictly read-only & ephemeral — zero mutations to underlying CRM records.
 */
forecastRouter.post('/simulate', async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const simulationInput = req.body || {};
    const companyId = user?.companyId || 'comp_boona_fm_default';

    const result = await simulateForecastScenario(
      simulationInput,
      undefined,
      {
        companyId,
        userRole: user?.role,
        currentUserId: user?.id,
      }
    );

    res.json({
      success: true,
      data: result,
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: 'SimulationError',
      message: err.message || 'Failed to run forecast simulation',
    });
  }
});

/**
 * GET /api/forecast/snapshots
 * Lists historical forecast snapshots for audit and accuracy tracking
 */
forecastRouter.get('/snapshots', async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const companyId = user?.companyId || 'comp_boona_fm_default';
    const snapshots = await getForecastSnapshots(companyId);

    res.json({
      success: true,
      data: {
        snapshots,
        count: snapshots.length,
      },
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: 'SnapshotsFetchError',
      message: err.message || 'Failed to fetch forecast snapshots',
    });
  }
});

/**
 * POST /api/forecast/snapshots
 * Creates a new historical snapshot (Managers / Admins only)
 */
forecastRouter.post('/snapshots', requireRole(['SALES_MANAGER', 'ADMIN']), async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const companyId = user?.companyId || 'comp_boona_fm_default';
    const period = (req.body.period as ForecastPeriodType) || 'THIS_MONTH';
    const notes = req.body.notes as string;

    const snapshot = await createForecastSnapshot(
      companyId,
      period,
      { id: user?.id || 'demo_user_manager_1', name: user?.name || 'Commercial Director' },
      notes
    );

    res.status(201).json({
      success: true,
      data: snapshot,
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: 'SnapshotCreationError',
      message: err.message || 'Failed to create forecast snapshot',
    });
  }
});

/**
 * GET /api/forecast/accuracy
 * Calculates historical forecast accuracy, variances, and directional bias
 */
forecastRouter.get('/accuracy', async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const companyId = user?.companyId || 'comp_boona_fm_default';
    const accuracyMetrics = await calculateForecastAccuracy(companyId);

    res.json({
      success: true,
      data: accuracyMetrics,
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: 'AccuracyCalculationError',
      message: err.message || 'Failed to calculate forecast accuracy metrics',
    });
  }
});

/**
 * POST /api/forecast/ai-brief
 * Generates an advisory AI executive forecast brief with epistemic citations and scenario observations
 * Strictly read-only & grounded.
 */
forecastRouter.post('/ai-brief', async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const params = req.body || {};

    const brief = await generateAIExecutiveForecastBrief(
      params,
      {
        id: user?.id || 'demo_user_manager_1',
        name: user?.name || 'Commercial Director',
        role: user?.role || 'MANAGER',
        companyId: user?.companyId || 'comp_boona_fm_default',
      }
    );

    res.json({
      success: true,
      data: brief,
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: 'AIBriefGenerationError',
      message: err.message || 'Failed to generate AI executive forecast brief',
    });
  }
});
