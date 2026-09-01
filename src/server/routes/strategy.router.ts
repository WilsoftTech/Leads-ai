import { Router, Response } from 'express';
import { requireAuth, requireRole, AuthenticatedRequest } from '../auth/authMiddleware';
import {
  generateCommercialPortfolioStrategyReport,
  generateStrategicPriorityQueue,
  generateExecutive306090Plan,
  generateTerritoryStrategies,
  generateProductStrategies,
  generateGrowthLeversAnalysis,
  runStrategicScenarioSimulation,
  generateAIExecutiveStrategyBrief,
  getStrategicInitiatives,
  createStrategicInitiative,
  transitionStrategicInitiative,
} from '../services/portfolioStrategyService';
import {
  getStrategicExecutionInitiatives,
  getStrategicExecutionInitiativeById,
  createStrategicExecutionInitiative,
  transitionStrategicExecutionInitiative,
  generateExecutiveActionQueue,
  analyzeInitiativePerformance,
  evaluateManagementEscalations,
  extractPendingApprovals,
  generateCommercialExecutionReport,
  generateAIExecutiveExecutionAdvisorBrief,
  inMemoryManagementEscalations,
  StateTransitionError,
  AuthorizationError,
  ValidationError,
  DatabaseUnavailableError,
} from '../services/strategicExecutionService';
import { getCustomerEconomicProfiles } from '../services/customerEconomicsService';
import { getOpportunities } from '../services/opportunityService';
import { StrategicScenarioSimulationInput, StrategicInitiativeStatus } from '../../types';

export const strategyRouter = Router();

