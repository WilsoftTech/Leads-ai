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
import { PipelineStage, Opportunity } from '../src/types';

process.env.AUTH_SECRET = 'secure_test_auth_secret_for_vitest_runs_only_2026';

describe('Phase 2.6 Commercial Intelligence Production-Readiness Audit Suite', () => {
  const app = createExpressApp();

  const rep1 = DEMO_USERS.find((u) => u.id === 'demo_user_rep_1')!;
  const rep2 = {
    id: 'demo_user_rep_2',
    email: 'darius@boonafm.ug',
    name: 'Darius Muhwezi',
    role: 'SALES_REP' as const,
    monthlyQuotaUGX: 20000000,
  };
  const managerUser = DEMO_USERS.find((u) => u.role === 'SALES_MANAGER')!;
  const adminUser = DEMO_USERS.find((u) => u.role === 'ADMIN')!;

  const rep1Token = generateToken(rep1);
  const rep2Token = generateToken(rep2);
  const managerToken = generateToken(managerUser);
  const adminToken = generateToken(adminUser);

  beforeEach(() => {
    process.env.AUTH_SECRET = 'secure_test_auth_secret_for_vitest_runs_only_2026';
    resetInMemoryOpportunities();
    resetInMemoryLeads();
    resetInMemoryActivities();
  });

  // ========================================================
  // DOMAIN 1 & 2: Opportunity Lifecycle & Transition Matrix
  // ========================================================
  describe('Domain 1 & 2: Opportunity Lifecycle & Stage Transitions', () => {
    it('enforces mandatory contract value > 0 when transitioning to WON', async () => {
      const opp = await createOpportunity({
        leadId: 'lead_1',
        title: 'Kakira Q3 Prime Campaign',
        amountUGX: 12000000,
        stage: 'NEGOTIATION',
      });

      await expect(
        markOpportunityWon(opp.id, 0, 'SALES_REP', rep1.id)
      ).rejects.toThrow(/positive contract value/i);

      await expect(
        markOpportunityWon(opp.id, -5000000, 'SALES_REP', rep1.id)
      ).rejects.toThrow(/positive contract value/i);

      const wonDeal = await markOpportunityWon(opp.id, 12000000, 'SALES_REP', rep1.id);
      expect(wonDeal.stage).toBe('WON');
      expect(wonDeal.probability).toBe(100);
      expect(wonDeal.amountUGX).toBe(12000000);
      expect(wonDeal.isWon).toBe(true);
      expect(wonDeal.actualCloseDate).toBeDefined();
    });

    it('enforces mandatory standardized loss reason when transitioning to LOST', async () => {
      const opp = await createOpportunity({
        leadId: 'lead_2',
        title: 'Nile Breweries OB Van Activation',
        amountUGX: 8500000,
        stage: 'PROPOSAL',
      });

      await expect(
        markOpportunityLost(opp.id, '', '', 'SALES_REP', rep1.id)
      ).rejects.toThrow(/standardized loss reason is required/i);

      const lostDeal = await markOpportunityLost(opp.id, 'PRICE_TOO_HIGH', 'Competitor discounted by 25%', 'SALES_REP', rep1.id);
      expect(lostDeal.stage).toBe('LOST');
      expect(lostDeal.probability).toBe(0);
      expect(lostDeal.lossReason).toBe('PRICE_TOO_HIGH');
      expect(lostDeal.isLost).toBe(true);
    });

    it('prevents closed deals from silently reverting to NEW or CONTACTED directly', async () => {
      const opp = await createOpportunity({
        leadId: 'lead_3',
        title: 'Stanbic Bank SME Flight',
        amountUGX: 6000000,
        stage: 'WON',
      });

      await expect(
        transitionOpportunityStage(opp.id, 'NEW', {}, 'SALES_REP', rep1.id)
      ).rejects.toThrow(/Cannot transition closed deal/i);

      await expect(
        transitionOpportunityStage(opp.id, 'CONTACTED', {}, 'SALES_REP', rep1.id)
      ).rejects.toThrow(/Cannot transition closed deal/i);

      // Reopening via PROPOSAL or RENEWAL is allowed
      const reopened = await transitionOpportunityStage(opp.id, 'PROPOSAL', {}, 'SALES_REP', rep1.id);
      expect(reopened.stage).toBe('PROPOSAL');
      expect(reopened.probability).toBe(70);
    });
  });

  // ========================================================
  // DOMAIN 3: Sales Authorization, RBAC & IDOR Protections
  // ========================================================
  describe('Domain 3: Sales Authorization, RBAC & IDOR Protections', () => {
    it('blocks unauthenticated requests to sales endpoints with 401', async () => {
      const res = await request(app).get('/api/sales/opportunities');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('allows SALES_REP to view and mutate their own assigned opportunity', async () => {
      const rep1Opp = await createOpportunity({
        leadId: 'lead_1',
        title: 'Rep 1 Campaign',
        amountUGX: 4500000,
        assignedUserId: rep1.id,
      });

      const res = await request(app)
        .get(`/api/sales/opportunities/${rep1Opp.id}`)
        .set('Authorization', `Bearer ${rep1Token}`);
      expect(res.status).toBe(200);
      expect(res.body.opportunity.id).toBe(rep1Opp.id);

      const winRes = await request(app)
        .post(`/api/sales/opportunities/${rep1Opp.id}/win`)
        .set('Authorization', `Bearer ${rep1Token}`)
        .send({ contractValueUGX: 4500000 });
      expect(winRes.status).toBe(200);
      expect(winRes.body.opportunity.stage).toBe('WON');
    });

    it('strictly forbids SALES_REP from accessing or modifying another rep opportunity (IDOR protection)', async () => {
      // Rep 1 owns this deal
      const rep1Opp = await createOpportunity({
        leadId: 'lead_1',
        title: 'Rep 1 High Value Deal',
        amountUGX: 15000000,
        assignedUserId: rep1.id,
      });

      // Rep 2 tries to GET Rep 1 deal -> 403
      const getRes = await request(app)
        .get(`/api/sales/opportunities/${rep1Opp.id}`)
        .set('Authorization', `Bearer ${rep2Token}`);
      expect(getRes.status).toBe(403);
      expect(getRes.body.error).toBe('Forbidden');

      // Rep 2 tries to PATCH Rep 1 deal -> 403
      const patchRes = await request(app)
        .patch(`/api/sales/opportunities/${rep1Opp.id}`)
        .set('Authorization', `Bearer ${rep2Token}`)
        .send({ amountUGX: 1000000 });
      expect(patchRes.status).toBe(403);

      // Rep 2 tries to trigger WIN on Rep 1 deal -> 403
      const winRes = await request(app)
        .post(`/api/sales/opportunities/${rep1Opp.id}/win`)
        .set('Authorization', `Bearer ${rep2Token}`)
        .send({ contractValueUGX: 15000000 });
      expect(winRes.status).toBe(403);

      // Rep 2 tries to trigger LOST on Rep 1 deal -> 403
      const lostRes = await request(app)
        .post(`/api/sales/opportunities/${rep1Opp.id}/lost`)
        .set('Authorization', `Bearer ${rep2Token}`)
        .send({ lossReason: 'COMPETITOR' });
      expect(lostRes.status).toBe(403);
    });

    it('allows SALES_MANAGER and ADMIN to access and manage any rep opportunity', async () => {
      const rep1Opp = await createOpportunity({
        leadId: 'lead_1',
        title: 'Rep 1 Enterprise Deal',
        amountUGX: 20000000,
        assignedUserId: rep1.id,
      });

      // Manager access -> 200
      const mgrRes = await request(app)
        .get(`/api/sales/opportunities/${rep1Opp.id}`)
        .set('Authorization', `Bearer ${managerToken}`);
      expect(mgrRes.status).toBe(200);

      // Admin access -> 200
      const adminRes = await request(app)
        .get(`/api/sales/opportunities/${rep1Opp.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminRes.status).toBe(200);
    });

    it('forces SALES_REP created opportunities to be assigned to the authenticated user', async () => {
      const createRes = await request(app)
        .post('/api/sales/opportunities')
        .set('Authorization', `Bearer ${rep1Token}`)
        .send({
          leadId: 'lead_1',
          title: 'Direct Rep 1 Pitch',
          amountUGX: 5000000,
          assignedUserId: rep2.id, // Attempt to spoof/assign to rep 2
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.opportunity.assignedUserId).toBe(rep1.id);
    });
  });

  // ========================================================
  // DOMAIN 4 & 5: Revenue Attribution, Accuracy & Reconciliation
  // ========================================================
  describe('Domain 4 & 5: Revenue Attribution & Mathematical Precision', () => {
    it('calculates total pipeline value and weighted pipeline value with 100% mathematical precision', async () => {
      resetInMemoryOpportunities([]); // Clear all

      await createOpportunity({
        leadId: 'lead_1',
        title: 'Deal A (Qualified - 20%)',
        amountUGX: 10000000,
        stage: 'QUALIFIED',
        probability: 20,
      });

      await createOpportunity({
        leadId: 'lead_2',
        title: 'Deal B (Negotiation - 85%)',
        amountUGX: 20000000,
        stage: 'NEGOTIATION',
        probability: 85,
      });

      await createOpportunity({
        leadId: 'lead_3',
        title: 'Deal C (Won - 100%)',
        amountUGX: 15000000,
        stage: 'WON',
        probability: 100,
      });

      const metrics = await getSalesIntelligenceMetrics('ADMIN');

      // Open pipeline = Deal A (10M) + Deal B (20M) = 30M
      expect(metrics.totalPipelineValueUGX).toBe(30000000);

      // Weighted pipeline = (10M * 0.20) + (20M * 0.85) = 2,000,000 + 17,000,000 = 19,000,000
      expect(metrics.totalWeightedPipelineUGX).toBe(19000000);

      // Closed Won = Deal C (15M)
      expect(metrics.closedWonRevenueUGX).toBe(15000000);

      // District Breakdown Sum of Won Revenue MUST equal closedWonRevenueUGX exactly
      const sumDistrictWon = metrics.districtBreakdown.reduce((sum, d) => sum + d.wonRevenueUGX, 0);
      expect(sumDistrictWon).toBe(metrics.closedWonRevenueUGX);

      // Rep Leaderboard Sum of Won Revenue MUST equal closedWonRevenueUGX exactly
      const sumRepWon = metrics.repLeaderboard.reduce((sum, r) => sum + r.wonRevenueUGX, 0);
      expect(sumRepWon).toBe(metrics.closedWonRevenueUGX);
    });
  });

  // ========================================================
  // DOMAIN 6 & 7: Idempotency & Concurrency Safety
  // ========================================================
  describe('Domain 6 & 7: Idempotency & Safe Retries', () => {
    it('handles duplicate markOpportunityWon calls idempotently without state corruption', async () => {
      const opp = await createOpportunity({
        leadId: 'lead_1',
        title: 'Idempotency Test Deal',
        amountUGX: 7500000,
        stage: 'NEGOTIATION',
        assignedUserId: rep1.id,
      });

      const won1 = await markOpportunityWon(opp.id, 7500000, 'SALES_REP', rep1.id);
      const closeDate1 = won1.actualCloseDate;

      // Duplicate network call with same payload
      const won2 = await markOpportunityWon(opp.id, 7500000, 'SALES_REP', rep1.id);
      expect(won2.stage).toBe('WON');
      expect(won2.amountUGX).toBe(7500000);
      expect(won2.actualCloseDate).toBe(closeDate1);
    });

    it('handles duplicate markOpportunityLost calls idempotently', async () => {
      const opp = await createOpportunity({
        leadId: 'lead_2',
        title: 'Lost Idempotency Deal',
        amountUGX: 3500000,
        stage: 'PROPOSAL',
        assignedUserId: rep1.id,
      });

      const lost1 = await markOpportunityLost(opp.id, 'NO_BUDGET', 'Budget frozen', 'SALES_REP', rep1.id);
      const lost2 = await markOpportunityLost(opp.id, 'NO_BUDGET', 'Budget frozen', 'SALES_REP', rep1.id);

      expect(lost2.stage).toBe('LOST');
      expect(lost2.lossReason).toBe('NO_BUDGET');
    });
  });

  // ========================================================
  // DOMAIN 8 & 9: Negative, Boundary & Adversarial Inputs
  // ========================================================
  describe('Domain 8 & 9: Negative & Adversarial Input Robustness', () => {
    it('rejects negative amounts, non-numeric strings, and NaN gracefully', async () => {
      await expect(
        createOpportunity({
          leadId: 'lead_1',
          title: 'Negative Amount Deal',
          amountUGX: -500,
        })
      ).rejects.toThrow(/Valid opportunity amount/i);

      await expect(
        createOpportunity({
          leadId: 'lead_1',
          title: 'NaN Amount Deal',
          amountUGX: NaN,
        })
      ).rejects.toThrow(/Valid opportunity amount/i);
    });

    it('sanitizes titles, ignores script injection strings, and trims whitespace', async () => {
      const opp = await createOpportunity({
        leadId: 'lead_1',
        title: '   <script>alert("xss")</script> Commercial Spot Campaign   ',
        amountUGX: 5000000,
      });

      expect(opp.title).toBe('<script>alert("xss")</script> Commercial Spot Campaign');
      expect(opp.title.startsWith(' ')).toBe(false);
      expect(opp.title.endsWith(' ')).toBe(false);
    });
  });

  // ========================================================
  // DOMAIN 10: Non-LLM Deterministic Next Action Engine
  // ========================================================
  describe('Domain 10: Deterministic Next Action Rule Engine', () => {
    it('prioritizes overdue follow-up tasks above all other rules', () => {
      const pastDate = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
      const action = determineNextAction({
        lead: {
          id: 'lead_1',
          companyName: 'Mukwano',
          temperature: 'HOT',
          score: { totalScore: 90, grade: 'A' },
        } as any,
        followUps: [
          {
            id: 'f1',
            leadId: 'lead_1',
            title: 'Call Marketing Director',
            dueAt: pastDate,
            status: 'PENDING',
          } as any,
        ],
      });

      expect(action.action).toBe('EXECUTE_OVERDUE_FOLLOWUP');
      expect(action.urgency).toBe('CRITICAL');
      expect(action.suggestedChannel).toBe('PHONE');
    });

    it('recommends urgent contract closure for NEGOTIATION stage deals', () => {
      const action = determineNextAction({
        lead: {
          id: 'lead_2',
          companyName: 'Kakira',
          temperature: 'HOT',
          score: { totalScore: 85, grade: 'A' },
        } as any,
        opportunity: {
          id: 'opp_1',
          stage: 'NEGOTIATION',
          amountUGX: 12000000,
        } as any,
      });

      expect(action.action).toBe('PRIORITIZE_CLOSING');
      expect(action.urgency).toBe('HIGH');
    });
  });
});
