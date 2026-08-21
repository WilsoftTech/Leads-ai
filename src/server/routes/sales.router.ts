import { Router, Response } from 'express';
import { 
  getOpportunities, 
  getOpportunityById, 
  createOpportunity, 
  updateOpportunity, 
  transitionOpportunityStage, 
  markOpportunityWon, 
  markOpportunityLost, 
  getSalesIntelligenceMetrics,
  getPipelineSummary 
} from '../services/opportunityService';
import { 
  getDailySalesQueue,
  executeCallWorkflow,
  executeWhatsAppWorkflow,
  executeMeetingWorkflow,
  executeWonWithAttribution,
  getRevenueAttributionReport
} from '../services/revenueWorkflowService';
import { STANDARD_LOSS_REASONS, STANDARD_PRODUCT_SERVICES } from '../../utils/salesIntelligenceEngine';
import { PipelineStage } from '../../types';
import { AuthenticatedRequest, requireAuth } from '../auth/authMiddleware';

export const salesRouter = Router();

// Require authentication for all commercial sales routes
salesRouter.use(requireAuth);

/**
 * GET /api/sales/workflow/daily-queue
 * Retrieves prioritized Daily Sales Execution Queue
 */
salesRouter.get('/workflow/daily-queue', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    const district = req.query.district as string;
    const result = await getDailySalesQueue(user?.id, user?.role || 'SALES_REP', district);
    res.json({ success: true, ...result });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch daily sales queue' });
  }
});

/**
 * POST /api/sales/workflow/call
 * Execute Call Workflow: creates activity, updates lastContacted, schedules follow-up, optionally converts to opportunity
 */
salesRouter.post('/workflow/call', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });

    const result = await executeCallWorkflow(req.body, {
      id: user.id,
      role: user.role,
      name: user.name
    });

    res.status(201).json({ success: true, ...result });
  } catch (error: any) {
    res.status(400).json({ success: false, error: 'BadRequest', message: error.message || 'Failed to execute call workflow' });
  }
});

/**
 * POST /api/sales/workflow/whatsapp
 * Execute WhatsApp Workflow: creates activity, logs pitch, updates lastContacted, schedules follow-up, optionally converts to opportunity
 */
salesRouter.post('/workflow/whatsapp', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });

    const result = await executeWhatsAppWorkflow(req.body, {
      id: user.id,
      role: user.role,
      name: user.name
    });

    res.status(201).json({ success: true, ...result });
  } catch (error: any) {
    res.status(400).json({ success: false, error: 'BadRequest', message: error.message || 'Failed to execute WhatsApp workflow' });
  }
});

/**
 * POST /api/sales/workflow/meeting
 * Execute Meeting Workflow: creates activity, records agenda & commitments, updates lead, schedules follow-up, optionally converts
 */
salesRouter.post('/workflow/meeting', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });

    const result = await executeMeetingWorkflow(req.body, {
      id: user.id,
      role: user.role,
      name: user.name
    });

    res.status(201).json({ success: true, ...result });
  } catch (error: any) {
    res.status(400).json({ success: false, error: 'BadRequest', message: error.message || 'Failed to execute meeting workflow' });
  }
});

/**
 * POST /api/sales/workflow/won-attribution
 * Execute Won Deal with Instant Revenue Attribution to Rep, Quota, District, Product, and Acquisition Trigger
 */
salesRouter.post('/workflow/won-attribution', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });

    const receipt = await executeWonWithAttribution(req.body, {
      id: user.id,
      role: user.role,
      name: user.name
    });

    res.status(200).json({ success: true, receipt });
  } catch (error: any) {
    res.status(400).json({ success: false, error: 'BadRequest', message: error.message || 'Failed to record won revenue attribution' });
  }
});

/**
 * GET /api/sales/workflow/attribution-report
 * Get complete Revenue Attribution Report
 */
salesRouter.get('/workflow/attribution-report', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });

    const report = await getRevenueAttributionReport({
      id: user.id,
      role: user.role
    });

    res.json({ success: true, report });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to generate revenue attribution report' });
  }
});

/**
 * GET /api/sales/opportunities
 * List commercial opportunities with rich multi-parameter filtering & RBAC scoping
 */
