import { Router, Response } from 'express';
import { requireAuth, requireRole, AuthenticatedRequest } from '../auth/authMiddleware';
import {
  getCommercialPlanningOverview,
  calculateCommercialPlanRequirements,
  allocateRevenueTargets,
  calculateCommercialCapacityPlan,
  calculateCommercialBudgetPlan,
  calculateCommercialGrowthScenarios,
  generateAICommercialPlanningBrief,
  createCommercialPlanSnapshot,
  getCommercialPlanSnapshots,
  compareCommercialPlanSnapshots,
  clearCommercialPlanningCache,
  safeUgxAmount,
} from '../services/commercialPlanningService';
import { ForecastPeriodType, TargetAllocationMethod, UserRole } from '../../types';

export const planningRouter = Router();

// =========================================================
// 1. Unified Commercial Planning Overview
// GET /api/planning or /api/planning/overview
// =========================================================
planningRouter.get('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const period = (req.query.period as ForecastPeriodType) || 'THIS_MONTH';
    const customTargetRevenueUGX = req.query.targetRevenueUGX ? Number(req.query.targetRevenueUGX) : undefined;
    const allocationMethod = (req.query.allocationMethod as TargetAllocationMethod) || 'HISTORICAL_REVENUE_WEIGHTED';
    const customStart = req.query.customStart as string | undefined;
    const customEnd = req.query.customEnd as string | undefined;

    const overview = await getCommercialPlanningOverview({
      companyId,
      userId: user.id,
      userRole: user.role,
      period,
      customTargetRevenueUGX,
      allocationMethod,
      customStart,
      customEnd,
    });

    res.json({ success: true, data: overview });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

planningRouter.get('/overview', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const period = (req.query.period as ForecastPeriodType) || 'THIS_MONTH';
    const customTargetRevenueUGX = req.query.targetRevenueUGX ? Number(req.query.targetRevenueUGX) : undefined;
    const allocationMethod = (req.query.allocationMethod as TargetAllocationMethod) || 'HISTORICAL_REVENUE_WEIGHTED';
    const customStart = req.query.customStart as string | undefined;
    const customEnd = req.query.customEnd as string | undefined;

    const overview = await getCommercialPlanningOverview({
      companyId,
      userId: user.id,
      userRole: user.role,
      period,
      customTargetRevenueUGX,
      allocationMethod,
      customStart,
      customEnd,
    });

    res.json({ success: true, data: overview });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 2. Commercial Plan Target Requirements
// GET /api/planning/requirements
// =========================================================
planningRouter.get('/requirements', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const period = (req.query.period as ForecastPeriodType) || 'THIS_MONTH';
    const customTargetRevenueUGX = req.query.targetRevenueUGX ? Number(req.query.targetRevenueUGX) : undefined;
    const customStart = req.query.customStart as string | undefined;
    const customEnd = req.query.customEnd as string | undefined;

    const requirements = await calculateCommercialPlanRequirements({
      companyId,
      userId: user.id,
      userRole: user.role,
      period,
      customTargetRevenueUGX,
      customStart,
      customEnd,
    });

    res.json({ success: true, data: requirements });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 3. Multi-tier Target Allocations
// POST /api/planning/allocate & GET /api/planning/allocations
// =========================================================
planningRouter.get('/allocations', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const targetRevenueUGX = req.query.targetRevenueUGX ? Number(req.query.targetRevenueUGX) : 60_000_000;
    const allocationMethod = (req.query.allocationMethod as TargetAllocationMethod) || 'HISTORICAL_REVENUE_WEIGHTED';

    const allocations = await allocateRevenueTargets({
      companyId,
      targetRevenueUGX,
      allocationMethod,
    });

    res.json({ success: true, data: allocations });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

planningRouter.post('/allocate', requireAuth, requireRole(['ADMIN', 'SALES_MANAGER']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const { targetRevenueUGX = 60_000_000, allocationMethod = 'HISTORICAL_REVENUE_WEIGHTED', customTerritoryShares, customProductShares, customRepShares } = req.body;

    const allocations = await allocateRevenueTargets({
      companyId,
      targetRevenueUGX: safeUgxAmount(targetRevenueUGX),
      allocationMethod,
      customTerritoryShares,
      customProductShares,
      customRepShares,
    });

    res.json({ success: true, data: allocations });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 4. Sales Capacity & Resource Planning
// GET /api/planning/capacity
// =========================================================
planningRouter.get('/capacity', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const targetRevenueUGX = req.query.targetRevenueUGX ? Number(req.query.targetRevenueUGX) : 60_000_000;

    const capacity = await calculateCommercialCapacityPlan(companyId, targetRevenueUGX);
    res.json({ success: true, data: capacity });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 5. Commercial Budget Allocation & ROAS
// GET /api/planning/budget
// =========================================================
planningRouter.get('/budget', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const targetRevenueUGX = req.query.targetRevenueUGX ? Number(req.query.targetRevenueUGX) : 60_000_000;
    const customBudgetUGX = req.query.budgetUGX ? Number(req.query.budgetUGX) : undefined;

    const budget = await calculateCommercialBudgetPlan(companyId, targetRevenueUGX, customBudgetUGX);
    res.json({ success: true, data: budget });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 6. Growth Scenarios & Sensitivity Analysis
// GET /api/planning/scenarios
// =========================================================
planningRouter.get('/scenarios', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const period = (req.query.period as ForecastPeriodType) || 'THIS_MONTH';
    const customTargetRevenueUGX = req.query.targetRevenueUGX ? Number(req.query.targetRevenueUGX) : undefined;

    const requirements = await calculateCommercialPlanRequirements({
      companyId,
      userId: user.id,
      userRole: user.role,
      period,
      customTargetRevenueUGX,
    });

    const scenarios = calculateCommercialGrowthScenarios(requirements);
    res.json({ success: true, data: scenarios });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 7. AI Commercial Planning Advisor Brief
// GET /api/planning/brief
// =========================================================
planningRouter.get('/brief', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const period = (req.query.period as string) || 'THIS_MONTH';

    if (req.query.refresh === 'true') {
      clearCommercialPlanningCache();
    }

    const brief = await generateAICommercialPlanningBrief(companyId, period, user.role);
    res.json({ success: true, data: brief });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 8. Snapshots Management
// POST /api/planning/snapshots & GET /api/planning/snapshots
// =========================================================
planningRouter.get('/snapshots', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const snapshots = await getCommercialPlanSnapshots(companyId);
    res.json({ success: true, data: snapshots });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

planningRouter.post('/snapshots', requireAuth, requireRole(['ADMIN', 'SALES_MANAGER']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const {
      planId,
      period = 'THIS_MONTH',
      status = 'ACTIVE',
      targetRevenueUGX,
      realizedRevenueUGX,
      forecastRevenueUGX,
      projectedGapUGX,
      requiredPipelineUGX,
      totalCapacityUGX,
      totalBudgetUGX,
      notes,
    } = req.body;

    const snapshot = await createCommercialPlanSnapshot({
      companyId,
      planId,
      period,
      status,
      targetRevenueUGX: safeUgxAmount(targetRevenueUGX),
      realizedRevenueUGX: safeUgxAmount(realizedRevenueUGX),
      forecastRevenueUGX: safeUgxAmount(forecastRevenueUGX),
      projectedGapUGX: safeUgxAmount(projectedGapUGX),
      requiredPipelineUGX: safeUgxAmount(requiredPipelineUGX),
      totalCapacityUGX: safeUgxAmount(totalCapacityUGX),
      totalBudgetUGX: safeUgxAmount(totalBudgetUGX),
      createdByUserId: user.id,
      createdByName: user.name,
      notes,
    });

    res.status(201).json({ success: true, data: snapshot });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

planningRouter.get('/snapshots/compare', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const snapshots = await getCommercialPlanSnapshots(companyId);
    const latest = snapshots[0] || null;
    const previous = snapshots[1] || null;

    if (!latest) {
      return res.status(404).json({ error: 'NotFound', message: 'No commercial plan snapshots found' });
    }

    const comparison = compareCommercialPlanSnapshots(latest, previous);
    res.json({ success: true, data: comparison });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});
