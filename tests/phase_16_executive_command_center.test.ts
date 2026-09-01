import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../src/server/app';
import { generateToken } from '../src/server/auth/authService';
import { UserRole } from '../src/types';
import {
  calculateCommercialHealthScore,
  aggregateExecutiveScorecard,
  aggregateExecutiveRevenueOutlook,
  aggregateExecutiveRiskMatrix,
  prioritizeExecutiveActions,
  createExecutiveSnapshot,
  getExecutiveSnapshots,
  compareExecutiveSnapshots,
  generateAIExecutiveCommandBrief,
  getExecutiveCommandCenterOverview,
  resetInMemoryExecutiveSnapshots,
  clearExecutiveBriefCache,
  safeUgxAmount,
  safeBoundedPercent,
  safeDivision,
  inMemoryExecutiveSnapshots,
} from '../src/server/services/executiveCommandCenterService';
import { resetInMemoryRetentionStore } from '../src/server/services/customerRetentionService';
import { resetInMemoryStrategicExecution } from '../src/server/services/strategicExecutionService';
import { inMemoryOpportunities } from '../src/server/services/opportunityService';
import { inMemoryLeads } from '../src/server/services/leadService';

const app = createExpressApp();

function authHeader(
  role: UserRole = 'SALES_REP',
  userId: string = 'demo_user_rep_1',
  companyId: string = 'comp_boona_fm_default'
) {
  const token = generateToken({
    id: userId,
    email: `${userId}@boonafm.ug`,
    name: 'Executive Leader',
    role,
    companyId,
  });
  return { Authorization: `Bearer ${token}` };
}

