import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth, requireRole } from '../auth/authMiddleware';
import {
  getLeads,
  getLeadById,
  createLead,
  updateLead,
  updateLeadStatus,
  assignLead,
  archiveLead,
  detectLeadDuplicates,
  getSalesQueueLeads,
  recalculateLeadScore,
  manualOverrideScore,
  getDashboardQualificationMetrics,
} from '../services/leadService';
import {
  parseCsvText,
  previewCsvImport,
  commitCsvImport,
  exportLeadsToCsv,
} from '../services/importExportService';
import { salesExecutionRouter } from './salesExecution.router';

export const leadsRouter = Router();

// Mount Phase 5 AI sales execution routes
leadsRouter.use('/', salesExecutionRouter);

// Require authentication for all lead routes
leadsRouter.use(requireAuth);

/**
 * GET /api/leads/sales-queue
 * Prioritized sales queue sorted deterministically with server-side RBAC scoping
 * Must be declared BEFORE /:id
 */
leadsRouter.get('/sales-queue', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { district, salesPriority, limit } = req.query;
    const leads = await getSalesQueueLeads({
      userRole: req.user?.role,
      currentUserId: req.user?.id,
      district: district as string,
      salesPriority: salesPriority as string,
      limit: limit ? Number(limit) : 100,
    });
    res.json(leads);
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message || 'Failed to fetch sales queue' });
  }
});

/**
 * GET /api/leads/metrics
 * Qualification and priority distribution metrics for dashboard
 * Must be declared BEFORE /:id
 */
leadsRouter.get('/metrics', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const metrics = await getDashboardQualificationMetrics(req.user?.role, req.user?.id);
    res.json(metrics);
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message || 'Failed to fetch metrics' });
  }
});

/**
 * GET /api/leads/export
 * Must be declared BEFORE /:id
 */
