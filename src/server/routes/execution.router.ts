import { Router, Response } from 'express';
import { requireAuth, requireRole, AuthenticatedRequest } from '../auth/authMiddleware';
import {
  getCommercialExecutionOverview,
  createCommercialExecutionPlan,
  transitionCommercialExecutionPlanStatus,
  amendCommercialExecutionPlan,
  updateCommercialExecutionPlan,
  createExecutionTask,
  updateExecutionTaskStatus,
  calculateExecutionPacing,
  calculatePlanVsActualReconciliation,
  detectExecutionVariances,
  generateCorrectiveActions,
  getExecutionEscalations,
  resolveExecutionEscalation,
  generateAICommercialExecutionBrief,
  getExecutionAuditLogs,
  clearCommercialExecutionCache,
  safeUgxAmount,
  inMemoryExecutionPlans,
  inMemoryCommitments,
  inMemoryExecutionTasks,
  getOrGenerateCommitments,
  getOrGenerateExecutionTasks,
} from '../services/commercialExecutionService';
import { ForecastPeriodType, UserRole } from '../../types';

export const executionRouter = Router();

// =========================================================
// 1. Unified Commercial Execution Overview
// GET /api/execution or /api/execution/overview
// =========================================================
executionRouter.get('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const period = (req.query.period as ForecastPeriodType) || 'THIS_MONTH';
    const planId = req.query.planId as string | undefined;

    const overview = await getCommercialExecutionOverview({
      companyId,
      userId: user.id,
      userRole: user.role,
      period,
      planId,
    });

    res.json({ success: true, data: overview });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

executionRouter.get('/overview', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const period = (req.query.period as ForecastPeriodType) || 'THIS_MONTH';
    const planId = req.query.planId as string | undefined;

    const overview = await getCommercialExecutionOverview({
      companyId,
      userId: user.id,
      userRole: user.role,
      period,
      planId,
    });

    res.json({ success: true, data: overview });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

// =========================================================
// 2. Commercial Execution Plans CRUD & State Transitions
// GET /api/execution/plans & POST /api/execution/plans
// =========================================================
executionRouter.get('/plans', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const plans = inMemoryExecutionPlans.filter((p) => p.companyId === companyId);
    res.json({ success: true, data: plans });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

executionRouter.post('/plans', requireAuth, requireRole(['ADMIN', 'SALES_MANAGER']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const idempotencyKey = (req.headers['x-idempotency-key'] as string) || req.body.idempotencyKey;
    const {
      planningPeriod = 'THIS_MONTH',
      sourcePlanId,
      sourceSnapshotId,
      targetRevenueUGX = 60_000_000,
      notes,
    } = req.body;

    const plan = await createCommercialExecutionPlan({
      companyId,
      planningPeriod,
      sourcePlanId,
      sourceSnapshotId,
      targetRevenueUGX: safeUgxAmount(targetRevenueUGX),
      ownerId: user.id,
      ownerName: user.name,
      notes,
      idempotencyKey,
      actorRole: user.role,
    });

    res.status(201).json({ success: true, data: plan });
  } catch (error: any) {
    if (error.name === 'ConflictError') {
      return res.status(409).json({ error: 'ConflictError', message: error.message });
    }
    if (error.name === 'AuthorizationError') {
      return res.status(403).json({ error: 'AuthorizationError', message: error.message });
    }
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

executionRouter.get('/plans/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const plan = inMemoryExecutionPlans.find((p) => p.id === req.params.id && p.companyId === companyId);
    if (!plan) {
      return res.status(404).json({ error: 'NotFound', message: `Execution plan ${req.params.id} not found.` });
    }
    res.json({ success: true, data: plan });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

executionRouter.patch('/plans/:id/status', requireAuth, requireRole(['ADMIN', 'SALES_MANAGER']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const idempotencyKey = (req.headers['x-idempotency-key'] as string) || req.body.idempotencyKey;
    const { targetStatus, approvalNotes } = req.body;

    if (!targetStatus) {
      return res.status(400).json({ error: 'ValidationError', message: 'targetStatus is required.' });
    }

    const updated = await transitionCommercialExecutionPlanStatus({
      companyId,
      planId: req.params.id,
      targetStatus,
      approvalNotes,
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      idempotencyKey,
    });

    res.json({ success: true, data: updated });
  } catch (error: any) {
    if (error.name === 'StateTransitionError' || error.name === 'ValidationError') {
      return res.status(400).json({ error: error.name, message: error.message });
    }
    if (error.name === 'ConflictError') {
      return res.status(409).json({ error: 'ConflictError', message: error.message });
    }
    if (error.name === 'AuthorizationError') {
      return res.status(403).json({ error: 'AuthorizationError', message: error.message });
    }
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

executionRouter.post('/plans/:id/amend', requireAuth, requireRole(['ADMIN', 'SALES_MANAGER']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const idempotencyKey = (req.headers['x-idempotency-key'] as string) || req.body.idempotencyKey;
    const { newTargetRevenueUGX, amendmentReason } = req.body;

    if (!newTargetRevenueUGX || !amendmentReason) {
      return res.status(400).json({ error: 'ValidationError', message: 'newTargetRevenueUGX and amendmentReason are required.' });
    }

    const amended = await amendCommercialExecutionPlan({
      companyId,
      planId: req.params.id,
      newTargetRevenueUGX: safeUgxAmount(newTargetRevenueUGX),
      amendmentReason,
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      idempotencyKey,
    });

    res.status(201).json({ success: true, data: amended });
  } catch (error: any) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: error.name, message: error.message });
    }
    if (error.name === 'ConflictError') {
      return res.status(409).json({ error: 'ConflictError', message: error.message });
    }
    if (error.name === 'AuthorizationError') {
      return res.status(403).json({ error: 'AuthorizationError', message: error.message });
    }
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

executionRouter.patch('/plans/:id', requireAuth, requireRole(['ADMIN', 'SALES_MANAGER']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const idempotencyKey = (req.headers['x-idempotency-key'] as string) || req.body.idempotencyKey;
    const { targetRevenueUGX, notes, planningPeriod } = req.body;

    const updated = await updateCommercialExecutionPlan({
      companyId,
      planId: req.params.id,
      updates: { targetRevenueUGX, notes, planningPeriod },
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      idempotencyKey,
    });

    res.json({ success: true, data: updated });
  } catch (error: any) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: error.name, message: error.message });
    }
    if (error.name === 'ConflictError') {
      return res.status(409).json({ error: 'ConflictError', message: error.message });
    }
    if (error.name === 'AuthorizationError') {
      return res.status(403).json({ error: 'AuthorizationError', message: error.message });
    }
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

// =========================================================
// 3. Commitments
// GET /api/execution/commitments
// =========================================================
executionRouter.get('/commitments', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const planId = req.query.planId as string | undefined;

    const plan = inMemoryExecutionPlans.find((p) => p.companyId === companyId && (!planId || p.id === planId)) || inMemoryExecutionPlans[0];
    if (!plan) {
      return res.json({ success: true, data: [] });
    }

    const commitments = await getOrGenerateCommitments(companyId, plan);
    let filtered = commitments;

    if (user.role === 'SALES_REP') {
      // Rep sees their own rep commitments and station-wide breakdown for context
      if (req.query.onlyMine === 'true') {
        filtered = commitments.filter((c) => c.commitmentType === 'SALESPERSON' && c.entityId === user.id);
      }
    }

    res.json({ success: true, data: filtered });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

// =========================================================
// 4. Execution Tasks CRUD & Updates
// GET /api/execution/tasks, POST /api/execution/tasks, PATCH /api/execution/tasks/:id
// =========================================================
executionRouter.get('/tasks', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const planId = req.query.planId as string | undefined;

    const plan = inMemoryExecutionPlans.find((p) => p.companyId === companyId && (!planId || p.id === planId)) || inMemoryExecutionPlans[0];
    if (!plan) {
      return res.json({ success: true, data: [] });
    }

    const tasks = await getOrGenerateExecutionTasks(companyId, plan);
    let filtered = tasks;

    if (req.query.ownerId) {
      filtered = filtered.filter((t) => t.ownerId === req.query.ownerId);
    }
    if (req.query.status) {
      filtered = filtered.filter((t) => t.status === req.query.status);
    }
    if (req.query.taskType) {
      filtered = filtered.filter((t) => t.taskType === req.query.taskType);
    }

    res.json({ success: true, data: filtered });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

executionRouter.post('/tasks', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const idempotencyKey = (req.headers['x-idempotency-key'] as string) || req.body.idempotencyKey;

    const {
      planId,
      commitmentId,
      ownerId = user.id,
      ownerName = user.name,
      targetEntityId,
      targetEntityType,
      targetEntityName,
      taskType,
      title,
      description,
      dueDate,
      priority,
      financialImpactUGX,
      safetyClassification,
    } = req.body;

    if (!title || !taskType || !dueDate) {
      return res.status(400).json({ error: 'ValidationError', message: 'title, taskType, and dueDate are required.' });
    }

    const targetPlanId = planId || inMemoryExecutionPlans[0]?.id || 'exec_plan_default';

    const task = await createExecutionTask({
      planId: targetPlanId,
      commitmentId,
      companyId,
      ownerId,
      ownerName,
      targetEntityId,
      targetEntityType,
      targetEntityName,
      taskType,
      title,
      description: description || '',
      dueDate,
      priority,
      financialImpactUGX: safeUgxAmount(financialImpactUGX),
      safetyClassification,
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      idempotencyKey,
    });

    res.status(201).json({ success: true, data: task });
  } catch (error: any) {
    if (error.name === 'AuthorizationError') {
      return res.status(403).json({ error: 'AuthorizationError', message: error.message });
    }
    if (error.name === 'ConflictError') {
      return res.status(409).json({ error: 'ConflictError', message: error.message });
    }
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

executionRouter.patch('/tasks/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const idempotencyKey = (req.headers['x-idempotency-key'] as string) || req.body.idempotencyKey;
    const { status, notes } = req.body;

    if (!status) {
      return res.status(400).json({ error: 'ValidationError', message: 'status is required.' });
    }

    const updated = await updateExecutionTaskStatus({
      taskId: req.params.id,
      companyId,
      status,
      notes,
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      idempotencyKey,
    });

    res.json({ success: true, data: updated });
  } catch (error: any) {
    if (error.name === 'AuthorizationError') {
      return res.status(403).json({ error: 'AuthorizationError', message: error.message });
    }
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: 'ValidationError', message: error.message });
    }
    if (error.name === 'ConflictError') {
      return res.status(409).json({ error: 'ConflictError', message: error.message });
    }
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

// =========================================================
// 5. Pacing, Reconciliation, Variances, Actions & Escalations
// =========================================================
executionRouter.get('/pacing', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const planId = req.query.planId as string | undefined;

    const plan = inMemoryExecutionPlans.find((p) => p.companyId === companyId && (!planId || p.id === planId)) || inMemoryExecutionPlans[0];
    if (!plan) {
      return res.status(404).json({ error: 'NotFound', message: 'No execution plan found.' });
    }

    const pacing = await calculateExecutionPacing(companyId, plan);
    res.json({ success: true, data: pacing });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

executionRouter.get('/reconciliation', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const planId = req.query.planId as string | undefined;

    const plan = inMemoryExecutionPlans.find((p) => p.companyId === companyId && (!planId || p.id === planId)) || inMemoryExecutionPlans[0];
    if (!plan) {
      return res.status(404).json({ error: 'NotFound', message: 'No execution plan found.' });
    }

    const reconciliation = await calculatePlanVsActualReconciliation(companyId, plan);
    res.json({ success: true, data: reconciliation });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

executionRouter.get('/variances', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const planId = req.query.planId as string | undefined;

    const plan = inMemoryExecutionPlans.find((p) => p.companyId === companyId && (!planId || p.id === planId)) || inMemoryExecutionPlans[0];
    if (!plan) {
      return res.status(404).json({ error: 'NotFound', message: 'No execution plan found.' });
    }

    const variances = await detectExecutionVariances(companyId, plan);
    res.json({ success: true, data: variances });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

executionRouter.get('/actions', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const planId = req.query.planId as string | undefined;

    const plan = inMemoryExecutionPlans.find((p) => p.companyId === companyId && (!planId || p.id === planId)) || inMemoryExecutionPlans[0];
    if (!plan) {
      return res.status(404).json({ error: 'NotFound', message: 'No execution plan found.' });
    }

    const variances = await detectExecutionVariances(companyId, plan);
    const actions = generateCorrectiveActions(variances);
    res.json({ success: true, data: actions });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

executionRouter.get('/escalations', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const planId = req.query.planId as string | undefined;

    const plan = inMemoryExecutionPlans.find((p) => p.companyId === companyId && (!planId || p.id === planId)) || inMemoryExecutionPlans[0];
    if (!plan) {
      return res.status(404).json({ error: 'NotFound', message: 'No execution plan found.' });
    }

    const variances = await detectExecutionVariances(companyId, plan);
    const tasks = await getOrGenerateExecutionTasks(companyId, plan);
    const escalations = getExecutionEscalations(companyId, plan.id, variances, tasks);
    res.json({ success: true, data: escalations });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

executionRouter.post('/escalations/:id/resolve', requireAuth, requireRole(['ADMIN', 'SALES_MANAGER']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const { resolutionNotes } = req.body;

    if (!resolutionNotes) {
      return res.status(400).json({ error: 'ValidationError', message: 'resolutionNotes is required.' });
    }

    const resolved = resolveExecutionEscalation(companyId, req.params.id, resolutionNotes, {
      id: user.id,
      name: user.name,
      role: user.role,
    });

    res.json({ success: true, data: resolved });
  } catch (error: any) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: 'ValidationError', message: error.message });
    }
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

// =========================================================
// 6. AI Commercial Execution Brief & Audit Logs
// =========================================================
executionRouter.get('/brief', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const planId = req.query.planId as string | undefined;

    if (req.query.refresh === 'true') {
      clearCommercialExecutionCache();
    }

    const plan = inMemoryExecutionPlans.find((p) => p.companyId === companyId && (!planId || p.id === planId)) || inMemoryExecutionPlans[0];
    if (!plan) {
      return res.status(404).json({ error: 'NotFound', message: 'No execution plan found.' });
    }

    const brief = await generateAICommercialExecutionBrief(companyId, plan, user.role);
    res.json({ success: true, data: brief });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});

executionRouter.get('/audit', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const planId = req.query.planId as string | undefined;

    const logs = getExecutionAuditLogs(companyId, planId);
    res.json({ success: true, data: logs });
  } catch (error: any) {
    res.status(500).json({ error: error.name || 'InternalError', message: error.message });
  }
});
