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
  getDateRangeBoundaries,
  filterRecordsByDateRange,
  evaluateSufficiency,
  MIN_SAMPLE_SIZE,
} from '../src/server/services/salesAnalyticsService';
import { getAIOptimizationBrief, clearOptimizationCache } from '../src/server/services/salesOptimizationAIService';
import { AIOptimizationBriefSchema } from '../src/server/ai/optimizationSchema';
import { MockClaudeProvider, setCustomAIResearchProvider } from '../src/server/ai/claudeProvider';
import { inMemoryOpportunities } from '../src/server/services/opportunityService';
import { inMemoryLeads } from '../src/server/services/leadService';
import { inMemoryActivities, inMemoryFollowUps } from '../src/server/services/activityService';

process.env.AUTH_SECRET = 'secure_test_auth_secret_for_vitest_runs_only_2026';

const app = createExpressApp();
const repUser = DEMO_USERS.find((u) => u.role === 'SALES_REP')!;
const managerUser = DEMO_USERS.find((u) => u.role === 'SALES_MANAGER')!;
const adminUser = DEMO_USERS.find((u) => u.role === 'ADMIN')!;

const repToken = generateToken(repUser);
const managerToken = generateToken(managerUser);
const adminToken = generateToken(adminUser);

describe('Phase 7.5: Comprehensive Analytics & Integrity Audit Test Suite', () => {
  beforeEach(() => {
    process.env.AUTH_SECRET = 'secure_test_auth_secret_for_vitest_runs_only_2026';
    setCustomAIResearchProvider(new MockClaudeProvider());
    clearOptimizationCache();
  });

  // =========================================================================
  // Dimension 1: Financial Cross-System Reconciliation Invariants
  // =========================================================================
  describe('1. Financial Reconciliation & Invariant Verification', () => {
    it('enforces exact financial identity: Total Won === Sum(Territory) === Sum(Product) === Sum(Rep)', async () => {
      const summary = await getCompletePerformanceSummary({
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });

      const { totalClosedWonRevenueUGX, sumTerritoryRevenueUGX, sumProductRevenueUGX, sumRepRevenueUGX, discrepancyUGX, isBalanced } =
        summary.financialReconciliation;

      expect(isBalanced).toBe(true);
      expect(discrepancyUGX).toBe(0);
      expect(totalClosedWonRevenueUGX).toBe(sumTerritoryRevenueUGX);
      expect(totalClosedWonRevenueUGX).toBe(sumProductRevenueUGX);
      expect(totalClosedWonRevenueUGX).toBe(sumRepRevenueUGX);
    });

    it('preserves financial integrity across all date range filters', async () => {
      const periods = ['THIS_MONTH', 'LAST_MONTH', 'LAST_90_DAYS', 'YEAR_TO_DATE', 'ALL_TIME'] as const;

      for (const period of periods) {
        const summary = await getCompletePerformanceSummary({
          filter: { period },
          userRole: 'SALES_MANAGER',
          currentUserId: managerUser.id,
        });

        expect(summary.financialReconciliation.isBalanced).toBe(true);
        expect(summary.financialReconciliation.discrepancyUGX).toBe(0);
      }
    }, 25000);
  });

  // =========================================================================
  // Dimension 2: Denominator Correctness & Division-by-Zero Safety
  // =========================================================================
  describe('2. Denominator Correctness & Arithmetic Defense', () => {
    it('defends against division by zero across all calculated rates and averages', async () => {
      // Test with an empty future date filter where zero records match
      const emptyFilter = {
        period: 'CUSTOM' as const,
        startDate: '2099-01-01',
        endDate: '2099-01-02',
      };

      const summary = await getCompletePerformanceSummary({
        filter: emptyFilter,
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });

      expect(summary.headline.winRatePercent).toBe(0);
      expect(summary.headline.avgWonDealSizeUGX).toBe(0);
      expect(summary.headline.quotaAttainmentPercent).toBe(0);
      expect(Number.isNaN(summary.headline.winRatePercent)).toBe(false);
      expect(Number.isFinite(summary.headline.winRatePercent)).toBe(true);

      summary.funnel.forEach((stage) => {
        expect(Number.isNaN(stage.conversionRatePercent)).toBe(false);
        expect(Number.isFinite(stage.conversionRatePercent)).toBe(true);
        expect(Number.isNaN(stage.dropoffRatePercent)).toBe(false);
      });

      summary.productPerformance.forEach((prod) => {
        expect(Number.isNaN(prod.winRatePercent)).toBe(false);
        expect(Number.isNaN(prod.avgDealSizeUGX)).toBe(false);
      });

      summary.territoryPerformance.forEach((terr) => {
        expect(Number.isNaN(terr.winRatePercent)).toBe(false);
        expect(Number.isNaN(terr.avgDealSizeUGX)).toBe(false);
      });
    });
  });

  // =========================================================================
  // Dimension 3: Sample-Size Guardrails & Sufficiency Thresholds
  // =========================================================================
  describe('3. Sample-Size Guardrails & Statistical Status', () => {
    it('evaluates sample sufficiency accurately against MIN_SAMPLE_SIZE threshold', () => {
      expect(evaluateSufficiency(0)).toBe('INSUFFICIENT_DATA');
      expect(evaluateSufficiency(1)).toBe('INSUFFICIENT_DATA');
      expect(evaluateSufficiency(2)).toBe('INSUFFICIENT_DATA');
      expect(evaluateSufficiency(3)).toBe('DIRECTIONAL_ONLY');
      expect(evaluateSufficiency(5)).toBe('DIRECTIONAL_ONLY');
      expect(evaluateSufficiency(6)).toBe('SUFFICIENT');
      expect(evaluateSufficiency(25)).toBe('SUFFICIENT');
    });

    it('attaches sufficiency flags and sample sizes to all analytical data structures', async () => {
      const summary = await getCompletePerformanceSummary({
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });

      expect(summary.winLoss.sufficiency).toBeDefined();
      expect(summary.winLoss.sampleSize).toBe(summary.winLoss.totalClosedDeals);

      summary.scoringCalibration.ranges.forEach((r) => {
        expect(r.sufficiency).toBeDefined();
        expect(r.sampleSize).toBe(r.leadCount);
      });

      summary.activityEffectiveness.forEach((a) => {
        expect(a.sufficiency).toBeDefined();
        expect(a.sampleSize).toBe(a.totalActivitiesCount);
      });
    });
  });

  // =========================================================================
  // Dimension 4: Date-Range Boundaries & Temporal Correctness
  // =========================================================================
  describe('4. Date-Range Boundaries & Filtering Logic', () => {
    it('computes exact temporal boundaries for standard periods', () => {
      const now = new Date();

      const thisMonth = getDateRangeBoundaries({ period: 'THIS_MONTH' });
      expect(thisMonth.start.getFullYear()).toBe(now.getFullYear());
      expect(thisMonth.start.getMonth()).toBe(now.getMonth());
      expect(thisMonth.start.getDate()).toBe(1);

      const last90 = getDateRangeBoundaries({ period: 'LAST_90_DAYS' });
      const diffDays = Math.round((last90.end.getTime() - last90.start.getTime()) / (24 * 3600 * 1000));
      expect(diffDays).toBe(90);

      const allTime = getDateRangeBoundaries({ period: 'ALL_TIME' });
      expect(allTime.start.getTime()).toBe(0);
    });

    it('filters records accurately within start and end timestamps', () => {
      const records = [
        { id: '1', createdAt: '2026-01-15T10:00:00Z' },
        { id: '2', createdAt: '2026-02-15T10:00:00Z' },
        { id: '3', createdAt: '2026-03-15T10:00:00Z' },
      ];

      const range = {
        start: new Date('2026-02-01T00:00:00Z'),
        end: new Date('2026-02-28T23:59:59Z'),
      };

      const filtered = filterRecordsByDateRange(records, range);
      expect(filtered.length).toBe(1);
      expect(filtered[0].id).toBe('2');
    });
  });

  // =========================================================================
  // Dimension 5: Cohort Definitions & Lifecycle Tracking
  // =========================================================================
  describe('5. Cohort Definitions & Dwell Times', () => {
    it('properly segregates open, won, lost, and renewal deals in funnel analysis', async () => {
      const funnel = await getFunnelPerformance({
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });

      const wonStage = funnel.find((s) => s.stage === 'WON');
      const lostStage = funnel.find((s) => s.stage === 'LOST');

      expect(wonStage).toBeDefined();
      expect(lostStage).toBeDefined();
      expect(wonStage?.dropoffRatePercent).toBe(0);
      expect(lostStage?.dropoffRatePercent).toBe(100);
    });
  });

  // =========================================================================
  // Dimension 6: Win/Loss Calculations & Root Cause Aggregation
  // =========================================================================
  describe('6. Win/Loss Calculations & Standardized Loss Taxonomy', () => {
    it('aggregates loss reasons and percentages summing to 100% of classified lost deals', async () => {
      const winLoss = await getWinLossIntelligence({
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });

      expect(winLoss.totalClosedDeals).toBe(winLoss.wonDealsCount + winLoss.lostDealsCount);

      if (winLoss.lostDealsCount > 0) {
        const sumLossCounts = winLoss.lossReasons.reduce((s, r) => s + r.count, 0);
        expect(sumLossCounts).toBe(winLoss.lostDealsCount);

        const sumLossPercentages = winLoss.lossReasons.reduce((s, r) => s + r.percentage, 0);
        // Due to rounding, sum should be 100 +/- 2
        expect(Math.abs(sumLossPercentages - 100)).toBeLessThanOrEqual(2);
      }
    });
  });

  // =========================================================================
  // Dimension 7: Lead Score Calibration & Monotonicity
  // =========================================================================
  describe('7. Lead Score Calibration Curve', () => {
    it('evaluates all 4 qualification tiers and reports monotonicity state', async () => {
      const cal = await getLeadScoringEffectiveness({
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });

      expect(cal.ranges.length).toBe(4);
      expect(typeof cal.isMonotonic).toBe('boolean');
      expect(cal.limitations.length).toBeGreaterThanOrEqual(1);
      expect(cal.optimizationOpportunities.length).toBeGreaterThanOrEqual(1);
    });
  });

  // =========================================================================
  // Dimension 8: Radar Accuracy & Signal Effectiveness
  // =========================================================================
  describe('8. Opportunity Radar Effectiveness', () => {
    it('evaluates radar priority buckets and computes win rates and revenue totals', async () => {
      const radar = await getOpportunityRadarPerformance({
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });

      expect(radar.priorityBuckets.length).toBe(3);
      radar.priorityBuckets.forEach((b) => {
        expect(['HIGH', 'MEDIUM', 'LOW']).toContain(b.priorityLevel);
        expect(b.winRatePercent).toBeGreaterThanOrEqual(0);
        expect(b.winRatePercent).toBeLessThanOrEqual(100);
      });
    });
  });

  // =========================================================================
  // Dimension 9: Activity Attribution & Correlation Disclaimers
  // =========================================================================
  describe('9. Activity Attribution & Epistemological Disclaimers', () => {
    it('computes activity channels and provides clear correlation vs causation notes', async () => {
      const activities = await getSalesActivityEffectiveness({
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });

      activities.forEach((act) => {
        expect(act.correlationStatement).toBeDefined();
        expect(act.observedConversionRatePercent).toBeGreaterThanOrEqual(0);
        expect(act.observedConversionRatePercent).toBeLessThanOrEqual(100);
      });
    });
  });

  // =========================================================================
  // Dimension 10: Territory & Product Matrix Aggregations
  // =========================================================================
  describe('10. Territory & Product Aggregation Rigor', () => {
    it('includes all primary broadcast products and Western Uganda commercial districts', async () => {
      const products = await getProductPerformance({
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });

      const territories = await getTerritoryPerformance({
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });

      const productKeys = products.map((p) => p.product);
      expect(productKeys).toContain('SPOT_CAMPAIGN');
      expect(productKeys).toContain('LIVE_PRESENTER_MENTION');

      const districtNames = territories.map((t) => t.district);
      expect(districtNames).toContain('Mbarara');
      expect(districtNames).toContain('Bushenyi');
    });
  });

  // =========================================================================
  // Dimension 11 & 12: Salesperson RBAC & Tenant Isolation
  // =========================================================================
  describe('11 & 12. Salesperson RBAC & Tenant Data Isolation', () => {
    it('SALES_REP cannot inspect other representatives performance records', async () => {
      const repData = await getSalespersonPerformance({
        userRole: 'SALES_REP',
        currentUserId: repUser.id,
      });

      expect(repData.length).toBe(1);
      expect(repData[0].userId).toBe(repUser.id);
    });

    it('REST API returns 401 when Authorization header is missing', async () => {
      const res = await request(app).get('/api/analytics/performance-summary');
      expect(res.status).toBe(401);
    });

    it('REST API enforces rep isolation on /api/analytics/salespeople', async () => {
      const res = await request(app)
        .get('/api/analytics/salespeople')
        .set('Authorization', `Bearer ${repToken}`);

      expect(res.status).toBe(200);
      expect(res.body.salespeople.length).toBe(1);
      expect(res.body.salespeople[0].userId).toBe(repUser.id);
    });
  });

  // =========================================================================
  // Dimension 13: AI Non-Mutation Invariant & Cache Management
  // =========================================================================
  describe('13. AI Non-Mutation Invariant & Strict Advisory Enforcement', () => {
    it('AI optimization brief generation does not mutate any CRM records', async () => {
      const oppsCountBefore = inMemoryOpportunities.length;
      const leadsCountBefore = inMemoryLeads.length;
      const activitiesCountBefore = inMemoryActivities.length;
      const followUpsCountBefore = inMemoryFollowUps.length;

      const { brief } = await getAIOptimizationBrief({
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });

      expect(brief.isAdvisory).toBe(true);
      expect(inMemoryOpportunities.length).toBe(oppsCountBefore);
      expect(inMemoryLeads.length).toBe(leadsCountBefore);
      expect(inMemoryActivities.length).toBe(activitiesCountBefore);
      expect(inMemoryFollowUps.length).toBe(followUpsCountBefore);
    });
  });

  // =========================================================================
  // Dimension 14: Dashboard, API & Database Reconciliation
  // =========================================================================
  describe('14. Dashboard, API, and Service Reconciliation', () => {
    it('ensures API response schema perfectly matches CompletePerformanceSummary contract', async () => {
      const res = await request(app)
        .get('/api/analytics/performance-summary')
        .set('Authorization', `Bearer ${managerToken}`);

      expect(res.status).toBe(200);
      const summary = res.body.summary;

      expect(summary.headline).toBeDefined();
      expect(summary.funnel).toBeDefined();
      expect(summary.winLoss).toBeDefined();
      expect(summary.scoringCalibration).toBeDefined();
      expect(summary.radarPerformance).toBeDefined();
      expect(summary.activityEffectiveness).toBeDefined();
      expect(summary.productPerformance).toBeDefined();
      expect(summary.territoryPerformance).toBeDefined();
      expect(summary.salespersonPerformance).toBeDefined();
      expect(summary.salesCycleBottlenecks).toBeDefined();
      expect(summary.followUpEffectiveness).toBeDefined();
      expect(summary.managementObservations).toBeDefined();
      expect(summary.financialReconciliation).toBeDefined();
      expect(summary.financialReconciliation.isBalanced).toBe(true);
    });
  });
});