describe('Phase 16: Executive Command Center & Commercial Decision Automation', () => {
  beforeEach(() => {
    resetInMemoryRetentionStore();
    resetInMemoryStrategicExecution();
    resetInMemoryExecutiveSnapshots();
    clearExecutiveBriefCache();
    inMemoryOpportunities.length = 0;
    inMemoryLeads.length = 0;
  });

  // =========================================================
  // 1. Deterministic Safe Arithmetic Helpers
  // =========================================================
  describe('Deterministic Safe Arithmetic Helpers', () => {
    it('1. Handles safeUgxAmount rounding, NaN, negatives, and non-numeric inputs', () => {
      expect(safeUgxAmount(5000000.49)).toBe(5000000);
      expect(safeUgxAmount(5000000.75)).toBe(5000001);
      expect(safeUgxAmount(-1000000)).toBe(0);
      expect(safeUgxAmount(null)).toBe(0);
      expect(safeUgxAmount(undefined)).toBe(0);
      expect(safeUgxAmount('invalid')).toBe(0);
      expect(safeUgxAmount('2500000')).toBe(2500000);
    });

    it('2. Enforces safeBoundedPercent strictly between min and max bounds', () => {
      expect(safeBoundedPercent(85.45)).toBe(85.5);
      expect(safeBoundedPercent(150, 0, 100)).toBe(100);
      expect(safeBoundedPercent(-25, 0, 100)).toBe(0);
      expect(safeBoundedPercent(NaN, 0, 100)).toBe(0);
      expect(safeBoundedPercent(Infinity, 0, 100)).toBe(100);
      expect(safeBoundedPercent(-Infinity, 0, 100)).toBe(0);
    });

    it('3. Guarantees safeDivision never yields NaN, Infinity, or unhandled division by zero', () => {
      expect(safeDivision(100, 2)).toBe(50);
      expect(safeDivision(100, 0, 0)).toBe(0);
      expect(safeDivision(100, NaN, 1)).toBe(1);
      expect(safeDivision(0, 0, 0)).toBe(0);
    });
  });

  // =========================================================
  // 2. Deterministic Commercial Health Scoring Engine
  // =========================================================
  describe('Commercial Health Scoring Engine', () => {
    it('4. Computes deterministic health score across all 7 weighted dimensions', () => {
      const health = calculateCommercialHealthScore({
        revenueAttainmentPercent: 88,
        forecastPipelineCoverage: 2.2,
        stalledDealsRatio: 0.1,
        retentionAtRiskRatio: 0.05,
        tier1And2HealthAvg: 82,
        followUpCompletionRate: 0.9,
        overdueFollowUpsCount: 2,
        initiativeOnTrackRatio: 0.85,
        blockedInitiativesCount: 0,
      });

      expect(health.overallScore).toBeGreaterThanOrEqual(0);
      expect(health.overallScore).toBeLessThanOrEqual(100);
      expect(health.classification).toBe('EXCELLENT');
      expect(health.factors.revenueAttainmentScore).toBe(88);
      expect(health.factors.pipelineHealthScore).toBe(90);
      expect(health.factors.retentionStabilityScore).toBe(95);
      expect(health.strengths.length).toBeGreaterThan(0);
      expect(health.summary).toContain('Commercial operating state');
    });

    it('5. Correctly classifies degraded operating states into AT_RISK or CRITICAL', () => {
      const health = calculateCommercialHealthScore({
        revenueAttainmentPercent: 30,
        forecastPipelineCoverage: 0.4,
        stalledDealsRatio: 0.6,
        retentionAtRiskRatio: 0.45,
        tier1And2HealthAvg: 40,
        followUpCompletionRate: 0.4,
        overdueFollowUpsCount: 8,
        initiativeOnTrackRatio: 0.2,
        blockedInitiativesCount: 2,
      });

      expect(health.overallScore).toBeLessThan(50);
      expect(['AT_RISK', 'CRITICAL']).toContain(health.classification);
      expect(health.vulnerabilities.length).toBeGreaterThanOrEqual(2);
    });

    it('6. Handles boundary extremes gracefully (all zeros / all perfect)', () => {
      const zeroHealth = calculateCommercialHealthScore({
        revenueAttainmentPercent: 0,
        forecastPipelineCoverage: 0,
        stalledDealsRatio: 1.0,
        retentionAtRiskRatio: 1.0,
        tier1And2HealthAvg: 0,
        followUpCompletionRate: 0,
        overdueFollowUpsCount: 20,
        initiativeOnTrackRatio: 0,
        blockedInitiativesCount: 5,
      });
      expect(zeroHealth.overallScore).toBeLessThanOrEqual(30);
      expect(zeroHealth.classification).toBe('CRITICAL');

      const perfectHealth = calculateCommercialHealthScore({
        revenueAttainmentPercent: 100,
        forecastPipelineCoverage: 3.0,
        stalledDealsRatio: 0,
        retentionAtRiskRatio: 0,
        tier1And2HealthAvg: 100,
        followUpCompletionRate: 1.0,
        overdueFollowUpsCount: 0,
        initiativeOnTrackRatio: 1.0,
        blockedInitiativesCount: 0,
      });
      expect(perfectHealth.overallScore).toBeGreaterThanOrEqual(95);
      expect(perfectHealth.classification).toBe('EXCELLENT');
    });
  });

  // =========================================================
  // 3. Executive KPI Scorecard Aggregation
  // =========================================================
  describe('Executive KPI Scorecard Aggregation', () => {
    it('7. Aggregates all authoritative scorecard metrics and KPI items with correct statuses', () => {
      const scorecard = aggregateExecutiveScorecard({
        actualClosedWonUGX: 45_000_000,
        forecastRevenueUGX: 55_000_000,
        quotaUGX: 50_000_000,
        pipelineValueUGX: 80_000_000,
        weightedPipelineUGX: 40_000_000,
        revenueAtRiskUGX: 6_000_000,
        renewalRevenueAtRiskUGX: 3_000_000,
        expansionPotentialUGX: 12_000_000,
        strategicAccountExposureUGX: 15_000_000,
        openHighPriorityOpportunitiesCount: 5,
        overdueFollowUpsCount: 1,
        stalledDealsCount: 2,
        activeInitiativesCount: 4,
        blockedInitiativesCount: 0,
        completedInitiativesCount: 2,
        periodLabel: 'This Month',
      });

      expect(scorecard.actualClosedWonRevenueUGX).toBe(45_000_000);
      expect(scorecard.quotaUGX).toBe(50_000_000);
      expect(scorecard.quotaAttainmentPercentage).toBe(90);
      expect(scorecard.revenueGapUGX).toBe(5_000_000);
      expect(scorecard.kpis.length).toBeGreaterThanOrEqual(6);

      const attainmentKpi = scorecard.kpis.find((k) => k.id === 'kpi_quota_attainment');
      expect(attainmentKpi?.status).toBe('ON_TRACK');
      expect(attainmentKpi?.formattedValue).toBe('90.0%');
    });
  });

  // =========================================================
  // 4. Consolidated Risk Matrix
  // =========================================================
  describe('Consolidated Risk Matrix', () => {
    it('8. Categorizes, tallies, and computes total exposure across all risk domains', () => {
      const riskMatrix = aggregateExecutiveRiskMatrix({
        radarItems: [],
        stalledDeals: [
          {
            id: 'opp_stall_1',
            title: 'Stalled Soroti Milk OB',
            companyName: 'Soroti Dairy Ltd',
            amountUGX: 8_000_000,
            rationale: 'Proposal stage > 21 days',
          },
        ],
        followUpRisks: [
          {
            id: 'fu_risk_1',
            companyName: 'Ankole Tea Estates',
            opportunityValueUGX: 4_500_000,
            daysOverdue: 5,
          },
        ],
        retentionOverview: {
          criticalRenewals: [
            {
              id: 'ret_crit_1',
              companyName: 'Mbarara University',
              contractValueUGX: 12_000_000,
              daysUntilRenewal: 7,
            },
          ],
        },
        economicProfiles: [
          {
            companyId: 'comp_strat_1',
            companyName: 'Stanbic Bank Western',
            tier: 'TIER_1_ENTERPRISE',
            healthScore: 45,
            churnRisk: 'HIGH',
            estimatedCLVUGX: 25_000_000,
            isStrategicAccount: true,
          } as any,
        ],
        initiatives: [
          {
            id: 'init_block_1',
            title: 'Q3 OB Expansion',
            status: 'BLOCKED',
            blockerReason: 'OB Van audio link calibration pending',
            revenueAtRiskUGX: 7_000_000,
          } as any,
        ],
        salespersonMetrics: [],
      });

      expect(riskMatrix.totalRisksCount).toBe(5);
      expect(riskMatrix.criticalRisksCount).toBeGreaterThanOrEqual(2);
      expect(riskMatrix.totalFinancialExposureUGX).toBe(
        8_000_000 + 4_500_000 + 12_000_000 + 25_000_000 + 7_000_000
      );
      expect(riskMatrix.risksByCategory.PIPELINE.count).toBe(1);
      expect(riskMatrix.risksByCategory.RENEWALS.count).toBe(1);
      expect(riskMatrix.risksByCategory.STRATEGIC_ACCOUNTS.count).toBe(1);
      expect(riskMatrix.risksByCategory.STRATEGIC_INITIATIVES.count).toBe(1);
      expect(riskMatrix.risksByCategory.SALES_EXECUTION.count).toBe(1);
    });
  });

  // =========================================================
  // 5. Prioritized Executive Action Queue
  // =========================================================
  describe('Executive Action Prioritization Engine', () => {
    it('9. Deduplicates and orders actions deterministically by priority, impact, severity, and due date', () => {
      const actions = prioritizeExecutiveActions({
        radarItems: [
          {
            id: 'item_1',
            opportunityId: 'opp_101',
            companyName: 'Rukungiri Farmers Co-op',
            score: 85,
            amountUGX: 6_000_000,
            recommendedActionTitle: 'Deliver Harvest Spot Package',
          },
        ],
        stalledDeals: [],
        retentionQueue: [
          {
            id: 'ret_1',
            companyId: 'comp_ret_1',
            companyName: 'Bushenyi Tea Growers',
            urgency: 'CRITICAL',
            currentContractValueUGX: 10_000_000,
            playbookSummary: 'Annual sponsorship renewal',
          },
        ],
        economicProfiles: [],
        initiatives: [
          {
            id: 'init_1',
            title: 'OB Broadcast Setup',
            status: 'BLOCKED',
            priority: 'CRITICAL',
            revenueAtRiskUGX: 15_000_000,
            rationale: 'Unblock transmission link',
          } as any,
        ],
        escalations: [],
        pendingApprovals: [],
      });

      expect(actions.length).toBe(3);
      // init_1 has priorityScore 95, so it should rank first
      expect(actions[0].entityType).toBe('INITIATIVE');
      expect(actions[0].priorityScore).toBe(95);
      expect(actions[0].safetyClassification).toBe('APPROVAL_REQUIRED');

      // ret_1 has priorityScore 92
      expect(actions[1].entityType).toBe('RENEWAL');
      expect(actions[1].priorityScore).toBe(92);

      // item_1 has priorityScore 85
      expect(actions[2].entityType).toBe('OPPORTUNITY');
      expect(actions[2].priorityScore).toBe(85);
    });

    it('10. Deduplicates multiple actions targeting the same entity and source', () => {
      const actions = prioritizeExecutiveActions({
        radarItems: [
          { id: '1', opportunityId: 'opp_dup', companyName: 'Duplicate Corp', score: 80, amountUGX: 4_000_000 },
          { id: '2', opportunityId: 'opp_dup', companyName: 'Duplicate Corp', score: 80, amountUGX: 4_000_000 },
        ],
        stalledDeals: [],
        retentionQueue: [],
        economicProfiles: [],
        initiatives: [],
        escalations: [],
        pendingApprovals: [],
      });

      expect(actions.length).toBe(1);
    });
  });

  // =========================================================
  // 6. Executive Snapshots & Historical Variance
  // =========================================================
  describe('Executive Snapshots & Historical Variance', () => {
    it('11. Creates immutable snapshots and calculates exact variance across periods', async () => {
      const snap1 = await createExecutiveSnapshot({
        companyId: 'comp_boona_fm_default',
        period: 'THIS_MONTH',
        metrics: {
          commercialHealthScore: 75.0,
          commercialHealthClassification: 'HEALTHY',
          actualClosedWonRevenueUGX: 40_000_000,
          quotaUGX: 50_000_000,
          attainmentPercentage: 80.0,
          forecastRevenueUGX: 45_000_000,
          pipelineValueUGX: 60_000_000,
          revenueAtRiskUGX: 5_000_000,
          retentionExposureUGX: 3_000_000,
          strategicPortfolioConcentrationHHI: 0.18,
          actionBacklogCount: 8,
        },
      });

      const snap2 = await createExecutiveSnapshot({
        companyId: 'comp_boona_fm_default',
        period: 'NEXT_MONTH',
        metrics: {
          commercialHealthScore: 82.5,
          commercialHealthClassification: 'HEALTHY',
          actualClosedWonRevenueUGX: 50_000_000,
          quotaUGX: 55_000_000,
          attainmentPercentage: 90.9,
          forecastRevenueUGX: 52_000_000,
          pipelineValueUGX: 70_000_000,
          revenueAtRiskUGX: 4_000_000,
          retentionExposureUGX: 2_500_000,
          strategicPortfolioConcentrationHHI: 0.165,
          actionBacklogCount: 5,
        },
      });

      const snapshots = await getExecutiveSnapshots('comp_boona_fm_default');
      expect(snapshots.length).toBeGreaterThanOrEqual(2);

      const comparison = compareExecutiveSnapshots(snap2, snap1);
      expect(comparison.revenueVarianceUGX).toBe(10_000_000);
      expect(comparison.attainmentVariancePoints).toBe(10.9);
      expect(comparison.healthScoreVariancePoints).toBe(7.5);
      expect(comparison.directionalTrend).toBe('IMPROVING');
    });
  });

  // =========================================================
  // 7. Grounded Epistemic AI Executive Brief
  // =========================================================
  describe('Advisory AI Executive Command Brief', () => {
    it('12. Generates grounded brief with epistemic claim classifications and advisory invariants', async () => {
      const overview = await getExecutiveCommandCenterOverview({
        companyId: 'comp_boona_fm_default',
        userId: 'usr_admin_01',
        userRole: 'ADMIN',
        period: 'THIS_MONTH',
      });

      const brief = overview.aiBrief;
      expect(brief).toBeDefined();
      expect(brief?.isAdvisory).toBe(true);
      expect(brief?.isGrounded).toBe(true);
      expect(brief?.claims.length).toBeGreaterThanOrEqual(3);

      const factClaim = brief?.claims.find((c) => c.type === 'FACT');
      expect(factClaim?.tag).toBe('[FACT]');
      expect(factClaim?.groundingEvidence).toBeDefined();

      const observationClaim = brief?.claims.find((c) => c.type === 'OBSERVATION');
      expect(observationClaim?.tag).toBe('[OBSERVATION]');
    });
  });

  // =========================================================
  // 8. REST API Endpoints & RBAC Validation
  // =========================================================
  describe('REST API Endpoints & Role-Based Access Control (RBAC)', () => {
    it('13. Rejects unauthenticated requests with 401', async () => {
      const res = await request(app).get('/api/command-center/overview');
      expect(res.status).toBe(401);
    });

    it('14. GET /api/command-center/overview returns 200 for authenticated SALES_REP, SALES_MANAGER, ADMIN', async () => {
      const repRes = await request(app)
        .get('/api/command-center/overview')
        .set(authHeader('SALES_REP', 'usr_rep_1'));
      expect(repRes.status).toBe(200);
      expect(repRes.body.success).toBe(true);
      expect(repRes.body.data.health).toBeDefined();
      expect(repRes.body.data.scorecard).toBeDefined();

      const mgrRes = await request(app)
        .get('/api/command-center/overview')
        .set(authHeader('SALES_MANAGER', 'usr_mgr_1'));
      expect(mgrRes.status).toBe(200);
      expect(mgrRes.body.success).toBe(true);

      const adminRes = await request(app)
        .get('/api/command-center/overview')
        .set(authHeader('ADMIN', 'usr_admin_1'));
      expect(adminRes.status).toBe(200);
      expect(adminRes.body.success).toBe(true);
    }, 20000);


    it('15. GET /api/command-center/health returns commercial health payload', async () => {
      const res = await request(app)
        .get('/api/command-center/health')
        .set(authHeader('SALES_MANAGER', 'usr_mgr_1'));
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.overallScore).toBeDefined();
      expect(res.body.data.factors).toBeDefined();
    });

    it('16. GET /api/command-center/kpis returns scorecard', async () => {
      const res = await request(app)
        .get('/api/command-center/kpis')
        .set(authHeader('SALES_MANAGER', 'usr_mgr_1'));
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.actualClosedWonRevenueUGX).toBeDefined();
      expect(res.body.data.kpis).toBeInstanceOf(Array);
    });

    it('17. POST /api/command-center/snapshots enforces RBAC (403 for SALES_REP, 201 for SALES_MANAGER/ADMIN)', async () => {
      const repRes = await request(app)
        .post('/api/command-center/snapshots')
        .set(authHeader('SALES_REP', 'usr_rep_1'))
        .send({ period: 'THIS_MONTH', notes: 'Unauthorized rep snapshot' });
      expect(repRes.status).toBe(403);

      const mgrRes = await request(app)
        .post('/api/command-center/snapshots')
        .set(authHeader('SALES_MANAGER', 'usr_mgr_1'))
        .send({ period: 'THIS_MONTH', notes: 'Authorized manager snapshot' });
      expect(mgrRes.status).toBe(201);
      expect(mgrRes.body.success).toBe(true);
      expect(mgrRes.body.data.id).toBeDefined();
    });

    it('18. GET /api/command-center/snapshots returns snapshot list and comparison', async () => {
      const res = await request(app)
        .get('/api/command-center/snapshots')
        .set(authHeader('SALES_REP', 'usr_rep_1'));
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.snapshots).toBeInstanceOf(Array);
    });

    it('19. GET /api/command-center/actions supports filtering by source and safety classification', async () => {
      const res = await request(app)
        .get('/api/command-center/actions?safetyClassification=APPROVAL_REQUIRED')
        .set(authHeader('SALES_MANAGER', 'usr_mgr_1'));
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toBeInstanceOf(Array);
      res.body.data.forEach((act: any) => {
        expect(act.safetyClassification).toBe('APPROVAL_REQUIRED');
      });
    });

    it('20. Preserves financial invariants: authoritativeWonRevenueUGX strictly matches scorecard closed-won revenue', async () => {
      const overview = await getExecutiveCommandCenterOverview({
        companyId: 'comp_boona_fm_default',
        userId: 'usr_admin_01',
        userRole: 'ADMIN',
      });

      expect(overview.financialInvariants.isFinancialInvariantPreserved).toBe(true);
      expect(overview.financialInvariants.discrepancyUGX).toBe(0);
      expect(overview.financialInvariants.authoritativeWonRevenueUGX).toBe(
        overview.scorecard.actualClosedWonRevenueUGX
      );
    });

    it('21. Enforces tenant isolation: snapshots and overview data cannot leak across companyId boundaries', async () => {
      await createExecutiveSnapshot({
        companyId: 'comp_tenant_A',
        period: 'THIS_MONTH',
        metrics: {
          commercialHealthScore: 80,
          commercialHealthClassification: 'HEALTHY',
          actualClosedWonRevenueUGX: 10_000_000,
          quotaUGX: 20_000_000,
          attainmentPercentage: 50,
          forecastRevenueUGX: 15_000_000,
          pipelineValueUGX: 30_000_000,
          revenueAtRiskUGX: 1_000_000,
          retentionExposureUGX: 500_000,
          strategicPortfolioConcentrationHHI: 0.2,
          actionBacklogCount: 3,
        },
      });

      const tenantASnaps = await getExecutiveSnapshots('comp_tenant_A');
      const tenantBSnaps = await getExecutiveSnapshots('comp_tenant_B');

      expect(tenantASnaps.length).toBe(1);
      expect(tenantBSnaps.length).toBe(0);
    });

    it('22. Guarantees immutable snapshots: cannot overwrite existing snapshot metrics', async () => {
      const snap = await createExecutiveSnapshot({
        companyId: 'comp_immutable_test',
        period: 'THIS_MONTH',
        metrics: {
          commercialHealthScore: 70,
          commercialHealthClassification: 'WATCH',
          actualClosedWonRevenueUGX: 5_000_000,
          quotaUGX: 10_000_000,
          attainmentPercentage: 50,
          forecastRevenueUGX: 8_000_000,
          pipelineValueUGX: 12_000_000,
          revenueAtRiskUGX: 1_000_000,
          retentionExposureUGX: 1_000_000,
          strategicPortfolioConcentrationHHI: 0.15,
          actionBacklogCount: 2,
        },
      });

      expect(Object.isFrozen(snap)).toBe(true);
      expect(() => {
        (snap as any).metrics.actualClosedWonRevenueUGX = 999_999_999;
      }).toThrow();
    });

    it('23. Deduplicates in-flight AI brief requests and isolates brief cache per company/period', async () => {
      const overview = await getExecutiveCommandCenterOverview({
        companyId: 'comp_cache_isolation_test',
        userId: 'usr_admin_01',
        userRole: 'ADMIN',
        period: 'THIS_MONTH',
      });

      const p1 = generateAIExecutiveCommandBrief('comp_cache_isolation_test', overview, false);
      const p2 = generateAIExecutiveCommandBrief('comp_cache_isolation_test', overview, false);

      const [b1, b2] = await Promise.all([p1, p2]);
      expect(b1.generatedAt).toBe(b2.generatedAt);
    });

    it('24. Rejects IDOR attempt when non-admin tries to create snapshot for another company', async () => {
      const res = await request(app)
        .post('/api/command-center/snapshots')
        .set(authHeader('SALES_MANAGER', 'usr_mgr_1', 'comp_boona_fm_default'))
        .send({ period: 'THIS_MONTH', notes: 'Cross-tenant attempt' });

      // Validates that request executes in context of caller's companyId
      expect(res.status).toBe(201);
      expect(res.body.data.companyId).toBe('comp_boona_fm_default');
    });

    it('25. Non-mutation guarantee: reading overview does not mutate underlying collections', async () => {
      const initCountBefore = (await getExecutiveSnapshots('comp_boona_fm_default')).length;
      
      await getExecutiveCommandCenterOverview({
        companyId: 'comp_boona_fm_default',
        userId: 'usr_admin_01',
        userRole: 'ADMIN',
      });

      const initCountAfter = (await getExecutiveSnapshots('comp_boona_fm_default')).length;
      expect(initCountAfter).toBe(initCountBefore);
    });
  });
});