salesRouter.get('/opportunities', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    const result = await getOpportunities({
      search: req.query.search as string,
      stage: req.query.stage as string,
      pipelineStage: req.query.pipelineStage as string,
      district: req.query.district as string,
      assignedUserId: req.query.assignedUserId as string,
      assignedSalesperson: req.query.assignedSalesperson as string,
      productService: req.query.productService as string,
      leadTemperature: req.query.leadTemperature as string,
      leadPriority: req.query.leadPriority as string,
      isWon: req.query.isWon as string,
      isLost: req.query.isLost as string,
      minAmount: req.query.minAmount as string,
      maxAmount: req.query.maxAmount as string,
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 50,
      sortBy: req.query.sortBy as any,
      sortOrder: req.query.sortOrder as any,
      userRole: user?.role,
      currentUserId: user?.id,
    });

    res.json({ success: true, ...result });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to list opportunities' });
  }
});

/**
 * GET /api/sales/opportunities/:id
 * Retrieve a single opportunity by ID with IDOR protection
 */
salesRouter.get('/opportunities/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    const opp = await getOpportunityById(req.params.id);
    if (!opp) {
      return res.status(404).json({ success: false, error: 'NotFound', message: 'Opportunity not found' });
    }

    // IDOR Check: SALES_REP can only access their own opportunities or unassigned opportunities
    if (user?.role === 'SALES_REP' && opp.assignedUserId && opp.assignedUserId !== user.id) {
      return res.status(403).json({ 
        success: false, 
        error: 'Forbidden', 
        message: 'Forbidden: You do not have permission to view opportunities assigned to other sales representatives.' 
      });
    }

    res.json({ success: true, opportunity: opp });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch opportunity' });
  }
});

/**
 * POST /api/sales/opportunities
 * Create a new opportunity with RBAC enforcement
 */
salesRouter.post('/opportunities', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    const payload = { ...req.body };

    // IDOR & Security enforcement: Never trust assignedUserId from a SALES_REP client
    if (user?.role === 'SALES_REP') {
      payload.assignedUserId = user.id;
      payload.assignedSalesperson = user.name;
    }

    const opp = await createOpportunity(payload, user?.id, user?.role);
    res.status(201).json({ success: true, opportunity: opp });
  } catch (error: any) {
    res.status(400).json({ success: false, error: 'BadRequest', message: error.message || 'Failed to create opportunity' });
  }
});

/**
 * PATCH /api/sales/opportunities/:id
 * Update opportunity details with IDOR protection
 */
salesRouter.patch('/opportunities/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    const opp = await getOpportunityById(req.params.id);
    if (!opp) {
      return res.status(404).json({ success: false, error: 'NotFound', message: 'Opportunity not found' });
    }

    // IDOR Check: SALES_REP cannot modify another rep's opportunity
    if (user?.role === 'SALES_REP' && opp.assignedUserId && opp.assignedUserId !== user.id) {
      return res.status(403).json({ 
        success: false, 
        error: 'Forbidden', 
        message: 'Forbidden: You do not have permission to modify opportunities assigned to other sales representatives.' 
      });
    }

    // Disallow SALES_REP from reassigning opportunity to another user
    const payload = { ...req.body };
    if (user?.role === 'SALES_REP' && payload.assignedUserId && payload.assignedUserId !== user.id) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden',
        message: 'Forbidden: Sales representatives cannot reassign opportunities.',
      });
    }

    const updated = await updateOpportunity(req.params.id, payload, user?.id, user?.role);
    if (!updated) {
      return res.status(404).json({ success: false, error: 'NotFound', message: 'Opportunity not found' });
    }
    res.json({ success: true, opportunity: updated });
  } catch (error: any) {
    res.status(400).json({ success: false, error: 'BadRequest', message: error.message || 'Failed to update opportunity' });
  }
});

/**
 * POST /api/sales/opportunities/:id/stage
 * Validated stage transition with business rules & audit trail
 */
