import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../auth/authMiddleware';
import {
  getContacts,
  getContactById,
  createContact,
  updateContact,
  archiveContact,
  detectContactDuplicates,
} from '../services/contactService';

export const contactsRouter = Router();

// Require authentication for all contact routes
contactsRouter.use(requireAuth);

/**
 * GET /api/contacts
 */
contactsRouter.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { search, companyId, decisionRole, isArchived, page, limit, sortBy, sortOrder } = req.query;

    const result = await getContacts({
      search: search as string,
      companyId: companyId as string,
      decisionRole: decisionRole as string,
      isArchived: isArchived as string,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
      sortBy: sortBy as any,
      sortOrder: sortOrder as any,
    });

    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message || 'Failed to fetch contacts' });
  }
});

/**
 * GET /api/contacts/check-duplicate
 */
contactsRouter.get('/check-duplicate', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { phone, email, companyId, excludeId } = req.query;
    if (!phone && !email) {
      res.status(400).json({ error: 'BadRequest', message: 'Phone or email is required for contact duplicate check' });
      return;
    }

    const check = await detectContactDuplicates(
      (phone as string) || '',
      email as string,
      companyId as string,
      excludeId as string
    );
    res.json(check);
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message });
  }
});

/**
 * GET /api/contacts/:id
 */
contactsRouter.get('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const contact = await getContactById(req.params.id);
    if (!contact) {
      res.status(404).json({ error: 'NotFound', message: `Contact with ID ${req.params.id} not found.` });
      return;
    }
    res.json(contact);
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message });
  }
});

/**
 * POST /api/contacts
 */
contactsRouter.post('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { companyId, companyName, name, jobTitle, phone, whatsapp, email, decisionRole, preferredLanguage, notes } =
      req.body;

    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'BadRequest', message: 'Contact name is required (min 2 characters).' });
      return;
    }

    if (!phone || typeof phone !== 'string' || phone.trim().length < 6) {
      res.status(400).json({ error: 'BadRequest', message: 'Valid phone number is required.' });
      return;
    }

    const created = await createContact(
      {
        companyId,
        companyName,
        name,
        jobTitle,
        phone,
        whatsapp,
        email,
        decisionRole: decisionRole || 'DECISION_MAKER',
        preferredLanguage,
        notes,
      },
      req.user?.id
    );

    res.status(201).json(created);
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message });
  }
});

/**
 * PUT /api/contacts/:id or PATCH /api/contacts/:id
 */
const handleUpdateContact = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { companyId, name, jobTitle, phone, whatsapp, email, decisionRole, preferredLanguage, notes, isArchived } =
      req.body;

    const updated = await updateContact(
      req.params.id,
      {
        companyId,
        name,
        jobTitle,
        phone,
        whatsapp,
        email,
        decisionRole,
        preferredLanguage,
        notes,
        isArchived,
      },
      req.user?.id
    );

    if (!updated) {
      res.status(404).json({ error: 'NotFound', message: `Contact with ID ${req.params.id} not found.` });
      return;
    }

    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message });
  }
};

contactsRouter.put('/:id', handleUpdateContact);
contactsRouter.patch('/:id', handleUpdateContact);

/**
 * DELETE /api/contacts/:id or PATCH /api/contacts/:id/archive
 */
contactsRouter.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const success = await archiveContact(req.params.id, req.user?.id);
    if (!success) {
      res.status(404).json({ error: 'NotFound', message: `Contact with ID ${req.params.id} not found.` });
      return;
    }
    res.json({ success: true, message: 'Contact archived successfully.' });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message });
  }
});

contactsRouter.patch('/:id/archive', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const success = await archiveContact(req.params.id, req.user?.id);
    if (!success) {
      res.status(404).json({ error: 'NotFound', message: `Contact with ID ${req.params.id} not found.` });
      return;
    }
    res.json({ success: true, message: 'Contact archived successfully.' });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message });
  }
});
