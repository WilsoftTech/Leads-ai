import { Router, Response } from 'express';
import { requireAuth, requireRole, AuthenticatedRequest } from '../auth/authMiddleware';
import {
  getExecutiveCommandCenterOverview,
  calculateCommercialHealthScore,
  aggregateExecutiveRevenueOutlook,
  getExecutiveSnapshots,
  createExecutiveSnapshot,
  compareExecutiveSnapshots,
  generateAIExecutiveCommandBrief,
  clearExecutiveBriefCache,
  prioritizeExecutiveActions,
  aggregateExecutiveRiskMatrix,
} from '../services/executiveCommandCenterService';
import { ForecastPeriodType, UserRole } from '../../types';

export const commandCenterRouter = Router();

// =========================================================
// 1. Executive Command Center Unified Overview
// GET /api/command-center/overview or /api/command-center
// =========================================================
commandCenterRouter.get('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const period = (req.query.period as ForecastPeriodType) || 'THIS_MONTH';
    const customStart = req.query.customStart as string | undefined;
    const customEnd = req.query.customEnd as string | undefined;

    const overview = await getExecutiveCommandCenterOverview({
      companyId,
      userId: user.id,
      userRole: user.role,
      period,
      customStart,
      customEnd,
    });

    res.json({ success: true, data: overview });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

commandCenterRouter.get('/overview', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const period = (req.query.period as ForecastPeriodType) || 'THIS_MONTH';
    const customStart = req.query.customStart as string | undefined;
    const customEnd = req.query.customEnd as string | undefined;

    const overview = await getExecutiveCommandCenterOverview({
      companyId,
      userId: user.id,
      userRole: user.role,
      period,
      customStart,
      customEnd,
    });

    res.json({ success: true, data: overview });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 2. Commercial Health Score & Factors
// GET /api/command-center/health
// =========================================================
commandCenterRouter.get('/health', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const period = (req.query.period as ForecastPeriodType) || 'THIS_MONTH';

    const overview = await getExecutiveCommandCenterOverview({
      companyId,
      userId: user.id,
      userRole: user.role,
      period,
    });

    res.json({ success: true, data: overview.health });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 3. Executive KPI Scorecard
// GET /api/command-center/kpis
// =========================================================
commandCenterRouter.get('/kpis', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const period = (req.query.period as ForecastPeriodType) || 'THIS_MONTH';

    const overview = await getExecutiveCommandCenterOverview({
      companyId,
      userId: user.id,
      userRole: user.role,
      period,
    });

    res.json({ success: true, data: overview.scorecard });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 4. Revenue & Forecast Outlook
// GET /api/command-center/revenue-outlook
// =========================================================
commandCenterRouter.get('/revenue-outlook', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const period = (req.query.period as ForecastPeriodType) || 'THIS_MONTH';
    const customStart = req.query.customStart as string | undefined;
    const customEnd = req.query.customEnd as string | undefined;

    const outlook = await aggregateExecutiveRevenueOutlook({
      companyId,
      userId: user.id,
      userRole: user.role,
      period,
      customStart,
      customEnd,
    });

    res.json({ success: true, data: outlook });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 5. Executive Risk Matrix
// GET /api/command-center/risks
// =========================================================
commandCenterRouter.get('/risks', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const overview = await getExecutiveCommandCenterOverview({
      companyId,
      userId: user.id,
      userRole: user.role,
    });

    let risks = overview.riskMatrix.items;
    const { category, severity } = req.query;

    if (category && typeof category === 'string') {
      risks = risks.filter((r) => r.category === category);
    }
    if (severity && typeof severity === 'string') {
      risks = risks.filter((r) => r.severity === severity);
    }

    res.json({
      success: true,
      data: {
        ...overview.riskMatrix,
        items: risks,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 6. Prioritized Executive Action Queue
// GET /api/command-center/actions
// =========================================================
commandCenterRouter.get('/actions', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const overview = await getExecutiveCommandCenterOverview({
      companyId,
      userId: user.id,
      userRole: user.role,
    });

    let actions = overview.actionQueue;
    const { source, severity, safetyClassification } = req.query;

    if (source && typeof source === 'string') {
      actions = actions.filter((a) => a.source === source);
    }
    if (severity && typeof severity === 'string') {
      actions = actions.filter((a) => a.severity === severity);
    }
    if (safetyClassification && typeof safetyClassification === 'string') {
      actions = actions.filter((a) => a.safetyClassification === safetyClassification);
    }

    res.json({ success: true, data: actions });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 7. Advisory AI Executive Brief
// POST /api/command-center/brief
// =========================================================
commandCenterRouter.post('/brief', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const period = (req.body.period as ForecastPeriodType) || 'THIS_MONTH';

    if (req.body.refreshCache) {
      clearExecutiveBriefCache();
    }

    const overview = await getExecutiveCommandCenterOverview({
      companyId,
      userId: user.id,
      userRole: user.role,
      period,
    });

    const brief = await generateAIExecutiveCommandBrief({
      companyId,
      userId: user.id,
      userRole: user.role,
      overview,
    });

    res.json({ success: true, data: brief });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 8. Historical Snapshots & Comparison
// GET /api/command-center/snapshots
// POST /api/command-center/snapshots
// =========================================================
commandCenterRouter.get('/snapshots', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const snapshots = await getExecutiveSnapshots(companyId);

    const latest = snapshots[0] || null;
    const previous = snapshots[1] || null;
    const comparison = latest ? compareExecutiveSnapshots(latest, previous) : null;

    res.json({
      success: true,
      data: {
        snapshots,
        latest,
        previous,
        comparison,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

commandCenterRouter.post('/snapshots', requireAuth, requireRole(['SALES_MANAGER', 'ADMIN']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const { period = 'THIS_MONTH', notes } = req.body;

    const overview = await getExecutiveCommandCenterOverview({
      companyId,
      userId: user.id,
      userRole: user.role,
      period,
    });

    const snapshot = await createExecutiveSnapshot({
      companyId,
      period,
      userId: user.id,
      userName: user.name,
      notes,
      metrics: {
        commercialHealthScore: overview.health.overallScore,
        commercialHealthClassification: overview.health.classification,
        actualClosedWonRevenueUGX: overview.scorecard.actualClosedWonRevenueUGX,
        quotaUGX: overview.scorecard.quotaUGX,
        attainmentPercentage: overview.scorecard.quotaAttainmentPercentage,
        forecastRevenueUGX: overview.revenueOutlook.likelyForecastUGX,
        pipelineValueUGX: overview.scorecard.pipelineValueUGX,
        revenueAtRiskUGX: overview.scorecard.revenueAtRiskUGX,
        retentionExposureUGX: overview.customerRetention.revenueAtRiskUGX,
        strategicPortfolioConcentrationHHI: overview.strategicPortfolio.hhiConcentrationIndex,
        actionBacklogCount: overview.actionQueue.length,
      },
    });

    res.status(201).json({ success: true, data: snapshot });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 9. Territory & Product Intelligence
// GET /api/command-center/territories
// =========================================================
commandCenterRouter.get('/territories', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const overview = await getExecutiveCommandCenterOverview({
      companyId,
      userId: user.id,
      userRole: user.role,
    });

    res.json({ success: true, data: overview.territoryProduct });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});
