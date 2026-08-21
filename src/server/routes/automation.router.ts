import { Router, Response } from 'express';
import { requireAuth, requireRole, AuthenticatedRequest } from '../auth/authMiddleware';
import {
  getRevenueOperationsQueue,
  transitionFollowUpStatus,
  calculateSmartNextAction,
  generateMultichannelDraft,
  requestAutomationApproval,
  decideAutomationApproval,
  executeAutomatedAction,
  getManagerAutomationDashboard,
  inMemoryFollowUps,
  inMemoryApprovals,
  inMemoryExecutions,
  inMemoryAuditLogs,
} from '../services/revenueOperationsService';

export const automationRouter = Router();

// =========================================================
// 1. Daily Revenue Operations Queue
// GET /api/automation/queue or /api/revenue-operations/queue
// =========================================================
automationRouter.get('/queue', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const queue = await getRevenueOperationsQueue(companyId, user.id, user.role);
    res.json({ success: true, data: queue });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 2. Next Actions Calculation
// GET /api/automation/next-actions/:leadId
// =========================================================
automationRouter.get('/next-actions/:leadId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const { leadId } = req.params;
    const action = calculateSmartNextAction({
      leadId,
      companyName: (req.query.companyName as string) || 'Business Partner',
      contactName: (req.query.contactName as string) || 'Manager',
      stage: (req.query.stage as string) || 'DISCOVERY',
      dealValueUGX: req.query.dealValueUGX ? Number(req.query.dealValueUGX) : 5_000_000,
      assignedUserId: user.id,
      assignedUserName: user.name,
    });
    res.json({ success: true, data: action });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 3. Automated Multichannel Drafting (Zero-Capital & Advisory)
// GET /api/automation/drafts/:leadId
// =========================================================
automationRouter.get('/drafts/:leadId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const { leadId } = req.params;
    const { opportunityId, language } = req.query;

    const drafts = await generateMultichannelDraft({
      leadId,
      opportunityId: opportunityId as string | undefined,
      companyId,
      language: (language as 'English' | 'Runyankore' | 'Rukiga') || 'English',
    });

    res.json({ success: true, data: drafts });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 4. Follow-Up State Machine Transitions
// PATCH /api/automation/follow-ups/:id/status
// =========================================================
automationRouter.get('/follow-ups', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    let followUps = inMemoryFollowUps.filter((f) => f.companyId === companyId);
    if (user.role === 'SALES_REP') {
      followUps = followUps.filter((f) => f.assignedUserId === user.id);
    }
    res.json({ success: true, data: followUps });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

automationRouter.patch('/follow-ups/:id/status', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const { id } = req.params;
    const { status, outcomeNotes, completedOutcome } = req.body;

    if (!status) {
      res.status(400).json({ error: 'ValidationError', message: 'status is required' });
      return;
    }

    const updated = await transitionFollowUpStatus({
      followUpId: id,
      companyId,
      userId: user.id,
      userRole: user.role,
      newStatus: status,
      outcomeNotes,
      completedOutcome,
    });

    res.json({ success: true, data: updated });
  } catch (error: any) {
    if (error.message.includes('Unauthorized') || error.message.includes('Forbidden')) {
      res.status(403).json({ error: 'Forbidden', message: error.message });
      return;
    }
    if (error.message.includes('not found')) {
      res.status(404).json({ error: 'NotFound', message: error.message });
      return;
    }
    res.status(400).json({ error: 'TransitionError', message: error.message });
  }
});

// =========================================================
// 5. Automation Approval Engine
// =========================================================
automationRouter.get('/approvals', requireAuth, requireRole(['SALES_MANAGER', 'ADMIN']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const approvals = inMemoryApprovals.filter((a) => a.companyId === companyId);
    res.json({ success: true, data: approvals });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

automationRouter.post('/approvals', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const { actionType, entityType, entityId, title, description, commercialImpactUGX } = req.body;

    const approval = await requestAutomationApproval({
      companyId,
      actionType,
      entityType,
      entityId,
      title,
      description,
      commercialImpactUGX: commercialImpactUGX || 0,
      requestedByUserId: user.id,
      requestedByName: user.name,
    });

    res.status(201).json({ success: true, data: approval });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

automationRouter.post('/approvals/:id/decision', requireAuth, requireRole(['SALES_MANAGER', 'ADMIN']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const { id } = req.params;
    const { decision, decisionReason } = req.body;

    if (decision !== 'APPROVED' && decision !== 'REJECTED') {
      res.status(400).json({ error: 'ValidationError', message: 'decision must be APPROVED or REJECTED' });
      return;
    }

    const decided = await decideAutomationApproval({
      approvalId: id,
      companyId,
      decision,
      decisionReason,
      decidedByUserId: user.id,
      decidedByName: user.name,
      userRole: user.role,
    });

    res.json({ success: true, data: decided });
  } catch (error: any) {
    res.status(400).json({ error: 'ApprovalError', message: error.message });
  }
});

// =========================================================
// 6. Action Execution (with Idempotency)
// POST /api/automation/execute
// =========================================================
automationRouter.post('/execute', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const { actionId, leadId, opportunityId, actionType, channel, recommendationSource, idempotencyKey, payload } = req.body;

    if (!idempotencyKey || !actionType) {
      res.status(400).json({ error: 'ValidationError', message: 'idempotencyKey and actionType are required' });
      return;
    }

    const execution = await executeAutomatedAction({
      actionId: actionId || `action_${Date.now()}`,
      companyId,
      userId: user.id,
      actorName: user.name,
      actorRole: user.role,
      leadId,
      opportunityId,
      actionType,
      channel: channel || 'WHATSAPP',
      recommendationSource: recommendationSource || 'SMART_NEXT_ACTION_ENGINE',
      idempotencyKey,
      payload,
    });

    res.json({ success: true, data: execution });
  } catch (error: any) {
    res.status(409).json({ error: 'ExecutionConflict', message: error.message });
  }
});

// =========================================================
// 7. Manager Automation Dashboard
// GET /api/automation/manager-dashboard
// =========================================================
automationRouter.get('/manager-dashboard', requireAuth, requireRole(['SALES_MANAGER', 'ADMIN']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const dashboard = await getManagerAutomationDashboard(companyId, user.role);
    res.json({ success: true, data: dashboard });
  } catch (error: any) {
    res.status(403).json({ error: 'Forbidden', message: error.message });
  }
});

// =========================================================
// 8. Audit Logs
// GET /api/automation/audit-logs
// =========================================================
automationRouter.get('/audit-logs', requireAuth, requireRole(['SALES_MANAGER', 'ADMIN']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const logs = inMemoryAuditLogs.filter((l) => l.companyId === companyId);
    res.json({ success: true, data: logs });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});
