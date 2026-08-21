import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../src/server/app';
import { generateToken, DEMO_USERS } from '../src/server/auth/authService';
import {
  getOpportunities,
  getOpportunityById,
  createOpportunity,
  updateOpportunity,
  transitionOpportunityStage,
  markOpportunityWon,
  markOpportunityLost,
  getPipelineSummary,
  getSalesIntelligenceMetrics,
  resetInMemoryOpportunities,
} from '../src/server/services/opportunityService';
import {
  validateStageTransition,
  STAGE_PROBABILITIES,
  STANDARD_LOSS_REASONS,
  STANDARD_PRODUCT_SERVICES,
  determineNextAction,
} from '../src/utils/salesIntelligenceEngine';
import { resetInMemoryLeads } from '../src/server/services/leadService';
import { resetInMemoryActivities } from '../src/server/services/activityService';
import { PipelineStage } from '../src/types';

process.env.AUTH_SECRET = 'secure_test_auth_secret_for_vitest_runs_only_2026';

describe('Sales Intelligence & Commercial Opportunity Engine Tests', () => {
  const app = createExpressApp();
  const repUser = DEMO_USERS.find((u) => u.role === 'SALES_REP')!;
  const managerUser = DEMO_USERS.find((u) => u.role === 'SALES_MANAGER')!;
  const adminUser = DEMO_USERS.find((u) => u.role === 'ADMIN')!;

  const repToken = generateToken(repUser);
  const managerToken = generateToken(managerUser);
  const adminToken = generateToken(adminUser);

  beforeEach(() => {
    process.env.AUTH_SECRET = 'secure_test_auth_secret_for_vitest_runs_only_2026';
    resetInMemoryOpportunities();
    resetInMemoryLeads();
    resetInMemoryActivities();
  });

  // ========================================================
  // 1. Stage Transition Validation & Business Logic
  // ========================================================
  describe('Stage Transition Validation Rules (validateStageTransition)', () => {
    it('should permit valid linear progressions', () => {
      expect(validateStageTransition('NEW', 'QUALIFIED').isValid).toBe(true);
      expect(validateStageTransition('QUALIFIED', 'CONTACTED').isValid).toBe(true);
      expect(validateStageTransition('CONTACTED', 'ENGAGED').isValid).toBe(true);
      expect(validateStageTransition('ENGAGED', 'MEETING').isValid).toBe(true);
      expect(validateStageTransition('MEETING', 'PROPOSAL').isValid).toBe(true);
      expect(validateStageTransition('PROPOSAL', 'NEGOTIATION').isValid).toBe(true);
      expect(validateStageTransition('NEGOTIATION', 'WON').isValid).toBe(true);
      expect(validateStageTransition('WON', 'RENEWAL').isValid).toBe(true);
    });

    it('should permit transitioning to LOST from any active stage when loss reason is provided', () => {
      const activeStages: PipelineStage[] = ['NEW', 'QUALIFIED', 'CONTACTED', 'ENGAGED', 'MEETING', 'PROPOSAL', 'NEGOTIATION'];
      for (const stage of activeStages) {
        const check = validateStageTransition(stage, 'LOST', { lossReason: 'PRICE_TOO_HIGH' });
        expect(check.isValid).toBe(true);
      }
    });

    it('should disallow transitioning to LOST without a loss reason', () => {
      const check = validateStageTransition('NEGOTIATION', 'LOST', { lossReason: '' });
      expect(check.isValid).toBe(false);
      expect(check.error).toContain('loss reason is required');
    });

    it('should disallow transitioning to WON with non-positive amount', () => {
      const zeroCheck = validateStageTransition('NEGOTIATION', 'WON', { amountUGX: 0 });
      expect(zeroCheck.isValid).toBe(false);
      expect(zeroCheck.error).toContain('positive contract amount');

      const negCheck = validateStageTransition('NEGOTIATION', 'WON', { amountUGX: -1000 });
      expect(negCheck.isValid).toBe(false);
    });

    it('should allow reopening closed deals via PROPOSAL, NEGOTIATION, or RENEWAL', () => {
      const reopenToProposal = validateStageTransition('LOST', 'PROPOSAL');
      expect(reopenToProposal.isValid).toBe(true);

      const reopenToRenewal = validateStageTransition('WON', 'RENEWAL');
      expect(reopenToRenewal.isValid).toBe(true);
    });
  });

  // ========================================================
  // 2. Won & Lost Integrity Constraints
  // ========================================================
  describe('Won & Lost Stage Enforcements', () => {
    it('should strictly reject marking opportunity as WON if amount <= 0', async () => {
      const opps = await getOpportunities();
      const targetOpp = opps.opportunities.find((o) => o.stage === 'NEGOTIATION' || o.stage === 'PROPOSAL') || opps.opportunities[0];

      // Service call with 0 amount
      await expect(
        markOpportunityWon(targetOpp.id, 0, 'SALES_REP', repUser.id)
      ).rejects.toThrow(/positive contract value|UGX > 0/i);

      // Service call with negative amount
      await expect(
        markOpportunityWon(targetOpp.id, -500000, 'SALES_REP', repUser.id)
      ).rejects.toThrow(/positive contract value|UGX > 0/i);
    });

    it('should successfully mark deal WON with positive contract value and lock probability at 100%', async () => {
      const opps = await getOpportunities();
      const targetOpp = opps.opportunities[0];

      const won = await markOpportunityWon(targetOpp.id, 12000000, 'SALES_REP', repUser.id);
      expect(won.stage).toBe('WON');
      expect(won.isWon).toBe(true);
      expect(won.isLost).toBe(false);
      expect(won.probability).toBe(100);
      expect(won.amountUGX).toBe(12000000);
      expect(won.weightedValueUGX).toBe(12000000);
      expect(won.actualCloseDate).toBeDefined();
      expect(won.lossReason).toBeNull();
    });

    it('should strictly reject marking opportunity as LOST without a valid lossReason', async () => {
      const opps = await getOpportunities();
      const targetOpp = opps.opportunities[0];

      // Missing reason
      await expect(
        markOpportunityLost(targetOpp.id, '' as any, undefined, 'SALES_REP', repUser.id)
      ).rejects.toThrow(/standardized loss reason/i);

      // Whitespace reason
      await expect(
        markOpportunityLost(targetOpp.id, '   ' as any, undefined, 'SALES_REP', repUser.id)
      ).rejects.toThrow(/standardized loss reason/i);
    });

    it('should successfully mark deal LOST with valid reason and set probability to 0%', async () => {
      const opps = await getOpportunities();
      const targetOpp = opps.opportunities[0];

      const lost = await markOpportunityLost(
        targetOpp.id,
        'PRICE_TOO_HIGH',
        'Competitor offered 30% discount on roadshow',
        'SALES_REP',
        repUser.id
      );

      expect(lost.stage).toBe('LOST');
      expect(lost.isLost).toBe(true);
      expect(lost.isWon).toBe(false);
      expect(lost.probability).toBe(0);
      expect(lost.weightedValueUGX).toBe(0);
      expect(lost.lossReason).toBe('PRICE_TOO_HIGH');
      expect(lost.lossNotes).toContain('Competitor offered');
    });
  });

  // ========================================================
  // 3. Opportunity CRUD & Dynamic Updates
  // ========================================================
  describe('Opportunity Management Operations', () => {
    it('should create a new commercial opportunity with deterministic defaults', async () => {
      const created = await createOpportunity({
        leadId: 'lead_test_001',
        companyName: 'Ankole Tea Estates Ltd',
        title: 'Q4 Harvest Season Sponsorship',
        productService: 'PROGRAM_SPONSORSHIP',
        amountUGX: 18000000,
        stage: 'QUALIFIED',
        district: 'Bushenyi',
        assignedUserId: repUser.id,
        assignedSalesperson: repUser.name,
      }, repUser.id);

      expect(created.id).toBeDefined();
      expect(created.amountUGX).toBe(18000000);
      expect(created.stage).toBe('QUALIFIED');
      expect(created.probability).toBe(STAGE_PROBABILITIES['QUALIFIED']); // 20%
      expect(created.weightedValueUGX).toBe(Math.round(18000000 * 0.20));
      expect(created.district).toBe('Bushenyi');
    });

    it('should update opportunity details and recalculate weighted value on amount change', async () => {
      const opps = await getOpportunities();
      const opp = opps.opportunities[0];

      const updated = await updateOpportunity(opp.id, {
        amountUGX: 25000000,
        probability: 60,
      });

      expect(updated).not.toBeNull();
      expect(updated!.amountUGX).toBe(25000000);
      expect(updated!.probability).toBe(60);
      expect(updated!.weightedValueUGX).toBe(Math.round(25000000 * 0.60));
    });
  });

  // ========================================================
  // 4. Revenue Attribution & Sales Intelligence Mathematics
  // ========================================================
  describe('Sales Intelligence Revenue Mathematics', () => {
    it('should calculate revenue KPIs with strict separation between closed-won and weighted pipeline', async () => {
      const metrics = await getSalesIntelligenceMetrics('ADMIN', adminUser.id);

      expect(metrics).toBeDefined();
      expect(metrics.closedWonRevenueUGX).toBeGreaterThanOrEqual(0);
      expect(metrics.totalWeightedPipelineUGX).toBeGreaterThanOrEqual(0);
      expect(metrics.totalPipelineValueUGX).toBeGreaterThanOrEqual(metrics.totalWeightedPipelineUGX);

      // Quota attainment should be derived from closed-won revenue
      expect(metrics.monthlyRevenueTargetUGX).toBeGreaterThan(0);
      const expectedAttainment = Math.round((metrics.closedWonRevenueUGX / metrics.monthlyRevenueTargetUGX) * 100);
      expect(metrics.monthlyTargetAttainmentPercent).toBe(expectedAttainment);

      // Win rate should exclude open deals
      const totalClosed = metrics.wonOpportunitiesCount + metrics.lostOpportunitiesCount;
      const expectedWinRate = totalClosed > 0 ? Math.round((metrics.wonOpportunitiesCount / totalClosed) * 100) : 0;
      expect(metrics.winRatePercent).toBe(expectedWinRate);

      // Average deal size should be computed strictly over closed-won deals
      if (metrics.wonOpportunitiesCount > 0) {
        const expectedAvg = Math.round(metrics.closedWonRevenueUGX / metrics.wonOpportunitiesCount);
        expect(metrics.averageDealSizeUGX).toBe(expectedAvg);
      }
    });

    it('should calculate territory and sales rep breakdowns accurately', async () => {
      const metrics = await getSalesIntelligenceMetrics('SALES_MANAGER', managerUser.id);

      // Territory checks
      expect(metrics.districtBreakdown.length).toBeGreaterThan(0);
      for (const dist of metrics.districtBreakdown) {
        expect(dist.district).toBeDefined();
        expect(dist.wonRevenueUGX).toBeGreaterThanOrEqual(0);
        expect(dist.openPipelineUGX).toBeGreaterThanOrEqual(0);
        expect(dist.opportunityCount).toBeGreaterThanOrEqual(0);
      }

      // Rep leaderboard checks
      expect(metrics.repLeaderboard.length).toBeGreaterThan(0);
      for (const rep of metrics.repLeaderboard) {
        expect(rep.userId).toBeDefined();
        expect(rep.repName).toBeDefined();
        expect(rep.monthlyQuotaUGX).toBeGreaterThan(0);
        expect(rep.quotaAttainmentPercent).toBe(Math.round((rep.wonRevenueUGX / rep.monthlyQuotaUGX) * 100));
      }
    });

    it('should aggregate pipeline summary by Kanban stage columns', async () => {
      const summary = await getPipelineSummary('ADMIN', adminUser.id);
      expect(summary).toBeDefined();
      expect(summary['QUALIFIED']).toBeDefined();
      expect(summary['PROPOSAL']).toBeDefined();
      expect(summary['WON']).toBeDefined();

      const wonSummary = summary['WON'];
      expect(wonSummary.count).toBe(wonSummary.opportunities.length);
      const wonTotal = wonSummary.opportunities.reduce((s, o) => s + o.amountUGX, 0);
      expect(wonSummary.totalValueUGX).toBe(wonTotal);
    });
  });

  // ========================================================
  // 5. HTTP API Integration Tests (sales.router.ts)
  // ========================================================
  describe('Sales Router HTTP Endpoints', () => {
    it('GET /api/sales/opportunities — should list opportunities with authentication', async () => {
      const res = await request(app)
        .get('/api/sales/opportunities')
        .set('Authorization', `Bearer ${repToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.opportunities)).toBe(true);
      expect(res.body.total).toBeGreaterThan(0);
    });

    it('POST /api/sales/opportunities — should create opportunity via HTTP', async () => {
      const res = await request(app)
        .post('/api/sales/opportunities')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({
          leadId: 'lead_http_001',
          companyName: 'Sheema Dairy Cooperative Union',
          title: 'Morning Breakfast Show Spot Package',
          productService: 'SPOT_CAMPAIGN',
          amountUGX: 7500000,
          district: 'Sheema',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.opportunity.amountUGX).toBe(7500000);
      expect(res.body.opportunity.district).toBe('Sheema');
    });

    it('POST /api/sales/opportunities/:id/stage — should enforce valid transition via HTTP', async () => {
      const opps = await getOpportunities();
      const opp = opps.opportunities.find((o) => o.stage === 'NEW') || opps.opportunities[0];

      const res = await request(app)
        .post(`/api/sales/opportunities/${opp.id}/stage`)
        .set('Authorization', `Bearer ${repToken}`)
        .send({
          targetStage: 'QUALIFIED',
          notes: 'Client expressed interest in Q3 rate card.',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.opportunity.stage).toBe('QUALIFIED');
    });

    it('POST /api/sales/opportunities/:id/win — should reject zero amount via HTTP 400', async () => {
      const opps = await getOpportunities();
      const opp = opps.opportunities[0];

      const res = await request(app)
        .post(`/api/sales/opportunities/${opp.id}/win`)
        .set('Authorization', `Bearer ${repToken}`)
        .send({
          contractValueUGX: 0,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/positive contract value|UGX > 0/i);
    });

    it('POST /api/sales/opportunities/:id/lost — should reject missing lossReason via HTTP 400', async () => {
      const opps = await getOpportunities();
      const opp = opps.opportunities[0];

      const res = await request(app)
        .post(`/api/sales/opportunities/${opp.id}/lost`)
        .set('Authorization', `Bearer ${repToken}`)
        .send({
          lossReason: '',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/lossReason is required/i);
    });

    it('GET /api/sales/metrics — should return sales intelligence analytics via HTTP', async () => {
      const res = await request(app)
        .get('/api/sales/metrics')
        .set('Authorization', `Bearer ${managerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.metrics.closedWonRevenueUGX).toBeDefined();
      expect(res.body.metrics.districtBreakdown).toBeDefined();
      expect(res.body.metrics.repLeaderboard).toBeDefined();
    });

    it('GET /api/sales/loss-reasons & /api/sales/products — should return metadata lists', async () => {
      const lossRes = await request(app)
        .get('/api/sales/loss-reasons')
        .set('Authorization', `Bearer ${repToken}`);
      expect(lossRes.status).toBe(200);
      expect(Array.isArray(lossRes.body.lossReasons)).toBe(true);
      expect(lossRes.body.lossReasons.length).toBe(STANDARD_LOSS_REASONS.length);

      const prodRes = await request(app)
        .get('/api/sales/products')
        .set('Authorization', `Bearer ${repToken}`);
      expect(prodRes.status).toBe(200);
      expect(Array.isArray(prodRes.body.products)).toBe(true);
      expect(prodRes.body.products.length).toBe(STANDARD_PRODUCT_SERVICES.length);
    });
  });
});
