import { Router, Response } from 'express';
import { requireAuth, requireRole, AuthenticatedRequest } from '../auth/authMiddleware';
import {
  getCommercialPerformanceOverview,
  calculateCommercialPerformanceScorecard,
  getDailyCommercialControlRoom,
  getWeeklyBusinessReview,
  finalizeWeeklyBusinessReview,
  detectRootCauses,
  createCorrectiveAction,
  completeCorrectiveAction,
  createManagementIntervention,
  closeManagementIntervention,
  getExecutiveAttentionQueue,
  getCommercialPerformanceHeatmap,
  detectPerformanceAnomalies,
  generateForecastFeedbackSignal,
  generatePlanAmendmentRecommendation,
  generateAIPerformanceAdvisorBrief,
  validateCycleStateTransition,
  inMemoryPerformanceCycles,
  inMemoryCorrectiveActions,
  inMemoryInterventions,
  getPerformanceSnapshot,
  updatePerformanceSnapshot,
  deletePerformanceSnapshot,
  checkOrRecordPerformanceIdempotency,
  safeUgxAmount,
  AuthorizationError,
  ValidationError,
  StateTransitionError,
  ConflictError,
} from '../services/commercialPerformanceService';
import { PerformanceCycleStatus, UserRole } from '../../types';

export const performanceRouter = Router();

// ============================================================================
// 1. Unified Commercial Performance Overview
// GET /api/performance or /api/performance/overview
// ============================================================================
performanceRouter.get('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const period = (req.query.period as string) || 'THIS_MONTH';

    const overview = await getCommercialPerformanceOverview(companyId, period, {
      id: user.id,
      name: user.name,
      role: user.role,
    });

    res.json({ success: true, data: overview });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

performanceRouter.get('/overview', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const period = (req.query.period as string) || 'THIS_MONTH';

    const overview = await getCommercialPerformanceOverview(companyId, period, {
      id: user.id,
      name: user.name,
      role: user.role,
    });

    res.json({ success: true, data: overview });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

// ============================================================================
// 2. Scorecard Endpoint
// GET /api/performance/scorecard
// ============================================================================
performanceRouter.get('/scorecard', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const period = (req.query.period as string) || 'THIS_MONTH';

    const scorecard = await calculateCommercialPerformanceScorecard(companyId, period);
    res.json({ success: true, data: scorecard });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

// ============================================================================
// 3. Daily Commercial Control Room
// GET /api/performance/daily-control
// ============================================================================
performanceRouter.get('/daily-control', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const asOfDate = req.query.asOfDate as string | undefined;

    const controlRoom = await getDailyCommercialControlRoom(companyId, asOfDate);
    res.json({ success: true, data: controlRoom });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

// ============================================================================
// 4. Weekly Business Review (WBR)
// GET /api/performance/wbr
// POST /api/performance/wbr/:reviewId/finalize
// ============================================================================
performanceRouter.get('/wbr', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const cycleId = (req.query.cycleId as string) || 'cycle_2026_08';
    const period = (req.query.period as string) || 'THIS_MONTH';

    const wbr = await getWeeklyBusinessReview(companyId, cycleId, period);
    res.json({ success: true, data: wbr });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

performanceRouter.post(
  '/wbr/:reviewId/finalize',
  requireAuth,
  requireRole(['ADMIN', 'SALES_MANAGER']),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.user!;
      const companyId = user.companyId || 'comp_boona_fm_default';
      const reviewId = req.params.reviewId;

      const finalized = await finalizeWeeklyBusinessReview(companyId, reviewId, {
        id: user.id,
        name: user.name,
        role: user.role,
      });

      res.json({ success: true, data: finalized });
    } catch (error: any) {
      const status = error instanceof AuthorizationError ? 403 : error instanceof ValidationError ? 400 : 500;
      res.status(status).json({ error: error.name || 'Error', message: error.message });
    }
  }
);

// ============================================================================
// 5. Root Causes
// GET /api/performance/root-causes
// ============================================================================
performanceRouter.get('/root-causes', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const period = (req.query.period as string) || 'THIS_MONTH';

    const rootCauses = await detectRootCauses(companyId, period);
    res.json({ success: true, data: rootCauses });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

// ============================================================================
// 6. Corrective Actions
// GET /api/performance/actions
// POST /api/performance/actions
// POST /api/performance/actions/:id/complete
// ============================================================================
performanceRouter.get('/actions', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const actions = inMemoryCorrectiveActions.filter((a) => a.companyId === companyId);
    res.json({ success: true, data: actions });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

performanceRouter.post('/actions', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const idempotencyKey = req.headers['x-idempotency-key'] as string | undefined;

    const action = await createCorrectiveAction(
      {
        ...req.body,
        companyId,
        idempotencyKey,
      },
      { id: user.id, name: user.name, role: user.role }
    );

    res.status(201).json({ success: true, data: action });
  } catch (error: any) {
    const status = error instanceof AuthorizationError ? 403 : error instanceof ConflictError ? 409 : error instanceof ValidationError ? 400 : 500;
    res.status(status).json({ error: error.name || 'Error', message: error.message });
  }
});

performanceRouter.post('/actions/:id/complete', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const actionId = req.params.id;
    const { outcomeMetrics, notes } = req.body;

    const completed = await completeCorrectiveAction(
      actionId,
      companyId,
      outcomeMetrics || {},
      notes,
      { id: user.id, name: user.name, role: user.role }
    );

    res.json({ success: true, data: completed });
  } catch (error: any) {
    const status = error instanceof AuthorizationError ? 403 : error instanceof ConflictError ? 409 : error instanceof ValidationError ? 400 : 500;
    res.status(status).json({ error: error.name || 'Error', message: error.message });
  }
});

// ============================================================================
// 7. Management Interventions
// GET /api/performance/interventions
// POST /api/performance/interventions
// POST /api/performance/interventions/:id/close
// ============================================================================
performanceRouter.get('/interventions', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const interventions = inMemoryInterventions.filter((i) => i.companyId === companyId);
    res.json({ success: true, data: interventions });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

performanceRouter.post(
  '/interventions',
  requireAuth,
  requireRole(['ADMIN', 'SALES_MANAGER']),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.user!;
      const companyId = user.companyId || 'comp_boona_fm_default';
      const idempotencyKey = req.headers['x-idempotency-key'] as string | undefined;

      const intervention = await createManagementIntervention(
        {
          ...req.body,
          companyId,
          idempotencyKey,
        },
        { id: user.id, name: user.name, role: user.role }
      );

      res.status(201).json({ success: true, data: intervention });
    } catch (error: any) {
      const status = error instanceof AuthorizationError ? 403 : error instanceof ConflictError ? 409 : error instanceof ValidationError ? 400 : 500;
      res.status(status).json({ error: error.name || 'Error', message: error.message });
    }
  }
);

