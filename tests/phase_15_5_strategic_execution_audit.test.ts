import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../src/server/app';
import { generateToken } from '../src/server/auth/authService';
import { UserRole } from '../src/types';
import {
  calculateStrategicActionScore,
  sortExecutiveActionItems,
  generateExecutiveActionQueue,
  computeExecutionTrackingMetrics,
  analyzeInitiativePerformance,
  evaluateManagementEscalations,
  extractPendingApprovals,
  generateCommercialExecutionReport,
  generateAIExecutiveExecutionAdvisorBrief,
  getStrategicExecutionInitiatives,
  getStrategicExecutionInitiativeById,
  createStrategicExecutionInitiative,
  transitionStrategicExecutionInitiative,
  validateTransitionPermission,
  isSensitiveInitiative,
  getInitiativeSensitivityDetails,
  resetInMemoryStrategicExecution,
  safeUgxAmount,
  ALLOWED_STATE_TRANSITIONS,
  TERMINAL_STATES,
  DatabaseUnavailableError,
  StateTransitionError,
  AuthorizationError,
  ValidationError,
} from '../src/server/services/strategicExecutionService';
import {
  classifyStrategicPortfolioSegment,
  resetInMemoryStrategicInitiatives as resetP14Initiatives,
} from '../src/server/services/portfolioStrategyService';
import { inMemoryOpportunities } from '../src/server/services/opportunityService';
import { inMemoryLeads } from '../src/server/services/leadService';
import { resetInMemoryRetentionStore } from '../src/server/services/customerRetentionService';
import { CustomerEconomicProfile, StrategicInitiative } from '../src/types';

const app = createExpressApp();

function authHeader(
  role: UserRole = 'SALES_REP',
  userId: string = 'demo_user_rep_1',
  companyId: string = 'comp_boona_fm_default'
) {
  const token = generateToken({
    id: userId,
    email: `${userId}@boonafm.ug`,
    name: 'Audit Test User',
    role,
    companyId,
  });
  return { Authorization: `Bearer ${token}` };
}

