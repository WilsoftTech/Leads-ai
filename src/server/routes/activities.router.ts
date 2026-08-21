import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../auth/authMiddleware';
import { getActivities, createActivity } from '../services/activityService';

export const activitiesRouter = Router();

// Require authentication for all activity routes
activitiesRouter.use(requireAuth);

/**
 * GET /api/activities
 */
activitiesRouter.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { leadId, companyId, userId, type, page, limit } = req.query;

    const result = await getActivities({
      leadId: leadId as string,
      companyId: companyId as string,
      userId: userId as string,
      type: type as string,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 30,
    });

    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message || 'Failed to fetch activities' });
  }
});

/**
 * POST /api/activities
 */
activitiesRouter.post('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { leadId, companyId, opportunityId, type, subject, description, outcome, performedBy, performedAt } =
      req.body;

    if (!subject || typeof subject !== 'string' || subject.trim().length < 2) {
      res.status(400).json({ error: 'BadRequest', message: 'Activity subject is required.' });
      return;
    }

    if (!type) {
      res.status(400).json({ error: 'BadRequest', message: 'Activity type is required.' });
      return;
    }

    const created = await createActivity(
      {
        leadId,
        companyId,
        opportunityId,
        type,
        subject,
        description: description || '',
        outcome,
        performedBy: performedBy || req.user?.name || 'Willis K.',
        performedAt,
      },
      req.user?.id
    );

    res.status(201).json(created);
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message });
  }
});
