import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../src/server/app';
import { generateToken } from '../src/server/auth/authService';
import { UserRole, TargetAllocationMethod, ForecastPeriodType } from '../src/types';
import {
  calculateCommercialPlanRequirements,
  allocateRevenueTargets,
  calculateCommercialCapacityPlan,
  calculateCommercialBudgetPlan,
  calculateCommercialGrowthScenarios,
  generateAICommercialPlanningBrief,
  createCommercialPlanSnapshot,
  getCommercialPlanSnapshots,
  compareCommercialPlanSnapshots,
  getCommercialPlanningOverview,
  resetInMemoryCommercialPlanSnapshots,
  clearCommercialPlanningCache,
  safeUgxAmount,
  safeDivision,
  safeBoundedPercent,
  AICommercialPlanningBriefSchema,
  inMemoryCommercialPlanSnapshots,
} from '../src/server/services/commercialPlanningService';
import {
  calculateDeterministicRevenueForecast,
  DEFAULT_STATION_MONTHLY_QUOTA_UGX,
  DEFAULT_REP_MONTHLY_QUOTA_UGX,
} from '../src/server/services/revenueForecastingService';
import { inMemoryOpportunities } from '../src/server/services/opportunityService';
import { inMemoryLeads } from '../src/server/services/leadService';
import { WESTERN_UGANDA_CORE_DISTRICTS } from '../src/utils/scoringEngine';
import { STANDARD_PRODUCT_SERVICES } from '../src/utils/salesIntelligenceEngine';

const app = createExpressApp();

function authHeader(
  role: UserRole = 'SALES_REP',
  userId: string = 'demo_user_rep_1',
  companyId: string = 'comp_boona_fm_default'
) {
  const token = generateToken({
    id: userId,
    email: `${userId}@boonafm.ug`,
    name: 'Commercial Leader',
    role,
    companyId,
  });
  return { Authorization: `Bearer ${token}` };
}

