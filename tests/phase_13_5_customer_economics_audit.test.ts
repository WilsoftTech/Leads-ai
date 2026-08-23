import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../src/server/app';
import { generateToken } from '../src/server/auth/authService';
import { UserRole, Opportunity, Lead } from '../src/types';
import {
  calculateCustomerLifetimeValue,
  analyzeAccountPenetration,
  detectStrategicAccount,
  calculateCustomerValueMovement,
  classifyEconomicValueTier,
  classifyPortfolioSegment,
  calculatePortfolioConcentration,
  calculatePortfolioEconomics,
  getCustomerEconomicProfiles,
  generateAIStrategicAccountBrief,
  ALL_BOONA_PRODUCTS,
  WESTERN_UGANDA_CORE_DISTRICTS,
} from '../src/server/services/customerEconomicsService';
import {
  resetInMemoryRetentionStore,
  createOrUpdateRenewalCycle,
  createOrUpdateExpansionOpportunity,
} from '../src/server/services/customerRetentionService';
import { inMemoryOpportunities } from '../src/server/services/opportunityService';
import { inMemoryLeads } from '../src/server/services/leadService';
import { DatabaseUnavailableError } from '../src/server/db/client';

const app = createExpressApp();

function authHeader(
  role: UserRole = 'SALES_REP',
  userId: string = 'demo_user_rep_1',
  companyId: string = 'comp_boona_fm_default'
) {
  const token = generateToken({
    id: userId,
    email: `${userId}@boonafm.ug`,
    name: 'Test Auditor Rep',
    role,
    companyId,
  });
  return { Authorization: `Bearer ${token}` };
}