// =========================================================
// 1. Executive Commercial Portfolio Strategy Report (Phase 14)
// GET /api/strategy/portfolio
// =========================================================
strategyRouter.get('/portfolio', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const report = await generateCommercialPortfolioStrategyReport(companyId, user.id, user.role);
    res.json({ success: true, data: report });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 2. Strategic Priority Queue (Phase 14)
// GET /api/strategy/priority-queue
// =========================================================
strategyRouter.get('/priority-queue', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const profiles = await getCustomerEconomicProfiles(companyId, user.id, user.role);
    const queue = generateStrategicPriorityQueue(profiles);

    const { segment, urgency, district, search } = req.query;
    let filteredQueue = queue;

    if (segment && typeof segment === 'string') {
      filteredQueue = filteredQueue.filter((item) => item.strategyClassification === segment);
    }

    if (urgency && typeof urgency === 'string') {
      filteredQueue = filteredQueue.filter((item) => item.urgency === urgency);
    }

    if (district && typeof district === 'string') {
      filteredQueue = filteredQueue.filter((item) => item.district.toLowerCase().includes(district.toLowerCase()));
    }

    if (search && typeof search === 'string') {
      const q = search.toLowerCase();
      filteredQueue = filteredQueue.filter(
        (item) =>
          item.companyName.toLowerCase().includes(q) ||
          item.district.toLowerCase().includes(q) ||
          item.assignedSalesperson.toLowerCase().includes(q)
      );
    }

    res.json({ success: true, data: filteredQueue });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 3. Executive 30/60/90-Day Plan (Phase 14)
// GET /api/strategy/30-60-90-plan
// =========================================================
strategyRouter.get('/30-60-90-plan', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const [initiatives, profiles] = await Promise.all([
      getStrategicExecutionInitiatives(companyId),
      getCustomerEconomicProfiles(companyId, user.id, user.role),
    ]);
    const priorityQueue = generateStrategicPriorityQueue(profiles);
    const plan = generateExecutive306090Plan(initiatives, priorityQueue);

    res.json({ success: true, data: plan });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 4. Territory Strategy Matrix (Phase 14)
// GET /api/strategy/territories
// =========================================================
strategyRouter.get('/territories', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const [profiles, opportunities] = await Promise.all([
      getCustomerEconomicProfiles(companyId, user.id, user.role),
      getOpportunities({ companyId }),
    ]);
    const matrix = generateTerritoryStrategies(profiles, opportunities);

    res.json({ success: true, data: matrix });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 5. Product Portfolio Strategy (Phase 14)
// GET /api/strategy/products
// =========================================================
strategyRouter.get('/products', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const [profiles, opportunities] = await Promise.all([
      getCustomerEconomicProfiles(companyId, user.id, user.role),
      getOpportunities({ companyId }),
    ]);
    const products = generateProductStrategies(profiles, opportunities);

    res.json({ success: true, data: products });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 6. Growth Levers Analysis (Phase 14)
// GET /api/strategy/growth-levers
// =========================================================
strategyRouter.get('/growth-levers', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const [profiles, opportunities] = await Promise.all([
      getCustomerEconomicProfiles(companyId, user.id, user.role),
      getOpportunities({ companyId }),
    ]);
    const territoryStrategies = generateTerritoryStrategies(profiles, opportunities);
    const productStrategies = generateProductStrategies(profiles, opportunities);
    const growthLevers = generateGrowthLeversAnalysis(profiles, territoryStrategies, productStrategies);

    res.json({ success: true, data: growthLevers });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 7. Ephemeral Scenario Simulator (Phase 14)
// POST /api/strategy/simulate
// =========================================================
strategyRouter.post('/simulate', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const input: StrategicScenarioSimulationInput = req.body || { scenarioType: 'BALANCED' };

    if (!input.scenarioType) {
      input.scenarioType = 'BALANCED';
    }

    const baselineReport = await generateCommercialPortfolioStrategyReport(companyId, user.id, user.role);
    const result = runStrategicScenarioSimulation(baselineReport, input);

    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 8. Grounded AI Strategy Brief (Phase 14)
// GET /api/strategy/ai-brief
// =========================================================
strategyRouter.get('/ai-brief', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const report = await generateCommercialPortfolioStrategyReport(companyId, user.id, user.role);
    const brief = await generateAIExecutiveStrategyBrief(companyId, report);

    res.json({ success: true, data: brief });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// PHASE 15: EXECUTIVE EXECUTION & ACTION MANAGEMENT ENDPOINTS
// =========================================================

// =========================================================
// 9. Unified Daily Executive Action Queue
// GET /api/strategy/queue
// =========================================================
strategyRouter.get('/queue', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const [profiles, initiatives] = await Promise.all([
      getCustomerEconomicProfiles(companyId, user.id, user.role),
      getStrategicExecutionInitiatives(companyId),
    ]);

    const queue = generateExecutiveActionQueue(companyId, profiles, initiatives);

    const { category, priority, status, search } = req.query;
    let filteredQueue = queue;

    if (category && typeof category === 'string') {
      filteredQueue = filteredQueue.filter((item) => item.category === category);
    }
    if (priority && typeof priority === 'string') {
      filteredQueue = filteredQueue.filter((item) => item.priority === priority);
    }
    if (status && typeof status === 'string') {
      filteredQueue = filteredQueue.filter((item) => item.status === status);
    }
    if (search && typeof search === 'string') {
      const q = search.toLowerCase();
      filteredQueue = filteredQueue.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.whyThisMatters.toLowerCase().includes(q) ||
          item.whoOwnsIt.name.toLowerCase().includes(q)
      );
    }

    res.json({ success: true, data: filteredQueue });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 10. Strategic Initiative Performance & ROI Analysis
// GET /api/strategy/performance
// =========================================================
strategyRouter.get('/performance', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const [initiatives, rawOpps] = await Promise.all([
      getStrategicExecutionInitiatives(companyId),
      getOpportunities({ companyId }).catch(() => []),
    ]);

    const opportunities = Array.isArray(rawOpps) ? rawOpps : ((rawOpps as any)?.data && Array.isArray((rawOpps as any).data)) ? (rawOpps as any).data : [];

    const authoritativeWonRevenueUGX = opportunities
      .filter((opp: any) => opp.stage === 'WON' || opp.isWon || opp.status === 'WON')
      .reduce((acc: number, opp: any) => acc + (opp.amountUGX || opp.valueUGX || opp.amount || 0), 0);

    const performance = analyzeInitiativePerformance(companyId, initiatives, authoritativeWonRevenueUGX);
    res.json({ success: true, data: performance });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 11. Management Escalations
// GET /api/strategy/escalations
// =========================================================
strategyRouter.get('/escalations', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const [profiles, initiatives] = await Promise.all([
      getCustomerEconomicProfiles(companyId, user.id, user.role),
      getStrategicExecutionInitiatives(companyId),
    ]);

    const escalations = evaluateManagementEscalations(companyId, profiles, initiatives);
    res.json({ success: true, data: escalations });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 12. Resolve / Acknowledge Escalation
// PATCH /api/strategy/escalations/:id/resolve
// =========================================================
strategyRouter.patch('/escalations/:id/resolve', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const { id } = req.params;
    const { resolutionNotes, status } = req.body;

    const escalation = inMemoryManagementEscalations.find((e) => e.escalationId === id);
    if (escalation) {
      escalation.status = status || 'RESOLVED';
      escalation.resolutionNotes = resolutionNotes || 'Resolved by management action.';
      escalation.acknowledgedBy = {
        id: user.id,
        name: user.name || 'Manager',
        role: user.role,
        timestamp: new Date().toISOString(),
      };
      return res.json({ success: true, data: escalation });
    }

    res.json({
      success: true,
      data: {
        escalationId: id,
        status: status || 'RESOLVED',
        resolutionNotes: resolutionNotes || 'Resolved by commercial authority.',
        acknowledgedBy: {
          id: user.id,
          name: user.name || 'Manager',
          role: user.role,
          timestamp: new Date().toISOString(),
        },
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 13. Pending Approvals Center
// GET /api/strategy/approvals
// =========================================================
strategyRouter.get('/approvals', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const initiatives = await getStrategicExecutionInitiatives(companyId);
    const approvals = extractPendingApprovals(companyId, initiatives);

    res.json({ success: true, data: approvals });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 14. Full Commercial Execution Report Synthesis
// GET /api/strategy/execution-report
// =========================================================
strategyRouter.get('/execution-report', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const report = await generateCommercialExecutionReport(companyId, user.id, user.role);

    res.json({ success: true, data: report });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 15. AI Executive Execution Advisor Brief
// GET /api/strategy/executive-brief
// GET /api/strategy/ai-execution-advisor
// =========================================================
const handleExecutiveAdvisor = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const report = await generateCommercialExecutionReport(companyId, user.id, user.role);
    const brief = await generateAIExecutiveExecutionAdvisorBrief(companyId, report);

    res.json({ success: true, data: brief });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
};

strategyRouter.get('/executive-brief', requireAuth, handleExecutiveAdvisor);
strategyRouter.get('/ai-execution-advisor', requireAuth, handleExecutiveAdvisor);

// =========================================================
// 16. Strategic Initiatives List
// GET /api/strategy/initiatives
// =========================================================
strategyRouter.get('/initiatives', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const initiatives = await getStrategicExecutionInitiatives(companyId);

    res.json({ success: true, data: initiatives });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 17. Strategic Initiative by ID
// GET /api/strategy/initiatives/:id
// =========================================================
strategyRouter.get('/initiatives/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const { id } = req.params;
    const initiative = await getStrategicExecutionInitiativeById(companyId, id);

    if (!initiative) {
      return res.status(404).json({ error: 'NotFound', message: `Initiative with ID '${id}' not found.` });
    }

    res.json({ success: true, data: initiative });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 18. Create Strategic Initiative
// POST /api/strategy/initiatives
// =========================================================
strategyRouter.post('/initiatives', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const data = req.body;

    if (!data.title || typeof data.title !== 'string' || data.title.trim().length === 0) {
      return res.status(400).json({ error: 'BadRequest', message: 'Initiative title is required and cannot be empty.' });
    }

    const initiative = await createStrategicExecutionInitiative(companyId, data, {
      id: user.id,
      name: user.name || 'Sales User',
      role: user.role,
    });

    res.status(201).json({ success: true, data: initiative });
  } catch (error: any) {
    if (error instanceof ValidationError) {
      return res.status(400).json({ error: 'BadRequest', message: error.message });
    }
    if (error instanceof DatabaseUnavailableError) {
      return res.status(503).json({ error: 'ServiceUnavailable', message: error.message });
    }
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 19. Transition Strategic Initiative Lifecycle State
// PUT /api/strategy/initiatives/:id/transition
// PATCH /api/strategy/initiatives/:id
// =========================================================
const handleInitiativeTransition = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const { id } = req.params;
    const targetState = req.body.targetState || req.body.status;
    const rationale = req.body.rationale;
    const extraUpdates = req.body.updates || {};

    if (req.body.realizedRevenueImpactUGX !== undefined) {
      extraUpdates.realizedRevenueImpactUGX = req.body.realizedRevenueImpactUGX;
    }

    if (!targetState) {
      return res.status(400).json({ error: 'BadRequest', message: 'targetState or status is required.' });
    }

    const updated = await transitionStrategicExecutionInitiative(
      companyId,
      id,
      targetState as StrategicInitiativeStatus,
      {
        id: user.id,
        name: user.name || 'User',
        role: user.role,
      },
      rationale,
      extraUpdates
    );

    res.json({ success: true, data: updated });
  } catch (error: any) {
    if (error.message.includes('not found')) {
      return res.status(404).json({ error: 'NotFound', message: error.message });
    }
    if (error instanceof AuthorizationError || error.message.includes('permission') || error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Forbidden', message: error.message });
    }
    if (error instanceof StateTransitionError || error.message.includes('Invalid state transition') || error.message.includes('terminal')) {
      return res.status(400).json({ error: 'BadRequest', message: error.message });
    }
    if (error instanceof DatabaseUnavailableError) {
      return res.status(503).json({ error: 'ServiceUnavailable', message: error.message });
    }
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
};

strategyRouter.put('/initiatives/:id/transition', requireAuth, handleInitiativeTransition);
strategyRouter.patch('/initiatives/:id', requireAuth, handleInitiativeTransition);

// =========================================================
// 20. Dedicated Action Handlers: Approve, Reject, Start, Block, Complete
// =========================================================

// Approve: POST /api/strategy/initiatives/:id/approve
strategyRouter.post('/initiatives/:id/approve', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const { id } = req.params;
    const { notes } = req.body;

    const updated = await transitionStrategicExecutionInitiative(
      companyId,
      id,
      'APPROVED',
      { id: user.id, name: user.name || 'Approver', role: user.role },
      notes || 'Approved during governance review.'
    );

    res.json({ success: true, data: updated });
  } catch (error: any) {
    if (error instanceof AuthorizationError || error.message.includes('Unauthorized') || error.message.includes('permission')) return res.status(403).json({ error: 'Forbidden', message: error.message });
    if (error.message.includes('not found')) return res.status(404).json({ error: 'NotFound', message: error.message });
    if (error instanceof StateTransitionError || error.message.includes('Invalid') || error.message.includes('terminal')) return res.status(400).json({ error: 'BadRequest', message: error.message });
    if (error instanceof DatabaseUnavailableError) return res.status(503).json({ error: 'ServiceUnavailable', message: error.message });
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// Reject: POST /api/strategy/initiatives/:id/reject
strategyRouter.post('/initiatives/:id/reject', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const { id } = req.params;
    const { reason } = req.body;

    const updated = await transitionStrategicExecutionInitiative(
      companyId,
      id,
      'REJECTED',
      { id: user.id, name: user.name || 'Approver', role: user.role },
      reason || 'Rejected during governance review.'
    );

    res.json({ success: true, data: updated });
  } catch (error: any) {
    if (error instanceof AuthorizationError || error.message.includes('Unauthorized') || error.message.includes('permission')) return res.status(403).json({ error: 'Forbidden', message: error.message });
    if (error.message.includes('not found')) return res.status(404).json({ error: 'NotFound', message: error.message });
    if (error instanceof StateTransitionError || error.message.includes('Invalid') || error.message.includes('terminal')) return res.status(400).json({ error: 'BadRequest', message: error.message });
    if (error instanceof DatabaseUnavailableError) return res.status(503).json({ error: 'ServiceUnavailable', message: error.message });
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// Start / Activate: POST /api/strategy/initiatives/:id/start
strategyRouter.post('/initiatives/:id/start', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const { id } = req.params;
    const { notes } = req.body;

    const updated = await transitionStrategicExecutionInitiative(
      companyId,
      id,
      'IN_PROGRESS',
      { id: user.id, name: user.name || 'Actor', role: user.role },
      notes || 'Commenced execution activities.'
    );

    res.json({ success: true, data: updated });
  } catch (error: any) {
    if (error instanceof AuthorizationError || error.message.includes('Unauthorized') || error.message.includes('permission')) return res.status(403).json({ error: 'Forbidden', message: error.message });
    if (error.message.includes('not found')) return res.status(404).json({ error: 'NotFound', message: error.message });
    if (error instanceof StateTransitionError || error.message.includes('Invalid') || error.message.includes('terminal')) return res.status(400).json({ error: 'BadRequest', message: error.message });
    if (error instanceof DatabaseUnavailableError) return res.status(503).json({ error: 'ServiceUnavailable', message: error.message });
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// Block: POST /api/strategy/initiatives/:id/block
strategyRouter.post('/initiatives/:id/block', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const { id } = req.params;
    const { reason } = req.body;

    const updated = await transitionStrategicExecutionInitiative(
      companyId,
      id,
      'BLOCKED',
      { id: user.id, name: user.name || 'Actor', role: user.role },
      reason || 'Marked as blocked pending resource or operational resolution.'
    );

    res.json({ success: true, data: updated });
  } catch (error: any) {
    if (error instanceof AuthorizationError || error.message.includes('Unauthorized') || error.message.includes('permission')) return res.status(403).json({ error: 'Forbidden', message: error.message });
    if (error.message.includes('not found')) return res.status(404).json({ error: 'NotFound', message: error.message });
    if (error instanceof StateTransitionError || error.message.includes('Invalid') || error.message.includes('terminal')) return res.status(400).json({ error: 'BadRequest', message: error.message });
    if (error instanceof DatabaseUnavailableError) return res.status(503).json({ error: 'ServiceUnavailable', message: error.message });
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// Complete: POST /api/strategy/initiatives/:id/complete
strategyRouter.post('/initiatives/:id/complete', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const { id } = req.params;
    const { realizedRevenueImpactUGX, notes } = req.body;

    const updated = await transitionStrategicExecutionInitiative(
      companyId,
      id,
      'COMPLETED',
      { id: user.id, name: user.name || 'Actor', role: user.role },
      notes || 'Marked initiative as successfully completed.',
      realizedRevenueImpactUGX !== undefined ? { realizedRevenueImpactUGX: Number(realizedRevenueImpactUGX) } : undefined
    );

    res.json({ success: true, data: updated });
  } catch (error: any) {
    if (error instanceof AuthorizationError || error.message.includes('Unauthorized') || error.message.includes('permission')) return res.status(403).json({ error: 'Forbidden', message: error.message });
    if (error.message.includes('not found')) return res.status(404).json({ error: 'NotFound', message: error.message });
    if (error instanceof StateTransitionError || error.message.includes('Invalid') || error.message.includes('terminal')) return res.status(400).json({ error: 'BadRequest', message: error.message });
    if (error instanceof DatabaseUnavailableError) return res.status(503).json({ error: 'ServiceUnavailable', message: error.message });
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});
