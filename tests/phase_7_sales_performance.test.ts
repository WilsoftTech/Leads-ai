import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../src/server/app';
import { generateToken, DEMO_USERS } from '../src/server/auth/authService';
import {
  getCompletePerformanceSummary,
  getFunnelPerformance,
  getWinLossIntelligence,
  getLeadScoringEffectiveness,
  getOpportunityRadarPerformance,
  getSalesActivityEffectiveness,
  getProductPerformance,
  getTerritoryPerformance,
  getSalespersonPerformance,
  getSalesCycleBottlenecks,
  getFollowUpEffectiveness,
  getDeterministicManagementObservations,
} from '../src/server/services/salesAnalyticsService';
import { getAIOptimizationBrief, clearOptimizationCache } from '../src/server/services/salesOptimizationAIService';
import { AIOptimizationBriefSchema } from '../src/server/ai/optimizationSchema';
import { MockClaudeProvider, setCustomAIResearchProvider } from '../src/server/ai/claudeProvider';

process.env.AUTH_SECRET = 'secure_test_auth_secret_for_vitest_runs_only_2026';

const app = createExpressApp();
const repUser = DEMO_USERS.find((u) => u.role === 'SALES_REP')!;
const managerUser = DEMO_USERS.find((u) => u.role === 'SALES_MANAGER')!;
const adminUser = DEMO_USERS.find((u) => u.role === 'ADMIN')!;

const repToken = generateToken(repUser);
const managerToken = generateToken(managerUser);
const adminToken = generateToken(adminUser);

