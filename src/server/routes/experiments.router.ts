import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../auth/authMiddleware';
import {
  getExperiments,
  getExperimentById,
  createExperiment,
  updateExperiment,
  submitForApproval,
  approveExperiment,
  activateExperiment,
  pauseExperiment,
  cancelExperiment,
  completeExperiment,
  recordExperimentDecision,
  calculateExperimentResults,
  getOrCreateAssignment,
  generateAIExperimentDesign,
} from '../services/experimentService';
import { ExperimentDecision, ExperimentStatus } from '../../types';

export const experimentsRouter = Router();

// Require authentication for all experiments endpoints
experimentsRouter.use(requireAuth);

// =========================================================================
// 1. List Experiments
// =========================================================================
experimentsRouter.get('/', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  try {
    const status = req.query.status as ExperimentStatus | undefined;
    const experiments = await getExperiments({
      status,
      userRole: req.user.role,
      currentUserId: req.user.id,
    });

    res.json({
      success: true,
      count: experiments.length,
      experiments,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'InternalServerError', message: err.message });
  }
});

// =========================================================================
// 2. Create Experiment (Draft)
// =========================================================================
experimentsRouter.post('/', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  const {
    name,
    hypothesis,
    objective,
    experimentType,
    primaryMetric,
    primaryMetricLabel,
    primaryMetricNumerator,
    primaryMetricDenominator,
    treatmentDefinition,
    controlDefinition,
    populationDefinition,
    baselineValue,
    targetValue,
  } = req.body;

  if (
    !name ||
    !hypothesis ||
    !objective ||
    !experimentType ||
    !primaryMetric ||
    !treatmentDefinition ||
    !controlDefinition ||
    !populationDefinition
  ) {
    return res.status(400).json({
      error: 'BadRequest',
      message: 'Missing required experiment fields (name, hypothesis, objective, experimentType, primaryMetric, definitions).',
    });
  }

  try {
    const experiment = await createExperiment(req.body, {
      id: req.user.id,
      name: req.user.name || 'Sales Professional',
      role: req.user.role,
    });

    res.status(201).json({
      success: true,
      message: 'Experiment draft created successfully.',
      experiment,
    });
  } catch (err: any) {
    res.status(400).json({ error: 'BadRequest', message: err.message });
  }
});

// =========================================================================
// 3. AI Experiment Design Proposal Generator
// =========================================================================
experimentsRouter.post('/ai-design', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  try {
    const proposal = await generateAIExperimentDesign({
      focusArea: req.body.focusArea,
      observedPatternTitle: req.body.observedPatternTitle,
      historicalEvidence: req.body.historicalEvidence,
      sampleSize: req.body.sampleSize,
      userRole: req.user.role,
      currentUserId: req.user.id,
    });

    res.json({
      success: true,
      proposal,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'InternalServerError', message: err.message });
  }
});

// =========================================================================
// 4. Get Experiment By ID
// =========================================================================
experimentsRouter.get('/:id', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  try {
    const experiment = await getExperimentById(req.params.id);
    if (!experiment) {
      return res.status(404).json({ error: 'NotFound', message: `Experiment ${req.params.id} not found.` });
    }

    // RBAC & IDOR check: If draft/pending owned by another rep, forbid access
    if (
      req.user.role === 'SALES_REP' &&
      experiment.ownerId !== req.user.id &&
      (experiment.status === 'DRAFT' || experiment.status === 'PENDING_APPROVAL')
    ) {
      return res.status(403).json({ error: 'Forbidden', message: 'Access denied to unapproved experiment.' });
    }

    res.json({ success: true, experiment });
  } catch (err: any) {
    res.status(500).json({ error: 'InternalServerError', message: err.message });
  }
});

// =========================================================================
// 5. Update Experiment Parameters
// =========================================================================
experimentsRouter.patch('/:id', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  try {
    const experiment = await updateExperiment(
      req.params.id,
      req.body,
      {
        id: req.user.id,
        name: req.user.name || 'Sales Professional',
        role: req.user.role,
      },
      req.body.rationale
    );

    res.json({
      success: true,
      message: 'Experiment updated successfully.',
      experiment,
    });
  } catch (err: any) {
    if (err.message.includes('NOT_FOUND')) {
      return res.status(404).json({ error: 'NotFound', message: err.message });
    }
    if (err.message.includes('FORBIDDEN') || err.message.includes('permission')) {
      return res.status(403).json({ error: 'Forbidden', message: err.message });
    }
    res.status(400).json({ error: 'BadRequest', message: err.message });
  }
});

