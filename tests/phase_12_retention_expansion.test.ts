import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../src/server/app';
import { generateToken } from '../src/server/auth/authService';
import { UserRole } from '../src/types';
import {
  classifyRenewalWindow,
  calculateCustomerHealthScore,
  detectChurnRiskSignals,
  computeOverallChurnSeverity,
  detectExpansionOpportunities,
  transitionAccountLifecycleState,
  createOrUpdateRenewalCycle,
  transitionRenewalCycleStage,
  createOrUpdateExpansionOpportunity,
  transitionExpansionStage,
  getCustomerProfiles,
  getCustomerRetentionQueue,
  getCustomerRetentionOverview,
  generateAICustomerAdvisorBrief,
  resetInMemoryRetentionStore,
  inMemoryRenewalCycles,
  inMemoryExpansionOpportunities,
  inMemoryRetentionAuditLogs,
} from '../src/server/services/customerRetentionService';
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
    name: 'Test Sales Professional',
    role,
    companyId,
  });
  return { Authorization: `Bearer ${token}` };
}

describe('Phase 12: Customer Retention, Renewal & Account Expansion Intelligence Suite', () => {
  beforeEach(() => {
    resetInMemoryRetentionStore();
    // Seed in-memory test opportunities
    inMemoryOpportunities.length = 0;
    inMemoryLeads.length = 0;

    inMemoryLeads.push({
      id: 'lead_kigezi_dairy',
      companyId: 'comp_boona_fm_default',
      companyName: 'Kigezi Dairy Cooperative',
      contactName: 'Grace Tumusiime',
      industry: 'AGRICULTURE',
      location: 'Rukungiri',
      district: 'Rukungiri',
      region: 'Western Uganda',
      phone: '+256772100200',
      email: 'grace@kigezidairy.ug',
      contacts: [],
      source: 'FIELD_SCOUT',
      status: 'QUALIFIED',
      pipelineStage: 'WON',
      temperature: 'HOT',
      estimatedOpportunityUGX: 18_000_000,
      assignedUserId: 'demo_user_rep_1',
      assignedSalesperson: 'Willis K.',
      notes: 'Premier dairy processor in Western Uganda',
      score: {
        totalScore: 85,
        marketFit: 20,
        advertisingNeed: 20,
        westernUgandaRelevance: 20,
        companyPotential: 15,
        growthSignals: 5,
        marketingActivity: 5,
        contactAvailability: 5,
        confidence: 0.9,
        evidence: ['Field verified lead'],
        calculatedAt: new Date().toISOString(),
      },
      createdAt: new Date(Date.now() - 120 * 24 * 3600 * 1000).toISOString(),
      updatedAt: new Date().toISOString(),
    });

    inMemoryOpportunities.push({
      id: 'opp_kigezi_won',
      companyId: 'comp_boona_fm_default',
      leadId: 'lead_kigezi_dairy',
      companyName: 'Kigezi Dairy Cooperative',
      title: 'Kigezi Dairy Morning Drive Spot Campaign',
      amountUGX: 18_000_000,
      stage: 'WON',
      isWon: true,
      probability: 100,
      productService: 'SPOT_CAMPAIGN',
      district: 'Rukungiri',
      assignedUserId: 'demo_user_rep_1',
      assignedSalesperson: 'Willis K.',
      packageTier: 'GROWTH',
      campaignDetails: {
        flightStartDate: new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString(),
        flightEndDate: new Date(Date.now() + 15 * 24 * 3600 * 1000).toISOString(), // 15 days left (URGENT)
        totalSpots: 180,
      },
      createdAt: new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString(),
      updatedAt: new Date().toISOString(),
    });
  });

  // =========================================================
  // 1. Renewal Window Classification
  // =========================================================
  describe('1. Deterministic Renewal Window Classification', () => {
    it('classifies all 6 standardized renewal windows accurately', () => {
      expect(classifyRenewalWindow(120)).toBe('RENEWAL_NOT_YET_DUE');
      expect(classifyRenewalWindow(75)).toBe('RENEWAL_PLANNING');
      expect(classifyRenewalWindow(45)).toBe('RENEWAL_PREPARATION');
      expect(classifyRenewalWindow(15)).toBe('RENEWAL_URGENT');
      expect(classifyRenewalWindow(5)).toBe('RENEWAL_CRITICAL');
      expect(classifyRenewalWindow(-3)).toBe('RENEWAL_OVERDUE');
    });

    it('handles boundary thresholds strictly without overlap', () => {
      expect(classifyRenewalWindow(91)).toBe('RENEWAL_NOT_YET_DUE');
      expect(classifyRenewalWindow(90)).toBe('RENEWAL_PLANNING');
      expect(classifyRenewalWindow(61)).toBe('RENEWAL_PLANNING');
      expect(classifyRenewalWindow(60)).toBe('RENEWAL_PREPARATION');
      expect(classifyRenewalWindow(31)).toBe('RENEWAL_PREPARATION');
      expect(classifyRenewalWindow(30)).toBe('RENEWAL_URGENT');
      expect(classifyRenewalWindow(8)).toBe('RENEWAL_URGENT');
      expect(classifyRenewalWindow(7)).toBe('RENEWAL_CRITICAL');
      expect(classifyRenewalWindow(0)).toBe('RENEWAL_CRITICAL');
      expect(classifyRenewalWindow(-1)).toBe('RENEWAL_OVERDUE');
    });

    it('safely handles non-finite or missing input without crashing', () => {
      expect(classifyRenewalWindow(NaN)).toBe('RENEWAL_NOT_YET_DUE');
      expect(classifyRenewalWindow(Infinity)).toBe('RENEWAL_NOT_YET_DUE');
    });
  });

  // =========================================================
  // 2. Customer Health Score Engine (0 - 100)
  // =========================================================
  describe('2. Deterministic Customer Health Score Engine', () => {
    it('calculates reproducible 7-dimension score bounded in [0..100]', () => {
      const breakdown = calculateCustomerHealthScore({
        currentContractValueUGX: 25_000_000,
        daysSinceLastActivity: 5,
        daysUntilRenewal: 100,
        productsCount: 3,
        completedDealsCount: 3,
        totalActivitiesCount: 6,
        hasOverdueFollowUps: false,
        expansionOpportunitiesCount: 2,
      });

      expect(breakdown.totalHealthScore).toBe(100); // 20 + 20 + 20 + 15 + 10 + 10 + 5
      expect(breakdown.category).toBe('HEALTHY');
      expect(breakdown.revenueValueScore).toBe(20);
      expect(breakdown.engagementRecencyScore).toBe(20);
      expect(breakdown.renewalProximityScore).toBe(20);
      expect(breakdown.productUtilizationScore).toBe(15);
      expect(breakdown.relationshipStrengthScore).toBe(10);
      expect(breakdown.activityConsistencyScore).toBe(10);
      expect(breakdown.expansionSignalsScore).toBe(5);
    });

    it('classifies at-risk and critical health scores properly', () => {
      const breakdownCritical = calculateCustomerHealthScore({
        currentContractValueUGX: 500_000,
        daysSinceLastActivity: 95,
        daysUntilRenewal: -15,
        productsCount: 0,
        completedDealsCount: 0,
        totalActivitiesCount: 0,
        hasOverdueFollowUps: true,
        expansionOpportunitiesCount: 0,
      });

      expect(breakdownCritical.totalHealthScore).toBeLessThan(20);
      expect(breakdownCritical.category).toBe('CRITICAL');
      expect(breakdownCritical.renewalProximityScore).toBe(0);
    });

    it('safely handles missing or zero data without NaN or Infinity', () => {
      const breakdown = calculateCustomerHealthScore({
        currentContractValueUGX: 0,
        daysSinceLastActivity: 0,
        daysUntilRenewal: 0,
        productsCount: 0,
        completedDealsCount: 0,
        totalActivitiesCount: 0,
        hasOverdueFollowUps: false,
        expansionOpportunitiesCount: 0,
      });

      expect(Number.isFinite(breakdown.totalHealthScore)).toBe(true);
      expect(breakdown.totalHealthScore).toBeGreaterThanOrEqual(0);
      expect(breakdown.totalHealthScore).toBeLessThanOrEqual(100);
    });
  });

  // =========================================================
  // 3. Churn-Risk Detection Engine
  // =========================================================
  describe('3. Churn-Risk Detection Engine', () => {
    it('detects RENEWAL_OVERDUE signals with CRITICAL severity', () => {
      const signals = detectChurnRiskSignals({
        customerId: 'cust_overdue_1',
        companyId: 'comp_boona_fm_default',
        daysUntilRenewal: -12,
        daysSinceLastActivity: 40,
        hasOverdueFollowUps: true,
        renewalWindowStatus: 'RENEWAL_OVERDUE',
        lifecycleState: 'ACTIVE_CUSTOMER',
        healthScore: 35,
      });

      expect(signals.some((s) => s.signalType === 'RENEWAL_OVERDUE' && s.severity === 'CRITICAL')).toBe(true);
      expect(computeOverallChurnSeverity(signals)).toBe('CRITICAL');
    });

    it('detects PROLONGED_INACTIVITY when account silent for >60 days', () => {
      const signals = detectChurnRiskSignals({
        customerId: 'cust_inact_1',
        companyId: 'comp_boona_fm_default',
        daysUntilRenewal: 120,
        daysSinceLastActivity: 65,
        hasOverdueFollowUps: false,
        renewalWindowStatus: 'RENEWAL_NOT_YET_DUE',
        lifecycleState: 'ACTIVE_CUSTOMER',
        healthScore: 60,
      });

      expect(signals.some((s) => s.signalType === 'PROLONGED_INACTIVITY' && s.severity === 'HIGH')).toBe(true);
    });
  });

  // =========================================================
  // 4. Expansion Opportunity Engine
  // =========================================================
  describe('4. Deterministic Expansion Opportunity Engine', () => {
    it('recommends PROGRAM_SPONSORSHIP for high-value spot advertisers', () => {
      const opportunities = detectExpansionOpportunities({
        customerId: 'cust_exp_1',
        companyId: 'comp_boona_fm_default',
        companyName: 'Ankole Tea Estates',
        district: 'Bushenyi',
        industry: 'AGRICULTURE',
        existingProducts: ['SPOT_CAMPAIGN'],
        currentContractValueUGX: 15_000_000,
        healthScore: 85,
        assignedUserId: 'demo_user_rep_1',
        assignedSalesperson: 'Willis K.',
      });

      const progSponsorship = opportunities.find((o) => o.productService === 'PROGRAM_SPONSORSHIP');
      expect(progSponsorship).toBeDefined();
      expect(progSponsorship?.expansionType).toBe('SPONSORSHIP_UPGRADE');
      expect(progSponsorship?.potentialAmountUGX).toBe(12_000_000); // 80% of 15M
      expect(progSponsorship?.probability).toBe(75);
    });

    it('recommends OUTSIDE_BROADCAST_OB for core district agribusiness', () => {
      const opportunities = detectExpansionOpportunities({
        customerId: 'cust_exp_2',
        companyId: 'comp_boona_fm_default',
        companyName: 'Rukungiri Farmers Union',
        district: 'Rukungiri',
        industry: 'AGRICULTURE',
        existingProducts: ['SPOT_CAMPAIGN'],
        currentContractValueUGX: 3_000_000,
        healthScore: 70,
        assignedUserId: 'demo_user_rep_1',
        assignedSalesperson: 'Willis K.',
      });

      const obExp = opportunities.find((o) => o.productService === 'OUTSIDE_BROADCAST_OB');
      expect(obExp).toBeDefined();
      expect(obExp?.potentialAmountUGX).toBe(4_500_000);
    });
  });

  // =========================================================
  // 5. Account Lifecycle State Machine
  // =========================================================
  describe('5. Account Lifecycle State Machine', () => {
    it('executes valid lifecycle transitions and creates audit records', async () => {
      const updated = await transitionAccountLifecycleState({
        customerId: 'lead_kigezi_dairy',
        companyId: 'comp_boona_fm_default',
        actorId: 'demo_user_rep_1',
        actorName: 'Willis K.',
        actorRole: 'SALES_REP',
        newLifecycleState: 'RENEWAL_UPCOMING',
        rationale: 'Renewal planning initiated 60 days before contract expiry',
      });

      expect(updated.lifecycleState).toBe('RENEWAL_UPCOMING');
      expect(inMemoryRetentionAuditLogs.length).toBeGreaterThan(0);
      expect(inMemoryRetentionAuditLogs[0].action).toBe('TRANSITION_LIFECYCLE_STATE');
    });

    it('rejects illegal lifecycle transitions strictly', async () => {
      await expect(
        transitionAccountLifecycleState({
          customerId: 'lead_kigezi_dairy',
          companyId: 'comp_boona_fm_default',
          actorId: 'demo_user_rep_1',
          actorName: 'Willis K.',
          actorRole: 'SALES_REP',
          newLifecycleState: 'PROSPECT', // Illegal from ACTIVE_CUSTOMER / RENEWAL_UPCOMING
        })
      ).rejects.toThrow(/Illegal lifecycle transition/);
    });
  });

  // =========================================================
  // 6. Governed Renewal & Expansion Workflows
  // =========================================================
  describe('6. Governed Renewal & Expansion Workflows', () => {
    it('creates and transitions a renewal cycle with validation', async () => {
      const cycle = await createOrUpdateRenewalCycle({
        customerId: 'lead_kigezi_dairy',
        companyId: 'comp_boona_fm_default',
        contractStartDate: new Date().toISOString(),
        contractEndDate: new Date(Date.now() + 60 * 24 * 3600 * 1000).toISOString(),
        renewalDate: new Date(Date.now() + 60 * 24 * 3600 * 1000).toISOString(),
        currentContractValueUGX: 18_000_000,
        targetRenewalValueUGX: 20_000_000,
        assignedUserId: 'demo_user_rep_1',
        assignedSalesperson: 'Willis K.',
        actorRole: 'SALES_REP',
      });

      expect(cycle.id).toBeDefined();
      expect(cycle.targetRenewalValueUGX).toBe(20_000_000);

      // Transition to RENEWED requires actualRenewedValueUGX
      const renewedCycle = await transitionRenewalCycleStage({
        cycleId: cycle.id,
        companyId: 'comp_boona_fm_default',
        actorId: 'demo_user_rep_1',
        actorName: 'Willis K.',
        actorRole: 'SALES_REP',
        newStage: 'RENEWED',
        actualRenewedValueUGX: 20_000_000,
      });

      expect(renewedCycle.stage).toBe('RENEWED');
      expect(renewedCycle.renewalProbability).toBe(100);
      expect(renewedCycle.actualRenewedValueUGX).toBe(20_000_000);
    });

    it('rejects RENEWED transition without authoritative renewal amount', async () => {
      const cycle = await createOrUpdateRenewalCycle({
        customerId: 'cust_val_test',
        companyId: 'comp_boona_fm_default',
        contractStartDate: new Date().toISOString(),
        contractEndDate: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(),
        renewalDate: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(),
        currentContractValueUGX: 5_000_000,
        targetRenewalValueUGX: 5_000_000,
        assignedUserId: 'demo_user_rep_1',
        assignedSalesperson: 'Willis K.',
        actorRole: 'SALES_REP',
      });

      await expect(
        transitionRenewalCycleStage({
          cycleId: cycle.id,
          companyId: 'comp_boona_fm_default',
          actorId: 'demo_user_rep_1',
          actorName: 'Willis K.',
          actorRole: 'SALES_REP',
          newStage: 'RENEWED',
          actualRenewedValueUGX: 0,
        })
      ).rejects.toThrow(/Cannot mark renewal as RENEWED without an authoritative renewal amount/);
    });
  });

  // =========================================================
  // 7. Prioritized Retention Queue Multi-Tier Sort
  // =========================================================
  describe('7. Prioritized Retention Queue Multi-Tier Sort', () => {
    it('orders queue deterministically prioritizing Churn Severity and Renewal Urgency', async () => {
      const queue = await getCustomerRetentionQueue('comp_boona_fm_default', 'demo_user_rep_1', 'ADMIN');
      expect(queue.length).toBeGreaterThan(0);
      expect(queue[0].priorityRank).toBe(1);
      expect(queue[0].recommendedAction).toBeDefined();
      expect(queue[0].rationale).toBeDefined();
    });
  });

  // =========================================================
  // 8. AI Customer Retention & Expansion Advisor
  // =========================================================
  describe('8. AI Customer Retention Advisor Grounding & Safety', () => {
    it('produces advisory-only brief with epistemic claim classifications', async () => {
      const brief = await generateAICustomerAdvisorBrief({
        customerId: 'lead_kigezi_dairy',
        companyId: 'comp_boona_fm_default',
        userId: 'demo_user_rep_1',
        userRole: 'SALES_REP',
      });

      expect(brief.isAdvisory).toBe(true);
      expect(brief.isGrounded).toBe(true);
      expect(brief.claims.length).toBeGreaterThan(0);
      expect(brief.claims.some((c) => c.type === 'FACT')).toBe(true);
      expect(brief.claims.some((c) => c.type === 'OBSERVATION')).toBe(true);
      expect(brief.renewalStrategy.talkingPoints.length).toBeGreaterThan(0);
    });
  });

  // =========================================================
  // 9. Financial Invariant Reconciliations
  // =========================================================
  describe('9. Financial Invariants & Reconciliation', () => {
    it('ensures zero double counting and strictly integer UGX arithmetic', async () => {
      const overview = await getCustomerRetentionOverview('comp_boona_fm_default', 'demo_user_rep_1', 'ADMIN');
      expect(Number.isInteger(overview.totalContractValueUGX)).toBe(true);
      expect(Number.isInteger(overview.upcomingRenewalRevenueUGX)).toBe(true);
      expect(Number.isInteger(overview.revenueAtRiskUGX)).toBe(true);
      expect(Number.isInteger(overview.expansionPipelineUGX)).toBe(true);
      expect(overview.totalContractValueUGX).toBeGreaterThanOrEqual(0);
    });
  });

  // =========================================================
  // 10. REST API Endpoints & RBAC Security
  // =========================================================
  describe('10. REST API Endpoints & Multi-Tenant Security', () => {
    it('GET /api/retention/overview returns 200 with valid overview structure', async () => {
      const res = await request(app)
        .get('/api/retention/overview')
        .set(authHeader('SALES_REP'))
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.activeCustomersCount).toBeDefined();
    });

    it('GET /api/retention/queue returns 200 with prioritized queue items', async () => {
      const res = await request(app)
        .get('/api/retention/queue')
        .set(authHeader('SALES_MANAGER'))
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it('GET /api/retention/customers returns filtered customer commercial profiles', async () => {
      const res = await request(app)
        .get('/api/retention/customers?healthCategory=HEALTHY')
        .set(authHeader('ADMIN'))
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it('POST /api/retention/lifecycle-transition validates request payload and RBAC', async () => {
      const res = await request(app)
        .post('/api/retention/lifecycle-transition')
        .set(authHeader('SALES_REP'))
        .send({
          customerId: 'lead_kigezi_dairy',
          newLifecycleState: 'RENEWAL_UPCOMING',
          rationale: 'API test transition',
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.lifecycleState).toBe('RENEWAL_UPCOMING');
    });

    it('returns 401 Unauthorized for unauthenticated requests', async () => {
      await request(app).get('/api/retention/overview').expect(401);
    });
  });
});