describe('PHASE 17.5: COMMERCIAL PLANNING, BUDGET ALLOCATION & GROWTH OPTIMIZATION AUDIT', () => {
  beforeEach(() => {
    resetInMemoryCommercialPlanSnapshots();
    clearCommercialPlanningCache();
    inMemoryOpportunities.length = 0;
    inMemoryLeads.length = 0;

    // Seed test leads
    inMemoryLeads.push(
      {
        id: 'lead_kigezi_dairy',
        companyId: 'comp_boona_fm_default',
        companyName: 'Kigezi Dairy Cooperative',
        contactName: 'Grace Tumusiime',
        industry: 'AGRICULTURE',
        location: 'Rukungiri',
        district: 'Rukungiri',
        phone: '+256772111222',
        status: 'QUALIFIED',
        assignedTo: 'demo_user_rep_1',
        assignedToName: 'Sarah Rep',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as any,
      {
        id: 'lead_mbarara_hospital',
        companyId: 'comp_boona_fm_default',
        companyName: 'Mbarara Referral Hospital',
        contactName: 'Dr. Joseph Kato',
        industry: 'HEALTHCARE',
        location: 'Mbarara',
        district: 'Mbarara',
        phone: '+256772333444',
        status: 'QUALIFIED',
        assignedTo: 'demo_user_rep_1',
        assignedToName: 'Sarah Rep',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as any,
      {
        id: 'lead_sheema_tea',
        companyId: 'comp_boona_fm_default',
        companyName: 'Sheema Tea Growers',
        contactName: 'Apollo Mugisha',
        industry: 'AGRICULTURE',
        location: 'Sheema',
        district: 'Sheema',
        phone: '+256772555666',
        status: 'CONTACTED',
        assignedTo: 'demo_user_rep_2',
        assignedToName: 'Alex Rep',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as any
    );

    // Seed Opportunities (Closed-Won and Open)
    inMemoryOpportunities.push(
      {
        id: 'opp_kigezi_won',
        companyId: 'comp_boona_fm_default',
        companyName: 'Kigezi Dairy Cooperative',
        leadId: 'lead_kigezi_dairy',
        title: 'Morning Breeze Sponsorship 2026',
        amountUGX: 24_000_000,
        weightedValueUGX: 24_000_000,
        stage: 'WON',
        probability: 100,
        isWon: true,
        isLost: false,
        district: 'Rukungiri',
        productService: 'PROGRAM_SPONSORSHIP',
        assignedUserId: 'demo_user_rep_1',
        assignedSalesperson: 'Sarah Rep',
        actualCloseDate: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as any,
      {
        id: 'opp_mbarara_won',
        companyId: 'comp_boona_fm_default',
        companyName: 'Mbarara Referral Hospital',
        leadId: 'lead_mbarara_hospital',
        title: 'Health Talk Show Series',
        amountUGX: 16_000_000,
        weightedValueUGX: 16_000_000,
        stage: 'WON',
        probability: 100,
        isWon: true,
        isLost: false,
        district: 'Mbarara',
        productService: 'TALK_SHOW',
        assignedUserId: 'demo_user_rep_1',
        assignedSalesperson: 'Sarah Rep',
        actualCloseDate: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as any,
      {
        id: 'opp_sheema_open',
        companyId: 'comp_boona_fm_default',
        companyName: 'Sheema Tea Growers',
        leadId: 'lead_sheema_tea',
        title: 'Q3 Outside Broadcast Roadshow',
        amountUGX: 18_000_000,
        weightedValueUGX: 10_800_000,
        stage: 'NEGOTIATION',
        probability: 60,
        isWon: false,
        isLost: false,
        district: 'Sheema',
        productService: 'OUTSIDE_BROADCAST',
        assignedUserId: 'demo_user_rep_2',
        assignedSalesperson: 'Alex Rep',
        expectedCloseDate: new Date(Date.now() + 10 * 24 * 3600 * 1000).toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as any
    );
  });

  // ==========================================================================
  // SECTION 1: FINANCIAL RECONCILIATION & MATHEMATICAL INVARIANTS
  // ==========================================================================
  describe('1. Financial Reconciliation & Mathematical Invariants', () => {
    it('verifies identity: authoritativeClosedWonRevenue === existingAuthoritativeRevenueCalculation', async () => {
      const companyId = 'comp_boona_fm_default';
      
      const forecast = await calculateDeterministicRevenueForecast({ companyId, period: 'THIS_MONTH' });
      const planReq = await calculateCommercialPlanRequirements({ companyId, period: 'THIS_MONTH' });

      const expectedWonRevenueUGX = 24_000_000 + 16_000_000; // 40,000,000 UGX

      expect(planReq.realizedRevenueUGX).toBe(expectedWonRevenueUGX);
      expect(forecast.summary.closedWonRevenueUGX).toBe(expectedWonRevenueUGX);
      expect(planReq.realizedRevenueUGX).toBe(forecast.summary.closedWonRevenueUGX);
    });

    it('enforces exact sum conservation across all multi-tier allocation dimensions (0 UGX discrepancy)', async () => {
      const companyId = 'comp_boona_fm_default';
      const targetRevenueUGX = 73_456_789; // Prime/irregular amount

      const result = await allocateRevenueTargets({
        companyId,
        targetRevenueUGX,
        allocationMethod: 'HISTORICAL_REVENUE_WEIGHTED',
      });

      const { territories, products, salespeople, reconciliation } = result;

      const sumTerritories = territories.reduce((s, t) => s + t.allocatedTargetUGX, 0);
      const sumProducts = products.reduce((s, p) => s + p.allocatedTargetUGX, 0);
      const sumSalespeople = salespeople.reduce((s, r) => s + r.allocatedTargetUGX, 0);

      expect(sumTerritories).toBe(targetRevenueUGX);
      expect(sumProducts).toBe(targetRevenueUGX);
      expect(sumSalespeople).toBe(targetRevenueUGX);

      expect(reconciliation.territoryDiscrepancyUGX).toBe(0);
      expect(reconciliation.productDiscrepancyUGX).toBe(0);
      expect(reconciliation.salespersonDiscrepancyUGX).toBe(0);
      expect(reconciliation.isStrictlyReconciled).toBe(true);
    });

    it('guarantees largest remainder allocation invariance under EQUAL, PIPELINE, and STRATEGIC methods', async () => {
      const companyId = 'comp_boona_fm_default';
      const targetUGX = 50_000_001;
      const methods: TargetAllocationMethod[] = [
        'EQUAL',
        'PIPELINE_WEIGHTED',
        'STRATEGIC_GROWTH_WEIGHTED',
        'HISTORICAL_REVENUE_WEIGHTED',
      ];

      for (const method of methods) {
        const alloc = await allocateRevenueTargets({
          companyId,
          targetRevenueUGX: targetUGX,
          allocationMethod: method,
        });

        const sumT = alloc.territories.reduce((s, t) => s + t.allocatedTargetUGX, 0);
        const sumP = alloc.products.reduce((s, p) => s + p.allocatedTargetUGX, 0);
        const sumR = alloc.salespeople.reduce((s, r) => s + r.allocatedTargetUGX, 0);

        expect(sumT).toBe(targetUGX);
        expect(sumP).toBe(targetUGX);
        expect(sumR).toBe(targetUGX);
        expect(alloc.reconciliation.isStrictlyReconciled).toBe(true);
      }
    });

    it('supports custom shares without breaking parent target conservation', async () => {
      const companyId = 'comp_boona_fm_default';
      const targetUGX = 100_000_000;

      const alloc = await allocateRevenueTargets({
        companyId,
        targetRevenueUGX: targetUGX,
        customTerritoryShares: { Mbarara: 50, Bushenyi: 30, Sheema: 20 },
        customProductShares: { SPOT_CAMPAIGN: 60, TALK_SHOW: 40 },
        customRepShares: { demo_user_rep_1: 70, demo_user_mgr_1: 30 },
      });

      const sumT = alloc.territories.reduce((s, t) => s + t.allocatedTargetUGX, 0);
      const sumP = alloc.products.reduce((s, p) => s + p.allocatedTargetUGX, 0);
      const sumR = alloc.salespeople.reduce((s, r) => s + r.allocatedTargetUGX, 0);

      expect(sumT).toBe(targetUGX);
      expect(sumP).toBe(targetUGX);
      expect(sumR).toBe(targetUGX);
      expect(alloc.reconciliation.isStrictlyReconciled).toBe(true);
    });

    it('handles mathematical edge cases (0 target, 1 UGX target, NaN, Infinity, negative values)', () => {
      expect(safeUgxAmount(null)).toBe(0);
      expect(safeUgxAmount(undefined)).toBe(0);
      expect(safeUgxAmount(NaN)).toBe(0);
      expect(safeUgxAmount(-500)).toBe(0);
      expect(safeUgxAmount('12345.67')).toBe(12346);

      expect(safeDivision(10, 0, 99)).toBe(99);
      expect(safeDivision(0, 0)).toBe(0);
      expect(safeDivision(10, NaN, 5)).toBe(5);
      expect(safeDivision(10, 2)).toBe(5);

      expect(safeBoundedPercent(null)).toBe(0);
      expect(safeBoundedPercent(150, 0, 100)).toBe(100);
      expect(safeBoundedPercent(-20, 0, 100)).toBe(0);
      expect(safeBoundedPercent(Infinity, 0, 100)).toBe(100);
      expect(safeBoundedPercent(-Infinity, 0, 100)).toBe(0);
    });
  });

  // ==========================================================================
  // SECTION 2: SALES CAPACITY & RESOURCE PLANNING
  // ==========================================================================
  describe('2. Sales Capacity & Resource Planning', () => {
    it('calculates deterministic rep workload, capacity utilization, and status ratings', async () => {
      const companyId = 'comp_boona_fm_default';
      const targetUGX = 60_000_000;

      const capacity = await calculateCommercialCapacityPlan(companyId, targetUGX);

      expect(capacity.targetRevenueUGX).toBe(targetUGX);
      expect(capacity.totalSalesCapacityUGX).toBeGreaterThan(0);
      expect(capacity.activeRepCount).toBeGreaterThanOrEqual(1);
      expect(capacity.recommendedRepsNeeded).toBeGreaterThanOrEqual(1);
      expect(capacity.aggregateCapacityUtilizationPercent).toBeGreaterThanOrEqual(0);
      expect(capacity.aggregateCapacityUtilizationPercent).toBeLessThanOrEqual(100);

      for (const rep of capacity.repDetails) {
        expect(rep.weeklyAvailableHours).toBe(40);
        expect(rep.weeklyRequiredActivityHours).toBeLessThanOrEqual(40);
        expect(['AVAILABLE', 'OPTIMAL', 'OVERLOADED', 'UNDERUTILIZED']).toContain(rep.capacityStatus);
      }
    });

    it('identifies capacity bottlenecks when target exceeds aggregate team capacity', async () => {
      const companyId = 'comp_boona_fm_default';
      const excessiveTargetUGX = 500_000_000; // 500M UGX

      const capacity = await calculateCommercialCapacityPlan(companyId, excessiveTargetUGX);

      expect(capacity.capacitySurplusOrDeficitUGX).toBeLessThan(0);
      expect(capacity.capacityBottlenecks.length).toBeGreaterThan(0);
      expect(capacity.recommendedRepsNeeded).toBeGreaterThan(capacity.activeRepCount);
    });
  });

  // ==========================================================================
  // SECTION 3: COMMERCIAL BUDGET ALLOCATION & ROAS OPTIMIZATION
  // ==========================================================================
  describe('3. Commercial Budget Allocation & ROAS Optimization', () => {
    it('strictly conserves 100% of budget allocation across categories with positive ROAS', async () => {
      const companyId = 'comp_boona_fm_default';
      const targetRevenueUGX = 60_000_000;
      const customBudgetUGX = 7_500_000;

      const budget = await calculateCommercialBudgetPlan(companyId, targetRevenueUGX, customBudgetUGX);

      expect(budget.totalCommercialBudgetUGX).toBe(customBudgetUGX);
      expect(budget.targetRevenueUGX).toBe(targetRevenueUGX);

      const sumAllocated = budget.categories.reduce((s, c) => s + c.allocatedBudgetUGX, 0);
      expect(sumAllocated).toBe(customBudgetUGX);

      expect(budget.overallCostOfSalePercent).toBe(12.5); // 7.5M / 60M
      expect(budget.overallProjectedROAS).toBeGreaterThan(5.0);
      expect(['OPTIMAL', 'ACCEPTABLE', 'HIGH_SPEND', 'UNDER_INVESTED']).toContain(budget.budgetEfficiencyRating);
      expect(budget.recommendations.length).toBeGreaterThanOrEqual(2);
    });
  });

  // ==========================================================================
  // SECTION 4: SCENARIO MODELING & SENSITIVITY ANALYSIS
  // ==========================================================================
  describe('4. Growth Scenarios & Sensitivity Analysis', () => {
    it('generates 4 distinct scenarios with bounded probabilities and deterministic feasibility scores', async () => {
      const companyId = 'comp_boona_fm_default';
      const requirements = await calculateCommercialPlanRequirements({ companyId, period: 'THIS_MONTH' });

      const { list, sensitivity } = calculateCommercialGrowthScenarios(requirements);

      expect(list.length).toBe(4);
      const scenarioTypes = list.map((s) => s.scenarioType);
      expect(scenarioTypes).toEqual([
        'CONSERVATIVE',
        'BASE_PLAN',
        'ACCELERATED_GROWTH',
        'AGGRESSIVE_STRETCH',
      ]);

      for (const scen of list) {
        expect(scen.feasibilityScore).toBeGreaterThanOrEqual(0);
        expect(scen.feasibilityScore).toBeLessThanOrEqual(100);
        expect(scen.financialOutcome.probabilityOfAchievementPercent).toBeGreaterThanOrEqual(0);
        expect(scen.financialOutcome.probabilityOfAchievementPercent).toBeLessThanOrEqual(100);
        expect(scen.recommendedStrategicActions.length).toBeGreaterThanOrEqual(1);
      }

      expect(sensitivity.sensitivityMatrix.length).toBe(6);
      expect(sensitivity.mostSensitiveLever).toBe('Win Rate & Deal Packaging');
    });
  });

  // ==========================================================================
  // SECTION 5: AI ADVISOR BRIEF & EPISTEMIC GOVERNANCE
  // ==========================================================================
  describe('5. AI Advisor Brief & Epistemic Governance', () => {
    it('generates grounded AI commercial planning brief conforming strictly to Zod schema', async () => {
      const companyId = 'comp_boona_fm_default';
      const brief = await generateAICommercialPlanningBrief(companyId, 'THIS_MONTH', 'ADMIN');

      const parsed = AICommercialPlanningBriefSchema.safeParse(brief);
      expect(parsed.success).toBe(true);

      expect(brief.isAdvisory).toBe(true);
      expect(brief.isGrounded).toBe(true);
      expect(brief.confidence).toBeGreaterThanOrEqual(0.85);

      // Verify epistemic grounding tags in narrative fields
      expect(brief.executiveSummary).toContain('[FACT]');
      expect(brief.executiveSummary).toContain('[OBSERVATION]');
      expect(brief.executiveSummary).toContain('[RECOMMENDATION]');

      expect(brief.topStrategicPriorities.length).toBeGreaterThanOrEqual(3);
      expect(brief.recommendedExecutiveDecisions.length).toBeGreaterThanOrEqual(3);
    });

    it('implements 5-minute TTL caching and handles cache invalidation properly', async () => {
      const companyId = 'comp_boona_fm_default';
      
      const brief1 = await generateAICommercialPlanningBrief(companyId, 'THIS_MONTH', 'ADMIN');
      const brief2 = await generateAICommercialPlanningBrief(companyId, 'THIS_MONTH', 'ADMIN');

      expect(brief1.generatedAt).toBe(brief2.generatedAt); // Served from cache

      clearCommercialPlanningCache();
      const brief3 = await generateAICommercialPlanningBrief(companyId, 'THIS_MONTH', 'ADMIN');
      expect(brief3).toBeDefined();
    });
  });

  // ==========================================================================
  // SECTION 6: SNAPSHOTS VERSIONING & COMPARISON
  // ==========================================================================
  describe('6. Snapshots Versioning & Comparison', () => {
    it('creates immutable snapshots with auto-incrementing version numbers', async () => {
      const companyId = 'comp_boona_fm_default';

      const snap1 = await createCommercialPlanSnapshot({
        companyId,
        period: 'THIS_MONTH',
        targetRevenueUGX: 60_000_000,
        realizedRevenueUGX: 40_000_000,
        forecastRevenueUGX: 55_000_000,
        projectedGapUGX: 20_000_000,
        requiredPipelineUGX: 60_000_000,
        totalCapacityUGX: 75_000_000,
        totalBudgetUGX: 6_000_000,
      });

      const snap2 = await createCommercialPlanSnapshot({
        companyId,
        period: 'THIS_MONTH',
        targetRevenueUGX: 65_000_000,
        realizedRevenueUGX: 45_000_000,
        forecastRevenueUGX: 60_000_000,
        projectedGapUGX: 20_000_000,
        requiredPipelineUGX: 60_000_000,
        totalCapacityUGX: 80_000_000,
        totalBudgetUGX: 6_500_000,
      });

      expect(snap1.version).toBe(1);
      expect(snap2.version).toBe(2);
      expect(Object.isFrozen(snap1)).toBe(true);
      expect(Object.isFrozen(snap2)).toBe(true);

      const snapshots = await getCommercialPlanSnapshots(companyId);
      expect(snapshots.length).toBe(2);
      expect(snapshots[0].version).toBe(2); // Sorted newest first
    });

    it('computes accurate variances and trends between snapshot versions', () => {
      const snapA = {
        id: 'snap_1',
        companyId: 'comp_boona_fm_default',
        version: 1,
        snapshotDate: '2026-07-01T00:00:00Z',
        period: 'THIS_MONTH',
        status: 'ACTIVE',
        targetRevenueUGX: 60_000_000,
        realizedRevenueUGX: 30_000_000,
        forecastRevenueUGX: 50_000_000,
        projectedGapUGX: 30_000_000,
        requiredPipelineUGX: 90_000_000,
        totalCapacityUGX: 70_000_000,
        totalBudgetUGX: 6_000_000,
        createdAt: '2026-07-01T00:00:00Z',
      } as any;

      const snapB = {
        id: 'snap_2',
        companyId: 'comp_boona_fm_default',
        version: 2,
        snapshotDate: '2026-08-01T00:00:00Z',
        period: 'THIS_MONTH',
        status: 'ACTIVE',
        targetRevenueUGX: 65_000_000,
        realizedRevenueUGX: 45_000_000,
        forecastRevenueUGX: 60_000_000,
        projectedGapUGX: 20_000_000, // Gap reduced by 10M
        requiredPipelineUGX: 60_000_000,
        totalCapacityUGX: 75_000_000,
        totalBudgetUGX: 6_500_000,
        createdAt: '2026-08-01T00:00:00Z',
      } as any;

      const comparison = compareCommercialPlanSnapshots(snapB, snapA);

      expect(comparison.targetVarianceUGX).toBe(5_000_000);
      expect(comparison.gapVarianceUGX).toBe(-10_000_000);
      expect(comparison.capacityVarianceUGX).toBe(5_000_000);
      expect(comparison.budgetVarianceUGX).toBe(500_000);
      expect(comparison.trend).toBe('DEFICIT_RECOVERY');
    });
  });

  // ==========================================================================
  // SECTION 7: API ROUTER, SECURITY, RBAC & MULTI-TENANCY
  // ==========================================================================
  describe('7. API Endpoints, Security, RBAC & Multi-Tenancy', () => {
    it('rejects unauthenticated requests with 401 across all endpoints', async () => {
      const endpoints = [
        '/api/planning',
        '/api/planning/overview',
        '/api/planning/requirements',
        '/api/planning/allocations',
        '/api/planning/capacity',
        '/api/planning/budget',
        '/api/planning/scenarios',
        '/api/planning/brief',
        '/api/planning/snapshots',
      ];

      for (const endpoint of endpoints) {
        const res = await request(app).get(endpoint);
        expect(res.status).toBe(401);
      }
    });

    it('enforces RBAC: allows ADMIN and SALES_MANAGER, rejects SALES_REP for mutations', async () => {
      const repHeaders = authHeader('SALES_REP', 'user_rep_1', 'comp_boona_fm_default');
      const mgrHeaders = authHeader('SALES_MANAGER', 'user_mgr_1', 'comp_boona_fm_default');
      const admHeaders = authHeader('ADMIN', 'user_adm_1', 'comp_boona_fm_default');

      // POST /api/planning/allocate
      const allocPayload = { targetRevenueUGX: 60_000_000 };
      const repAllocRes = await request(app).post('/api/planning/allocate').set(repHeaders).send(allocPayload);
      expect(repAllocRes.status).toBe(403);

      const mgrAllocRes = await request(app).post('/api/planning/allocate').set(mgrHeaders).send(allocPayload);
      expect(mgrAllocRes.status).toBe(200);
      expect(mgrAllocRes.body.success).toBe(true);

      // POST /api/planning/snapshots
      const snapPayload = {
        targetRevenueUGX: 60_000_000,
        realizedRevenueUGX: 40_000_000,
        forecastRevenueUGX: 55_000_000,
        projectedGapUGX: 20_000_000,
        requiredPipelineUGX: 60_000_000,
        totalCapacityUGX: 75_000_000,
        totalBudgetUGX: 6_000_000,
      };

      const repSnapRes = await request(app).post('/api/planning/snapshots').set(repHeaders).send(snapPayload);
      expect(repSnapRes.status).toBe(403);

      const admSnapRes = await request(app).post('/api/planning/snapshots').set(admHeaders).send(snapPayload);
      expect(admSnapRes.status).toBe(201);
      expect(admSnapRes.body.success).toBe(true);
    });

    it('enforces multi-tenant data segregation (no cross-tenant leakage)', async () => {
      const tenantAHeaders = authHeader('ADMIN', 'user_tenant_a', 'comp_tenant_alpha');
      const tenantBHeaders = authHeader('ADMIN', 'user_tenant_b', 'comp_tenant_beta');

      // Create snapshot under Tenant Alpha
      await request(app).post('/api/planning/snapshots').set(tenantAHeaders).send({
        targetRevenueUGX: 50_000_000,
        realizedRevenueUGX: 20_000_000,
        forecastRevenueUGX: 40_000_000,
        projectedGapUGX: 30_000_000,
        requiredPipelineUGX: 90_000_000,
        totalCapacityUGX: 60_000_000,
        totalBudgetUGX: 5_000_000,
        notes: 'Alpha Tenant Private Plan',
      });

      // Query snapshots from Tenant Beta
      const resB = await request(app).get('/api/planning/snapshots').set(tenantBHeaders);
      expect(resB.status).toBe(200);
      expect(resB.body.data.length).toBe(0); // Beta sees zero snapshots from Alpha

      // Query snapshots from Tenant Alpha
      const resA = await request(app).get('/api/planning/snapshots').set(tenantAHeaders);
      expect(resA.status).toBe(200);
      expect(resA.body.data.length).toBe(1);
      expect(resA.body.data[0].notes).toBe('Alpha Tenant Private Plan');
    });

    it('retrieves comprehensive Unified Commercial Planning Overview via GET /api/planning', async () => {
      const admHeaders = authHeader('ADMIN', 'user_adm_1', 'comp_boona_fm_default');

      const res = await request(app).get('/api/planning').set(admHeaders);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const overview = res.body.data;
      expect(overview.companyId).toBe('comp_boona_fm_default');
      expect(overview.requirements).toBeDefined();
      expect(overview.allocations).toBeDefined();
      expect(overview.capacity).toBeDefined();
      expect(overview.budget).toBeDefined();
      expect(overview.scenarios).toBeDefined();
      expect(overview.aiBrief).toBeDefined();
      expect(overview.financialInvariants.isFinancialInvariantPreserved).toBe(true);
      expect(overview.financialInvariants.targetReconciliationDiscrepancyUGX).toBe(0);
    });
  });
});