// =========================================================================
// 6. Submit for Approval
// =========================================================================
experimentsRouter.post('/:id/submit', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  try {
    const experiment = await submitForApproval(
      req.params.id,
      {
        id: req.user.id,
        name: req.user.name || 'Sales Professional',
        role: req.user.role,
      },
      req.body.rationale
    );

    res.json({
      success: true,
      message: 'Experiment submitted for approval.',
      experiment,
    });
  } catch (err: any) {
    if (err.message.includes('NOT_FOUND')) {
      return res.status(404).json({ error: 'NotFound', message: err.message });
    }
    if (err.message.includes('FORBIDDEN') || err.message.includes('permission')) {
      return res.status(403).json({ error: 'Forbidden', message: err.message });
    }
    res.status(400).json({ error: 'BadRequest', message: err.message });
  }
});

// =========================================================================
// 7. Approve Experiment
// =========================================================================
experimentsRouter.post('/:id/approve', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  if (req.user.role !== 'SALES_MANAGER' && req.user.role !== 'ADMIN') {
    return res.status(403).json({
      error: 'Forbidden',
      message: 'Only SALES_MANAGER or ADMIN can approve experiments.',
    });
  }

  try {
    const experiment = await approveExperiment(
      req.params.id,
      {
        id: req.user.id,
        name: req.user.name || 'Sales Manager',
        role: req.user.role,
      },
      req.body.rationale
    );

    res.json({
      success: true,
      message: 'Experiment approved.',
      experiment,
    });
  } catch (err: any) {
    if (err.message.includes('NOT_FOUND')) {
      return res.status(404).json({ error: 'NotFound', message: err.message });
    }
    res.status(400).json({ error: 'BadRequest', message: err.message });
  }
});

// =========================================================================
// 8. Activate Experiment
// =========================================================================
experimentsRouter.post('/:id/activate', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  if (req.user.role !== 'SALES_MANAGER' && req.user.role !== 'ADMIN') {
    return res.status(403).json({
      error: 'Forbidden',
      message: 'Only SALES_MANAGER or ADMIN can activate experiments.',
    });
  }

  try {
    const experiment = await activateExperiment(
      req.params.id,
      {
        id: req.user.id,
        name: req.user.name || 'Sales Manager',
        role: req.user.role,
      },
      req.body.rationale
    );

    res.json({
      success: true,
      message: 'Experiment is now ACTIVE.',
      experiment,
    });
  } catch (err: any) {
    if (err.message.includes('NOT_FOUND')) {
      return res.status(404).json({ error: 'NotFound', message: err.message });
    }
    res.status(400).json({ error: 'BadRequest', message: err.message });
  }
});

// =========================================================================
// 9. Pause Experiment
// =========================================================================
experimentsRouter.post('/:id/pause', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  if (req.user.role !== 'SALES_MANAGER' && req.user.role !== 'ADMIN') {
    return res.status(403).json({
      error: 'Forbidden',
      message: 'Only SALES_MANAGER or ADMIN can pause experiments.',
    });
  }

  try {
    const experiment = await pauseExperiment(
      req.params.id,
      {
        id: req.user.id,
        name: req.user.name || 'Sales Manager',
        role: req.user.role,
      },
      req.body.rationale
    );

    res.json({
      success: true,
      message: 'Experiment paused.',
      experiment,
    });
  } catch (err: any) {
    if (err.message.includes('NOT_FOUND')) {
      return res.status(404).json({ error: 'NotFound', message: err.message });
    }
    res.status(400).json({ error: 'BadRequest', message: err.message });
  }
});

// =========================================================================
// 10. Complete Experiment
// =========================================================================
experimentsRouter.post('/:id/complete', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  if (req.user.role !== 'SALES_MANAGER' && req.user.role !== 'ADMIN') {
    return res.status(403).json({
      error: 'Forbidden',
      message: 'Only SALES_MANAGER or ADMIN can complete experiments.',
    });
  }

  try {
    const experiment = await completeExperiment(
      req.params.id,
      {
        id: req.user.id,
        name: req.user.name || 'Sales Manager',
        role: req.user.role,
      },
      req.body.rationale
    );

    res.json({
      success: true,
      message: 'Experiment completed.',
      experiment,
    });
  } catch (err: any) {
    if (err.message.includes('NOT_FOUND')) {
      return res.status(404).json({ error: 'NotFound', message: err.message });
    }
    res.status(400).json({ error: 'BadRequest', message: err.message });
  }
});

