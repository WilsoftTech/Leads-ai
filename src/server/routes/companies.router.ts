import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../auth/authMiddleware';
import {
  getCompanies,
  getCompanyById,
  createCompany,
  updateCompany,
  archiveCompany,
  detectCompanyDuplicates,
} from '../services/companyService';
import { createContact } from '../services/contactService';

export const companiesRouter = Router();

// Require authentication for all company routes
companiesRouter.use(requireAuth);

/**
 * GET /api/companies
 * Query params: search, industry, district, region, isArchived, page, limit, sortBy, sortOrder
 */
companiesRouter.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { search, industry, district, region, isArchived, page, limit, sortBy, sortOrder } = req.query;

    const result = await getCompanies({
      search: search as string,
      industry: industry as string,
      district: district as string,
      region: region as string,
      isArchived: isArchived as string,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
      sortBy: sortBy as any,
      sortOrder: sortOrder as any,
    });

    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message || 'Failed to fetch companies' });
  }
});

/**
 * GET /api/companies/check-duplicate
 * Query params: name, website, excludeId
 */
companiesRouter.get('/check-duplicate', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { name, website, excludeId } = req.query;
    if (!name || typeof name !== 'string') {
      res.status(400).json({ error: 'BadRequest', message: 'Company name is required for duplicate check' });
      return;
    }

    const check = await detectCompanyDuplicates(name, website as string, excludeId as string);
    res.json(check);
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message });
  }
});

/**
 * GET /api/companies/:id
 */
companiesRouter.get('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const company = await getCompanyById(req.params.id);
    if (!company) {
      res.status(404).json({ error: 'NotFound', message: `Company with ID ${req.params.id} not found.` });
      return;
    }
    res.json(company);
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message });
  }
});

/**
 * POST /api/companies
 */
companiesRouter.post('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { name, industry, website, headquarters, district, region, annualBudgetEstUGX } = req.body;

    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'BadRequest', message: 'Company name is required (min 2 characters).' });
      return;
    }

    if (!industry || typeof industry !== 'string') {
      res.status(400).json({ error: 'BadRequest', message: 'Industry is required.' });
      return;
    }

    const created = await createCompany(
      {
        name,
        industry,
        website,
        headquarters,
        district,
        region,
        annualBudgetEstUGX: annualBudgetEstUGX ? Number(annualBudgetEstUGX) : null,
      },
      req.user?.id
    );

    res.status(201).json(created);
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message });
  }
});

/**
 * PUT /api/companies/:id or PATCH /api/companies/:id
 */
const handleUpdateCompany = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { name, industry, website, headquarters, district, region, annualBudgetEstUGX, isArchived } = req.body;

    const updated = await updateCompany(
      req.params.id,
      {
        name,
        industry,
        website,
        headquarters,
        district,
        region,
        annualBudgetEstUGX: annualBudgetEstUGX !== undefined ? Number(annualBudgetEstUGX) : undefined,
        isArchived,
      },
      req.user?.id
    );

    if (!updated) {
      res.status(404).json({ error: 'NotFound', message: `Company with ID ${req.params.id} not found.` });
      return;
    }

    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message });
  }
};

companiesRouter.put('/:id', handleUpdateCompany);
companiesRouter.patch('/:id', handleUpdateCompany);

/**
 * DELETE /api/companies/:id or PATCH /api/companies/:id/archive
 */
companiesRouter.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const success = await archiveCompany(req.params.id, req.user?.id);
    if (!success) {
      res.status(404).json({ error: 'NotFound', message: `Company with ID ${req.params.id} not found.` });
      return;
    }
    res.json({ success: true, message: 'Company archived successfully.' });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message });
  }
});

companiesRouter.patch('/:id/archive', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const success = await archiveCompany(req.params.id, req.user?.id);
    if (!success) {
      res.status(404).json({ error: 'NotFound', message: `Company with ID ${req.params.id} not found.` });
      return;
    }
    res.json({ success: true, message: 'Company archived successfully.' });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalServerError', message: error.message });
  }
});

/**
 * POST /api/companies/:id/contacts
 * Create a contact directly under this company
 */
companiesRouter.post('/:id/contacts', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const company = await getCompanyById(req.params.id);
    if (!company) {
      res.status(404).json({ error: 'NotFound', message: `Company with ID ${req.params.id} not found.` });
      return;
    }

    const { name, jobTitle, phone, email, whatsapp, decisionRole, preferredLanguage, notes } = req.body;

    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'BadRequest', message: 'Contact name is required.' });
      return;
    }

    if (!phone || typeof phone !== 'string' || phone.trim().length < 6) {
      res.status(400).json({ error: 'BadRequest', message: 'Valid phone number is required.' });
      return;
    }

    const created = await createContact(
      {
        companyId: company.id,
        companyName: company.name,
        name,
        jobTitle,
        phone,
        email,
        whatsapp,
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
