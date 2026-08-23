import { Router, Response } from 'express';
import { requireAuth, requireRole, AuthenticatedRequest } from '../auth/authMiddleware';
import {
  getCustomerProfiles,
  getCustomerRetentionQueue,
  getCustomerRetentionOverview,
  transitionAccountLifecycleState,
  createOrUpdateRenewalCycle,
  transitionRenewalCycleStage,
  createOrUpdateExpansionOpportunity,
  transitionExpansionStage,
  generateAICustomerAdvisorBrief,
  inMemoryRenewalCycles,
  inMemoryExpansionOpportunities,
} from '../services/customerRetentionService';

export const retentionRouter = Router();

// =========================================================
// 1. Executive Retention Overview
// GET /api/retention/overview
// =========================================================
retentionRouter.get('/overview', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const overview = await getCustomerRetentionOverview(companyId, user.id, user.role);
    res.json({ success: true, data: overview });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 2. Prioritized Customer Retention Queue
// GET /api/retention/queue
// =========================================================
retentionRouter.get('/queue', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const queue = await getCustomerRetentionQueue(companyId, user.id, user.role);
    res.json({ success: true, data: queue });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 3. Customer Commercial Profiles List
// GET /api/retention/customers
// =========================================================
retentionRouter.get('/customers', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    let profiles = await getCustomerProfiles(companyId, user.id, user.role);

    // Query Filters
    const { search, healthCategory, churnRisk, renewalStatus, lifecycleState } = req.query;

    if (search && typeof search === 'string') {
      const q = search.toLowerCase();
      profiles = profiles.filter(
        (p) =>
          p.companyName.toLowerCase().includes(q) ||
          p.district.toLowerCase().includes(q) ||
          p.assignedSalesperson.toLowerCase().includes(q)
      );
    }

    if (healthCategory && typeof healthCategory === 'string') {
      profiles = profiles.filter((p) => p.healthCategory === healthCategory);
    }

    if (churnRisk && typeof churnRisk === 'string') {
      profiles = profiles.filter((p) => p.churnRiskSeverity === churnRisk);
    }

    if (renewalStatus && typeof renewalStatus === 'string') {
      profiles = profiles.filter((p) => p.renewalWindowStatus === renewalStatus);
    }

    if (lifecycleState && typeof lifecycleState === 'string') {
      profiles = profiles.filter((p) => p.lifecycleState === lifecycleState);
    }

    res.json({ success: true, data: profiles });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 4. Single Customer Detail
// GET /api/retention/customers/:id
// =========================================================
retentionRouter.get('/customers/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const { id } = req.params;

    const profiles = await getCustomerProfiles(companyId, user.id, user.role);
    const profile = profiles.find((p) => p.id === id || p.companyId === id);

    if (!profile) {
      return res.status(404).json({ error: 'NotFound', message: `Customer ${id} not found.` });
    }

    // Role check for Sales Rep
    if (user.role === 'SALES_REP' && profile.assignedUserId !== user.id) {
      return res.status(403).json({ error: 'Forbidden', message: 'Access to unassigned customer is forbidden.' });
    }

    res.json({ success: true, data: profile });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 5. Account Lifecycle State Transition
// POST /api/retention/lifecycle-transition
// =========================================================
retentionRouter.post('/lifecycle-transition', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const { customerId, newLifecycleState, rationale } = req.body;

    if (!customerId || !newLifecycleState) {
      return res.status(400).json({
        error: 'BadRequest',
        message: 'Missing required fields: customerId and newLifecycleState.',
      });
    }

    const updatedProfile = await transitionAccountLifecycleState({
      customerId,
      companyId,
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      newLifecycleState,
      rationale,
    });

    res.json({ success: true, data: updatedProfile });
  } catch (error: any) {
    res.status(400).json({ error: 'TransitionError', message: error.message });
  }
});

// =========================================================
// 6. Create or Update Renewal Cycle
// POST /api/retention/renewals
// =========================================================
retentionRouter.post('/renewals', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const {
      customerId,
      contractStartDate,
      contractEndDate,
      renewalDate,
      currentContractValueUGX,
      targetRenewalValueUGX,
      stage,
      originalOpportunityId,
    } = req.body;

    if (!customerId || !renewalDate || !currentContractValueUGX || !targetRenewalValueUGX) {
      return res.status(400).json({
        error: 'BadRequest',
        message: 'Missing required renewal cycle fields.',
      });
    }

    const cycle = await createOrUpdateRenewalCycle({
      customerId,
      companyId,
      contractStartDate: contractStartDate || new Date().toISOString(),
      contractEndDate: contractEndDate || renewalDate,
      renewalDate,
      currentContractValueUGX: Number(currentContractValueUGX),
      targetRenewalValueUGX: Number(targetRenewalValueUGX),
      stage,
      assignedUserId: user.id,
      assignedSalesperson: user.name,
      actorRole: user.role,
      originalOpportunityId,
    });

    res.json({ success: true, data: cycle });
  } catch (error: any) {
    res.status(400).json({ error: 'RenewalError', message: error.message });
  }
});