// =========================================================================
// 11. Cancel Experiment
// =========================================================================
experimentsRouter.post('/:id/cancel', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  try {
    const experiment = await cancelExperiment(
      req.params.id,
      {
        id: req.user.id,
        name: req.user.name || 'Sales Professional',
        role: req.user.role,
      },
      req.body.rationale || 'Administrative cancellation'
    );

    res.json({
      success: true,
      message: 'Experiment cancelled.',
      experiment,
    });
  } catch (err: any) {
    if (err.message.includes('NOT_FOUND')) {
      return res.status(404).json({ error: 'NotFound', message: err.message });
    }
    if (err.message.includes('FORBIDDEN') || err.message.includes('permission')) {
      return res.status(403).json({ error: 'Forbidden', message: err.message });
    }
    res.status(400).json({ error: 'BadRequest', message: err.message });
  }
});

// =========================================================================
// 12. Record Final Management Decision
// =========================================================================
experimentsRouter.post('/:id/decision', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  if (req.user.role !== 'SALES_MANAGER' && req.user.role !== 'ADMIN') {
    return res.status(403).json({
      error: 'Forbidden',
      message: 'Only SALES_MANAGER or ADMIN can record management decisions.',
    });
  }

  const { decision, rationale } = req.body;
  if (!decision || !rationale) {
    return res.status(400).json({
      error: 'BadRequest',
      message: 'Missing decision or rationale fields.',
    });
  }

  try {
    const experiment = await recordExperimentDecision(
      req.params.id,
      decision as ExperimentDecision,
      rationale,
      {
        id: req.user.id,
        name: req.user.name || 'Sales Manager',
        role: req.user.role,
      }
    );

    res.json({
      success: true,
      message: `Experiment decision recorded: ${decision}.`,
      experiment,
    });
  } catch (err: any) {
    if (err.message.includes('NOT_FOUND')) {
      return res.status(404).json({ error: 'NotFound', message: err.message });
    }
    res.status(400).json({ error: 'BadRequest', message: err.message });
  }
});

// =========================================================================
// 13. Calculate Results & Comparison
// =========================================================================
experimentsRouter.get('/:id/results', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  try {
    const experiment = await getExperimentById(req.params.id);
    if (!experiment) {
      return res.status(404).json({ error: 'NotFound', message: `Experiment ${req.params.id} not found.` });
    }

    if (
      req.user.role === 'SALES_REP' &&
      experiment.ownerId !== req.user.id &&
      (experiment.status === 'DRAFT' || experiment.status === 'PENDING_APPROVAL')
    ) {
      return res.status(403).json({ error: 'Forbidden', message: 'Access denied to unapproved experiment results.' });
    }

    const results = await calculateExperimentResults(req.params.id);
    res.json({
      success: true,
      results,
    });
  } catch (err: any) {
    if (err.message.includes('NOT_FOUND')) {
      return res.status(404).json({ error: 'NotFound', message: err.message });
    }
    res.status(500).json({ error: 'InternalServerError', message: err.message });
  }
});

// =========================================================================
// 14. Deterministic Subject Assignment
// =========================================================================
experimentsRouter.post('/:id/assignments', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
  }

  const { entityId, entityType } = req.body;
  if (!entityId || !entityType) {
    return res.status(400).json({
      error: 'BadRequest',
      message: 'entityId and entityType (LEAD | OPPORTUNITY | SALESPERSON) are required.',
    });
  }

  try {
    const experiment = await getExperimentById(req.params.id);
    if (!experiment) {
      return res.status(404).json({ error: 'NotFound', message: `Experiment ${req.params.id} not found.` });
    }

    const assignment = getOrCreateAssignment({
      experimentId: req.params.id,
      companyId: experiment.companyId || 'boona-fm-default',
      entityType,
      entityId,
    });

    res.json({
      success: true,
      assignment,
    });
  } catch (err: any) {
    res.status(400).json({ error: 'BadRequest', message: err.message });
  }
});