performanceRouter.post(
  '/interventions/:id/close',
  requireAuth,
  requireRole(['ADMIN', 'SALES_MANAGER']),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.user!;
      const companyId = user.companyId || 'comp_boona_fm_default';
      const id = req.params.id;
      const { resultClassification, resolutionNotes } = req.body;

      const closed = await closeManagementIntervention(
        id,
        companyId,
        resultClassification || 'EFFECTIVE',
        resolutionNotes || 'Intervention successfully resolved with confirmed revenue pacing recovery.',
        { id: user.id, name: user.name, role: user.role }
      );

      res.json({ success: true, data: closed });
    } catch (error: any) {
      const status = error instanceof AuthorizationError ? 403 : error instanceof ValidationError ? 400 : 500;
      res.status(status).json({ error: error.name || 'Error', message: error.message });
    }
  }
);

// ============================================================================
// 8. Executive Attention Engine
// GET /api/performance/attention
// ============================================================================
performanceRouter.get('/attention', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const queue = await getExecutiveAttentionQueue(companyId);
    res.json({ success: true, data: queue });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

// ============================================================================
// 9. Multi-Dimensional Performance Heatmap
// GET /api/performance/heatmap
// ============================================================================
performanceRouter.get('/heatmap', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const period = (req.query.period as string) || 'THIS_MONTH';

    const heatmap = await getCommercialPerformanceHeatmap(companyId, period);
    res.json({ success: true, data: heatmap });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

// ============================================================================
// 10. Performance Anomalies
// GET /api/performance/anomalies
// ============================================================================
performanceRouter.get('/anomalies', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const anomalies = await detectPerformanceAnomalies(companyId);
    res.json({ success: true, data: anomalies });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

// ============================================================================
// 11. Forecast Feedback Loop
// GET /api/performance/forecast-feedback
// ============================================================================
performanceRouter.get('/forecast-feedback', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const period = (req.query.period as string) || 'THIS_MONTH';

    const feedback = await generateForecastFeedbackSignal(companyId, period);
    res.json({ success: true, data: feedback });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

// ============================================================================
// 12. Plan Amendment Recommendation
// GET /api/performance/amendment-recommendation
// ============================================================================
performanceRouter.get('/amendment-recommendation', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const period = (req.query.period as string) || 'THIS_MONTH';

    const recommendation = await generatePlanAmendmentRecommendation(companyId, period);
    res.json({ success: true, data: recommendation });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

// ============================================================================
// 13. AI Commercial Performance Advisor Brief
// GET /api/performance/ai-advisor
// ============================================================================
performanceRouter.get('/ai-advisor', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const period = (req.query.period as string) || 'THIS_MONTH';

    const brief = await generateAIPerformanceAdvisorBrief(companyId, period, user.role);
    res.json({ success: true, data: brief });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

// ============================================================================
// 14. Performance Cycles Management
// GET /api/performance/cycles
// POST /api/performance/cycles
// POST /api/performance/cycles/:id/transition
// ============================================================================
performanceRouter.get('/cycles', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const cycles = inMemoryPerformanceCycles.filter((c) => c.companyId === companyId);
    res.json({ success: true, data: cycles });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

performanceRouter.post(
  '/cycles',
  requireAuth,
  requireRole(['ADMIN', 'SALES_MANAGER']),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.user!;
      const companyId = user.companyId || 'comp_boona_fm_default';
      const { cadence, period, startDate, endDate, targetRevenueUGX, metadata } = req.body;

      const newCycle = {
        id: `cycle_${Date.now()}`,
        companyId,
        cadence: cadence || 'MONTHLY',
        period: period || 'THIS_MONTH',
        startDate: startDate || new Date().toISOString(),
        endDate: endDate || new Date(Date.now() + 86400000 * 30).toISOString(),
        status: 'OPEN' as PerformanceCycleStatus,
        ownerId: user.id,
        ownerName: user.name,
        overallScore: 0,
        targetRevenueUGX: safeUgxAmount(targetRevenueUGX || 60_000_000),
        realizedRevenueUGX: 0,
        remainingUGX: safeUgxAmount(targetRevenueUGX || 60_000_000),
        gapUGX: safeUgxAmount(targetRevenueUGX || 60_000_000),
        forecastRevenueUGX: safeUgxAmount(targetRevenueUGX || 60_000_000),
        pipelineCoverageRatio: 0,
        executionCompletionRate: 0,
        version: 1,
        metadata: metadata || {},
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      inMemoryPerformanceCycles.unshift(newCycle);
      res.status(201).json({ success: true, data: newCycle });
    } catch (error: any) {
      res.status(500).json({ error: error.name || 'InternalError', message: error.message });
    }
  }
);

performanceRouter.post(
  '/cycles/:id/transition',
  requireAuth,
  requireRole(['ADMIN', 'SALES_MANAGER']),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.user!;
      const companyId = user.companyId || 'comp_boona_fm_default';
      const cycleId = req.params.id;
      const { targetStatus, reason } = req.body;

      const cycle = inMemoryPerformanceCycles.find((c) => c.id === cycleId && c.companyId === companyId);
      if (!cycle) {
        throw new ValidationError(`Performance cycle ${cycleId} not found.`);
      }

      validateCycleStateTransition(cycle.status, targetStatus as PerformanceCycleStatus);

      cycle.status = targetStatus as PerformanceCycleStatus;
      cycle.version += 1;
      cycle.updatedAt = new Date().toISOString();

      res.json({ success: true, data: cycle });
    } catch (error: any) {
      const status = error instanceof StateTransitionError ? 400 : error instanceof ValidationError ? 400 : 500;
      res.status(status).json({ error: error.name || 'Error', message: error.message });
    }
  }
);

// ============================================================================
// 15. Performance Snapshots (Auditable & Immutable)
// GET /api/performance/snapshots/:id
// PUT /api/performance/snapshots/:id
// DELETE /api/performance/snapshots/:id
// ============================================================================
performanceRouter.get('/snapshots/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const snapshotId = req.params.id;
    const snapshot = getPerformanceSnapshot(snapshotId, companyId);
    res.json({ success: true, data: snapshot });
  } catch (error: any) {
    const status = error instanceof ValidationError ? 404 : 500;
    res.status(status).json({ error: error.name || 'Error', message: error.message });
  }
});

performanceRouter.put('/snapshots/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    updatePerformanceSnapshot();
  } catch (error: any) {
    res.status(400).json({ error: error.name || 'StateTransitionError', message: error.message });
  }
});

performanceRouter.delete('/snapshots/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    deletePerformanceSnapshot();
  } catch (error: any) {
    res.status(400).json({ error: error.name || 'StateTransitionError', message: error.message });
  }
});