// =========================================================
// 7. Transition Renewal Stage
// POST /api/retention/renewals/:id/stage
// =========================================================
retentionRouter.post('/renewals/:id/stage', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const { id } = req.params;
    const { newStage, actualRenewedValueUGX, lossReason } = req.body;

    if (!newStage) {
      return res.status(400).json({ error: 'BadRequest', message: 'Missing newStage parameter.' });
    }

    const cycle = await transitionRenewalCycleStage({
      cycleId: id,
      companyId,
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      newStage,
      actualRenewedValueUGX: actualRenewedValueUGX ? Number(actualRenewedValueUGX) : undefined,
      lossReason,
    });

    res.json({ success: true, data: cycle });
  } catch (error: any) {
    res.status(400).json({ error: 'RenewalStageError', message: error.message });
  }
});

// =========================================================
// 8. Create or Update Expansion Opportunity
// POST /api/retention/expansions
// =========================================================
retentionRouter.post('/expansions', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const {
      customerId,
      companyName,
      expansionType,
      productService,
      potentialAmountUGX,
      rationale,
      evidence,
    } = req.body;

    if (!customerId || !expansionType || !productService || !potentialAmountUGX) {
      return res.status(400).json({
        error: 'BadRequest',
        message: 'Missing required expansion opportunity fields.',
      });
    }

    const expansion = await createOrUpdateExpansionOpportunity({
      customerId,
      companyId,
      companyName: companyName || 'Client Partner',
      expansionType,
      productService,
      potentialAmountUGX: Number(potentialAmountUGX),
      assignedUserId: user.id,
      assignedSalesperson: user.name,
      actorRole: user.role,
      rationale: rationale || 'Identified expansion pathway',
      evidence: Array.isArray(evidence) ? evidence : ['Identified via retention intelligence'],
    });

    res.json({ success: true, data: expansion });
  } catch (error: any) {
    res.status(400).json({ error: 'ExpansionError', message: error.message });
  }
});

// =========================================================
// 9. Transition Expansion Opportunity Stage
// POST /api/retention/expansions/:id/stage
// =========================================================
retentionRouter.post('/expansions/:id/stage', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const { id } = req.params;
    const { newStage } = req.body;

    if (!newStage) {
      return res.status(400).json({ error: 'BadRequest', message: 'Missing newStage parameter.' });
    }

    const expansion = await transitionExpansionStage({
      expansionId: id,
      companyId,
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      newStage,
    });

    res.json({ success: true, data: expansion });
  } catch (error: any) {
    res.status(400).json({ error: 'ExpansionStageError', message: error.message });
  }
});

// =========================================================
// 10. AI Customer Retention & Expansion Advisor
// GET /api/retention/ai-advisor/:customerId
// =========================================================
retentionRouter.get('/ai-advisor/:customerId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const { customerId } = req.params;

    const brief = await generateAICustomerAdvisorBrief({
      customerId,
      companyId,
      userId: user.id,
      userRole: user.role,
    });

    res.json({ success: true, data: brief });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});
