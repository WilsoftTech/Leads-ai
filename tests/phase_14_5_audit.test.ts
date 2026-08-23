import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../src/server/app';
import { generateToken } from '../src/server/auth/authService';
import { UserRole } from '../src/types';
import {
  calculateStrategicOpportunityScore,
  classifyStrategicPortfolioSegment,
  generateTerritoryStrategies,
  generateProductStrategies,
  generateGrowthLeversAnalysis,
  generateExecutive306090Plan,
  generateStrategicPriorityQueue,
  runStrategicScenarioSimulation,
  generateAIExecutiveStrategyBrief,
  generateCommercialPortfolioStrategyReport,
  getStrategicInitiatives,
  transitionStrategicInitiative,
  resetInMemoryStrategicInitiatives,
  getProfileRealizedRevenue,
  getProfileRevenueAtRisk,
  getProfileExpansionPotential,
  getProfileCLV,
  getProfileHealthScore,
  getProfileChurnRisk,
} from '../src/server/services/portfolioStrategyService';
import { inMemoryOpportunities } from '../src/server/services/opportunityService';
import { inMemoryLeads } from '../src/server/services/leadService';
import { resetInMemoryRetentionStore } from '../src/server/services/customerRetentionService';
import { CustomerEconomicProfile } from '../src/types';
import { DatabaseUnavailableError, handleServiceDbError } from '../src/server/db/client';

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

