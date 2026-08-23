import { Router, Response } from 'express';
import { requireAuth, requireRole, AuthenticatedRequest } from '../auth/authMiddleware';
import {
  calculatePortfolioEconomics,
  getCustomerEconomicProfiles,
  generateAIStrategicAccountBrief,
} from '../services/customerEconomicsService';

export const economicsRouter = Router();

// =========================================================
// 1. Executive Portfolio Economics Overview
// GET /api/economics/portfolio
// =========================================================
economicsRouter.get('/portfolio', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const report = await calculatePortfolioEconomics(companyId, user.id, user.role);
    res.json({ success: true, data: report });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 2. Customer Economic Profiles List
// GET /api/economics/customers
// =========================================================
economicsRouter.get('/customers', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    let profiles = await getCustomerEconomicProfiles(companyId, user.id, user.role);

    // Query Filters
    const { search, tier, segment, strategicOnly, district } = req.query;

    if (search && typeof search === 'string') {
      const q = search.toLowerCase();
      profiles = profiles.filter(
        (p) =>
          p.companyName.toLowerCase().includes(q) ||
          p.district.toLowerCase().includes(q) ||
          p.assignedSalesperson.toLowerCase().includes(q)
      );
    }

    if (tier && typeof tier === 'string') {
      profiles = profiles.filter((p) => p.economicValueTier === tier);
    }

    if (segment && typeof segment === 'string') {
      profiles = profiles.filter((p) => p.portfolioSegment === segment);
    }

    if (strategicOnly === 'true') {
      profiles = profiles.filter((p) => p.strategicAccountData.isStrategic);
    }

    if (district && typeof district === 'string') {
      profiles = profiles.filter((p) => p.district === district);
    }

    res.json({ success: true, data: profiles });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 3. Single Customer Economic Profile Detail
// GET /api/economics/customers/:id
// =========================================================
economicsRouter.get('/customers/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const { id } = req.params;

    // Retrieve all company profiles to verify existence and check assignment
    const allCompanyProfiles = await getCustomerEconomicProfiles(companyId, undefined, 'ADMIN');
    const profile = allCompanyProfiles.find((p) => p.customerId === id || p.companyId === id);

    if (!profile) {
      return res.status(404).json({ error: 'NotFound', message: `Customer ${id} not found in economic portfolio.` });
    }

    // Role check for Sales Rep: if not assigned to this sales rep, return 403 Forbidden
    if (user.role === 'SALES_REP' && profile.assignedUserId && profile.assignedUserId !== user.id) {
      return res.status(403).json({ error: 'Forbidden', message: 'Access to unassigned customer is forbidden.' });
    }

    res.json({ success: true, data: profile });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 4. Strategic Accounts List
// GET /api/economics/strategic-accounts
// =========================================================
economicsRouter.get('/strategic-accounts', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const profiles = await getCustomerEconomicProfiles(companyId, user.id, user.role);
    const strategicAccounts = profiles.filter((p) => p.strategicAccountData.isStrategic);
    res.json({ success: true, data: strategicAccounts });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 5. Portfolio Concentration Metrics
// GET /api/economics/concentration
// =========================================================
economicsRouter.get('/concentration', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const report = await calculatePortfolioEconomics(companyId, user.id, user.role);
    res.json({ success: true, data: report.concentration });
  } catch (error: any) {
    res.status(500).json({ error: 'InternalError', message: error.message });
  }
});

// =========================================================
// 6. AI Strategic Account Advisor Brief
// GET /api/economics/ai-brief/:customerId
// =========================================================
economicsRouter.get('/ai-brief/:customerId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const companyId = user.companyId || 'comp_boona_fm_default';
    const { customerId } = req.params;

    const brief = await generateAIStrategicAccountBrief({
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