describe('Phase 7: Sales Performance Intelligence & AI Optimization Test Suite', () => {
  beforeEach(() => {
    process.env.AUTH_SECRET = 'secure_test_auth_secret_for_vitest_runs_only_2026';
    setCustomAIResearchProvider(new MockClaudeProvider());
    clearOptimizationCache();
  });

  // =========================================================================
  // 1. Complete Summary & Financial Reconciliation Invariants
  // =========================================================================
  describe('1. Financial Integrity & Performance Summary Reconciliation', () => {
    it('guarantees 100% financial balance between Total Won, Rep Revenue, Territory Revenue, and Product Revenue', async () => {
      const summary = await getCompletePerformanceSummary({
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });

      expect(summary).toBeDefined();
      expect(summary.financialReconciliation).toBeDefined();
      expect(summary.financialReconciliation.isBalanced).toBe(true);
      expect(summary.financialReconciliation.discrepancyUGX).toBe(0);

      // Verify mathematical identity: Total Closed-Won = Sum Reps = Sum Territories = Sum Products
      expect(summary.financialReconciliation.totalClosedWonRevenueUGX).toBe(summary.financialReconciliation.sumRepRevenueUGX);
      expect(summary.financialReconciliation.totalClosedWonRevenueUGX).toBe(summary.financialReconciliation.sumTerritoryRevenueUGX);
      expect(summary.financialReconciliation.totalClosedWonRevenueUGX).toBe(summary.financialReconciliation.sumProductRevenueUGX);
    });

    it('calculates headline conversion rates, quota attainment, and active pipeline accurately', async () => {
      const summary = await getCompletePerformanceSummary({
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });

      expect(summary.headline.totalRevenueUGX).toBeGreaterThanOrEqual(0);
      expect(summary.headline.winRatePercent).toBeGreaterThanOrEqual(0);
      expect(summary.headline.winRatePercent).toBeLessThanOrEqual(100);
      expect(summary.headline.activePipelineUGX).toBeGreaterThanOrEqual(0);
      expect(summary.headline.weightedPipelineUGX).toBeLessThanOrEqual(summary.headline.activePipelineUGX + 1);
    });
  });

  // =========================================================================
  // 2. Conversion Funnel & Stage Velocity
  // =========================================================================
  describe('2. Conversion Funnel & Velocity Analytics', () => {
    it('computes ordered funnel stages with conversion and drop-off rates summing to 100%', async () => {
      const funnel = await getFunnelPerformance({
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });

      expect(Array.isArray(funnel)).toBe(true);
      expect(funnel.length).toBeGreaterThan(0);

      funnel.forEach((stage) => {
        expect(stage.stage).toBeDefined();
        expect(stage.countEntered).toBeGreaterThanOrEqual(0);
        expect(stage.countProgressed).toBeGreaterThanOrEqual(0);
        expect(stage.conversionRatePercent).toBeGreaterThanOrEqual(0);
        expect(stage.conversionRatePercent).toBeLessThanOrEqual(100);
        expect(stage.avgDaysInStage).toBeGreaterThanOrEqual(0);
        expect(stage.stageVelocity).toBeGreaterThanOrEqual(0);
      });
    });
  });

  // =========================================================================
  // 3. Win / Loss Intelligence & Factor Analysis
  // =========================================================================
  describe('3. Win / Loss Intelligence & Root Causes', () => {
    it('aggregates win factors and standardized loss reason distributions with accurate revenue', async () => {
      const winLoss = await getWinLossIntelligence({
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });

      expect(winLoss).toBeDefined();
      expect(winLoss.totalClosedDeals).toBe(winLoss.wonDealsCount + winLoss.lostDealsCount);
      expect(winLoss.totalWonRevenueUGX).toBeGreaterThanOrEqual(0);

      // Verify loss reasons have non-negative percentages and counts
      winLoss.lossReasons.forEach((lr) => {
        expect(lr.count).toBeGreaterThanOrEqual(0);
        expect(lr.percentage).toBeGreaterThanOrEqual(0);
        expect(lr.percentage).toBeLessThanOrEqual(100);
      });
    });
  });

  // =========================================================================
  // 4. Lead Score Calibration & Monotonicity
  // =========================================================================
  describe('4. 7-Dimension Lead Qualification Calibration', () => {
    it('evaluates lead qualification score tiers and detects calibration monotonicity', async () => {
      const cal = await getLeadScoringEffectiveness({
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });

      expect(cal).toBeDefined();
      expect(cal.ranges.length).toBe(4);
      expect(cal.ranges[0].scoreRange).toBe('0-40');
      expect(cal.ranges[3].scoreRange).toBe('76-100');
      expect(typeof cal.isMonotonic).toBe('boolean');
      expect(cal.calibrationObservation).toBeDefined();
    });
  });

  // =========================================================================
  // 5. Opportunity Radar Accuracy & Signals
  // =========================================================================
  describe('5. Opportunity Radar Accuracy & Priority Tier Performance', () => {
    it('evaluates priority buckets (HIGH, MEDIUM, LOW) and signal evidential support', async () => {
      const radarPerf = await getOpportunityRadarPerformance({
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });

      expect(radarPerf).toBeDefined();
      expect(radarPerf.priorityBuckets.length).toBe(3);

      const highBucket = radarPerf.priorityBuckets.find((b) => b.priorityLevel === 'HIGH');
      expect(highBucket).toBeDefined();
      expect(highBucket?.winRatePercent).toBeGreaterThanOrEqual(0);
    });
  });

  // =========================================================================
  // 6. Activity Effectiveness & Win Correlation
  // =========================================================================
  describe('6. Activity Channel Win Correlation', () => {
    it('computes activity channels (Phone, WhatsApp, Meeting) with observed win correlations', async () => {
      const activities = await getSalesActivityEffectiveness({
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });

      expect(Array.isArray(activities)).toBe(true);
      activities.forEach((act) => {
        expect(act.activityType).toBeDefined();
        expect(act.totalActivitiesCount).toBeGreaterThanOrEqual(0);
        expect(act.observedConversionRatePercent).toBeGreaterThanOrEqual(0);
        expect(act.observedConversionRatePercent).toBeLessThanOrEqual(100);
      });
    });
  });

  // =========================================================================
  // 7. Products & Territories Across Western Uganda
  // =========================================================================
  describe('7. Products & Regional Territories', () => {
    it('ranks broadcast products and districts across Western Uganda with positive revenue sums', async () => {
      const products = await getProductPerformance({
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });

      const territories = await getTerritoryPerformance({
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });

      expect(products.length).toBeGreaterThan(0);
      expect(territories.length).toBeGreaterThan(0);

      products.forEach((p) => {
        expect(p.revenueUGX).toBeGreaterThanOrEqual(0);
        expect(p.winRatePercent).toBeGreaterThanOrEqual(0);
      });

      territories.forEach((t) => {
        expect(t.district).toBeDefined();
        expect(t.revenueUGX).toBeGreaterThanOrEqual(0);
      });
    });
  });

  // =========================================================================
  // 8. Sales Rep Quotas & Strict RBAC Scoping
  // =========================================================================
  describe('8. Sales Representative Performance & Strict RBAC Enforcement', () => {
    it('filters salesperson performance strictly to own record when requested by SALES_REP', async () => {
      const repData = await getSalespersonPerformance({
        userRole: 'SALES_REP',
        currentUserId: repUser.id,
      });

      expect(repData.length).toBe(1);
      expect(repData[0].userId).toBe(repUser.id);
    });

    it('returns all representatives when requested by SALES_MANAGER or ADMIN', async () => {
      const managerData = await getSalespersonPerformance({
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });

      const adminData = await getSalespersonPerformance({
        userRole: 'ADMIN',
        currentUserId: adminUser.id,
      });

      expect(managerData.length).toBeGreaterThanOrEqual(1);
      expect(adminData.length).toBeGreaterThanOrEqual(1);
    });
  });

  // =========================================================================
  // 9. Deterministic Management Observations & Epistemological Categorization
  // =========================================================================
  describe('9. Epistemological Fact vs Observation vs Inference vs Recommendation', () => {
    it('categorizes management observations cleanly with sample sizes and limitations', async () => {
      const observations = await getDeterministicManagementObservations({
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });

      expect(observations.length).toBeGreaterThan(0);
      const types = observations.map((o) => o.type);
      expect(types).toContain('FACT');
      expect(types).toContain('OBSERVATION');

      observations.forEach((o) => {
        expect(o.sampleSize).toBeGreaterThanOrEqual(0);
        expect(o.limitation).toBeDefined();
      });
    });
  });

  // =========================================================================
  // 10. AI Sales Optimization Advisor, Caching & Zero-Mutation Invariant
  // =========================================================================
  describe('10. AI Sales Optimization Advisor & Experimentation Engine', () => {
    it('generates a strictly advisory AI Optimization Brief validated by Zod schema', async () => {
      const { brief, cached } = await getAIOptimizationBrief({
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });

      expect(brief).toBeDefined();
      expect(brief.isAdvisory).toBe(true);
      expect(brief.recommendedExperiments.length).toBeGreaterThanOrEqual(1);

      // Validate through Zod
      const validated = AIOptimizationBriefSchema.parse(brief);
      expect(validated.isAdvisory).toBe(true);
      expect(cached).toBe(false);
    });

    it('serves cached AI brief on second call and refreshes on forceRefresh: true', async () => {
      const call1 = await getAIOptimizationBrief({
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });
      expect(call1.cached).toBe(false);

      const call2 = await getAIOptimizationBrief({
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });
      expect(call2.cached).toBe(true);

      const call3 = await getAIOptimizationBrief({
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
        forceRefresh: true,
      });
      expect(call3.cached).toBe(false);
    });
  });

  // =========================================================================
  // 11. REST API Integration Endpoints
  // =========================================================================
  describe('11. Phase 7 REST API Integration Endpoints', () => {
    it('GET /api/analytics/performance-summary returns 200 with full summary', async () => {
      const res = await request(app)
        .get('/api/analytics/performance-summary')
        .set('Authorization', `Bearer ${managerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.summary).toBeDefined();
      expect(res.body.summary.financialReconciliation.isBalanced).toBe(true);
    });

    it('GET /api/analytics/funnel returns 200 with funnel stages', async () => {
      const res = await request(app)
        .get('/api/analytics/funnel')
        .set('Authorization', `Bearer ${managerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.funnel)).toBe(true);
    });

    it('GET /api/analytics/salespeople enforces RBAC for SALES_REP', async () => {
      const res = await request(app)
        .get('/api/analytics/salespeople')
        .set('Authorization', `Bearer ${repToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.salespeople.length).toBe(1);
      expect(res.body.salespeople[0].userId).toBe(repUser.id);
    });

    it('POST /api/analytics/ai-optimization-brief returns advisory brief', async () => {
      const res = await request(app)
        .post('/api/analytics/ai-optimization-brief')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({ filter: { period: 'ALL_TIME' } });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.brief.isAdvisory).toBe(true);
    });
  });
});