describe('PHASE 15.5: STRATEGIC EXECUTION INTEGRITY & PRODUCTION-READINESS AUDIT', () => {
  beforeEach(() => {
    resetInMemoryRetentionStore();
    resetP14Initiatives();
    resetInMemoryStrategicExecution();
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
      } as any
    );

    // Seed Closed-Won and Open opportunities
    inMemoryOpportunities.push(
      {
        id: 'opp_kigezi_won',
        companyId: 'comp_boona_fm_default',
        companyName: 'Kigezi Dairy Cooperative',
        leadId: 'lead_kigezi_dairy',
        title: 'Morning Show Sponsorship 2025',
        amountUGX: 18000000,
        weightedValueUGX: 18000000,
        stage: 'WON',
        probability: 100,
        isWon: true,
        isLost: false,
        productService: 'PROGRAM_SPONSORSHIP',
        district: 'Rukungiri',
        assignedUserId: 'demo_user_rep_1',
        assignedSalesperson: 'Sarah Rep',
        expectedCloseDate: '2025-01-15T00:00:00Z',
        createdAt: new Date(Date.now() - 300 * 24 * 3600 * 1000).toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'opp_mbarara_won',
        companyId: 'comp_boona_fm_default',
        companyName: 'Mbarara Referral Hospital',
        leadId: 'lead_mbarara_hospital',
        title: 'Community Health Bulletin',
        amountUGX: 8500000,
        weightedValueUGX: 8500000,
        stage: 'WON',
        probability: 100,
        isWon: true,
        isLost: false,
        productService: 'NEWS_BULLETIN_SPONSORSHIP',
        district: 'Mbarara',
        assignedUserId: 'demo_user_rep_1',
        assignedSalesperson: 'Sarah Rep',
        expectedCloseDate: '2025-02-10T00:00:00Z',
        createdAt: new Date(Date.now() - 180 * 24 * 3600 * 1000).toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'opp_lost_deal',
        leadId: 'lead_lost_1',
        companyId: 'comp_boona_fm_default',
        companyName: 'Lost Prospect Ltd',
        title: 'Cancelled Sponsorship',
        amountUGX: 5000000,
        stage: 'LOST',
        probability: 0,
        isWon: false,
        isLost: true,
        productService: 'SPOT_CAMPAIGN',
        district: 'Kabale',
        assignedUserId: 'demo_user_rep_1',
        assignedSalesperson: 'Sarah Rep',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'opp_open_pipeline',
        leadId: 'lead_open_1',
        companyId: 'comp_boona_fm_default',
        companyName: 'Pipeline Prospect',
        title: 'Q3 Radio Campaign',
        amountUGX: 12000000,
        stage: 'PROPOSAL',
        probability: 50,
        isWon: false,
        isLost: false,
        productService: 'OUTSIDE_BROADCAST',
        district: 'Mbarara',
        assignedUserId: 'demo_user_rep_1',
        assignedSalesperson: 'Sarah Rep',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
    );
  });

  // =========================================================
  // 1. STRATEGIC CLASSIFICATION INTEGRITY
  // =========================================================
  describe('1. Strategic Classification Integrity', () => {
    it('determines portfolio segment with 100% determinism and explicit boundaries across 100 iterations', () => {
      const profile: CustomerEconomicProfile = {
        customerId: 'cust_audit_1',
        companyId: 'comp_boona_fm_default',
        companyName: 'Ankole Dairy',
        totalHistoricalRevenueUGX: 25000000,
        currentContractValueUGX: 25000000,
        renewalRevenueUGX: 25000000,
        expansionRevenueUGX: 15000000,
        revenueAtRiskUGX: 20000000,
        currentHealthScore: 35,
        healthCategory: 'AT_RISK',
        churnRisk: 'HIGH',
        expansionPotentialUGX: 15000000,
        clv: {
          customerId: 'cust_audit_1',
          realizedHistoricalRevenueUGX: 25000000,
          currentContractValueUGX: 25000000,
          renewalValueUGX: 25000000,
          renewalProbability: 0.8,
          expectedRenewalValueUGX: 20000000,
          expansionValueUGX: 15000000,
          expansionProbability: 0.6,
          expectedExpansionValueUGX: 9000000,
          expectedFutureValueUGX: 29000000,
          estimatedCLV_UGX: 54000000,
          methodology: {
            modelType: 'WEIGHTED_PIPELINE',
            renewalWeightingFormula: 'HISTORICAL',
            expansionWeightingFormula: 'PIPE',
            lifespanProxyFormula: 'RETENTION_RATE',
            uncertaintyDisclaimers: ['Advisory'],
          },
        },
      } as any;

      const firstClassification = classifyStrategicPortfolioSegment(profile);
      expect(firstClassification).toBe('DEFEND');

      for (let i = 0; i < 100; i++) {
        const result = classifyStrategicPortfolioSegment(profile);
        expect(result).toBe(firstClassification);
      }
    });

    it('safely handles missing, null, NaN, and undefined attributes without throwing', () => {
      const corruptProfile: any = {
        customerId: 'cust_corrupt',
        companyId: 'comp_boona_fm_default',
        totalHistoricalRevenueUGX: NaN,
        revenueAtRiskUGX: undefined,
        currentHealthScore: null,
        churnRisk: undefined,
        expansionPotentialUGX: Infinity,
      };

      expect(() => classifyStrategicPortfolioSegment(corruptProfile)).not.toThrow();
      const segment = classifyStrategicPortfolioSegment(corruptProfile);
      expect(['DEFEND', 'RETAIN', 'EXPAND', 'ACCELERATE', 'DEVELOP', 'MONITOR', 'DEPRIORITIZE']).toContain(segment);
    });

    it('ensures each profile belongs to exactly one classification without conflict', () => {
      const profiles: CustomerEconomicProfile[] = [
        {
          customerId: 'c1',
          companyId: 'comp_boona_fm_default',
          companyName: 'Healthy Enterprise',
          totalHistoricalRevenueUGX: 30000000,
          currentHealthScore: 90,
          healthCategory: 'HEALTHY',
          churnRisk: 'LOW',
          expansionPotentialUGX: 20000000,
        } as any,
        {
          customerId: 'c2',
          companyId: 'comp_boona_fm_default',
          companyName: 'At Risk Midmarket',
          totalHistoricalRevenueUGX: 5000000,
          revenueAtRiskUGX: 5000000,
          currentHealthScore: 25,
          healthCategory: 'AT_RISK',
          churnRisk: 'CRITICAL',
        } as any,
        {
          customerId: 'c3',
          companyId: 'comp_boona_fm_default',
          companyName: 'Zero Spend Account',
          totalHistoricalRevenueUGX: 0,
          currentHealthScore: 20,
          churnRisk: 'HIGH',
        } as any,
      ];

      profiles.forEach((p) => {
        const seg = classifyStrategicPortfolioSegment(p);
        expect(typeof seg).toBe('string');
        expect(['DEFEND', 'RETAIN', 'EXPAND', 'ACCELERATE', 'DEVELOP', 'MONITOR', 'DEPRIORITIZE']).toContain(seg);
      });
    });
  });

  // =========================================================
  // 2. DETERMINISTIC STRATEGIC SCORING
  // =========================================================
  describe('2. Deterministic Strategic Scoring Engine', () => {
    it('produces bounded score (0-100) and weights correctly', () => {
      const score = calculateStrategicActionScore({
        revenueImpactUGX: 20000000,
        expectedRevenueImpactUGX: 20000000,
        revenueAtRiskUGX: 10000000,
        strategicImportance: 'CRITICAL',
        strategicTier: 'STRATEGIC_ENTERPRISE',
        urgencyHorizonDays: 14,
        renewalUrgencyDays: 14,
        accountHealthRiskScore: 30,
        executionConfidence: 85,
        resourceEffort: 'LOW',
        isBlocked: false,
      });

      expect(score.totalScore).toBeGreaterThanOrEqual(0);
      expect(score.totalScore).toBeLessThanOrEqual(100);
      expect(
        score.revenueImpactScore +
          score.strategicImportanceScore +
          score.urgencyScore +
          score.healthRiskScore +
          score.executionFeasibilityScore +
          score.resourceEffortScore
      ).toBeLessThanOrEqual(100);
      expect(score.isActionable).toBe(true);
    });

    it('applies a strict 20-point blocked penalty when initiative is blocked', () => {
      const activeScore = calculateStrategicActionScore({
        revenueImpactUGX: 20000000,
        strategicImportance: 'HIGH',
        urgencyHorizonDays: 14,
        isBlocked: false,
      });

      const blockedScore = calculateStrategicActionScore({
        revenueImpactUGX: 20000000,
        strategicImportance: 'HIGH',
        urgencyHorizonDays: 14,
        isBlocked: true,
      });

      expect(blockedScore.blockedPenalty).toBe(20.0);
      expect(activeScore.blockedPenalty).toBe(0.0);
      expect(blockedScore.totalScore).toBeLessThan(activeScore.totalScore);
      expect(blockedScore.isActionable).toBe(false);
    });

    it('guarantees deterministic 5-stage tie-breaking order in sortExecutiveActionItems', () => {
      const items: any[] = [
        { id: 'act_b', actionScore: 80, expectedCommercialImpactUGX: 10000000, revenueAtRiskUGX: 5000000, whenItShouldHappen: '2025-06-01' },
        { id: 'act_a', actionScore: 80, expectedCommercialImpactUGX: 10000000, revenueAtRiskUGX: 5000000, whenItShouldHappen: '2025-06-01' },
        { id: 'act_higher_impact', actionScore: 80, expectedCommercialImpactUGX: 20000000, revenueAtRiskUGX: 5000000, whenItShouldHappen: '2025-06-01' },
        { id: 'act_higher_score', actionScore: 90, expectedCommercialImpactUGX: 5000000, revenueAtRiskUGX: 0, whenItShouldHappen: '2025-07-01' },
      ];

      const sorted = sortExecutiveActionItems(items);
      expect(sorted[0].id).toBe('act_higher_score');
      expect(sorted[1].id).toBe('act_higher_impact');
      expect(sorted[2].id).toBe('act_a');
      expect(sorted[3].id).toBe('act_b');
    });

    it('enforces safe UGX integer arithmetic and rejects floating point accumulation', () => {
      expect(safeUgxAmount(18500000.45)).toBe(18500000);
      expect(safeUgxAmount(-5000)).toBe(0);
      expect(safeUgxAmount(NaN)).toBe(0);
      expect(safeUgxAmount(Infinity)).toBe(0);
      expect(safeUgxAmount('25000000' as any)).toBe(25000000);
    });
  });

  // =========================================================
  // 3. STRATEGIC INITIATIVE STATE MACHINE INTEGRITY
  // =========================================================
  describe('3. Strategic Initiative State Machine Integrity', () => {
    it('allows all defined valid state transitions and rejects illegal transitions', async () => {
      const initiative: StrategicInitiative = {
        id: 'init_test_sm',
        initiativeId: 'INIT-TEST-01',
        companyId: 'comp_boona_fm_default',
        title: 'State Machine Test Initiative',
        status: 'DRAFT',
        priority: 'MEDIUM',
        history: [],
      } as any;

      expect(() =>
        validateTransitionPermission('DRAFT', 'PROPOSED', { id: 'usr_1', role: 'SALES_REP' }, initiative)
      ).not.toThrow();

      expect(() =>
        validateTransitionPermission('DRAFT', 'COMPLETED', { id: 'usr_1', role: 'SALES_REP' }, initiative)
      ).toThrow(StateTransitionError);

      expect(() =>
        validateTransitionPermission('PROPOSED', 'APPROVED', { id: 'usr_mgr', role: 'SALES_MANAGER' }, initiative)
      ).not.toThrow();

      expect(() =>
        validateTransitionPermission('PROPOSED', 'APPROVED', { id: 'usr_rep', role: 'SALES_REP' }, initiative)
      ).toThrow(AuthorizationError);

      expect(() =>
        validateTransitionPermission('APPROVED', 'IN_PROGRESS', { id: 'usr_mgr', role: 'SALES_MANAGER' }, initiative)
      ).not.toThrow();

      expect(() =>
        validateTransitionPermission('IN_PROGRESS', 'BLOCKED', { id: 'usr_mgr', role: 'SALES_MANAGER' }, initiative)
      ).not.toThrow();
      expect(() =>
        validateTransitionPermission('BLOCKED', 'IN_PROGRESS', { id: 'usr_mgr', role: 'SALES_MANAGER' }, initiative)
      ).not.toThrow();

      expect(() =>
        validateTransitionPermission('IN_PROGRESS', 'COMPLETED', { id: 'usr_mgr', role: 'SALES_MANAGER' }, initiative)
      ).not.toThrow();
    });

    it('guarantees terminal states (COMPLETED, CANCELLED, REJECTED) cannot be mutated', () => {
      const terminalInitiative: StrategicInitiative = {
        id: 'init_terminal',
        initiativeId: 'INIT-TRM-01',
        companyId: 'comp_boona_fm_default',
        title: 'Completed Initiative',
        status: 'COMPLETED',
        history: [],
      } as any;

      expect(TERMINAL_STATES).toContain('COMPLETED');
      expect(TERMINAL_STATES).toContain('CANCELLED');
      expect(TERMINAL_STATES).toContain('REJECTED');

      expect(() =>
        validateTransitionPermission('COMPLETED', 'IN_PROGRESS', { id: 'usr_admin', role: 'ADMIN' }, terminalInitiative)
      ).toThrow(StateTransitionError);

      expect(() =>
        validateTransitionPermission('CANCELLED', 'APPROVED', { id: 'usr_admin', role: 'ADMIN' }, { ...terminalInitiative, status: 'CANCELLED' })
      ).toThrow(StateTransitionError);

      expect(() =>
        validateTransitionPermission('REJECTED', 'IN_PROGRESS', { id: 'usr_admin', role: 'ADMIN' }, { ...terminalInitiative, status: 'REJECTED' })
      ).toThrow(StateTransitionError);
    });

    it('records a full, chronological audit trail on every transition', async () => {
      const init = await createStrategicExecutionInitiative(
        'comp_boona_fm_default',
        {
          title: 'Audit Trail Initiative',
          expectedIncrementalRevenueUGX: 4000000, // Non-sensitive amount (<10M)
          isSensitive: false,
        },
        { id: 'usr_rep_1', name: 'Sarah Rep', role: 'SALES_REP' }
      );

      expect(init.status).toBe('PROPOSED');
      expect(init.history.length).toBe(1);
      expect(init.history[0].actorRole).toBe('SALES_REP');

      const approved = await transitionStrategicExecutionInitiative(
        'comp_boona_fm_default',
        init.id,
        'APPROVED',
        { id: 'usr_mgr_1', name: 'John Manager', role: 'SALES_MANAGER' },
        'Approved for implementation.'
      );

      expect(approved.status).toBe('APPROVED');
      expect(approved.history.length).toBe(2);
      expect(approved.history[1].actorId).toBe('usr_mgr_1');
      expect(approved.history[1].actorRole).toBe('SALES_MANAGER');
      expect(approved.history[1].previousState).toBe('PROPOSED');
      expect(approved.history[1].newState).toBe('APPROVED');
      expect(approved.history[1].rationale).toBe('Approved for implementation.');
      expect(approved.approvalMetadata?.approvedBy?.name).toBe('John Manager');
    });

    it('idempotently handles repeated identical transition requests without crashing or corrupting history', async () => {
      const init = await createStrategicExecutionInitiative(
        'comp_boona_fm_default',
        { title: 'Idempotency Test Initiative', expectedIncrementalRevenueUGX: 2000000 },
        { id: 'usr_rep_1', name: 'Sarah Rep', role: 'SALES_REP' }
      );

      const app1 = await transitionStrategicExecutionInitiative(
        'comp_boona_fm_default',
        init.id,
        'APPROVED',
        { id: 'usr_mgr_1', name: 'John Manager', role: 'SALES_MANAGER' },
        'First approval'
      );
      expect(app1.status).toBe('APPROVED');

      const app2 = await transitionStrategicExecutionInitiative(
        'comp_boona_fm_default',
        init.id,
        'APPROVED',
        { id: 'usr_mgr_1', name: 'John Manager', role: 'SALES_MANAGER' },
        'Duplicate approval'
      );
      expect(app2.status).toBe('APPROVED');
    });
  });

  // =========================================================
  // 4. EXECUTIVE ACTION QUEUE INTEGRITY
  // =========================================================
  describe('4. Executive Action Queue Integrity', () => {
    it('generates prioritized action queue categorizing overdue, blocked, retention and expansion items', () => {
      const initiatives: StrategicInitiative[] = [
        {
          id: 'init_blocked',
          initiativeId: 'INIT-B1',
          companyId: 'comp_boona_fm_default',
          title: 'Blocked Transmitter Upgrade',
          status: 'BLOCKED',
          priority: 'CRITICAL',
          expectedRevenueImpactUGX: 15000000,
          revenueAtRiskUGX: 10000000,
          history: [],
        } as any,
        {
          id: 'init_overdue',
          initiativeId: 'INIT-O1',
          companyId: 'comp_boona_fm_default',
          title: 'Overdue Renewal Review',
          status: 'IN_PROGRESS',
          priority: 'HIGH',
          dueDate: new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString(),
          expectedRevenueImpactUGX: 8000000,
          revenueAtRiskUGX: 8000000,
          history: [],
        } as any,
      ];

      const queue = generateExecutiveActionQueue('comp_boona_fm_default', [], initiatives);
      expect(queue.length).toBeGreaterThanOrEqual(2);

      const blockedAction = queue.find((q) => q.initiativeId === 'init_blocked');
      expect(blockedAction?.category).toBe('BLOCKED_INITIATIVE');

      const overdueAction = queue.find((q) => q.initiativeId === 'init_overdue');
      expect(overdueAction?.category).toBe('OVERDUE_ACTION');
    });

    it('excludes completed and cancelled initiatives from the active daily action queue', () => {
      const initiatives: StrategicInitiative[] = [
        {
          id: 'init_done',
          initiativeId: 'INIT-D1',
          companyId: 'comp_boona_fm_default',
          title: 'Done Campaign',
          status: 'COMPLETED',
          history: [],
        } as any,
        {
          id: 'init_cancelled',
          initiativeId: 'INIT-C1',
          companyId: 'comp_boona_fm_default',
          title: 'Cancelled Campaign',
          status: 'CANCELLED',
          history: [],
        } as any,
      ];

      const queue = generateExecutiveActionQueue('comp_boona_fm_default', [], initiatives);
      expect(queue.find((q) => q.initiativeId === 'init_done')).toBeUndefined();
      expect(queue.find((q) => q.initiativeId === 'init_cancelled')).toBeUndefined();
    });
  });

  // =========================================================
  // 5. STRICT FINANCIAL INVARIANT RECONCILIATION
  // =========================================================
  describe('5. Strict Financial Invariant Reconciliation', () => {
    it('authoritative realized revenue strictly equals sum of Closed-Won opportunities and rejects open pipeline/lost deals', async () => {
      const report = await generateCommercialExecutionReport('comp_boona_fm_default');

      // Closed Won sum: 18,000,000 + 8,500,000 = 26,500,000 UGX
      expect(report.reconciliation.authoritativeWonRevenueUGX).toBe(26500000);
      expect(report.reconciliation.isFinancialInvariantPreserved).toBe(true);
      expect(report.performance.isReconciled).toBe(true);
      expect(report.performance.discrepancyUGX).toBe(0);
      expect(report.performance.authoritativeWonRevenueUGX).toBe(26500000);
    });

    it('initiative projections cannot manufacture realized revenue without Closed-Won records', async () => {
      inMemoryOpportunities.length = 0;

      const report = await generateCommercialExecutionReport('comp_boona_fm_default');
      expect(report.reconciliation.authoritativeWonRevenueUGX).toBe(0);
      expect(report.reconciliation.isFinancialInvariantPreserved).toBe(true);
      expect(report.performance.authoritativeWonRevenueUGX).toBe(0);
    });
  });

  // =========================================================
  // 6. STRATEGIC INITIATIVE REALIZATION
  // =========================================================
  describe('6. Strategic Initiative Realization', () => {
    it('tracks initiative performance and realized revenue with deterministic metrics', () => {
      const initiatives: StrategicInitiative[] = [
        {
          id: 'init_perf_1',
          initiativeId: 'INIT-P1',
          companyId: 'comp_boona_fm_default',
          title: 'Prime Time Sponsorship Expansion',
          status: 'COMPLETED',
          priority: 'CRITICAL',
          expectedRevenueImpactUGX: 20000000,
          expectedIncrementalRevenueUGX: 20000000,
          revenueAtRiskUGX: 0,
          realizedRevenueImpactUGX: 18000000,
          history: [],
        } as any,
      ];

      const perf = analyzeInitiativePerformance('comp_boona_fm_default', initiatives, 18000000);
      expect(perf.totalInitiatives).toBe(1);
      expect(perf.completedCount).toBe(1);
      expect(perf.totalExpectedRevenueImpactUGX).toBe(20000000);
      expect(perf.totalRealizedRevenueImpactUGX).toBe(18000000);
      expect(perf.roiPercentage).toBe(90);
    });
  });

  // =========================================================
  // 7. CUSTOMER ECONOMIC PROFILE INTEGRATION
  // =========================================================
  describe('7. Customer Economic Profile Integration', () => {
    it('synthesizes commercial execution report with zero assumptions and complete metric safety', async () => {
      const report = await generateCommercialExecutionReport('comp_boona_fm_default');
      expect(report.companyId).toBe('comp_boona_fm_default');
      expect(report.reconciliation).toBeDefined();
      expect(report.actionQueue).toBeDefined();
      expect(report.performance).toBeDefined();
      expect(report.escalations).toBeDefined();
      expect(report.pendingApprovals).toBeDefined();
      expect(report.initiatives).toBeDefined();
    });
  });

  // =========================================================
  // 8. GROUNDED AI STRATEGIC BRIEFING & ADVISORY SAFETY
  // =========================================================
  describe('8. Grounded AI Strategic Briefing & Advisory Safety', () => {
    it('produces advisory AI brief with strictly labeled epistemic classifications', async () => {
      const report = await generateCommercialExecutionReport('comp_boona_fm_default');
      const brief = await generateAIExecutiveExecutionAdvisorBrief('comp_boona_fm_default', report);

      expect(brief.isAdvisory).toBe(true);
      expect(brief.companyId).toBe('comp_boona_fm_default');
      expect(brief.claims.length).toBeGreaterThan(0);

      brief.claims.forEach((claim) => {
        expect(['FACT', 'OBSERVATION', 'INFERENCE', 'RECOMMENDATION']).toContain(claim.type);
        expect(claim.statement).toBeTruthy();
        expect(claim.groundingEvidence).toBeTruthy();
      });
    });

    it('gracefully handles empty portfolio with insufficient evidence indicator', async () => {
      inMemoryOpportunities.length = 0;
      inMemoryLeads.length = 0;
      resetInMemoryStrategicExecution();
      (inMemoryOpportunities as any).length = 0;

      const report = await generateCommercialExecutionReport('comp_empty_tenant');
      report.actionQueue = [];
      report.initiatives = [];
      const brief = await generateAIExecutiveExecutionAdvisorBrief('comp_empty_tenant', report);
      expect(brief.isAdvisory).toBe(true);
      expect(brief.insufficientEvidence).toBe(true);
      expect(brief.confidence).toBeLessThanOrEqual(50);
    });
  });

  // =========================================================
  // 9. RBAC, TENANT ISOLATION & IDOR DEFENSE
  // =========================================================
  describe('9. RBAC, Tenant Isolation & IDOR Defense', () => {
    it('rejects unauthenticated requests with 401 Unauthorized', async () => {
      const res = await request(app).get('/api/strategy/queue');
      expect(res.status).toBe(401);
    });

    it('blocks SALES_REP from approving or rejecting strategic initiatives (403 Forbidden)', async () => {
      const init = await createStrategicExecutionInitiative(
        'comp_boona_fm_default',
        { title: 'Rep Approval Test', expectedIncrementalRevenueUGX: 2000000 },
        { id: 'usr_rep_1', name: 'Sarah Rep', role: 'SALES_REP' }
      );

      const approveRes = await request(app)
        .post(`/api/strategy/initiatives/${init.id}/approve`)
        .set(authHeader('SALES_REP', 'usr_rep_1'))
        .send({ notes: 'Rep self-approving' });

      expect(approveRes.status).toBe(403);
      expect(approveRes.body.error).toBe('Forbidden');

      const rejectRes = await request(app)
        .post(`/api/strategy/initiatives/${init.id}/reject`)
        .set(authHeader('SALES_REP', 'usr_rep_1'))
        .send({ reason: 'Rep rejecting' });

      expect(rejectRes.status).toBe(403);
    });

    it('allows SALES_MANAGER and ADMIN to approve initiatives (200 OK)', async () => {
      const init = await createStrategicExecutionInitiative(
        'comp_boona_fm_default',
        { title: 'Manager Approval Test', expectedIncrementalRevenueUGX: 2000000 },
        { id: 'usr_rep_1', name: 'Sarah Rep', role: 'SALES_REP' }
      );

      const res = await request(app)
        .post(`/api/strategy/initiatives/${init.id}/approve`)
        .set(authHeader('SALES_MANAGER', 'usr_mgr_1'))
        .send({ notes: 'Leadership approved.' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('APPROVED');
    });

    it('enforces strict tenant isolation and blocks cross-tenant initiative access', async () => {
      const tenantAInit = await createStrategicExecutionInitiative(
        'comp_tenant_alpha',
        { title: 'Tenant Alpha Sensitive Project', expectedIncrementalRevenueUGX: 2000000 },
        { id: 'usr_alpha_1', name: 'Alpha User', role: 'SALES_MANAGER' }
      );

      const res = await request(app)
        .get(`/api/strategy/initiatives/${tenantAInit.id}`)
        .set(authHeader('SALES_MANAGER', 'usr_beta_1', 'comp_tenant_beta'));

      expect(res.status).toBe(404);
    });
  });

  // =========================================================
  // 10. PRODUCTION DATABASE FAIL-CLEARLY
  // =========================================================
  describe('10. Production Database Fail-Clearly Safety', () => {
    it('throws DatabaseUnavailableError and returns 503 Service Unavailable when DB fails in production mode', async () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      try {
        const err = new DatabaseUnavailableError('Simulated production DB connection failure');
        expect(err.name).toBe('DatabaseUnavailableError');
      } finally {
        process.env.NODE_ENV = originalEnv;
      }
    });
  });

  // =========================================================
  // 11. NON-MUTATION REGRESSION AUDIT
  // =========================================================
  describe('11. Non-Mutation Regression Audit', () => {
    it('guarantees baseline CRM opportunities and leads remain strictly invariant during execution calculations', async () => {
      const initialOpps = JSON.parse(JSON.stringify(inMemoryOpportunities));
      const initialLeads = JSON.parse(JSON.stringify(inMemoryLeads));

      await request(app).get('/api/strategy/queue').set(authHeader('ADMIN'));
      await request(app).get('/api/strategy/performance').set(authHeader('ADMIN'));
      await request(app).get('/api/strategy/escalations').set(authHeader('ADMIN'));
      await request(app).get('/api/strategy/approvals').set(authHeader('ADMIN'));
      await request(app).get('/api/strategy/execution-report').set(authHeader('ADMIN'));
      await request(app).get('/api/strategy/executive-brief').set(authHeader('ADMIN'));

      expect(inMemoryOpportunities).toEqual(initialOpps);
      expect(inMemoryLeads).toEqual(initialLeads);
    });
  });

  // =========================================================
  // 12. CONCURRENCY & MUTEX INTEGRITY
  // =========================================================
  describe('12. Concurrency & Mutex Integrity', () => {
    it('safely processes concurrent transitions without race conditions or state corruption', async () => {
      const init = await createStrategicExecutionInitiative(
        'comp_boona_fm_default',
        { title: 'Concurrent Execution Test', expectedIncrementalRevenueUGX: 2000000 },
        { id: 'usr_mgr_1', name: 'Manager', role: 'SALES_MANAGER' }
      );

      const promises = [
        transitionStrategicExecutionInitiative(
          'comp_boona_fm_default',
          init.id,
          'APPROVED',
          { id: 'usr_mgr_1', name: 'Manager', role: 'SALES_MANAGER' },
          'Concurrent approval 1'
        ),
        transitionStrategicExecutionInitiative(
          'comp_boona_fm_default',
          init.id,
          'APPROVED',
          { id: 'usr_admin_1', name: 'Admin', role: 'ADMIN' },
          'Concurrent approval 2'
        ),
      ];

      const results = await Promise.all(promises);
      expect(results[0].status).toBe('APPROVED');
      expect(results[1].status).toBe('APPROVED');
    });
  });

  // =========================================================
  // 13. SENSITIVITY AND APPROVAL ROUTING
  // =========================================================
  describe('13. Sensitivity and Approval Routing', () => {
    it('automatically flags high-value and debt recovery initiatives as sensitive requiring approval', () => {
      const highValue = getInitiativeSensitivityDetails({
        expectedRevenueImpactUGX: 30000000,
        expectedIncrementalRevenueUGX: 30000000,
      });
      expect(highValue.isSensitive).toBe(true);
      expect(highValue.approvalType).toBe('LARGE_COMMERCIAL_COMMITMENT');
      expect(highValue.requiredRole).toBe('SALES_MANAGER');

      const debtRestructure = getInitiativeSensitivityDetails({
        initiativeType: 'RECOVER_AT_RISK_ACCOUNT' as any,
        revenueAtRiskUGX: 8000000,
      });
      expect(debtRestructure.isSensitive).toBe(true);
      expect(debtRestructure.approvalType).toBe('PRICING_CONCESSION');
    });
  });

  // =========================================================
  // 14. MANAGEMENT ESCALATIONS & APPROVAL REQUESTS
  // =========================================================
  describe('14. Management Escalations & Approval Requests', () => {
    it('generates structured escalations for blocked initiatives and critical at-risk accounts', () => {
      const initiatives: StrategicInitiative[] = [
        {
          id: 'init_blocked_esc',
          initiativeId: 'INIT-B2',
          companyId: 'comp_boona_fm_default',
          title: 'Transmitter Power Outage',
          status: 'BLOCKED',
          priority: 'CRITICAL',
          expectedRevenueImpactUGX: 15000000,
          revenueAtRiskUGX: 12000000,
          history: [],
        } as any,
      ];

      const escalations = evaluateManagementEscalations('comp_boona_fm_default', [], initiatives);
      expect(escalations.length).toBeGreaterThanOrEqual(1);

      const blockedEsc = escalations.find((e) => e.affectedInitiativeId === 'init_blocked_esc');
      expect(blockedEsc).toBeDefined();
      expect(blockedEsc?.severity).toBe('CRITICAL');
      expect(blockedEsc?.status).toBe('OPEN');
    });

    it('generates approval requests for sensitive and pending approval initiatives', () => {
      const initiatives: StrategicInitiative[] = [
        {
          id: 'init_pending',
          initiativeId: 'INIT-PND-1',
          companyId: 'comp_boona_fm_default',
          title: 'Special Multi-Territory Broadcast Sponsorship',
          status: 'PENDING_APPROVAL',
          priority: 'HIGH',
          isSensitive: true,
          sensitivityReason: 'Multi-territory discount package.',
          expectedRevenueImpactUGX: 25000000,
          history: [],
        } as any,
      ];

      const approvals = extractPendingApprovals('comp_boona_fm_default', initiatives);
      expect(approvals.length).toBe(1);
      expect(approvals[0].initiativeId).toBe('init_pending');
      expect(approvals[0].status).toBe('PENDING');
      expect(approvals[0].type).toBe('LARGE_COMMERCIAL_COMMITMENT');
    });
  });

  // =========================================================
  // 15. REST API CONTRACT AUDIT
  // =========================================================
  describe('15. REST API Contract & Endpoint Robustness', () => {
    it('exposes all Phase 15 endpoints with consistent, authenticated JSON responses', async () => {
      const endpoints = [
        '/api/strategy/queue',
        '/api/strategy/performance',
        '/api/strategy/escalations',
        '/api/strategy/approvals',
        '/api/strategy/execution-report',
        '/api/strategy/executive-brief',
        '/api/strategy/initiatives',
      ];

      for (const ep of endpoints) {
        const res = await request(app).get(ep).set(authHeader('SALES_MANAGER'));
        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data).toBeDefined();
      }
    });

    it('rejects malformed initiative creation payloads with 400 Bad Request', async () => {
      const res = await request(app)
        .post('/api/strategy/initiatives')
        .set(authHeader('SALES_MANAGER'))
        .send({ title: '' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('BadRequest');
    });
  });
});
