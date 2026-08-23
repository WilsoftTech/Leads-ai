import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../src/server/app';
import { generateToken } from '../src/server/auth/authService';
import { UserRole } from '../src/types';
import {
  calculateStrategicOpportunityScore,
  classifyStrategicPortfolioSegment,
  determinePrimaryGrowthLever,
  generateStrategicPriorityQueue,
  generateExecutive306090Plan,
  generateTerritoryStrategies,
  generateProductStrategies,
  generateGrowthLeversAnalysis,
  runStrategicScenarioSimulation,
  generateAIExecutiveStrategyBrief,
  getStrategicInitiatives,
  createStrategicInitiative,
  transitionStrategicInitiative,
  resetInMemoryStrategicInitiatives,
  generateCommercialPortfolioStrategyReport,
} from '../src/server/services/portfolioStrategyService';
import {
  getCustomerEconomicProfiles,
} from '../src/server/services/customerEconomicsService';
import {
  resetInMemoryRetentionStore,
  createOrUpdateRenewalCycle,
  createOrUpdateExpansionOpportunity,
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
    name: 'Test Sales Leader',
    role,
    companyId,
  });
  return { Authorization: `Bearer ${token}` };
}

describe('Phase 14: Commercial Portfolio Strategy & Executive Growth Planning', () => {
  beforeEach(() => {
    resetInMemoryRetentionStore();
    resetInMemoryStrategicInitiatives();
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
        createdAt: new Date(Date.now() - 360 * 24 * 60 * 60 * 1000).toISOString(),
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
        createdAt: new Date(Date.now() - 200 * 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date().toISOString(),
      } as any,
      {
        id: 'lead_bushenyi_tea',
        companyId: 'comp_boona_fm_default',
        companyName: 'Bushenyi Tea Growers Ltd',
        contactName: 'Arthur Mugisha',
        industry: 'AGRICULTURE',
        location: 'Bushenyi',
        district: 'Bushenyi',
        phone: '+256772555666',
        status: 'QUALIFIED',
        assignedTo: 'demo_user_rep_2',
        assignedToName: 'David Rep',
        createdAt: new Date(Date.now() - 100 * 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date().toISOString(),
      } as any
    );

    // Seed Closed-Won opportunities for Kigezi Dairy (Strategic Anchor - Tier 1)
    inMemoryOpportunities.push(
      {
        id: 'opp_kigezi_1',
        companyId: 'comp_boona_fm_default',
        companyName: 'Kigezi Dairy Cooperative',
        leadId: 'lead_kigezi_dairy',
        title: 'Morning Show Sponsorship 2025',
        amountUGX: 12000000,
        weightedValueUGX: 12000000,
        stage: 'WON',
        probability: 100,
        isWon: true,
        isLost: false,
        productService: 'PROGRAM_SPONSORSHIP',
        district: 'Rukungiri',
        notes: 'Annual anchor partnership',
        createdAt: new Date(Date.now() - 300 * 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 280 * 24 * 60 * 60 * 1000).toISOString(),
      } as any,
      {
        id: 'opp_kigezi_2',
        companyId: 'comp_boona_fm_default',
        companyName: 'Kigezi Dairy Cooperative',
        leadId: 'lead_kigezi_dairy',
        title: 'Q2 Milk Expo OB Broadcast',
        amountUGX: 4500000,
        weightedValueUGX: 4500000,
        stage: 'WON',
        probability: 100,
        isWon: true,
        isLost: false,
        productService: 'OUTSIDE_BROADCAST',
        district: 'Rukungiri',
        notes: 'Live coverage from Rukungiri grounds',
        createdAt: new Date(Date.now() - 120 * 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 110 * 24 * 60 * 60 * 1000).toISOString(),
      } as any
    );

    // Seed Open opportunity for Mbarara Hospital
    inMemoryOpportunities.push({
      id: 'opp_mbarara_open',
      companyId: 'comp_boona_fm_default',
      companyName: 'Mbarara Referral Hospital',
      leadId: 'lead_mbarara_hospital',
      title: 'Health Awareness Talkshow Series',
      amountUGX: 6000000,
      weightedValueUGX: 4200000,
      stage: 'PROPOSAL_SUBMITTED',
      probability: 70,
      isWon: false,
      isLost: false,
      productService: 'TALK_SHOW',
      district: 'Mbarara',
      notes: 'Medical outreach series',
      createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date().toISOString(),
    } as any);

    // Seed Renewal Cycle for Kigezi Dairy
    createOrUpdateRenewalCycle({
      companyId: 'comp_boona_fm_default',
      leadId: 'lead_kigezi_dairy',
      targetRenewalDate: new Date(Date.now() + 25 * 24 * 60 * 60 * 1000).toISOString(), // 25 days out (URGENT)
      contractValueUGX: 12000000,
      targetRenewalValueUGX: 14000000,
      renewalStatus: 'UPCOMING',
      healthScore: 78,
      riskLevel: 'LOW',
      churnProbability: 0.15,
      assignedRepId: 'demo_user_rep_1',
    } as any);

    // Seed Expansion for Kigezi Dairy
    createOrUpdateExpansionOpportunity({
      companyId: 'comp_boona_fm_default',
      leadId: 'lead_kigezi_dairy',
      expansionType: 'DIGITAL_COMBO',
      targetValueUGX: 3000000,
      confidenceScore: 85,
      status: 'DISCOVERY',
      primaryDriver: 'Facebook & Twitter Live Radio Simulcast',
    } as any);
  });

  // =========================================================================
  // 1. Scoring & Mathematical Invariants
  // =========================================================================
  it('calculates deterministic 0-100 strategic opportunity score correctly', async () => {
    const profiles = await getCustomerEconomicProfiles('comp_boona_fm_default', 'demo_user_rep_1', 'SALES_MANAGER');
    const kigeziProfile = profiles.find((p) => p.customerId === 'lead_kigezi_dairy' || (p as any).leadId === 'lead_kigezi_dairy' || p.companyName?.includes('Kigezi')) || profiles[0];

    expect(kigeziProfile).toBeDefined();
    const scoreResult = calculateStrategicOpportunityScore(kigeziProfile);

    expect(scoreResult.totalScore).toBeGreaterThanOrEqual(0);
    expect(scoreResult.totalScore).toBeLessThanOrEqual(100);
    expect(Number.isInteger(Math.round(scoreResult.totalScore))).toBe(true);

    // Verify sub-components exist and are weighted bounded
    const breakdown = (scoreResult as any).breakdown || scoreResult;
    expect(breakdown.realizedRevenueScore).toBeGreaterThanOrEqual(0);
    expect(breakdown.realizedRevenueScore).toBeLessThanOrEqual(15);
    expect(breakdown.clvScore).toBeGreaterThanOrEqual(0);
    expect(breakdown.clvScore).toBeLessThanOrEqual(15);
    expect(breakdown.strategicTierScore ?? breakdown.strategicImportanceScore).toBeGreaterThanOrEqual(0);
    expect(breakdown.strategicTierScore ?? breakdown.strategicImportanceScore).toBeLessThanOrEqual(10);
  });

  // =========================================================================
  // 2. Segment Classification Invariants
  // =========================================================================
  it('classifies strategic portfolio segments accurately based on health and revenue', () => {
    // High value + High churn risk -> DEFEND
    const defendSeg = classifyStrategicPortfolioSegment({
      realizedRevenueUGX: 20000000,
      churnRiskLevel: 'CRITICAL',
      retentionHealthScore: 35,
      expansionScore: 80,
      isStrategicAccount: true,
      strategicTier: 'TIER_1_ENTERPRISE',
      clvTier: 'ENTERPRISE',
      activityCount: 5,
    });
    expect(defendSeg).toBe('DEFEND');

    // High value + High health + High expansion -> ACCELERATE
    const accelSeg = classifyStrategicPortfolioSegment({
      realizedRevenueUGX: 18000000,
      churnRiskLevel: 'LOW',
      retentionHealthScore: 88,
      expansionScore: 75,
      isStrategicAccount: true,
      strategicTier: 'TIER_1_ENTERPRISE',
      clvTier: 'ENTERPRISE',
      activityCount: 10,
    });
    expect(accelSeg).toBe('ACCELERATE');

    // Zero revenue + Low health -> DEPRIORITIZE
    const deprioritizeSeg = classifyStrategicPortfolioSegment({
      realizedRevenueUGX: 0,
      churnRiskLevel: 'HIGH',
      retentionHealthScore: 20,
      expansionScore: 10,
      isStrategicAccount: false,
      strategicTier: 'NON_STRATEGIC',
      clvTier: 'MICRO',
      activityCount: 0,
    });
    expect(deprioritizeSeg).toBe('DEPRIORITIZE');
  });

  // =========================================================================
  // 3. Primary Growth Lever Determination
  // =========================================================================
  it('determines appropriate primary growth lever deterministically', () => {
    const leverForCritical = determinePrimaryGrowthLever({
      segment: 'DEFEND',
      churnRiskLevel: 'CRITICAL',
      renewalDueInDays: 14,
      penetrationRate: 20,
      unadoptedProducts: ['OUTSIDE_BROADCAST', 'DIGITAL_COMBO'],
      realizedRevenueUGX: 15000000,
      averageDealValueUGX: 5000000,
      hasRecentActivity: true,
    });
    expect(leverForCritical).toBe('RETENTION_RENEWAL_PROTECTION');

    const leverForUnpenetrated = determinePrimaryGrowthLever({
      segment: 'EXPAND',
      churnRiskLevel: 'LOW',
      renewalDueInDays: 180,
      penetrationRate: 20,
      unadoptedProducts: ['DIGITAL_COMBO'],
      realizedRevenueUGX: 10000000,
      averageDealValueUGX: 5000000,
      hasRecentActivity: true,
    });
    expect(leverForUnpenetrated).toBe('CROSS_SELL_UNADOPTED_PRODUCTS');
  });

  // =========================================================================
  // 4. Strategic Priority Queue Generation & Tie-breaking
  // =========================================================================
  it('generates ranked priority queue with deterministic tie-breaking', async () => {
    const profiles = await getCustomerEconomicProfiles('comp_boona_fm_default', 'demo_user_rep_1', 'SALES_MANAGER');
    const queue = generateStrategicPriorityQueue(profiles);

    expect(queue.length).toBe(profiles.length);
    expect(queue[0].rank).toBe(1);
    if (queue.length > 1) {
      expect(queue[0].priorityScore).toBeGreaterThanOrEqual(queue[1].priorityScore);
    }

    // Check tie-breaker integrity
    for (let i = 0; i < queue.length - 1; i++) {
      const a = queue[i];
      const b = queue[i + 1];
      if (a.priorityScore === b.priorityScore) {
        expect(a.realizedRevenueUGX).toBeGreaterThanOrEqual(b.realizedRevenueUGX);
      }
    }
  });

  // =========================================================================
  // 5. 30/60/90-Day Plan Generation
  // =========================================================================
  it('generates 30/60/90-day plan across 3 distinct horizons', async () => {
    const initiatives = await getStrategicInitiatives('comp_boona_fm_default');
    const profiles = await getCustomerEconomicProfiles('comp_boona_fm_default', 'demo_user_rep_1', 'SALES_MANAGER');
    const priorityQueue = generateStrategicPriorityQueue(profiles);
    const plan = generateExecutive306090Plan(initiatives, priorityQueue);

    expect(plan.next30Days).toBeDefined();
    expect(plan.days31to60).toBeDefined();
    expect(plan.days61to90).toBeDefined();

    expect(plan.next30Days.horizon).toBe('NEXT_30_DAYS');
    expect(plan.days31to60.horizon).toBe('DAYS_31_60');
    expect(plan.days61to90.horizon).toBe('DAYS_61_90');
    expect(plan.next30Days.initiatives.length).toBeGreaterThan(0);
  });

  // =========================================================================
  // 6. Territory & Product Portfolio Strategy
  // =========================================================================
  it('computes territory and product strategy matrices with zero floating point drift', async () => {
    const profiles = await getCustomerEconomicProfiles('comp_boona_fm_default', 'demo_user_rep_1', 'SALES_MANAGER');
    const opportunities = inMemoryOpportunities;

    const territories = generateTerritoryStrategies(profiles, opportunities);
    expect(territories.length).toBeGreaterThan(0);
    const rukungiri = territories.find((t) => t.district === 'Rukungiri');
    expect(rukungiri).toBeDefined();
    expect(rukungiri!.realizedRevenueUGX).toBe(16500000); // 12M + 4.5M
    expect(Number.isInteger(rukungiri!.realizedRevenueUGX)).toBe(true);

    const products = generateProductStrategies(profiles, opportunities);
    expect(products.length).toBeGreaterThan(0);
    const sponsorship = products.find((p) => p.product === 'PROGRAM_SPONSORSHIP');
    expect(sponsorship).toBeDefined();
    expect(sponsorship!.realizedRevenueUGX).toBe(12000000);
    expect(Number.isInteger(sponsorship!.realizedRevenueUGX)).toBe(true);
  });

  // =========================================================================
  // 7. Ephemeral Scenario Simulation
  // =========================================================================
  it('runs ephemeral simulation preserving realized revenue invariants', async () => {
    const baseline = await generateCommercialPortfolioStrategyReport('comp_boona_fm_default', 'demo_user_rep_1', 'SALES_MANAGER');

    const simulation = runStrategicScenarioSimulation(baseline, {
      scenarioType: 'BALANCED',
      retentionUpliftPercent: 15,
      churnReductionPercent: 25,
      expansionUpliftPercent: 20,
    });

    expect(simulation.scenarioType).toBe('BALANCED');
    // Realized won revenue MUST NOT change during simulation
    expect(simulation.simulated.realizedRevenueUGX).toBe(baseline.metrics.totalRealizedRevenueUGX);
    expect(simulation.deltas.incrementalUpliftUGX).toBeGreaterThanOrEqual(0);
    expect(simulation.keyAssumptions.length).toBeGreaterThan(0);
  });

  // =========================================================================
  // 8. Grounded AI Strategy Brief Generation
  // =========================================================================
  it('generates grounded AI brief with epistemic claim tagging', async () => {
    const baseline = await generateCommercialPortfolioStrategyReport('comp_boona_fm_default', 'demo_user_rep_1', 'SALES_MANAGER');
    const brief = await generateAIExecutiveStrategyBrief('comp_boona_fm_default', baseline);

    expect(brief.claims.length).toBeGreaterThan(0);
    const hasFact = brief.claims.some((c) => c.type === 'FACT');
    expect(hasFact).toBe(true);

    expect(brief.tradeOffAnalysis.length).toBeGreaterThan(0);
    expect(brief.executiveMeetingAgenda.length).toBeGreaterThan(0);
    expect(brief.managementQuestions.length).toBeGreaterThan(0);
  });

  // =========================================================================
  // 9. Strategic Initiative Lifecycle State Machine & RBAC
  // =========================================================================
  it('enforces valid initiative lifecycle transitions and rejects invalid ones', async () => {
    const user = {
      id: 'demo_user_admin_1',
      name: 'Executive Admin',
      role: 'ADMIN' as UserRole,
      companyId: 'comp_boona_fm_default',
    };

    const init = await createStrategicInitiative(
      {
        title: 'Kabale Health Outreach Blitz',
        horizon: 'NEXT_30_DAYS',
        strategicCategory: 'EXPANSION',
        expectedIncrementalRevenueUGX: 8000000,
        revenueAtRiskUGX: 0,
        rationale: 'Capture private clinic sponsorships',
        requiredAction: 'Launch rate card campaign',
      },
      user
    );

    expect(init.status).toBe('PROPOSED');

    // Valid: PROPOSED -> PENDING_APPROVAL
    const pending = await transitionStrategicInitiative(init.id, 'PENDING_APPROVAL', user, 'Submitted for Q3 budget');
    expect(pending.status).toBe('PENDING_APPROVAL');

    // Valid: PENDING_APPROVAL -> APPROVED
    const approved = await transitionStrategicInitiative(init.id, 'APPROVED', user, 'Approved by Station GM');
    expect(approved.status).toBe('APPROVED');

    // Valid: APPROVED -> ACTIVE
    const active = await transitionStrategicInitiative(init.id, 'ACTIVE', user, 'Campaign kicked off');
    expect(active.status).toBe('ACTIVE');

    // Invalid transition: ACTIVE directly to PENDING_APPROVAL should fail
    await expect(
      transitionStrategicInitiative(init.id, 'PENDING_APPROVAL', user, 'Invalid jump')
    ).rejects.toThrow(/Invalid state transition/);

    // Sales Rep cannot approve initiatives
    const salesRepUser = {
      id: 'demo_user_rep_1',
      name: 'Rep User',
      role: 'SALES_REP' as UserRole,
      companyId: 'comp_boona_fm_default',
    };

    const draftInit = await createStrategicInitiative(
      {
        title: 'Draft Initiative',
        horizon: 'DAYS_31_60',
        strategicCategory: 'CROSS_SELL',
        expectedIncrementalRevenueUGX: 2000000,
      },
      salesRepUser
    );

    await transitionStrategicInitiative(draftInit.id, 'PENDING_APPROVAL', salesRepUser);

    // Sales rep trying to approve should throw permission error
    await expect(
      transitionStrategicInitiative(draftInit.id, 'APPROVED', salesRepUser)
    ).rejects.toThrow(/Unauthorized/);
  });

  // =========================================================================
  // 10. HTTP Router Endpoints Verification
  // =========================================================================
  it('GET /api/strategy/portfolio returns full report with 200 OK', async () => {
    const res = await request(app)
      .get('/api/strategy/portfolio')
      .set(authHeader('SALES_MANAGER'));

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.reconciliation.isReconciled).toBe(true);
    expect(res.body.data.metrics.totalRealizedRevenueUGX).toBe(16500000);
    expect(res.body.data.priorityQueue.length).toBeGreaterThan(0);
  });

  it('GET /api/strategy/priority-queue supports filters and search', async () => {
    const res = await request(app)
      .get('/api/strategy/priority-queue?district=Rukungiri')
      .set(authHeader('SALES_MANAGER'));

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.every((i: any) => i.district.includes('Rukungiri'))).toBe(true);
  });

  it('POST /api/strategy/simulate performs non-mutating scenario execution', async () => {
    const res = await request(app)
      .post('/api/strategy/simulate')
      .set(authHeader('SALES_MANAGER'))
      .send({
        scenarioType: 'EXPANSION_FIRST',
        expansionUpliftPercent: 30,
        churnReductionPercent: 20,
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.scenarioType).toBe('EXPANSION_FIRST');
    expect(res.body.data.simulated.realizedRevenueUGX).toBe(16500000);
  });

  it('GET /api/strategy/ai-brief returns grounded executive strategy brief', async () => {
    const res = await request(app)
      .get('/api/strategy/ai-brief')
      .set(authHeader('SALES_MANAGER'));

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.claims).toBeDefined();
    expect(res.body.data.tradeOffAnalysis).toBeDefined();
  });
});