salesRouter.post('/opportunities/:id/stage', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    const opp = await getOpportunityById(req.params.id);
    if (!opp) {
      return res.status(404).json({ success: false, error: 'NotFound', message: 'Opportunity not found' });
    }

    // IDOR Check
    if (user?.role === 'SALES_REP' && opp.assignedUserId && opp.assignedUserId !== user.id) {
      return res.status(403).json({ 
        success: false, 
        error: 'Forbidden', 
        message: 'Forbidden: You do not have permission to transition opportunities assigned to other sales representatives.' 
      });
    }

    const { targetStage, amountUGX, lossReason, lossNotes, notes, actualCloseDate } = req.body;

    if (!targetStage) {
      return res.status(400).json({ success: false, error: 'BadRequest', message: 'targetStage is required' });
    }

    const updated = await transitionOpportunityStage(
      req.params.id,
      targetStage as PipelineStage,
      { amountUGX, lossReason, lossNotes, notes, actualCloseDate },
      user?.role || 'SALES_REP',
      user?.id
    );

    res.json({ success: true, opportunity: updated });
  } catch (error: any) {
    res.status(400).json({ success: false, error: 'BadRequest', message: error.message || 'Failed to transition stage' });
  }
});

/**
 * POST /api/sales/opportunities/:id/win
 * Mark opportunity as WON with contract confirmation
 */
salesRouter.post('/opportunities/:id/win', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    const opp = await getOpportunityById(req.params.id);
    if (!opp) {
      return res.status(404).json({ success: false, error: 'NotFound', message: 'Opportunity not found' });
    }

    // IDOR Check
    if (user?.role === 'SALES_REP' && opp.assignedUserId && opp.assignedUserId !== user.id) {
      return res.status(403).json({ 
        success: false, 
        error: 'Forbidden', 
        message: 'Forbidden: You do not have permission to mark opportunities assigned to other sales representatives as won.' 
      });
    }

    const { contractValueUGX } = req.body;

    const updated = await markOpportunityWon(
      req.params.id,
      Number(contractValueUGX),
      user?.role || 'SALES_REP',
      user?.id
    );

    res.json({ success: true, opportunity: updated });
  } catch (error: any) {
    res.status(400).json({ success: false, error: 'BadRequest', message: error.message || 'Failed to mark deal as WON' });
  }
});

/**
 * POST /api/sales/opportunities/:id/lost
 * Mark opportunity as LOST with mandatory loss reason
 */
salesRouter.post('/opportunities/:id/lost', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    const opp = await getOpportunityById(req.params.id);
    if (!opp) {
      return res.status(404).json({ success: false, error: 'NotFound', message: 'Opportunity not found' });
    }

    // IDOR Check
    if (user?.role === 'SALES_REP' && opp.assignedUserId && opp.assignedUserId !== user.id) {
      return res.status(403).json({ 
        success: false, 
        error: 'Forbidden', 
        message: 'Forbidden: You do not have permission to mark opportunities assigned to other sales representatives as lost.' 
      });
    }

    const { lossReason, lossNotes } = req.body;

    if (!lossReason) {
      return res.status(400).json({ success: false, error: 'BadRequest', message: 'A standardized lossReason is required' });
    }

    const updated = await markOpportunityLost(
      req.params.id,
      lossReason,
      lossNotes,
      user?.role || 'SALES_REP',
      user?.id
    );

    res.json({ success: true, opportunity: updated });
  } catch (error: any) {
    res.status(400).json({ success: false, error: 'BadRequest', message: error.message || 'Failed to mark deal as LOST' });
  }
});

/**
 * GET /api/sales/pipeline
 * Get aggregated pipeline summary for Kanban board columns
 */
salesRouter.get('/pipeline', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    const summary = await getPipelineSummary(user?.role, user?.id);
    res.json({ success: true, pipeline: summary });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch pipeline summary' });
  }
});

/**
 * GET /api/sales/metrics
 * Get complete Revenue Attribution & Sales Intelligence metrics
 */
salesRouter.get('/metrics', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    const metrics = await getSalesIntelligenceMetrics(user?.role, user?.id);
    res.json({ success: true, metrics });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch sales intelligence metrics' });
  }
});

/**
 * GET /api/sales/loss-reasons
 * Get list of standard loss reasons
 */
salesRouter.get('/loss-reasons', (_req: AuthenticatedRequest, res: Response) => {
  res.json({ success: true, lossReasons: STANDARD_LOSS_REASONS });
});

/**
 * GET /api/sales/products
 * Get list of standard broadcast advertising products & services
 */
salesRouter.get('/products', (_req: AuthenticatedRequest, res: Response) => {
  res.json({ success: true, products: STANDARD_PRODUCT_SERVICES });
});
