import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../src/server/app';
import { generateToken } from '../src/server/auth/authService';
import { UserRole } from '../src/types';
import {
  calculateCustomerLifetimeValue,
  analyzeAccountPenetration,
  detectStrategicAccount,
  calculateCustomerValueMovement,
  calculatePortfolioEconomics,
  getCustomerEconomicProfiles,
  generateAIStrategicAccountBrief,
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
    name: 'Test Sales Professional',
    role,
    companyId,
  });
  return { Authorization: `Bearer ${token}` };
}

describe('Phase 13: Customer Lifetime Value, Portfolio Economics & Strategic Account Intelligence', () => {
  beforeEach(() => {
    resetInMemoryRetentionStore();
    inMemoryOpportunities.length = 0;
    inMemoryLeads.length = 0;

    // Seed test leads
    inMemoryLeads.push({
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
    } as any);

    inMemoryLeads.push({
      id: 'lead_nkondo_brewery',
      companyId: 'comp_boona_fm_default',
      companyName: 'Nkondo Artisan Brewery',
      contactName: 'Dennis Nkondo',
      industry: 'BEVERAGE',
      location: 'Ntungamo',
      district: 'Ntungamo',
      phone: '+256772333444',
      status: 'QUALIFIED',
      assignedTo: 'demo_user_rep_2',
      assignedToName: 'David Rep',
      createdAt: new Date(Date.now() - 200 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date().toISOString(),
    } as any);

    inMemoryLeads.push({
      id: 'lead_kabale_hospital',
      companyId: 'comp_boona_fm_default',
      companyName: 'Kabale Community Hospital',
      contactName: 'Dr. Arthur Magezi',
      industry: 'HEALTHCARE',
      location: 'Kabale',
      district: 'Kabale',
      phone: '+256772555666',
      status: 'QUALIFIED',
      assignedTo: 'demo_user_rep_1',
      assignedToName: 'Sarah Rep',
      createdAt: new Date(Date.now() - 400 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date().toISOString(),
    } as any);

    // Seed test opportunities (Closed Won)
    inMemoryOpportunities.push({
      id: 'opp_kigezi_won_1',
      companyId: 'comp_boona_fm_default',
      leadId: 'lead_kigezi_dairy',
      name: 'Kigezi Dairy Q1 Morning Drive Sponsorship',
      title: 'Kigezi Dairy Q1 Morning Drive Sponsorship',
      companyName: 'Kigezi Dairy Cooperative',
      amountUGX: 18_000_000,
      stage: 'WON',
      probability: 100,
      productService: 'MORNING_DRIVE_PRIME_SPOT',
      assignedTo: 'demo_user_rep_1',
      assignedToName: 'Sarah Rep',
      assignedSalesperson: 'Sarah Rep',
      closeDate: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString(),
      createdAt: new Date(Date.now() - 200 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date().toISOString(),
    } as any);

    inMemoryOpportunities.push({
      id: 'opp_kigezi_won_2',
      companyId: 'comp_boona_fm_default',
      leadId: 'lead_kigezi_dairy',
      name: 'Kigezi Dairy Q3 Outside Broadcast Special',
      title: 'Kigezi Dairy Q3 Outside Broadcast Special',
      companyName: 'Kigezi Dairy Cooperative',
      amountUGX: 12_000_000,
      stage: 'WON',
      probability: 100,
      productService: 'OUTSIDE_BROADCAST_LIVE',
      assignedTo: 'demo_user_rep_1',
      assignedToName: 'Sarah Rep',
      assignedSalesperson: 'Sarah Rep',
      closeDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      createdAt: new Date(Date.now() - 50 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date().toISOString(),
    } as any);

    inMemoryOpportunities.push({
      id: 'opp_nkondo_won_1',
      companyId: 'comp_boona_fm_default',
      leadId: 'lead_nkondo_brewery',
      name: 'Nkondo Weekend Sports Show',
      title: 'Nkondo Weekend Sports Show',
      companyName: 'Nkondo Artisan Brewery',
      amountUGX: 8_000_000,
      stage: 'WON',
      probability: 100,
      productService: 'EVENING_DRIVE_SPOT',
      assignedTo: 'demo_user_rep_2',
      assignedToName: 'David Rep',
      assignedSalesperson: 'David Rep',
      closeDate: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
      createdAt: new Date(Date.now() - 80 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date().toISOString(),
    } as any);

    inMemoryOpportunities.push({
      id: 'opp_kabale_won_1',
      companyId: 'comp_boona_fm_default',
      leadId: 'lead_kabale_hospital',
      name: 'Kabale Health Talkshow Sponsorship',
      title: 'Kabale Health Talkshow Sponsorship',
      companyName: 'Kabale Community Hospital',
      amountUGX: 25_000_000,
      stage: 'WON',
      probability: 100,
      productService: 'TALKSHOW_SPONSORSHIP',
      assignedTo: 'demo_user_rep_1',
      assignedToName: 'Sarah Rep',
      assignedSalesperson: 'Sarah Rep',
      closeDate: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString(),
      createdAt: new Date(Date.now() - 120 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date().toISOString(),
    } as any);

    // Seed a renewal cycle
    createOrUpdateRenewalCycle({
      id: 'cycle_kigezi_1',
      companyId: 'comp_boona_fm_default',
      customerId: 'lead_kigezi_dairy',
      renewalDate: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString(),
      currentContractValueUGX: 12_000_000,
      targetRenewalValueUGX: 15_000_000,
      stage: 'IN_DISCUSSION',
    });

    // Seed expansion opportunity
    createOrUpdateExpansionOpportunity({
      id: 'exp_kigezi_1',
      companyId: 'comp_boona_fm_default',
      customerId: 'lead_kigezi_dairy',
      companyName: 'Kigezi Dairy Cooperative',
      expansionType: 'ADD_ON_SERVICES',
      productService: 'DIGITAL_SOCIAL_MEDIA_BUNDLE',
      potentialAmountUGX: 4_000_000,
      probability: 60,
      stage: 'PROPOSED',
    });
  });

  // 1. CLV Deterministic Engine Tests
  describe('Customer Lifetime Value (CLV) Engine', () => {
    it('calculates CLV deterministically with integer UGX and bounded probabilities', () => {
      const clv = calculateCustomerLifetimeValue({
        customerId: 'lead_kigezi_dairy',
        totalHistoricalRevenueUGX: 30_000_000,
        currentContractValueUGX: 12_000_000,
        healthScore: 85,
        churnRiskSeverity: 'LOW',
        daysUntilRenewal: 45,
        renewalWindowStatus: 'RENEWAL_UPCOMING',
        expansionPipelineUGX: 4_000_000,
        expansionCount: 1,
        activeCycleTargetUGX: 15_000_000,
      });

      expect(clv.totalRealizedRevenueUGX).toBe(30_000_000);
      expect(clv.currentContractValueUGX).toBe(12_000_000);
      expect(clv.renewalProbability).toBeGreaterThanOrEqual(0.7);
      expect(clv.renewalProbability).toBeLessThanOrEqual(0.95);
      expect(clv.expectedRelationshipYears).toBeGreaterThanOrEqual(1.0);
      expect(clv.expectedRelationshipYears).toBeLessThanOrEqual(5.0);
      expect(clv.estimatedCLV_UGX).toBeGreaterThan(clv.totalRealizedRevenueUGX);
      expect(Number.isInteger(clv.estimatedCLV_UGX)).toBe(true);
      expect(clv.clvConfidenceTier).toBe('HIGH_CONFIDENCE');
    });

    it('reduces expected renewal and relationship years for critical churn risk accounts', () => {
      const clvLow = calculateCustomerLifetimeValue({
        customerId: 'lead_low_health',
        totalHistoricalRevenueUGX: 10_000_000,
        currentContractValueUGX: 5_000_000,
        healthScore: 25,
        churnRiskSeverity: 'CRITICAL',
        daysUntilRenewal: -10,
        renewalWindowStatus: 'RENEWAL_OVERDUE',
        expansionPipelineUGX: 0,
        expansionCount: 0,
      });

      expect(clvLow.renewalProbability).toBeLessThanOrEqual(0.3);
      expect(clvLow.expectedRelationshipYears).toBe(1.0);
      expect(clvLow.clvConfidenceTier).toBe('LOW_CONFIDENCE');
    });
  });

  // 2. Account Penetration Analysis Tests
  describe('Account Penetration & Product Adoption Analysis', () => {
    it('accurately calculates catalog adoption and identifies grounded cross-sell recommendations', () => {
      const penetration = analyzeAccountPenetration({
        customerId: 'lead_kigezi_dairy',
        adoptedProducts: ['MORNING_DRIVE_PRIME_SPOT', 'OUTSIDE_BROADCAST_LIVE'],
        historicalRevenueUGX: 30_000_000,
        healthScore: 85,
        industry: 'AGRICULTURE',
      });

      expect(penetration.adoptedProductsCount).toBe(2);
      expect(penetration.catalogAdoptionRate).toBeCloseTo(2 / 7, 2);
      expect(penetration.penetrationType).toBe('MODERATELY_PENETRATED');
      expect(penetration.unadoptedProducts.length).toBe(5);
      expect(penetration.groundedExpansionRecommendations.length).toBeGreaterThan(0);
      expect(penetration.groundedExpansionRecommendations[0].productService).toBeDefined();
    });

    it('classifies single product accounts as SINGLE_PRODUCT', () => {
      const penetration = analyzeAccountPenetration({
        customerId: 'lead_nkondo_brewery',
        adoptedProducts: ['EVENING_DRIVE_SPOT'],
        historicalRevenueUGX: 8_000_000,
        healthScore: 60,
        industry: 'BEVERAGE',
      });

      expect(penetration.penetrationType).toBe('SINGLE_PRODUCT');
    });
  });

  // 3. Strategic Account Scoring Tests
  describe('Strategic Account Identification & Scoring', () => {
    it('identifies top tier accounts based on revenue scale, broadcast consistency, and health', () => {
      const strategic = detectStrategicAccount({
        customerId: 'lead_kigezi_dairy',
        companyName: 'Kigezi Dairy Cooperative',
        totalHistoricalRevenueUGX: 30_000_000,
        currentContractValueUGX: 12_000_000,
        healthScore: 85,
        clvUGX: 60_000_000,
        expansionPotentialUGX: 4_000_000,
        adoptedProductsCount: 2,
        district: 'Rukungiri',
        executiveEngagementCount: 3,
      });

      expect(strategic.strategicScore).toBeGreaterThanOrEqual(70);
      expect(strategic.isStrategic).toBe(true);
      expect(strategic.strategicTier).toBe('TIER_1_STRATEGIC');
      expect(strategic.strengths.length).toBeGreaterThan(0);
      expect(strategic.recommendedManagementAttention).toContain('Executive');
    });

    it('classifies smaller revenue accounts as opportunistic or core', () => {
      const opportunistic = detectStrategicAccount({
        customerId: 'lead_small_shop',
        companyName: 'Small Shop',
        totalHistoricalRevenueUGX: 2_000_000,
        currentContractValueUGX: 1_000_000,
        healthScore: 55,
        clvUGX: 4_000_000,
        expansionPotentialUGX: 0,
        adoptedProductsCount: 1,
        district: 'Kanungu',
        executiveEngagementCount: 0,
      });

      expect(opportunistic.strategicScore).toBeLessThan(50);
      expect(opportunistic.isStrategic).toBe(false);
      expect(opportunistic.strategicTier).toBe('TIER_4_OPPORTUNISTIC');
    });
  });

  // 4. Customer Value Movement Tests
  describe('Customer Value Movement Tracking', () => {
    it('detects EXPANDING movement when current contract and renewals increase', () => {
      const movement = calculateCustomerValueMovement({
        customerId: 'lead_kigezi_dairy',
        totalHistoricalRevenueUGX: 30_000_000,
        currentContractValueUGX: 12_000_000,
        previousContractValueUGX: 8_000_000,
        renewalGrowthDeltaUGX: 3_000_000,
        isChurned: false,
      });

      expect(movement.movementState).toBe('EXPANDING');
      expect(movement.netValueChangeUGX).toBe(4_000_000);
      expect(movement.growthPercentage).toBe(50);
    });

    it('detects CHURNED state when account has churned', () => {
      const movement = calculateCustomerValueMovement({
        customerId: 'lead_churned',
        totalHistoricalRevenueUGX: 5_000_000,
        currentContractValueUGX: 0,
        previousContractValueUGX: 5_000_000,
        isChurned: true,
      });

      expect(movement.movementState).toBe('CHURNED');
      expect(movement.netValueChangeUGX).toBe(-5_000_000);
    });
  });

  // 5. Portfolio Economics Aggregation & Invariants
  describe('Portfolio Economics Aggregation & Financial Reconciliation', () => {
    it('reconciles total portfolio realized revenue with authoritative Closed-Won sum', async () => {
      const report = await calculatePortfolioEconomics(
        'comp_boona_fm_default',
        'demo_user_manager',
        'SALES_MANAGER'
      );

      // Invariant Check
      const expectedTotalClosedWon = 18_000_000 + 12_000_000 + 8_000_000 + 25_000_000; // 63,000,000
      expect(report.totalRealizedCustomerRevenueUGX).toBe(expectedTotalClosedWon);
      expect(report.financialReconciliation.authoritativeClosedWonSumUGX).toBe(expectedTotalClosedWon);
      expect(report.financialReconciliation.isReconciled).toBe(true);
      expect(report.financialReconciliation.discrepancyUGX).toBe(0);

      // Concentration Checks
      expect(report.concentration.top10CustomersRevenueSharePercent).toBe(100);
      expect(report.concentration.territoryConcentration.length).toBeGreaterThan(0);
      expect(report.concentration.productConcentration.length).toBeGreaterThan(0);

      // Strategic Accounts Count
      expect(report.strategicCustomerCount).toBeGreaterThan(0);
      expect(report.estimatedPortfolioCLV_UGX).toBeGreaterThan(report.totalRealizedCustomerRevenueUGX);
    });
  });

  // 6. HTTP API Endpoints & RBAC
  describe('HTTP API Endpoints & Security RBAC', () => {
    it('rejects unauthenticated requests to /api/economics/portfolio with 401', async () => {
      const res = await request(app).get('/api/economics/portfolio');
      expect(res.status).toBe(401);
    });

    it('returns portfolio economics for authenticated manager', async () => {
      const res = await request(app)
        .get('/api/economics/portfolio')
        .set(authHeader('SALES_MANAGER', 'demo_user_manager'));

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.totalRealizedCustomerRevenueUGX).toBe(63_000_000);
      expect(res.body.data.financialReconciliation.isReconciled).toBe(true);
    });

    it('returns customer economic profiles with query filters', async () => {
      const res = await request(app)
        .get('/api/economics/customers?search=Kigezi')
        .set(authHeader('SALES_MANAGER', 'demo_user_manager'));

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0].companyName).toBe('Kigezi Dairy Cooperative');
      expect(res.body.data[0].clv).toBeDefined();
      expect(res.body.data[0].strategicAccountData).toBeDefined();
    });

    it('returns strategic accounts list', async () => {
      const res = await request(app)
        .get('/api/economics/strategic-accounts')
        .set(authHeader('SALES_MANAGER', 'demo_user_manager'));

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it('returns concentration metrics', async () => {
      const res = await request(app)
        .get('/api/economics/concentration')
        .set(authHeader('SALES_MANAGER', 'demo_user_manager'));

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.concentrationLevel).toBeDefined();
      expect(res.body.data.topCustomerRevenueShare).toBeDefined();
    });

    it('generates advisory AI strategic account brief with epistemic grounding claims', async () => {
      const res = await request(app)
        .get('/api/economics/ai-brief/lead_kigezi_dairy')
        .set(authHeader('SALES_MANAGER', 'demo_user_manager'));

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.isAdvisory).toBe(true);
      expect(res.body.data.isGrounded).toBe(true);
      expect(res.body.data.accountSummary).toBeDefined();
      expect(res.body.data.claims.length).toBeGreaterThan(0);
      expect(res.body.data.claims[0].type).toMatch(/^(FACT|OBSERVATION|INFERENCE|RECOMMENDATION)$/);
      expect(res.body.data.executiveTalkingPoints.length).toBeGreaterThan(0);
    });
  });
});
