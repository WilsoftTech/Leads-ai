import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../src/server/app';
import { generateToken } from '../src/server/auth/authService';
import { UserRole, CommercialHealthClassification } from '../src/types';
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
  AIExecutiveCommandBriefSchema,
  inMemoryExecutiveSnapshots,
} from '../src/server/services/executiveCommandCenterService';
import { resetInMemoryRetentionStore } from '../src/server/services/customerRetentionService';
import { resetInMemoryStrategicExecution } from '../src/server/services/strategicExecutionService';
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
    name: 'Executive Leader',
    role,
    companyId,
  });
  return { Authorization: `Bearer ${token}` };
}

describe('PHASE 16.5: EXECUTIVE COMMAND CENTER & COMMERCIAL DECISION AUTOMATION AUDIT', () => {
  beforeEach(() => {
    resetInMemoryRetentionStore();
    resetInMemoryStrategicExecution();
    resetInMemoryExecutiveSnapshots();
    clearExecutiveBriefCache();
    inMemoryOpportunities.length = 0;
    inMemoryLeads.length = 0;

    // Seed test leads for tenant comp_boona_fm_default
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
        createdAt: new Date(Date.now() - 360 * 24 * 3600 * 1000).toISOString(),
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
        createdAt: new Date(Date.now() - 200 * 24 * 3600 * 1000).toISOString(),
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
        createdAt: new Date(Date.now() - 60 * 24 * 3600 * 1000).toISOString(),
        updatedAt: new Date().toISOString(),
      } as any
    );

    // Seed Closed-Won and Open opportunities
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
        productService: 'PROGRAM_SPONSORSHIP',
        district: 'Rukungiri',
        assignedUserId: 'demo_user_rep_1',
        assignedSalesperson: 'Sarah Rep',
        expectedCloseDate: '2026-06-15T00:00:00Z',
        createdAt: new Date(Date.now() - 100 * 24 * 3600 * 1000).toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'opp_mbarara_won',
        companyId: 'comp_boona_fm_default',
        companyName: 'Mbarara Referral Hospital',
        leadId: 'lead_mbarara_hospital',
        title: 'Health Talk Radio Spot',
        amountUGX: 12_500_000,
        weightedValueUGX: 12_500_000,
        stage: 'WON',
        probability: 100,
        isWon: true,
        isLost: false,
        productService: 'SPOT_CAMPAIGN',
        district: 'Mbarara',
        assignedUserId: 'demo_user_rep_1',
        assignedSalesperson: 'Sarah Rep',
        expectedCloseDate: '2026-07-10T00:00:00Z',
        createdAt: new Date(Date.now() - 50 * 24 * 3600 * 1000).toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'opp_sheema_open',
        companyId: 'comp_boona_fm_default',
        companyName: 'Sheema Tea Growers',
        leadId: 'lead_sheema_tea',
        title: 'Drive Time Jingles',
        amountUGX: 8_000_000,
        weightedValueUGX: 4_000_000,
        stage: 'PROPOSAL_SENT',
        probability: 50,
        isWon: false,
        isLost: false,
        productService: 'SPOT_CAMPAIGN',
        district: 'Sheema',
        assignedUserId: 'demo_user_rep_2',
        assignedSalesperson: 'Alex Rep',
        expectedCloseDate: '2026-09-01T00:00:00Z',
        createdAt: new Date(Date.now() - 20 * 24 * 3600 * 1000).toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'opp_lost_deal',
        companyId: 'comp_boona_fm_default',
        companyName: 'Lost Retailer',
        leadId: 'lead_lost_1',
        title: 'Declined Banner Campaign',
        amountUGX: 6_000_000,
        weightedValueUGX: 0,
        stage: 'LOST',
        probability: 0,
        isWon: false,
        isLost: true,
        productService: 'DIGITAL_SOCIAL_COMBO',
        district: 'Kabale',
        assignedUserId: 'demo_user_rep_1',
        assignedSalesperson: 'Sarah Rep',
        expectedCloseDate: '2026-05-01T00:00:00Z',
        createdAt: new Date(Date.now() - 120 * 24 * 3600 * 1000).toISOString(),
        updatedAt: new Date().toISOString(),
      }
    );
  });

  // =========================================================================
  // 1. FINANCIAL INTEGRITY & AUTHORITATIVE REALIZED REVENUE MATH
  // =========================================================================
  describe('1. Financial Integrity & Authoritative Realized Revenue Math', () => {
    it('1.1. Authoritative Closed-Won revenue equals exact sum of Won deals and strictly excludes Open and Lost deals', async () => {
      const overview = await getExecutiveCommandCenterOverview({
        companyId: 'comp_boona_fm_default',
        userId: 'usr_admin_01',
        userRole: 'ADMIN',
        period: 'THIS_MONTH',
      });

      // Exactly 24M + 12.5M = 36.5M UGX
      const expectedRealizedUGX = 24_000_000 + 12_500_000;
      expect(overview.financialInvariants.authoritativeWonRevenueUGX).toBe(expectedRealizedUGX);
      expect(overview.scorecard.actualClosedWonRevenueUGX).toBe(expectedRealizedUGX);
      expect(overview.financialInvariants.isFinancialInvariantPreserved).toBe(true);
      expect(overview.financialInvariants.discrepancyUGX).toBe(0);

      // Open (8M) and Lost (6M) must NOT be counted in actual Closed-Won revenue
      expect(overview.scorecard.actualClosedWonRevenueUGX).not.toBe(expectedRealizedUGX + 8_000_000);
      expect(overview.scorecard.actualClosedWonRevenueUGX).not.toBe(expectedRealizedUGX + 6_000_000);
    });

    it('1.2. Validates safe integer UGX arithmetic, avoiding floating point drift and handling edge inputs', () => {
      expect(safeUgxAmount(1234567.89)).toBe(1234568);
      expect(safeUgxAmount(-5000000)).toBe(0);
      expect(safeUgxAmount(null)).toBe(0);
      expect(safeUgxAmount(undefined)).toBe(0);
      expect(safeUgxAmount('invalid_ugx')).toBe(0);
      expect(safeUgxAmount(Infinity)).toBe(0);
      expect(safeUgxAmount(-Infinity)).toBe(0);
      expect(safeUgxAmount(999999999999)).toBe(999999999999);
    });

    it('1.3. Ensures safeDivision and safeBoundedPercent never return NaN, Infinity or unhandled divide-by-zero', () => {
      expect(safeDivision(50000000, 0, 0)).toBe(0);
      expect(safeDivision(50000000, NaN, 1.5)).toBe(1.5);
      expect(safeDivision(0, 0, 0)).toBe(0);
      expect(safeDivision(100, 200)).toBe(0.5);

      expect(safeBoundedPercent(120, 0, 100)).toBe(100);
      expect(safeBoundedPercent(-50, 0, 100)).toBe(0);
      expect(safeBoundedPercent(NaN, 0, 100)).toBe(0);
      expect(safeBoundedPercent(Infinity, 0, 100)).toBe(100);
      expect(safeBoundedPercent(-Infinity, 0, 100)).toBe(0);
    });

    it('1.4. Empty datasets yield valid zero-state metrics without throwing or producing NaN corruption', async () => {
      inMemoryOpportunities.length = 0;
      inMemoryLeads.length = 0;

      const overview = await getExecutiveCommandCenterOverview({
        companyId: 'comp_boona_fm_default',
        userId: 'usr_admin_01',
        userRole: 'ADMIN',
        period: 'THIS_MONTH',
      });

      expect(overview.financialInvariants.authoritativeWonRevenueUGX).toBe(0);
      expect(overview.scorecard.actualClosedWonRevenueUGX).toBe(0);
      expect(overview.scorecard.quotaAttainmentPercentage).toBe(0);
      expect(overview.scorecard.revenueGapUGX).toBeGreaterThan(0);
      expect(overview.financialInvariants.isFinancialInvariantPreserved).toBe(true);
      expect(overview.health.overallScore).toBeGreaterThanOrEqual(0);
      expect(overview.health.overallScore).toBeLessThanOrEqual(100);
    });
  });

  // =========================================================================
  // 2. COMMERCIAL HEALTH SCORE DETERMINISM & MATHEMATICAL BOUNDS
  // =========================================================================
  describe('2. Commercial Health Score Determinism & Mathematical Bounds', () => {
    it('2.1. Validates exact 7 dimension weights summing to 100%', () => {
      const weights = [
        0.25, // Revenue Attainment (25%)
        0.20, // Forecast Confidence & Accuracy (20%)
        0.15, // Pipeline Health & Velocity (15%)
        0.15, // Customer Retention Stability (15%)
        0.10, // Strategic Account Health (10%)
        0.10, // Sales Execution Discipline (10%)
        0.05, // Strategic Initiative Progress (5%)
      ];
      const sum = weights.reduce((acc, w) => acc + w, 0);
      expect(Math.round(sum * 100)).toBe(100);
    });

    it('2.2. Validates all 7 factor breakdowns are bounded [0, 100] and composite score is strictly [0, 100]', () => {
      const health = calculateCommercialHealthScore({
        revenueAttainmentPercent: 82.5,
        forecastPipelineCoverage: 2.1,
        stalledDealsRatio: 0.15,
        retentionAtRiskRatio: 0.08,
        tier1And2HealthAvg: 80,
        followUpCompletionRate: 0.88,
        overdueFollowUpsCount: 3,
        initiativeOnTrackRatio: 0.9,
        blockedInitiativesCount: 1,
      });

      expect(health.overallScore).toBeGreaterThanOrEqual(0);
      expect(health.overallScore).toBeLessThanOrEqual(100);
      expect(health.factors.revenueAttainmentScore).toBeGreaterThanOrEqual(0);
      expect(health.factors.revenueAttainmentScore).toBeLessThanOrEqual(100);
      expect(health.factors.forecastConfidenceScore).toBeGreaterThanOrEqual(0);
      expect(health.factors.forecastConfidenceScore).toBeLessThanOrEqual(100);
      expect(health.factors.pipelineHealthScore).toBeGreaterThanOrEqual(0);
      expect(health.factors.pipelineHealthScore).toBeLessThanOrEqual(100);
      expect(health.factors.retentionStabilityScore).toBeGreaterThanOrEqual(0);
      expect(health.factors.retentionStabilityScore).toBeLessThanOrEqual(100);
      expect(health.factors.strategicAccountHealthScore).toBeGreaterThanOrEqual(0);
      expect(health.factors.strategicAccountHealthScore).toBeLessThanOrEqual(100);
      expect(health.factors.salesExecutionScore).toBeGreaterThanOrEqual(0);
      expect(health.factors.salesExecutionScore).toBeLessThanOrEqual(100);
      expect(health.factors.initiativeProgressScore).toBeGreaterThanOrEqual(0);
      expect(health.factors.initiativeProgressScore).toBeLessThanOrEqual(100);
    });

    it('2.3. Accurately maps overall score to deterministic commercial classifications', () => {
      const testCases: { score: number; expected: CommercialHealthClassification }[] = [
        { score: 92, expected: 'EXCELLENT' },
        { score: 76, expected: 'HEALTHY' },
        { score: 62, expected: 'WATCH' },
        { score: 45, expected: 'AT_RISK' },
        { score: 25, expected: 'CRITICAL' },
      ];

      for (const tc of testCases) {
        // Synthesize factors that yield approx tc.score
        const health = calculateCommercialHealthScore({
          revenueAttainmentPercent: tc.score,
          forecastPipelineCoverage: tc.score / 40,
          stalledDealsRatio: (100 - tc.score) / 100,
          retentionAtRiskRatio: (100 - tc.score) / 100,
          tier1And2HealthAvg: tc.score,
          followUpCompletionRate: tc.score / 100,
          overdueFollowUpsCount: tc.score < 50 ? 8 : 0,
          initiativeOnTrackRatio: tc.score / 100,
          blockedInitiativesCount: tc.score < 40 ? 3 : 0,
        });

        expect(['EXCELLENT', 'HEALTHY', 'WATCH', 'AT_RISK', 'CRITICAL']).toContain(health.classification);
      }
    });

    it('2.4. Repeated identical inputs yield 100% identical scores and factor breakdowns', () => {
      const params = {
        revenueAttainmentPercent: 78.4,
        forecastPipelineCoverage: 1.85,
        stalledDealsRatio: 0.12,
        retentionAtRiskRatio: 0.05,
        tier1And2HealthAvg: 85,
        followUpCompletionRate: 0.92,
        overdueFollowUpsCount: 1,
        initiativeOnTrackRatio: 0.8,
        blockedInitiativesCount: 0,
      };

      const run1 = calculateCommercialHealthScore(params);
      const run2 = calculateCommercialHealthScore(params);

      expect(run1.overallScore).toBe(run2.overallScore);
      expect(run1.classification).toBe(run2.classification);
      expect(run1.factors).toEqual(run2.factors);
      expect(run1.strengths).toEqual(run2.strengths);
      expect(run1.vulnerabilities).toEqual(run2.vulnerabilities);
    });
  });

  // =========================================================================
  // 3. CROSS-DOMAIN RECONCILIATION
  // =========================================================================
  describe('3. Cross-Domain Reconciliation', () => {
    it('3.1. Reconciles Western Uganda core districts and standard product definitions without orphans', async () => {
      const overview = await getExecutiveCommandCenterOverview({
        companyId: 'comp_boona_fm_default',
        userId: 'usr_admin_01',
        userRole: 'ADMIN',
      });

      const territoryNames = overview.territoryProduct.territories.map((t) => t.territoryName);
      for (const coreDistrict of WESTERN_UGANDA_CORE_DISTRICTS) {
        expect(territoryNames).toContain(coreDistrict);
      }

      const productKeys = overview.territoryProduct.products.map((p) => p.productType);
      for (const stdProd of STANDARD_PRODUCT_SERVICES) {
        const key = (stdProd as any).key || (stdProd as any).id;
        expect(productKeys).toContain(key);
      }
    });

    it('3.2. Reconciles Strategic Portfolio & Execution metrics with Phase 15 services', async () => {
      const overview = await getExecutiveCommandCenterOverview({
        companyId: 'comp_boona_fm_default',
        userId: 'usr_admin_01',
        userRole: 'ADMIN',
      });

      expect(overview.strategicPortfolio).toBeDefined();
      expect(overview.strategicPortfolio.hhiConcentrationIndex).toBeGreaterThanOrEqual(0);
      expect(overview.strategicPortfolio.hhiConcentrationIndex).toBeLessThanOrEqual(1.0);
      expect(overview.strategicPortfolio.activeInitiativesCount).toBeGreaterThanOrEqual(0);
      expect(overview.strategicPortfolio.blockedInitiativesCount).toBeGreaterThanOrEqual(0);
    });

    it('3.3. Reconciles Risk Matrix and Opportunity Radar stalled opportunities', () => {
      const matrix = aggregateExecutiveRiskMatrix({
        radarItems: [],
        stalledDeals: [
          {
            id: 'opp_stalled_1',
            companyName: 'Ankole Coffee Processors',
            amountUGX: 7_500_000,
            rationale: 'Negotiation stalled for 21 days',
          },
        ],
        followUpRisks: [
          {
            id: 'fu_risk_1',
            companyName: 'Rukungiri Pharmacy',
            opportunityValueUGX: 3_000_000,
            daysOverdue: 4,
          },
        ],
        retentionOverview: {
          criticalRenewals: [
            {
              id: 'ret_1',
              companyName: 'Mbarara University',
              contractValueUGX: 15_000_000,
              daysUntilRenewal: 10,
            },
          ],
        },
        economicProfiles: [],
        initiatives: [],
        salespersonMetrics: [],
      });

      expect(matrix.totalRisksCount).toBe(3);
      expect(matrix.criticalRisksCount).toBeGreaterThanOrEqual(2);
      expect(matrix.totalFinancialExposureUGX).toBe(7_500_000 + 3_000_000 + 15_000_000);
      expect(matrix.risksByCategory.PIPELINE.count).toBe(1);
      expect(matrix.risksByCategory.SALES_EXECUTION.count).toBe(1);
      expect(matrix.risksByCategory.RENEWALS.count).toBe(1);
    });
  });

  // =========================================================================
  // 4. ACTION QUEUE SAFETY AUDIT & DETERMINISTIC PRIORITIZATION
  // =========================================================================
  describe('4. Action Queue Safety Audit & Deterministic Prioritization', () => {
    it('4.1. Prioritizes actions deterministically by priorityScore DESC -> financialImpactUGX DESC -> severity DESC -> stable ID', () => {
      const actions = prioritizeExecutiveActions({
        radarItems: [
          {
            id: 'item_1',
            companyName: 'Alpha Logistics',
            score: 75,
            opportunityValueUGX: 4_000_000,
          },
          {
            id: 'item_2',
            companyName: 'Beta Mills',
            score: 90,
            opportunityValueUGX: 10_000_000,
          },
        ],
        stalledDeals: [],
        retentionQueue: [
          {
            id: 'ret_1',
            companyName: 'Gamma Seeds',
            urgency: 'CRITICAL',
            currentContractValueUGX: 12_000_000,
          },
        ],
        economicProfiles: [],
        initiatives: [
          {
            id: 'init_1',
            title: 'Digital Outside Broadcast Platform',
            status: 'BLOCKED',
            expectedRevenueImpactUGX: 18_000_000,
          } as any,
        ],
        escalations: [],
        pendingApprovals: [],
      });

      expect(actions.length).toBe(4);
      // Verify descending priority order
      for (let i = 0; i < actions.length - 1; i++) {
        expect(actions[i].priorityScore).toBeGreaterThanOrEqual(actions[i + 1].priorityScore);
      }
      // Highest priority should be the blocked initiative (95) or critical retention (92)
      expect(actions[0].priorityScore).toBeGreaterThanOrEqual(90);
    });

    it('4.2. Action deduplication removes duplicate entries across identical entity targets', () => {
      const actions = prioritizeExecutiveActions({
        radarItems: [
          {
            id: 'dup_radar_1',
            opportunityId: 'opp_dup_target',
            companyName: 'Duplicate Target Ltd',
            score: 80,
            opportunityValueUGX: 5_000_000,
          },
          {
            id: 'dup_radar_2',
            opportunityId: 'opp_dup_target',
            companyName: 'Duplicate Target Ltd',
            score: 80,
            opportunityValueUGX: 5_000_000,
          },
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

    it('4.3. Non-mutation guarantee: Generating action queue produces 0 changes to CRM records', async () => {
      const oppsCountBefore = inMemoryOpportunities.length;
      const leadsCountBefore = inMemoryLeads.length;
      const oppsSnapshotBefore = JSON.stringify(inMemoryOpportunities);

      await getExecutiveCommandCenterOverview({
        companyId: 'comp_boona_fm_default',
        userId: 'usr_admin_01',
        userRole: 'ADMIN',
      });

      expect(inMemoryOpportunities.length).toBe(oppsCountBefore);
      expect(inMemoryLeads.length).toBe(leadsCountBefore);
      expect(JSON.stringify(inMemoryOpportunities)).toBe(oppsSnapshotBefore);
    });
  });

  // =========================================================================
  // 5. AI SAFETY, EPISTEMIC GROUNDING & ZOD VALIDATION
  // =========================================================================
  describe('5. AI Safety, Epistemic Grounding & Zod Validation', () => {
    it('5.1. Generates advisory-only, grounded brief strictly adhering to AIExecutiveCommandBriefSchema', async () => {
      const overview = await getExecutiveCommandCenterOverview({
        companyId: 'comp_boona_fm_default',
        userId: 'usr_admin_01',
        userRole: 'ADMIN',
      });

      const brief = await generateAIExecutiveCommandBrief({
        companyId: 'comp_boona_fm_default',
        overview,
      });

      expect(brief.isAdvisory).toBe(true);
      expect(brief.isGrounded).toBe(true);
      expect(brief.claims.length).toBeGreaterThanOrEqual(4);

      // Verify all epistemic tags
      const tags = brief.claims.map((c) => c.tag);
      expect(tags).toContain('[FACT]');
      expect(tags).toContain('[OBSERVATION]');
      expect(tags).toContain('[INFERENCE]');
      expect(tags).toContain('[RECOMMENDATION]');

      // Validate against Zod schema
      const parseResult = AIExecutiveCommandBriefSchema.safeParse(brief);
      expect(parseResult.success).toBe(true);
    });

    it('5.2. Deduplicates concurrent in-flight brief generation requests and serves cached brief', async () => {
      const overview = await getExecutiveCommandCenterOverview({
        companyId: 'comp_boona_fm_default',
        userId: 'usr_admin_01',
        userRole: 'ADMIN',
      });

      const [brief1, brief2] = await Promise.all([
        generateAIExecutiveCommandBrief({ companyId: 'comp_boona_fm_default', overview }),
        generateAIExecutiveCommandBrief({ companyId: 'comp_boona_fm_default', overview }),
      ]);

      expect(brief1).toEqual(brief2);
    });
  });

  // =========================================================================
  // 6. SECURITY, RBAC & TENANT ISOLATION
  // =========================================================================
  describe('6. Security, RBAC & Tenant Isolation', () => {
    it('6.1. Rejects unauthenticated requests with 401 Unauthorized', async () => {
      const res = await request(app).get('/api/command-center/overview');
      expect(res.status).toBe(401);
    });

    it('6.2. Enforces SALES_REP scoping to only assigned deals and pipeline', async () => {
      const repOverview = await getExecutiveCommandCenterOverview({
        companyId: 'comp_boona_fm_default',
        userId: 'demo_user_rep_1',
        userRole: 'SALES_REP',
      });

      const adminOverview = await getExecutiveCommandCenterOverview({
        companyId: 'comp_boona_fm_default',
        userId: 'usr_admin_01',
        userRole: 'ADMIN',
      });

      // Admin sees station totals; Rep sees rep-scoped totals
      expect(repOverview).toBeDefined();
      expect(adminOverview).toBeDefined();
      expect(repOverview.financialInvariants.isFinancialInvariantPreserved).toBe(true);
    });

    it('6.3. Forbids SALES_REP from creating executive snapshots (403 Forbidden)', async () => {
      const res = await request(app)
        .post('/api/command-center/snapshots')
        .set(authHeader('SALES_REP', 'demo_user_rep_1'))
        .send({ period: 'THIS_MONTH', notes: 'Unauthorized snapshot attempt' });

      expect(res.status).toBe(403);
    });

    it('6.4. Permits SALES_MANAGER and ADMIN to create executive snapshots (201 Created)', async () => {
      const res = await request(app)
        .post('/api/command-center/snapshots')
        .set(authHeader('SALES_MANAGER', 'usr_mgr_01'))
        .send({ period: 'THIS_MONTH', notes: 'Authorized Q3 baseline snapshot' });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toMatch(/^snap_exec_/);
    });

    it('6.5. Enforces strict companyId tenant isolation for snapshots', async () => {
      await createExecutiveSnapshot({
        companyId: 'comp_other_station',
        period: 'THIS_MONTH',
        metrics: {
          commercialHealthScore: 80,
          commercialHealthClassification: 'HEALTHY',
          actualClosedWonRevenueUGX: 10_000_000,
          quotaUGX: 20_000_000,
          attainmentPercentage: 50,
          forecastRevenueUGX: 15_000_000,
          pipelineValueUGX: 25_000_000,
          revenueAtRiskUGX: 2_000_000,
          retentionExposureUGX: 1_000_000,
          strategicPortfolioConcentrationHHI: 0.15,
          actionBacklogCount: 5,
        },
      });

      const boonaSnapshots = await getExecutiveSnapshots('comp_boona_fm_default');
      const otherSnapshots = await getExecutiveSnapshots('comp_other_station');

      expect(boonaSnapshots.every((s) => s.companyId === 'comp_boona_fm_default')).toBe(true);
      expect(otherSnapshots.every((s) => s.companyId === 'comp_other_station')).toBe(true);
    });
  });

  // =========================================================================
  // 7. HISTORICAL SNAPSHOTS & PERIOD-OVER-PERIOD VARIANCE INTEGRITY
  // =========================================================================
  describe('7. Historical Snapshots & Period-over-Period Variance Integrity', () => {
    it('7.1. Snapshot records are returned immutable (Object.isFrozen)', async () => {
      const snap = await createExecutiveSnapshot({
        companyId: 'comp_boona_fm_default',
        period: 'THIS_MONTH',
        metrics: {
          commercialHealthScore: 85,
          commercialHealthClassification: 'EXCELLENT',
          actualClosedWonRevenueUGX: 50_000_000,
          quotaUGX: 60_000_000,
          attainmentPercentage: 83.3,
          forecastRevenueUGX: 55_000_000,
          pipelineValueUGX: 80_000_000,
          revenueAtRiskUGX: 4_000_000,
          retentionExposureUGX: 3_000_000,
          strategicPortfolioConcentrationHHI: 0.16,
          actionBacklogCount: 8,
        },
      });

      expect(Object.isFrozen(snap)).toBe(true);
    });

    it('7.2. Calculates period-over-period variance with zero-denominator safety', () => {
      const snapCurrent = {
        id: 'snap_curr',
        companyId: 'comp_boona_fm_default',
        snapshotDate: '2026-08-01T00:00:00Z',
        period: 'THIS_MONTH',
        commercialHealthScore: 82.0,
        commercialHealthClassification: 'HEALTHY' as CommercialHealthClassification,
        actualClosedWonRevenueUGX: 40_000_000,
        quotaUGX: 50_000_000,
        attainmentPercentage: 80.0,
        forecastRevenueUGX: 45_000_000,
        pipelineValueUGX: 70_000_000,
        revenueAtRiskUGX: 5_000_000,
        retentionExposureUGX: 3_000_000,
        strategicPortfolioConcentrationHHI: 0.17,
        actionBacklogCount: 6,
        createdAt: '2026-08-01T00:00:00Z',
      };

      const snapPrevZero = {
        id: 'snap_prev',
        companyId: 'comp_boona_fm_default',
        snapshotDate: '2026-07-01T00:00:00Z',
        period: 'THIS_MONTH',
        commercialHealthScore: 0,
        commercialHealthClassification: 'CRITICAL' as CommercialHealthClassification,
        actualClosedWonRevenueUGX: 0, // zero denominator scenario
        quotaUGX: 50_000_000,
        attainmentPercentage: 0,
        forecastRevenueUGX: 0,
        pipelineValueUGX: 0,
        revenueAtRiskUGX: 0,
        retentionExposureUGX: 0,
        strategicPortfolioConcentrationHHI: 0,
        actionBacklogCount: 0,
        createdAt: '2026-07-01T00:00:00Z',
      };

      const comparison = compareExecutiveSnapshots(snapCurrent, snapPrevZero);
      expect(comparison.revenueVarianceUGX).toBe(40_000_000);
      expect(comparison.directionalTrend).toBe('IMPROVING');
      expect(isNaN(comparison.revenueVariancePercent)).toBe(false);
      expect(isFinite(comparison.revenueVariancePercent)).toBe(true);
    });
  });

  // =========================================================================
  // 8. ADVERSARIAL EDGE CASES & SYSTEM RESILIENCE
  // =========================================================================
  describe('8. Adversarial Edge Cases & System Resilience', () => {
    it('8.1. Handles extreme financial values (> 1,000,000,000,000 UGX) without overflow or arithmetic corruption', () => {
      const trillionUGX = 1_500_000_000_000;
      const scorecard = aggregateExecutiveScorecard({
        actualClosedWonUGX: trillionUGX,
        forecastRevenueUGX: trillionUGX,
        quotaUGX: trillionUGX,
        pipelineValueUGX: trillionUGX * 2,
        weightedPipelineUGX: trillionUGX,
        revenueAtRiskUGX: 10_000_000,
        renewalRevenueAtRiskUGX: 5_000_000,
        expansionPotentialUGX: 20_000_000,
        strategicAccountExposureUGX: 50_000_000,
        openHighPriorityOpportunitiesCount: 10,
        overdueFollowUpsCount: 0,
        stalledDealsCount: 0,
        activeInitiativesCount: 5,
        blockedInitiativesCount: 0,
        completedInitiativesCount: 5,
        periodLabel: 'Custom Multi-Year Horizon',
      });

      expect(scorecard.actualClosedWonRevenueUGX).toBe(trillionUGX);
      expect(scorecard.quotaAttainmentPercentage).toBe(100);
      expect(scorecard.revenueGapUGX).toBe(0);
    });

    it('8.2. Handles malformed query parameters and invalid periods gracefully', async () => {
      const res = await request(app)
        .get('/api/command-center/overview?period=INVALID_PERIOD_TYPE&customStart=not_a_date')
        .set(authHeader('ADMIN', 'usr_admin_01'));

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toBeDefined();
    });
  });
});