describe('Phase 13.5: Customer Economics & Strategic Account Production-Readiness Audit', () => {
  beforeEach(() => {
    resetInMemoryRetentionStore();
    inMemoryOpportunities.length = 0;
    inMemoryLeads.length = 0;

    // Seed authoritative leads for Tenant A
    inMemoryLeads.push(
      {
        id: 'cust_audit_anchor',
        companyId: 'comp_boona_fm_default',
        companyName: 'Kigezi Highland Tea Estate',
        contactName: 'Apollo Mugisha',
        industry: 'AGRICULTURE',
        location: 'Rukungiri',
        district: 'Rukungiri',
        phone: '+256772100200',
        status: 'QUALIFIED',
        assignedTo: 'demo_user_rep_1',
        assignedToName: 'Sarah Rep',
        assignedUserId: 'demo_user_rep_1',
        assignedSalesperson: 'Sarah Rep',
        createdAt: new Date(Date.now() - 400 * 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date().toISOString(),
      } as any as Lead,
      {
        id: 'cust_audit_growth',
        companyId: 'comp_boona_fm_default',
        companyName: 'Rukungiri Farmers Sacco',
        contactName: 'Medard Twinamatsiko',
        industry: 'FINANCIAL_SERVICES',
        location: 'Rukungiri',
        district: 'Rukungiri',
        phone: '+256772300400',
        status: 'QUALIFIED',
        assignedTo: 'demo_user_rep_1',
        assignedToName: 'Sarah Rep',
        assignedUserId: 'demo_user_rep_1',
        assignedSalesperson: 'Sarah Rep',
        createdAt: new Date(Date.now() - 250 * 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date().toISOString(),
      } as any as Lead,
      {
        id: 'cust_audit_at_risk',
        companyId: 'comp_boona_fm_default',
        companyName: 'Kanungu Timber Mills',
        contactName: 'Gideon Byaruhanga',
        industry: 'MANUFACTURING',
        location: 'Kanungu',
        district: 'Kanungu',
        phone: '+256772500600',
        status: 'QUALIFIED',
        assignedTo: 'demo_user_rep_2',
        assignedToName: 'David Rep',
        assignedUserId: 'demo_user_rep_2',
        assignedSalesperson: 'David Rep',
        createdAt: new Date(Date.now() - 300 * 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date().toISOString(),
      } as any as Lead,
      // Tenant B lead for multi-tenant isolation
      {
        id: 'cust_tenant_b_isolated',
        companyId: 'comp_tenant_b_isolated',
        companyName: 'Isolated Mbarara Mall',
        contactName: 'Sarah Mbarara',
        industry: 'RETAIL',
        location: 'Mbarara',
        district: 'Mbarara',
        phone: '+256772900999',
        status: 'QUALIFIED',
        assignedTo: 'user_tenant_b_rep',
        assignedToName: 'Beta Rep',
        assignedUserId: 'user_tenant_b_rep',
        assignedSalesperson: 'Beta Rep',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as any as Lead
    );

    // Seed authoritative opportunities
    inMemoryOpportunities.push(
      // Won deals for Anchor Account
      {
        id: 'opp_anchor_won_1',
        companyId: 'comp_boona_fm_default',
        leadId: 'cust_audit_anchor',
        name: 'Kigezi Tea Annual Prime Broadcast',
        title: 'Kigezi Tea Annual Prime Broadcast',
        companyName: 'Kigezi Highland Tea Estate',
        amountUGX: 28_000_000,
        stage: 'WON',
        probability: 100,
        productService: 'SPOT_CAMPAIGN',
        assignedTo: 'demo_user_rep_1',
        assignedToName: 'Sarah Rep',
        assignedSalesperson: 'Sarah Rep',
        assignedUserId: 'demo_user_rep_1',
        closeDate: new Date(Date.now() - 150 * 24 * 60 * 60 * 1000).toISOString(),
        createdAt: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date().toISOString(),
      } as any as Opportunity,
      {
        id: 'opp_anchor_won_2',
        companyId: 'comp_boona_fm_default',
        leadId: 'cust_audit_anchor',
        name: 'Kigezi Tea Agricultural Talkshow',
        title: 'Kigezi Tea Agricultural Talkshow',
        companyName: 'Kigezi Highland Tea Estate',
        amountUGX: 12_000_000,
        stage: 'WON',
        probability: 100,
        productService: 'TALKSHOW_FEATURE',
        assignedTo: 'demo_user_rep_1',
        assignedToName: 'Sarah Rep',
        assignedSalesperson: 'Sarah Rep',
        assignedUserId: 'demo_user_rep_1',
        closeDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        createdAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date().toISOString(),
      } as any as Opportunity,
      // Won deal for Growth Account
      {
        id: 'opp_growth_won_1',
        companyId: 'comp_boona_fm_default',
        leadId: 'cust_audit_growth',
        name: 'Farmers Sacco Morning Bulletin',
        title: 'Farmers Sacco Morning Bulletin',
        companyName: 'Rukungiri Farmers Sacco',
        amountUGX: 8_000_000,
        stage: 'WON',
        probability: 100,
        productService: 'NEWS_BULLETIN_SPONSORSHIP',
        assignedTo: 'demo_user_rep_1',
        assignedToName: 'Sarah Rep',
        assignedSalesperson: 'Sarah Rep',
        assignedUserId: 'demo_user_rep_1',
        closeDate: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString(),
        createdAt: new Date(Date.now() - 120 * 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date().toISOString(),
      } as any as Opportunity,
      // Won deal for At-Risk Account
      {
        id: 'opp_at_risk_won_1',
        companyId: 'comp_boona_fm_default',
        leadId: 'cust_audit_at_risk',
        name: 'Timber Mills Radio Package',
        title: 'Timber Mills Radio Package',
        companyName: 'Kanungu Timber Mills',
        amountUGX: 6_000_000,
        stage: 'WON',
        probability: 100,
        productService: 'SPOT_CAMPAIGN',
        assignedTo: 'demo_user_rep_2',
        assignedToName: 'David Rep',
        assignedSalesperson: 'David Rep',
        assignedUserId: 'demo_user_rep_2',
        closeDate: new Date(Date.now() - 200 * 24 * 60 * 60 * 1000).toISOString(),
        createdAt: new Date(Date.now() - 220 * 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date().toISOString(),
      } as any as Opportunity,
      // Lost Deal (Must NEVER be counted in realized revenue)
      {
        id: 'opp_audit_lost_1',
        companyId: 'comp_boona_fm_default',
        leadId: 'cust_audit_anchor',
        name: 'Kigezi Tea Outside Broadcast Special',
        title: 'Kigezi Tea Outside Broadcast Special',
        companyName: 'Kigezi Highland Tea Estate',
        amountUGX: 15_000_000,
        stage: 'LOST',
        probability: 0,
        productService: 'OUTSIDE_BROADCAST',
        assignedTo: 'demo_user_rep_1',
        assignedToName: 'Sarah Rep',
        assignedSalesperson: 'Sarah Rep',
        assignedUserId: 'demo_user_rep_1',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as any as Opportunity,
      // Open Pipeline Deal (Must NEVER be counted in realized revenue)
      {
        id: 'opp_audit_open_1',
        companyId: 'comp_boona_fm_default',
        leadId: 'cust_audit_growth',
        name: 'Farmers Sacco Digital Campaign',
        title: 'Farmers Sacco Digital Campaign',
        companyName: 'Rukungiri Farmers Sacco',
        amountUGX: 5_000_000,
        stage: 'PROPOSAL',
        probability: 60,
        productService: 'DIGITAL_SOCIAL_COMBO',
        assignedTo: 'demo_user_rep_1',
        assignedToName: 'Sarah Rep',
        assignedSalesperson: 'Sarah Rep',
        assignedUserId: 'demo_user_rep_1',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as any as Opportunity,
      // Tenant B Won Deal (Must NEVER be counted in Tenant A portfolio)
      {
        id: 'opp_tenant_b_won_1',
        companyId: 'comp_tenant_b_isolated',
        leadId: 'cust_tenant_b_isolated',
        name: 'Tenant B Shopping Fest',
        title: 'Tenant B Shopping Fest',
        companyName: 'Isolated Mbarara Mall',
        amountUGX: 50_000_000,
        stage: 'WON',
        probability: 100,
        productService: 'SPOT_CAMPAIGN',
        assignedTo: 'user_tenant_b_rep',
        assignedToName: 'Beta Rep',
        assignedSalesperson: 'Beta Rep',
        assignedUserId: 'user_tenant_b_rep',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as any as Opportunity
    );

    // Seed renewal cycle
    createOrUpdateRenewalCycle({
      id: 'cycle_anchor_1',
      companyId: 'comp_boona_fm_default',
      customerId: 'cust_audit_anchor',
      companyName: 'Kigezi Highland Tea Estate',
      contractStartDate: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString(),
      contractEndDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString(),
      renewalDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString(),
      currentContractValueUGX: 12_000_000,
      targetRenewalValueUGX: 15_000_000,
      stage: 'IN_DISCUSSION',
      renewalProbability: 85,
    } as any);

    // Seed expansion opportunity
    createOrUpdateExpansionOpportunity({
      id: 'exp_growth_1',
      companyId: 'comp_boona_fm_default',
      customerId: 'cust_audit_growth',
      companyName: 'Rukungiri Farmers Sacco',
      expansionType: 'ADD_ON_SERVICES',
      productService: 'DIGITAL_SOCIAL_COMBO',
      potentialAmountUGX: 4_000_000,
      probability: 70,
      stage: 'PROPOSED',
    });
  });

  // =========================================================
  // Section 1: Financial Invariants & CLV Calculation Engine
  // =========================================================
  describe('1. CLV Financial Invariants & Integer UGX Arithmetic', () => {
    it('calculates CLV deterministically with strictly integer UGX arithmetic', () => {
      const clv = calculateCustomerLifetimeValue({
        customerId: 'cust_audit_anchor',
        totalHistoricalRevenueUGX: 40_000_000,
        currentContractValueUGX: 12_000_000,
        healthScore: 90,
        churnRiskSeverity: 'NONE',
        daysUntilRenewal: 60,
        activeCycleTargetUGX: 15_000_000,
        expansionPipelineUGX: 5_000_000,
        expansionCount: 1,
      });

      expect(Number.isInteger(clv.realizedHistoricalRevenueUGX)).toBe(true);
      expect(Number.isInteger(clv.currentContractValueUGX)).toBe(true);
      expect(Number.isInteger(clv.renewalValueUGX)).toBe(true);
      expect(Number.isInteger(clv.expectedRenewalValueUGX)).toBe(true);
      expect(Number.isInteger(clv.expectedExpansionValueUGX)).toBe(true);
      expect(Number.isInteger(clv.expectedFutureValueUGX)).toBe(true);
      expect(Number.isInteger(clv.estimatedCLV_UGX)).toBe(true);

      expect(clv.realizedHistoricalRevenueUGX).toBe(40_000_000);
      expect(clv.estimatedCLV_UGX).toBeGreaterThanOrEqual(clv.realizedHistoricalRevenueUGX);
      expect(clv.renewalProbability).toBeGreaterThanOrEqual(0.0);
      expect(clv.renewalProbability).toBeLessThanOrEqual(1.0);
      expect(clv.expansionProbability).toBeGreaterThanOrEqual(0.0);
      expect(clv.expansionProbability).toBeLessThanOrEqual(1.0);
    });

    it('guarantees identical outputs across 100 consecutive executions (Deterministic Invariant)', () => {
      const payload = {
        customerId: 'cust_repeatable_test',
        totalHistoricalRevenueUGX: 25_000_000,
        currentContractValueUGX: 10_000_000,
        healthScore: 78,
        churnRiskSeverity: 'LOW',
        daysUntilRenewal: 30,
        expansionPipelineUGX: 6_000_000,
        expansionCount: 1,
      };

      const baseline = calculateCustomerLifetimeValue(payload);
      for (let i = 0; i < 100; i++) {
        const rerun = calculateCustomerLifetimeValue(payload);
        expect(rerun.estimatedCLV_UGX).toBe(baseline.estimatedCLV_UGX);
        expect(rerun.expectedRenewalValueUGX).toBe(baseline.expectedRenewalValueUGX);
        expect(rerun.expectedExpansionValueUGX).toBe(baseline.expectedExpansionValueUGX);
        expect(rerun.renewalProbability).toBe(baseline.renewalProbability);
        expect(rerun.clvConfidenceTier).toBe(baseline.clvConfidenceTier);
      }
    });

    it('safely handles adversarial and boundary inputs without crashing or NaN', () => {
      // 1. Negative amounts
      const clvNegative = calculateCustomerLifetimeValue({
        customerId: 'cust_negative',
        totalHistoricalRevenueUGX: -50_000_000,
        currentContractValueUGX: -10_000_000,
        healthScore: -20,
        churnRiskSeverity: 'CRITICAL',
        daysUntilRenewal: -500,
        expansionPipelineUGX: -10_000_000,
      });
      expect(clvNegative.realizedHistoricalRevenueUGX).toBe(0);
      expect(clvNegative.currentContractValueUGX).toBe(0);
      expect(clvNegative.estimatedCLV_UGX).toBeGreaterThanOrEqual(0);
      expect(isNaN(clvNegative.estimatedCLV_UGX)).toBe(false);

      // 2. NaN and non-numeric inputs
      const clvNaN = calculateCustomerLifetimeValue({
        customerId: 'cust_nan',
        totalHistoricalRevenueUGX: NaN,
        currentContractValueUGX: undefined,
        healthScore: 'invalid' as any,
        daysUntilRenewal: null as any,
      });
      expect(clvNaN.realizedHistoricalRevenueUGX).toBe(0);
      expect(clvNaN.estimatedCLV_UGX).toBeGreaterThanOrEqual(0);
      expect(isNaN(clvNaN.estimatedCLV_UGX)).toBe(false);

      // 3. Zero revenue customer
      const clvZero = calculateCustomerLifetimeValue({
        customerId: 'cust_zero',
        totalHistoricalRevenueUGX: 0,
        currentContractValueUGX: 0,
        healthScore: 50,
      });
      expect(clvZero.realizedHistoricalRevenueUGX).toBe(0);
      expect(clvZero.estimatedCLV_UGX).toBe(0);

      // 4. Overdue renewal discount
      const clvOverdue = calculateCustomerLifetimeValue({
        customerId: 'cust_overdue',
        totalHistoricalRevenueUGX: 10_000_000,
        currentContractValueUGX: 5_000_000,
        healthScore: 70,
        daysUntilRenewal: -15,
      });
      expect(clvOverdue.renewalProbability).toBeLessThan(0.75);
    });
  });

  // =========================================================
  // Section 2: Revenue Reconciliation & Flow Verification
  // =========================================================
  describe('2. Authoritative Revenue Flow & Financial Reconciliation', () => {
    it('strictly reconciles Tenant A portfolio revenue against Closed-Won deals sum with zero leakage', async () => {
      const report = await calculatePortfolioEconomics(
        'comp_boona_fm_default',
        'demo_user_manager',
        'SALES_MANAGER'
      );

      // Sum of Tenant A Closed-Won deals:
      // opp_anchor_won_1: 28,000,000
      // opp_anchor_won_2: 12,000,000
      // opp_growth_won_1:  8,000,000
      // opp_at_risk_won_1: 6,000,000
      // Total = 54,000,000 UGX
      const expectedAuthoritativeWon = 54_000_000;

      expect(report.totalRealizedCustomerRevenueUGX).toBe(expectedAuthoritativeWon);
      expect(report.financialReconciliation.authoritativeWonRevenueUGX).toBe(expectedAuthoritativeWon);
      expect(report.financialReconciliation.isReconciled).toBe(true);
      expect(report.financialReconciliation.deltaUGX).toBe(0);
      expect(report.financialReconciliation.discrepancyUGX).toBe(0);

      // Multi-dimensional reconciliation
      expect(report.financialReconciliation.territorySumUGX).toBe(expectedAuthoritativeWon);
      expect(report.financialReconciliation.salespersonSumUGX).toBe(expectedAuthoritativeWon);
      expect(report.financialReconciliation.isMultiDimensionReconciled).toBe(true);

      // Verification: Lost and Open deals are completely excluded from realized revenue
      expect(report.totalRealizedCustomerRevenueUGX).not.toContain(15_000_000); // Lost deal excluded
      expect(report.totalRealizedCustomerRevenueUGX).not.toContain(5_000_000);  // Open deal excluded
    });

    it('proves that customer profile total equals sum of their won opportunities', async () => {
      const profiles = await getCustomerEconomicProfiles(
        'comp_boona_fm_default',
        'demo_user_manager',
        'SALES_MANAGER'
      );

      const anchor = profiles.find((p) => p.customerId === 'cust_audit_anchor');
      expect(anchor).toBeDefined();
      expect(anchor!.totalHistoricalRevenueUGX).toBe(40_000_000); // 28M + 12M
      expect(anchor!.completedCampaignCount).toBe(2);

      const growth = profiles.find((p) => p.customerId === 'cust_audit_growth');
      expect(growth).toBeDefined();
      expect(growth!.totalHistoricalRevenueUGX).toBe(8_000_000);

      const atRisk = profiles.find((p) => p.customerId === 'cust_audit_at_risk');
      expect(atRisk).toBeDefined();
      expect(atRisk!.totalHistoricalRevenueUGX).toBe(6_000_000);

      // Sum of all profiles equals portfolio total
      const profileSum = profiles.reduce((sum, p) => sum + p.totalHistoricalRevenueUGX, 0);
      expect(profileSum).toBe(54_000_000);
    });
  });

  // =========================================================
  // Section 3: Account Penetration & Catalog Cross-Sell
  // =========================================================
  describe('3. Account Penetration & White-Space Analysis', () => {
    it('accurately computes catalog adoption rate against the 7 core Boona FM products', () => {
      const pen = analyzeAccountPenetration({
        customerId: 'cust_audit_anchor',
        companyName: 'Kigezi Highland Tea Estate',
        adoptedProducts: ['SPOT_CAMPAIGN', 'TALKSHOW_FEATURE'],
        historicalRevenueUGX: 40_000_000,
        district: 'Rukungiri',
      });

      expect(pen.adoptedProductsCount).toBe(2);
      expect(pen.catalogAdoptionRate).toBe(Number((2 / 7).toFixed(2)));
      expect(pen.unadoptedProducts.length).toBe(5);
      expect(pen.penetrationType).toBe('MODERATELY_PENETRATED');
      expect(pen.groundedExpansionRecommendations.length).toBeGreaterThan(0);

      // Recommendation should suggest unadopted products like DIGITAL_SOCIAL_COMBO or OUTSIDE_BROADCAST
      const suggestedProducts = pen.groundedExpansionRecommendations.map((r) => r.productService);
      expect(suggestedProducts).toContain('DIGITAL_SOCIAL_COMBO');
      expect(suggestedProducts).toContain('OUTSIDE_BROADCAST');
    });

    it('classifies accounts with high revenue but only 1 product as UNDERPENETRATED', () => {
      const pen = analyzeAccountPenetration({
        customerId: 'cust_underpenetrated',
        companyName: 'Large Single-Product Buyer',
        adoptedProducts: ['SPOT_CAMPAIGN'],
        historicalRevenueUGX: 18_000_000,
      });

      expect(pen.penetrationType).toBe('UNDERPENETRATED');
    });

    it('classifies 3+ products and 2+ districts as DEEPLY_PENETRATED', () => {
      const pen = analyzeAccountPenetration({
        customerId: 'cust_deep',
        companyName: 'Regional Conglomerate',
        adoptedProducts: ['SPOT_CAMPAIGN', 'PROGRAM_SPONSORSHIP', 'OUTSIDE_BROADCAST'],
        territories: ['Rukungiri', 'Kanungu'],
        historicalRevenueUGX: 35_000_000,
      });

      expect(pen.penetrationType).toBe('DEEPLY_PENETRATED');
    });
  });

  // =========================================================
  // Section 4: Strategic Account Detection & Value Movement
  // =========================================================
  describe('4. Strategic Account Classification & Value Movement', () => {
    it('classifies high-value anchor accounts as TIER_1_STRATEGIC with executive attention protocols', () => {
      const strat = detectStrategicAccount({
        customerId: 'cust_audit_anchor',
        companyName: 'Kigezi Highland Tea Estate',
        totalHistoricalRevenueUGX: 40_000_000,
        currentContractValueUGX: 12_000_000,
        healthScore: 90,
        adoptedProductsCount: 2,
        district: 'Rukungiri',
        executiveEngagementCount: 3,
      });

      expect(strat.isStrategic).toBe(true);
      expect(strat.strategicTier).toBe('TIER_1_STRATEGIC');
      expect(strat.strategicScore).toBeGreaterThanOrEqual(70);
      expect(strat.strengths.length).toBeGreaterThan(0);
      expect(strat.recommendedManagementAttention).toContain('Executive');
    });

    it('tracks value movement states accurately (EXPANDING, CONTRACTING, STABLE, CHURNED, REACTIVATED)', () => {
      // 1. EXPANDING
      const expanding = calculateCustomerValueMovement({
        customerId: 'cust_exp',
        previousContractValueUGX: 10_000_000,
        currentContractValueUGX: 15_000_000,
        expansionCount: 1,
      });
      expect(expanding.movementState).toBe('EXPANDING');
      expect(expanding.netValueChangeUGX).toBe(5_000_000);
      expect(expanding.growthPercentage).toBe(50);

      // 2. CONTRACTING
      const contracting = calculateCustomerValueMovement({
        customerId: 'cust_con',
        previousContractValueUGX: 10_000_000,
        currentContractValueUGX: 6_000_000,
      });
      expect(contracting.movementState).toBe('CONTRACTING');
      expect(contracting.netValueChangeUGX).toBe(-4_000_000);
      expect(contracting.contractionUGX).toBe(4_000_000);

      // 3. CHURNED
      const churned = calculateCustomerValueMovement({
        customerId: 'cust_churn',
        previousContractValueUGX: 8_000_000,
        currentContractValueUGX: 0,
        isChurned: true,
      });
      expect(churned.movementState).toBe('CHURNED');
      expect(churned.churnLossUGX).toBe(8_000_000);
      expect(churned.netValueChangeUGX).toBe(-8_000_000);

      // 4. REACTIVATED
      const reactivated = calculateCustomerValueMovement({
        customerId: 'cust_react',
        previousContractValueUGX: 0,
        currentContractValueUGX: 7_000_000,
        closedDealsCount: 2,
      });
      expect(reactivated.movementState).toBe('REACTIVATED');
    });
  });

  // =========================================================
  // Section 5: Portfolio Concentration & HHI Analytics
  // =========================================================
  describe('5. Portfolio Concentration & HHI Analytics', () => {
    it('calculates top customer shares and detects high/critical concentration levels', () => {
      const mockProfiles: any[] = [
        {
          customerId: 'c1',
          companyName: 'Client 1',
          totalHistoricalRevenueUGX: 60_000_000,
          district: 'Rukungiri',
          assignedUserId: 'rep1',
          assignedSalesperson: 'Rep 1',
          penetration: { productsPurchased: ['SPOT_CAMPAIGN'] },
          renewalRevenueUGX: 20_000_000,
          revenueAtRiskUGX: 0,
        },
        {
          customerId: 'c2',
          companyName: 'Client 2',
          totalHistoricalRevenueUGX: 30_000_000,
          district: 'Kanungu',
          assignedUserId: 'rep2',
          assignedSalesperson: 'Rep 2',
          penetration: { productsPurchased: ['TALKSHOW_FEATURE'] },
          renewalRevenueUGX: 10_000_000,
          revenueAtRiskUGX: 0,
        },
        {
          customerId: 'c3',
          companyName: 'Client 3',
          totalHistoricalRevenueUGX: 10_000_000,
          district: 'Ntungamo',
          assignedUserId: 'rep1',
          assignedSalesperson: 'Rep 1',
          penetration: { productsPurchased: ['NEWS_BULLETIN_SPONSORSHIP'] },
          renewalRevenueUGX: 5_000_000,
          revenueAtRiskUGX: 5_000_000,
        },
      ];

      const totalRevenue = 100_000_000;
      const concentration = calculatePortfolioConcentration(mockProfiles, totalRevenue);

      expect(concentration.topCustomerRevenueShare.sharePercent).toBe(60);
      expect(concentration.top5CustomersRevenueSharePercent).toBe(100);
      expect(concentration.concentrationLevel).toBe('CRITICAL_CONCENTRATION');
      expect(concentration.warnings.length).toBeGreaterThan(0);
      expect(concentration.territoryConcentration.length).toBe(3);
      expect(concentration.productConcentration.length).toBe(3);
      expect(concentration.salespersonConcentration.length).toBe(2);
    });

    it('safely handles an empty portfolio without throwing or producing NaN', () => {
      const concentration = calculatePortfolioConcentration([], 0);
      expect(concentration.totalRealizedRevenueUGX).toBe(0);
      expect(concentration.topCustomerRevenueShare.sharePercent).toBe(0);
      expect(concentration.top5CustomersRevenueSharePercent).toBe(0);
      expect(concentration.concentrationLevel).toBe('LOW_CONCENTRATION');
      expect(concentration.territoryConcentration).toEqual([]);
      expect(concentration.productConcentration).toEqual([]);
      expect(concentration.salespersonConcentration).toEqual([]);
    });
  });

  // =========================================================
  // Section 6: AI Strategic Advisor Epistemic Grounding
  // =========================================================
  describe('6. AI Strategic Advisor Epistemic Grounding & Advisory Bounds', () => {
    it('produces an epistemically classified brief with FACT, OBSERVATION, INFERENCE, and RECOMMENDATION tags', async () => {
      const brief = await generateAIStrategicAccountBrief({
        customerId: 'cust_audit_anchor',
        companyId: 'comp_boona_fm_default',
        userId: 'demo_user_manager',
        userRole: 'SALES_MANAGER',
      });

      expect(brief.isAdvisory).toBe(true);
      expect(brief.isGrounded).toBe(true);
      expect(brief.insufficientEvidence).toBe(false);
      expect(brief.companyName).toBe('Kigezi Highland Tea Estate');
      expect(brief.claims.length).toBeGreaterThanOrEqual(4);

      // Verify every claim has a valid epistemic tag
      for (const claim of brief.claims) {
        expect(['FACT', 'OBSERVATION', 'INFERENCE', 'RECOMMENDATION']).toContain(claim.type);
        expect(claim.statement).toBeDefined();
        expect(claim.statement.length).toBeGreaterThan(0);
      }

      // Structure checks
      expect(brief.retentionPriorities.length).toBeGreaterThan(0);
      expect(brief.expansionOpportunities.length).toBeGreaterThan(0);
      expect(brief.accountReviewAgenda.length).toBeGreaterThan(0);
      expect(brief.executiveTalkingPoints.length).toBeGreaterThan(0);
    });

    it('safely handles non-existent customer with INSUFFICIENT_EVIDENCE fallback', async () => {
      const brief = await generateAIStrategicAccountBrief({
        customerId: 'cust_non_existent',
        companyId: 'comp_boona_fm_default',
      });

      expect(brief.insufficientEvidence).toBe(true);
      expect(brief.confidence).toBe(0);
      expect(brief.accountSummary).toContain('INSUFFICIENT_EVIDENCE');
      expect(brief.claims[0].type).toBe('FACT');
    });
  });

  // =========================================================
  // Section 7: Security, RBAC & Multi-Tenant Isolation
  // =========================================================
  describe('7. Security, RBAC & Strict Multi-Tenant Isolation', () => {
    it('strictly isolates Tenant A from Tenant B commercial opportunities and portfolio metrics', async () => {
      // Tenant A Portfolio
      const reportTenantA = await calculatePortfolioEconomics(
        'comp_boona_fm_default',
        'demo_user_manager',
        'SALES_MANAGER'
      );
      expect(reportTenantA.totalRealizedCustomerRevenueUGX).toBe(54_000_000);
      expect(reportTenantA.customerCount).toBe(3);

      // Tenant B Portfolio (Only includes Tenant B's 50,000,000 UGX deal)
      const reportTenantB = await calculatePortfolioEconomics(
        'comp_tenant_b_isolated',
        'user_tenant_b_rep',
        'ADMIN'
      );
      expect(reportTenantB.totalRealizedCustomerRevenueUGX).toBe(50_000_000);
      expect(reportTenantB.customerCount).toBe(1);

      // Tenant A must NEVER see Tenant B customer or deals
      const profilesTenantA = await getCustomerEconomicProfiles('comp_boona_fm_default');
      const bInA = profilesTenantA.find((p) => p.customerId === 'cust_tenant_b_isolated');
      expect(bInA).toBeUndefined();
    });

    it('enforces RBAC on single customer endpoint (Sales Rep cannot access unassigned customer)', async () => {
      // Rep 1 attempts to access Rep 2's customer (cust_audit_at_risk is assigned to demo_user_rep_2)
      const res = await request(app)
        .get('/api/economics/customers/cust_audit_at_risk')
        .set(authHeader('SALES_REP', 'demo_user_rep_1'));

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('Forbidden');
    });

    it('allows Manager to access any customer within the tenant', async () => {
      const res = await request(app)
        .get('/api/economics/customers/cust_audit_at_risk')
        .set(authHeader('SALES_MANAGER', 'demo_user_manager'));

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.companyName).toBe('Kanungu Timber Mills');
    });

    it('returns 401 for unauthenticated API requests', async () => {
      const endpoints = [
        '/api/economics/portfolio',
        '/api/economics/customers',
        '/api/economics/customers/cust_audit_anchor',
        '/api/economics/strategic-accounts',
        '/api/economics/concentration',
        '/api/economics/ai-brief/cust_audit_anchor',
      ];

      for (const ep of endpoints) {
        const res = await request(app).get(ep);
        expect(res.status).toBe(401);
      }
    });
  });
});