describe('PHASE 14.5: STRICT PRODUCTION-READINESS AUDIT', () => {
  beforeEach(() => {
    resetInMemoryRetentionStore();
    resetInMemoryStrategicInitiatives();
    inMemoryOpportunities.length = 0;
    inMemoryLeads.length = 0;

    // Seed test leads for comp_boona_fm_default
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
      } as any
    );

    // Seed Closed-Won opportunities for tenant comp_boona_fm_default
    inMemoryOpportunities.push(
      {
        id: 'opp_kigezi_1',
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
        createdAt: new Date(Date.now() - 300 * 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'opp_mbarara_1',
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
        createdAt: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date().toISOString(),
      }
    );
  });

  // =========================================================
  // 1. Determinism, Precision & Mathematical Invariants
  // =========================================================
  describe('1. Determinism & Mathematical Invariants', () => {
    it('scoring engine is completely deterministic and idempotent across 100 runs', () => {
      const profile: CustomerEconomicProfile = {
        customerId: 'cust_audit_1',
        companyId: 'comp_audit_1',
        companyName: 'Ankole Dairy Cooperative',
        industry: 'Agriculture / Dairy',
        district: 'Mbarara',
        region: 'Western Uganda',
        assignedUserId: 'usr_1',
        assignedSalesperson: 'Sarah Rep',
        totalHistoricalRevenueUGX: 18000000,
        currentContractValueUGX: 18000000,
        renewalRevenueUGX: 18000000,
        expansionRevenueUGX: 12000000,
        revenueAtRiskUGX: 0,
        activeContractCount: 2,
        completedCampaignCount: 4,
        productCount: 3,
        territoryCount: 2,
        averageContractValueUGX: 4500000,
        highestContractValueUGX: 18000000,
        firstWonDate: '2024-01-10',
        mostRecentWonDate: '2025-02-15',
        customerAgeDays: 400,
        renewalCount: 2,
        successfulRenewalCount: 2,
        renewalRate: 1.0,
        expansionCount: 1,
        lastInteractionDate: '2025-02-15',
        daysSinceLastInteraction: 10,
        currentHealthScore: 88,
        healthCategory: 'HEALTHY',
        churnRisk: 'LOW',
        expansionPotentialUGX: 12000000,
        economicValueTier: 'HIGH_VALUE',
        clv: {
          customerId: 'cust_audit_1',
          realizedHistoricalRevenueUGX: 18000000,
          currentContractValueUGX: 18000000,
          renewalValueUGX: 18000000,
          renewalProbability: 0.9,
          expectedRenewalValueUGX: 16200000,
          expansionValueUGX: 12000000,
          expansionProbability: 0.8,
          expectedExpansionValueUGX: 9600000,
          expectedFutureValueUGX: 25800000,
          estimatedCLV_UGX: 43800000,
          methodology: {
            modelType: 'WEIGHTED_PIPELINE',
            renewalWeightingFormula: 'HISTORICAL',
            expansionWeightingFormula: 'PIPE',
            lifespanProxyFormula: 'RETENTION_RATE',
            uncertaintyDisclaimers: ['Advisory calculation'],
          },
        },
        penetration: {
          customerId: 'cust_audit_1',
          companyId: 'comp_audit_1',
          companyName: 'Ankole Dairy Cooperative',
          penetrationType: 'MULTI_PRODUCT',
          productsPurchased: ['SPOT_CAMPAIGN', 'PROGRAM_SPONSORSHIP', 'NEWS_BULLETIN_SPONSORSHIP'],
          productsUnpurchased: ['OUTSIDE_BROADCAST', 'DIGITAL_SOCIAL_COMBO'],
          districtsServed: ['Mbarara', 'Bushenyi'],
          districtsUnserved: ['Kabale', 'Rukungiri'],
          campaignFrequency: 4,
          contractFrequency: 2,
          hasDigitalAdoption: false,
          hasSponsorshipAdoption: true,
          hasActivationAdoption: false,
          hasOutsideBroadcastAdoption: false,
          catalogAdoptionRate: 0.43,
          groundedExpansionRecommendations: [],
        },
        portfolioSegment: 'HIGH_VALUE_LOW_RISK',
        strategicAccountData: {
          customerId: 'cust_audit_1',
          companyName: 'Ankole Dairy Cooperative',
          isStrategic: true,
          strategicTier: 'TIER_1_ENTERPRISE',
          strategicScore: 92,
          reasons: ['Top revenue', 'Multi-year commitment'],
          strengths: ['High payment reliability'],
          risks: ['Single decision maker'],
          recommendedManagementAttention: 'Executive sponsorship check-in',
        },
        valueMovement: {
          movementState: 'EXPANDING',
          previousContractValueUGX: 12000000,
          currentContractValueUGX: 18000000,
          renewalUpliftUGX: 0,
          expansionUpliftUGX: 6000000,
          contractionUGX: 0,
          churnLossUGX: 0,
          netValueChangeUGX: 6000000,
          netMovementUGX: 6000000,
          growthPercentage: 50,
          historicalTrajectory: [],
        },
      };

      const firstScore = calculateStrategicOpportunityScore(profile);
      expect(firstScore.totalScore).toBeGreaterThanOrEqual(0);
      expect(firstScore.totalScore).toBeLessThanOrEqual(100);

      // Run 100 times to verify 100% deterministic reproducibility
      for (let i = 0; i < 100; i++) {
        const score = calculateStrategicOpportunityScore(profile);
        expect(score.totalScore).toBe(firstScore.totalScore);
        expect(score.realizedRevenueScore).toBe(firstScore.realizedRevenueScore);
        expect(score.expansionPotentialScore).toBe(firstScore.expansionPotentialScore);
        expect(score.healthRiskScore).toBe(firstScore.healthRiskScore);
      }
    });

    it('defensively handles missing, negative, NaN, and Infinity profile attributes', () => {
      const corruptProfile: any = {
        companyId: 'comp_corrupt',
        companyName: 'Corrupt Profile Test',
        totalHistoricalRevenueUGX: -5000000,
        revenueAtRiskUGX: NaN,
        expansionPotentialUGX: Infinity,
        currentHealthScore: 250, // exceeds 100
        churnRisk: 'UNKNOWN_RISK',
      };

      expect(getProfileRealizedRevenue(corruptProfile)).toBe(0);
      expect(getProfileRevenueAtRisk(corruptProfile)).toBe(0);
      expect(getProfileExpansionPotential(corruptProfile)).toBe(0);
      expect(getProfileCLV(corruptProfile)).toBe(0);
      expect(getProfileHealthScore(corruptProfile)).toBe(100);
      expect(getProfileChurnRisk(corruptProfile)).toBe('LOW');

      const score = calculateStrategicOpportunityScore(corruptProfile);
      expect(Number.isFinite(score.totalScore)).toBe(true);
      expect(score.totalScore).toBeGreaterThanOrEqual(0);
      expect(score.totalScore).toBeLessThanOrEqual(100);
    });
  });

  // =========================================================
  // 2. Strategic Portfolio Segmentation Rules
  // =========================================================
  describe('2. Strategic Portfolio Segmentation Rules', () => {
    it('classifies ACCELERATE for high revenue enterprise accounts with healthy score', () => {
      const p: CustomerEconomicProfile = {
        customerId: 'cust_t1',
        companyId: 'comp_t1',
        companyName: 'Tier 1 Account',
        industry: 'Telecom',
        district: 'Mbarara',
        region: 'Western Uganda',
        assignedUserId: 'usr_1',
        assignedSalesperson: 'Sarah Rep',
        totalHistoricalRevenueUGX: 18000000,
        currentContractValueUGX: 18000000,
        renewalRevenueUGX: 18000000,
        expansionRevenueUGX: 5000000,
        revenueAtRiskUGX: 0,
        activeContractCount: 1,
        completedCampaignCount: 3,
        productCount: 2,
        territoryCount: 1,
        averageContractValueUGX: 6000000,
        highestContractValueUGX: 18000000,
        firstWonDate: '2024-01-01',
        mostRecentWonDate: '2025-01-01',
        customerAgeDays: 400,
        renewalCount: 1,
        successfulRenewalCount: 1,
        renewalRate: 1.0,
        expansionCount: 1,
        lastInteractionDate: '2025-02-01',
        daysSinceLastInteraction: 5,
        currentHealthScore: 85,
        healthCategory: 'HEALTHY',
        churnRisk: 'LOW',
        expansionPotentialUGX: 5000000,
        economicValueTier: 'HIGH_VALUE',
        clv: {} as any,
        penetration: {} as any,
        portfolioSegment: 'HIGH_VALUE_LOW_RISK',
        strategicAccountData: { isStrategic: true } as any,
        valueMovement: {} as any,
      };
      expect(classifyStrategicPortfolioSegment(p)).toBe('ACCELERATE');
    });

    it('classifies DEFEND when churn risk is HIGH or CRITICAL with revenue at risk', () => {
      const p: CustomerEconomicProfile = {
        customerId: 'cust_risk',
        companyId: 'comp_risk',
        companyName: 'At Risk Account',
        industry: 'Beverage',
        district: 'Mbarara',
        region: 'Western Uganda',
        assignedUserId: 'usr_1',
        assignedSalesperson: 'Sarah Rep',
        totalHistoricalRevenueUGX: 12000000,
        currentContractValueUGX: 12000000,
        renewalRevenueUGX: 12000000,
        expansionRevenueUGX: 2000000,
        revenueAtRiskUGX: 6000000,
        activeContractCount: 1,
        completedCampaignCount: 2,
        productCount: 1,
        territoryCount: 1,
        averageContractValueUGX: 6000000,
        highestContractValueUGX: 12000000,
        firstWonDate: '2024-01-01',
        mostRecentWonDate: '2025-01-01',
        customerAgeDays: 300,
        renewalCount: 0,
        successfulRenewalCount: 0,
        renewalRate: 0,
        expansionCount: 0,
        lastInteractionDate: '2024-11-01',
        daysSinceLastInteraction: 90,
        currentHealthScore: 35,
        healthCategory: 'AT_RISK',
        churnRisk: 'HIGH',
        expansionPotentialUGX: 2000000,
        economicValueTier: 'HIGH_VALUE',
        clv: {} as any,
        penetration: {} as any,
        portfolioSegment: 'HIGH_VALUE_HIGH_RISK',
        strategicAccountData: {} as any,
        valueMovement: {} as any,
      };
      expect(classifyStrategicPortfolioSegment(p)).toBe('DEFEND');
    });

    it('classifies EXPAND for healthy accounts with high expansion potential', () => {
      const p: CustomerEconomicProfile = {
        customerId: 'cust_exp',
        companyId: 'comp_exp',
        companyName: 'Expansion Account',
        industry: 'Agribusiness',
        district: 'Bushenyi',
        region: 'Western Uganda',
        assignedUserId: 'usr_1',
        assignedSalesperson: 'Sarah Rep',
        totalHistoricalRevenueUGX: 4000000,
        currentContractValueUGX: 4000000,
        renewalRevenueUGX: 4000000,
        expansionRevenueUGX: 6000000,
        revenueAtRiskUGX: 0,
        activeContractCount: 1,
        completedCampaignCount: 1,
        productCount: 1,
        territoryCount: 1,
        averageContractValueUGX: 4000000,
        highestContractValueUGX: 4000000,
        firstWonDate: '2024-06-01',
        mostRecentWonDate: '2024-06-01',
        customerAgeDays: 200,
        renewalCount: 0,
        successfulRenewalCount: 0,
        renewalRate: 0,
        expansionCount: 0,
        lastInteractionDate: '2025-01-15',
        daysSinceLastInteraction: 20,
        currentHealthScore: 80,
        healthCategory: 'HEALTHY',
        churnRisk: 'LOW',
        expansionPotentialUGX: 6000000,
        economicValueTier: 'CORE',
        clv: {} as any,
        penetration: {} as any,
        portfolioSegment: 'LOW_VALUE_HIGH_EXPANSION',
        strategicAccountData: {} as any,
        valueMovement: {} as any,
      };
      expect(classifyStrategicPortfolioSegment(p)).toBe('EXPAND');
    });

    it('classifies DEVELOP for emerging active revenue accounts', () => {
      const p: CustomerEconomicProfile = {
        customerId: 'cust_core',
        companyId: 'comp_core',
        companyName: 'Core Account',
        industry: 'Retail',
        district: 'Rukungiri',
        region: 'Western Uganda',
        assignedUserId: 'usr_1',
        assignedSalesperson: 'Sarah Rep',
        totalHistoricalRevenueUGX: 2500000,
        currentContractValueUGX: 2500000,
        renewalRevenueUGX: 2500000,
        expansionRevenueUGX: 1000000,
        revenueAtRiskUGX: 0,
        activeContractCount: 1,
        completedCampaignCount: 1,
        productCount: 1,
        territoryCount: 1,
        averageContractValueUGX: 2500000,
        highestContractValueUGX: 2500000,
        firstWonDate: '2024-09-01',
        mostRecentWonDate: '2024-09-01',
        customerAgeDays: 120,
        renewalCount: 0,
        successfulRenewalCount: 0,
        renewalRate: 0,
        expansionCount: 0,
        lastInteractionDate: '2025-01-20',
        daysSinceLastInteraction: 15,
        currentHealthScore: 75,
        healthCategory: 'HEALTHY',
        churnRisk: 'LOW',
        expansionPotentialUGX: 1000000,
        economicValueTier: 'CORE',
        clv: {} as any,
        penetration: {} as any,
        portfolioSegment: 'LOW_VALUE_LOW_EXPANSION',
        strategicAccountData: {} as any,
        valueMovement: {} as any,
      };
      expect(classifyStrategicPortfolioSegment(p)).toBe('DEVELOP');
    });

    it('classifies DEPRIORITIZE for churned accounts with zero revenue and low health', () => {
      const p: CustomerEconomicProfile = {
        customerId: 'cust_deprioritized',
        companyId: 'comp_lt',
        companyName: 'Deprioritized Account',
        industry: 'Hospitality',
        district: 'Kabale',
        region: 'Western Uganda',
        assignedUserId: 'usr_1',
        assignedSalesperson: 'Sarah Rep',
        totalHistoricalRevenueUGX: 0,
        currentContractValueUGX: 0,
        renewalRevenueUGX: 0,
        expansionRevenueUGX: 0,
        revenueAtRiskUGX: 0,
        activeContractCount: 0,
        completedCampaignCount: 0,
        productCount: 0,
        territoryCount: 0,
        averageContractValueUGX: 0,
        highestContractValueUGX: 0,
        firstWonDate: null,
        mostRecentWonDate: null,
        customerAgeDays: 0,
        renewalCount: 0,
        successfulRenewalCount: 0,
        renewalRate: 0,
        expansionCount: 0,
        lastInteractionDate: null,
        daysSinceLastInteraction: 180,
        currentHealthScore: 20,
        healthCategory: 'AT_RISK',
        churnRisk: 'HIGH',
        expansionPotentialUGX: 0,
        economicValueTier: 'LOW_VALUE',
        clv: {} as any,
        penetration: {} as any,
        portfolioSegment: 'LOW_VALUE_LOW_EXPANSION',
        strategicAccountData: {} as any,
        valueMovement: {} as any,
      };
      expect(classifyStrategicPortfolioSegment(p)).toBe('DEPRIORITIZE');
    });
  });

  // =========================================================
  // 3. Ephemeral Scenario Simulation & Financial Invariants
  // =========================================================
  describe('3. Ephemeral Scenario Simulation & Invariants', () => {
    it('guarantees baseline realized revenue remains strictly invariant during simulation', async () => {
      const report = await generateCommercialPortfolioStrategyReport('comp_boona_fm_default');
      const baselineRealized = report.metrics.totalRealizedRevenueUGX;

      const scenarios = [
        'BALANCED',
        'RETENTION_FIRST',
        'EXPANSION_FIRST',
        'TERRITORY_GROWTH',
        'PRODUCT_CROSS_SELL',
        'DEFENSIVE',
        'BASE_CASE',
        'UPSIDE',
        'DOWNSIDE',
        'STRESS_TEST',
        'PRICE_INCREASE_5PCT',
        'PRICE_INCREASE_10PCT',
      ];

      for (const sc of scenarios) {
        const sim = runStrategicScenarioSimulation(report, {
          scenarioType: sc as any,
          retentionUpliftPercent: 20,
          churnReductionPercent: 30,
          expansionUpliftPercent: 25,
        });

        expect(sim.simulated.realizedRevenueUGX).toBe(baselineRealized);
        expect(sim.baseline.realizedRevenueUGX).toBe(baselineRealized);
        expect(sim.isSimulated).toBe(true);
        expect(sim.simulated.projectedTotalPortfolioValueUGX).toBeGreaterThanOrEqual(0);
        expect(Number.isFinite(sim.simulated.projectedTotalPortfolioValueUGX)).toBe(true);
      }
    });

    it('safely normalizes negative, extreme, and malformed simulation inputs', async () => {
      const report = await generateCommercialPortfolioStrategyReport('comp_boona_fm_default');
      const sim = runStrategicScenarioSimulation(report, {
        scenarioType: 'BALANCED',
        retentionUpliftPercent: -50, // negative
        churnReductionPercent: 999, // extreme
        expansionUpliftPercent: NaN as any, // NaN
      });

      expect(sim.simulated.simulatedRevenueAtRiskUGX).toBeGreaterThanOrEqual(0);
      expect(sim.simulated.simulatedIncrementalRevenueUGX).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(sim.deltas.percentageGrowth)).toBe(true);
    });
  });

  // =========================================================
  // 4. Strategic Initiatives Store & State Transitions
  // =========================================================
  describe('4. Strategic Initiatives Lifecycle & RBAC', () => {
    it('records full audit history entry when transitioning initiative status', async () => {
      const store = await getStrategicInitiatives('comp_boona_fm_default');
      expect(store.length).toBeGreaterThan(0);
      const init = store[0]; // INIT-RET-01 is status: 'ACTIVE'

      const updated = await transitionStrategicInitiative(
        init.initiativeId,
        'PAUSED',
        {
          id: 'user_director_1',
          name: 'Sarah Commercial Director',
          role: 'ADMIN',
          companyId: 'comp_boona_fm_default',
        },
        'Pausing for mid-quarter quota review'
      );

      expect(updated).not.toBeNull();
      expect(updated.status).toBe('PAUSED');
      expect(updated.history.length).toBeGreaterThan(0);
      const lastHistory = updated.history[updated.history.length - 1];
      expect(lastHistory.actorId).toBe('user_director_1');
      expect(lastHistory.actorRole).toBe('ADMIN');
      expect(lastHistory.newState).toBe('PAUSED');
      expect(lastHistory.rationale).toBe('Pausing for mid-quarter quota review');
    });

    it('throws error when updating non-existent initiative', async () => {
      await expect(
        transitionStrategicInitiative(
          'non_existent_id',
          'COMPLETED',
          {
            id: 'user_1',
            name: 'User One',
            role: 'SALES_MANAGER',
            companyId: 'comp_boona_fm_default',
          },
          'Noop'
        )
      ).rejects.toThrow();
    });
  });

  // =========================================================
  // 5. Production Database Fail-Clearly Mode Verification
  // =========================================================
  describe('5. Production Database Fail-Clearly Mode', () => {
    it('handleServiceDbError throws DatabaseUnavailableError in NODE_ENV=production', () => {
      const originalEnv = process.env.NODE_ENV;
      try {
        process.env.NODE_ENV = 'production';
        expect(() => {
          handleServiceDbError(new Error('Connection refused to PostgreSQL on port 5432'), 'fetching strategy data');
        }).toThrow(DatabaseUnavailableError);
      } finally {
        process.env.NODE_ENV = originalEnv;
      }
    });

    it('handleServiceDbError does not throw in development / test mode', () => {
      const originalEnv = process.env.NODE_ENV;
      try {
        process.env.NODE_ENV = 'test';
        expect(() => {
          handleServiceDbError(new Error('Test DB offline'), 'test context');
        }).not.toThrow();
      } finally {
        process.env.NODE_ENV = originalEnv;
      }
    });
  });

  // =========================================================
  // 6. Grounded AI Strategy Briefing & Epistemic Tags
  // =========================================================
  describe('6. Grounded AI Strategy Briefing', () => {
    it('produces advisory brief with explicit epistemic claim tagging and confidence metrics', async () => {
      const brief = await generateAIExecutiveStrategyBrief('comp_boona_fm_default');
      expect(brief.isAdvisory).toBe(true);
      expect(brief.isGrounded).toBe(true);
      expect(brief.confidence).toBeGreaterThan(0);
      expect(brief.confidence).toBeLessThanOrEqual(100);
      expect(brief.claims.length).toBeGreaterThan(0);

      const validClaimTypes = ['FACT', 'OBSERVATION', 'INFERENCE', 'RECOMMENDATION'];
      for (const claim of brief.claims) {
        expect(validClaimTypes).toContain(claim.type);
        expect(claim.statement.length).toBeGreaterThan(0);
      }

      expect(brief.executiveMeetingAgenda.length).toBeGreaterThanOrEqual(3);
      expect(brief.tradeOffAnalysis.length).toBeGreaterThanOrEqual(2);
    });

    it('gracefully handles empty portfolio with insufficient evidence tag', async () => {
      const emptyBrief = await generateAIExecutiveStrategyBrief('comp_empty_test_company');
      expect(emptyBrief.isAdvisory).toBe(true);
      expect(emptyBrief.insufficientEvidence).toBe(true);
      expect(emptyBrief.confidence).toBeLessThanOrEqual(50);
    });
  });

  // =========================================================
  // 7. REST API Endpoints Verification
  // =========================================================
  describe('7. REST API Endpoints & RBAC Scoping', () => {
    it('GET /api/strategy/portfolio returns complete reconciled portfolio report', async () => {
      const res = await request(app)
        .get('/api/strategy/portfolio')
        .set(authHeader('ADMIN', 'usr_director_1', 'comp_boona_fm_default'));

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toBeDefined();
      expect(res.body.data.reconciliation).toBeDefined();
      expect(res.body.data.metrics.totalRealizedRevenueUGX).toBeGreaterThanOrEqual(0);
      expect(res.body.data.priorityQueue.length).toBeGreaterThan(0);
      expect(res.body.data.plan306090).toBeDefined();
    });

    it('POST /api/strategy/simulate performs pure ephemeral calculation', async () => {
      const res = await request(app)
        .post('/api/strategy/simulate')
        .set(authHeader('ADMIN', 'usr_director_1', 'comp_boona_fm_default'))
        .send({
          scenarioType: 'RETENTION_FIRST',
          churnReductionPercent: 30,
          retentionUpliftPercent: 20,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.isSimulated).toBe(true);
      expect(res.body.data.scenarioType).toBe('RETENTION_FIRST');
    });

    it('PATCH /api/strategy/initiatives/:initiativeId updates status with audit log', async () => {
      const store = await getStrategicInitiatives('comp_boona_fm_default');
      const initId = store[0].initiativeId; // INIT-RET-01 (ACTIVE)

      const res = await request(app)
        .patch(`/api/strategy/initiatives/${initId}`)
        .set(authHeader('SALES_MANAGER', 'usr_manager_1', 'comp_boona_fm_default'))
        .send({
          status: 'PAUSED',
          rationale: 'Paused for quarterly review',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('PAUSED');
    });

    it('GET /api/strategy/ai-brief returns grounded AI briefing', async () => {
      const res = await request(app)
        .get('/api/strategy/ai-brief')
        .set(authHeader('ADMIN', 'usr_director_1', 'comp_boona_fm_default'));

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.isAdvisory).toBe(true);
      expect(res.body.data.claims.length).toBeGreaterThan(0);
    });
  });
});