leadsRouter.get('/export', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { search, status, temperature, district, region, industry, source, assignedUserId, isArchived } =
      req.query;

    const csvData = await exportLeadsToCsv({
      search: search as string,
      status: status as string,
      temperature: temperature as string,
      district: district as string,
      region: region as string,
      industry: industry as string,
      source: source as string,
      assignedUserId: assignedUserId as string,
      isArchived: isArchived as string,
    });

    const dateStr = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="boona_leads_export_${dateStr}.csv"`);
    res.send(csvData);
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message || 'Failed to export CSV' });
  }
});

/**
 * POST /api/leads/import/preview
 * Validate CSV rows and flag duplicates
 */
leadsRouter.post('/import/preview', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { csvData, rows } = req.body;

    let parsedRows = rows;
    if (!parsedRows && csvData && typeof csvData === 'string') {
      parsedRows = parseCsvText(csvData);
    }

    if (!parsedRows || !Array.isArray(parsedRows) || parsedRows.length === 0) {
      res.status(400).json({ error: 'BadRequest', message: 'Valid CSV data or rows array is required.' });
      return;
    }

    const preview = await previewCsvImport(parsedRows);
    res.json(preview);
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message || 'Failed to preview CSV import' });
  }
});

/**
 * POST /api/leads/import/commit
 * Commit validated rows to the database
 */
leadsRouter.post('/import/commit', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { validatedRows, options } = req.body;

    if (!validatedRows || !Array.isArray(validatedRows) || validatedRows.length === 0) {
      res.status(400).json({ error: 'BadRequest', message: 'Validated rows array is required for commit.' });
      return;
    }

    const result = await commitCsvImport(
      validatedRows,
      {
        skipDuplicates: options?.skipDuplicates ?? true,
        assignedUserId: options?.assignedUserId || req.user?.id || 'demo_user_rep_1',
        assignedSalesperson: options?.assignedSalesperson || req.user?.name || 'Willis K.',
      },
      req.user?.id
    );

    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message || 'Failed to commit CSV import' });
  }
});

/**
 * GET /api/leads/check-duplicate
 */
leadsRouter.get('/check-duplicate', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { companyName, phone, excludeId } = req.query;
    if (!companyName || typeof companyName !== 'string') {
      res.status(400).json({ error: 'BadRequest', message: 'Company name is required for duplicate check.' });
      return;
    }

    const check = await detectLeadDuplicates(companyName, phone as string, excludeId as string);
    res.json(check);
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message });
  }
});

/**
 * GET /api/leads
 */
leadsRouter.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const {
      search,
      status,
      pipelineStage,
      temperature,
      salesPriority,
      priority,
      district,
      region,
      industry,
      source,
      assignedUserId,
      advertisingTrigger,
      triggerUrgency,
      nextAction,
      minScore,
      maxScore,
      isArchived,
      page,
      limit,
      sortBy,
      sortOrder,
    } = req.query;

    const result = await getLeads({
      search: search as string,
      status: status as string,
      pipelineStage: pipelineStage as string,
      temperature: temperature as string,
      salesPriority: (salesPriority || priority) as string,
      district: district as string,
      region: region as string,
      industry: industry as string,
      source: source as string,
      assignedUserId: assignedUserId as string,
      advertisingTrigger: advertisingTrigger as string,
      triggerUrgency: triggerUrgency as string,
      nextAction: nextAction as string,
      minScore: minScore as any,
      maxScore: maxScore as any,
      isArchived: isArchived as string,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
      sortBy: sortBy as any,
      sortOrder: sortOrder as any,
      userRole: req.user?.role,
      currentUserId: req.user?.id,
    });

    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message || 'Failed to fetch leads' });
  }
});

/**
 * GET /api/leads/:id
 */
leadsRouter.get('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const lead = await getLeadById(req.params.id);
    if (!lead) {
      res.status(404).json({ error: 'NotFound', message: `Lead with ID ${req.params.id} not found.` });
      return;
    }
    res.json(lead);
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message });
  }
});

/**
 * GET /api/leads/:id/score-history
 */
leadsRouter.get('/:id/score-history', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const lead = await getLeadById(req.params.id);
    if (!lead) {
      res.status(404).json({ error: 'NotFound', message: `Lead with ID ${req.params.id} not found.` });
      return;
    }
    res.json(lead.scoreHistory || []);
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message });
  }
});

/**
 * POST /api/leads/:id/recalculate
 * Explicit deterministic recalculation request
 */
leadsRouter.post('/:id/recalculate', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const recalculated = await recalculateLeadScore(req.params.id, req.user?.id, 'SYSTEM_ENGINE');
    if (!recalculated) {
      res.status(404).json({ error: 'NotFound', message: `Lead with ID ${req.params.id} not found.` });
      return;
    }
    res.json(recalculated);
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message });
  }
});

/**
 * POST /api/leads/:id/manual-override
 * Security enforced: Only SALES_MANAGER and ADMIN can override score
 */
leadsRouter.post('/:id/manual-override', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userRole = req.user?.role || 'SALES_REP';
    if (userRole !== 'SALES_MANAGER' && userRole !== 'ADMIN') {
      res.status(403).json({
        error: 'Forbidden',
        message: 'Unauthorized: Only SALES_MANAGER or ADMIN may override lead scores.',
      });
      return;
    }

    const { manualScore, reason } = req.body;
    if (manualScore === undefined || typeof Number(manualScore) !== 'number' || isNaN(Number(manualScore))) {
      res.status(400).json({ error: 'BadRequest', message: 'manualScore must be a valid number between 0 and 100.' });
      return;
    }

    if (!reason || typeof reason !== 'string' || reason.trim().length < 3) {
      res.status(400).json({ error: 'BadRequest', message: 'reason is required for manual score override.' });
      return;
    }

    const updated = await manualOverrideScore(
      req.params.id,
      Number(manualScore),
      reason,
      userRole,
      req.user?.id,
      req.user?.name
    );

    res.json(updated);
  } catch (error: any) {
    const status = error.message?.includes('Unauthorized') ? 403 : error.message?.includes('not found') ? 404 : 400;
    res.status(status).json({ error: status === 403 ? 'Forbidden' : 'BadRequest', message: error.message });
  }
});

/**
 * POST /api/leads
 */
leadsRouter.post('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const {
      companyName,
      companyId,
      contactName,
      contactTitle,
      industry,
      location,
      district,
      region,
      phone,
      email,
      website,
      source,
      status,
      pipelineStage,
      estimatedOpportunityUGX,
      advertisingObjective,
      advertisingTrigger,
      notes,
      assignedUserId,
      assignedSalesperson,
      nextFollowUpDate,
      lastContactedDate,
    } = req.body;

    if (!companyName || typeof companyName !== 'string' || companyName.trim().length < 2) {
      res.status(400).json({ error: 'BadRequest', message: 'Company name is required.' });
      return;
    }

    const created = await createLead(
      {
        companyName,
        companyId,
        contactName,
        contactTitle,
        industry,
        location,
        district,
        region,
        phone,
        email,
        website,
        source: source || 'MANUAL_IMPORT',
        status: status || 'NEW',
        pipelineStage: pipelineStage || 'NEW',
        estimatedOpportunityUGX: estimatedOpportunityUGX ? Number(estimatedOpportunityUGX) : 3500000,
        advertisingObjective,
        advertisingTrigger,
        notes,
        assignedUserId: assignedUserId || req.user?.id || 'demo_user_rep_1',
        assignedSalesperson: assignedSalesperson || req.user?.name || 'Willis K.',
        nextFollowUpDate,
        lastContactedDate,
      },
      req.user?.id
    );

    res.status(201).json(created);
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message });
  }
});

/**
 * PUT /api/leads/:id or PATCH /api/leads/:id
 */
const handleUpdateLead = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const updated = await updateLead(req.params.id, req.body, req.user?.id);
    if (!updated) {
      res.status(404).json({ error: 'NotFound', message: `Lead with ID ${req.params.id} not found.` });
      return;
    }
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message });
  }
};

leadsRouter.put('/:id', handleUpdateLead);
leadsRouter.patch('/:id', handleUpdateLead);

/**
 * PATCH /api/leads/:id/status
 */
leadsRouter.patch('/:id/status', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { status, reason } = req.body;
    const validStatuses = ['NEW', 'QUALIFIED', 'CONTACTED', 'RESPONDED', 'UNQUALIFIED'];

    if (!status || !validStatuses.includes(status)) {
      res.status(400).json({
        error: 'BadRequest',
        message: `Status must be one of: ${validStatuses.join(', ')}`,
      });
      return;
    }

    const updated = await updateLeadStatus(req.params.id, status, reason, req.user?.id);
    if (!updated) {
      res.status(404).json({ error: 'NotFound', message: `Lead with ID ${req.params.id} not found.` });
      return;
    }

    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message });
  }
});

/**
 * PATCH /api/leads/:id/assign
 * RBAC: SALES_MANAGER or ADMIN can assign anyone; SALES_REP can assign themselves
 */
leadsRouter.patch('/:id/assign', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { assignedUserId, assignedSalesperson } = req.body;

    if (!assignedSalesperson || typeof assignedSalesperson !== 'string') {
      res.status(400).json({ error: 'BadRequest', message: 'Assigned salesperson name is required.' });
      return;
    }

    const updated = await assignLead(
      req.params.id,
      assignedUserId || null,
      assignedSalesperson,
      req.user?.role || 'SALES_REP',
      req.user?.id
    );

    if (!updated) {
      res.status(404).json({ error: 'NotFound', message: `Lead with ID ${req.params.id} not found.` });
      return;
    }

    res.json(updated);
  } catch (error: any) {
    res.status(403).json({ error: 'Forbidden', message: error.message });
  }
});

/**
 * DELETE /api/leads/:id or PATCH /api/leads/:id/archive
 */
leadsRouter.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const success = await archiveLead(req.params.id, req.user?.id);
    if (!success) {
      res.status(404).json({ error: 'NotFound', message: `Lead with ID ${req.params.id} not found.` });
      return;
    }
    res.json({ success: true, message: 'Lead archived successfully.' });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message });
  }
});

leadsRouter.patch('/:id/archive', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const success = await archiveLead(req.params.id, req.user?.id);
    if (!success) {
      res.status(404).json({ error: 'NotFound', message: `Lead with ID ${req.params.id} not found.` });
      return;
    }
    res.json({ success: true, message: 'Lead archived successfully.' });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message });
  }
});

/**
 * GET /api/leads/:id/timeline
 * Unified chronological event & activity timeline
 */
leadsRouter.get('/:id/timeline', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { getUnifiedLeadTimeline } = await import('../services/activityService');
    const timeline = await getUnifiedLeadTimeline(req.params.id);
    res.json({ success: true, timeline });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message || 'Failed to fetch timeline' });
  }
});

/**
 * GET /api/leads/:id/activities
 * List activities specific to this lead
 */
leadsRouter.get('/:id/activities', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { getActivities } = await import('../services/activityService');
    const result = await getActivities({
      leadId: req.params.id,
      limit: req.query.limit ? Number(req.query.limit) : 50,
    });
    res.json({ success: true, ...result });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message || 'Failed to fetch activities' });
  }
});

/**
 * POST /api/leads/:id/activities
 * Log an activity against this lead
 */
leadsRouter.post('/:id/activities', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { createActivity } = await import('../services/activityService');
    const { type, subject, description, outcome, performedAt, opportunityId } = req.body;

    if (!type || !subject) {
      res.status(400).json({ error: 'BadRequest', message: 'Activity type and subject are required.' });
      return;
    }

    const activity = await createActivity(
      {
        leadId: req.params.id,
        opportunityId,
        type,
        subject,
        description: description || '',
        outcome,
        performedBy: req.user?.name || 'Willis K.',
        performedAt,
      },
      req.user?.id
    );

    res.status(201).json({ success: true, activity });
  } catch (error: any) {
    res.status(400).json({ error: 'BadRequest', message: error.message || 'Failed to log activity' });
  }
});

/**
 * GET /api/leads/:id/research
 * Returns latest research brief and version history.
 */
leadsRouter.get('/:id/research', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { getLeadResearchHistory } = await import('../services/leadResearchService');
    const history = await getLeadResearchHistory(req.params.id, req.user?.role, req.user?.id);
    res.json({
      success: true,
      latest: history.latest,
      history: history.history,
    });
  } catch (error: any) {
    if (error.status === 403 || error.message?.includes('Forbidden')) {
      res.status(403).json({ success: false, error: 'Forbidden', message: error.message });
      return;
    }
    if (error.message?.includes('not found')) {
      res.status(404).json({ success: false, error: 'NotFound', message: error.message });
      return;
    }
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to fetch research' });
  }
});

/**
 * POST /api/leads/:id/research
 * Triggers or retrieves business research for the lead.
 */
leadsRouter.post('/:id/research', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { executeLeadResearch } = await import('../services/leadResearchService');
    const research = await executeLeadResearch(req.params.id, {
      forceRefresh: false,
      userRole: req.user?.role,
      userId: req.user?.id,
      userName: req.user?.name,
    });
    res.json({
      success: true,
      research,
    });
  } catch (error: any) {
    if (error.status === 403 || error.message?.includes('Forbidden')) {
      res.status(403).json({ success: false, error: 'Forbidden', message: error.message });
      return;
    }
    if (error.message?.includes('not found')) {
      res.status(404).json({ success: false, error: 'NotFound', message: error.message });
      return;
    }
    if (error.name === 'AIConfigurationError') {
      res.status(503).json({ success: false, error: 'ServiceUnavailable', message: error.message });
      return;
    }
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to execute research' });
  }
});

/**
 * POST /api/leads/:id/research/refresh
 * Forces a fresh research run for the lead.
 */
leadsRouter.post('/:id/research/refresh', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { executeLeadResearch } = await import('../services/leadResearchService');
    const research = await executeLeadResearch(req.params.id, {
      forceRefresh: true,
      userRole: req.user?.role,
      userId: req.user?.id,
      userName: req.user?.name,
    });
    res.json({
      success: true,
      research,
    });
  } catch (error: any) {
    if (error.status === 403 || error.message?.includes('Forbidden')) {
      res.status(403).json({ success: false, error: 'Forbidden', message: error.message });
      return;
    }
    if (error.message?.includes('not found')) {
      res.status(404).json({ success: false, error: 'NotFound', message: error.message });
      return;
    }
    if (error.name === 'AIConfigurationError') {
      res.status(503).json({ success: false, error: 'ServiceUnavailable', message: error.message });
      return;
    }
    res.status(500).json({ success: false, error: 'InternalServerError', message: error.message || 'Failed to refresh research' });
  }
});


