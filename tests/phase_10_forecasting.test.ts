import { describe, it, expect, beforeEach } from 'vitest';
import {
  evaluateOpportunityForecastContribution,
  detectDeterministicForecastRisks,
  calculateDeterministicRevenueForecast,
  simulateForecastScenario,
  createForecastSnapshot,
  getForecastSnapshots,
  calculateForecastAccuracy,
  resetInMemoryForecastSnapshots,
  DEFAULT_STATION_MONTHLY_QUOTA_UGX,
  DEFAULT_REP_MONTHLY_QUOTA_UGX,
} from '../src/server/services/revenueForecastingService';
import {
  generateAIExecutiveForecastBrief,
  clearExecutiveBriefCache,
} from '../src/server/services/executiveForecastAIService';
import { Opportunity, Activity, FollowUp } from '../src/types';
import { inMemoryOpportunities, resetInMemoryOpportunities } from '../src/server/services/opportunityService';
import { inMemoryActivities } from '../src/server/services/activityService';

describe('Phase 10: Revenue Forecasting & Executive Decision Intelligence', () => {
  beforeEach(() => {
    resetInMemoryOpportunities();
    resetInMemoryForecastSnapshots();
    clearExecutiveBriefCache();
  });

  // ==========================================================================
  // 1. OPPORTUNITY CONTRIBUTION & PROBABILITY WEIGHTING
  // ==========================================================================
  describe('1. Deterministic Opportunity Forecast Contribution', () => {
    it('accurately calculates base weighted value with integer UGX and bounds', () => {
      const opp: Opportunity = {
        id: 'test_opp_1',
        leadId: 'test_lead_1',
        companyId: 'comp_boona_fm_default',
        companyName: 'Ankole Tea Estates',
        contactName: 'Apollo Mugisha',
        district: 'Bushenyi',
        title: 'Harvest Sponsorship',
        productService: 'PROGRAM_SPONSORSHIP',
        amountUGX: 10_000_000,
        probability: 70,
        stage: 'PROPOSAL_SENT',
        currency: 'UGX',
        assignedSalesperson: 'Willis K.',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const now = new Date();
      const contribution = evaluateOpportunityForecastContribution(opp, now, [], []);

      expect(contribution.amountUGX).toBe(10_000_000);
      expect(contribution.effectiveProbability).toBe(70);
      expect(contribution.weightedValueUGX).toBe(7_000_000);
      expect(contribution.forecastCategory).toBe('COMMITTED');
      expect(contribution.calculationExplanation).toContain('Base stage probability');
    });

    it('treats Closed-Won deals as 100% realized and excludes from open pipeline category', () => {
      const wonOpp: Opportunity = {
        id: 'test_opp_won',
        leadId: 'test_lead_won',
        companyId: 'comp_boona_fm_default',
        companyName: 'Pearl Dairies',
        contactName: 'Sarah K.',
        district: 'Mbarara',
        title: 'Annual Spot Campaign',
        productService: 'SPOT_CAMPAIGN',
        amountUGX: 25_000_000,
        probability: 100,
        stage: 'WON',
        currency: 'UGX',
        assignedSalesperson: 'Willis K.',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const contribution = evaluateOpportunityForecastContribution(wonOpp);
      expect(contribution.effectiveProbability).toBe(100);
      expect(contribution.weightedValueUGX).toBe(25_000_000);
      expect(contribution.forecastCategory).toBe('EXCLUDED');
      expect(contribution.calculationExplanation).toContain('Closed-Won deal');
    });

    it('treats Closed-Lost deals as 0% weighted value', () => {
      const lostOpp: Opportunity = {
        id: 'test_opp_lost',
        leadId: 'test_lead_lost',
        companyId: 'comp_boona_fm_default',
        companyName: 'Competitor Radio Client',
        contactName: 'Dan B.',
        district: 'Mbarara',
        title: 'Lost Campaign',
        productService: 'SPOT_CAMPAIGN',
        amountUGX: 12_000_000,
        probability: 0,
        stage: 'LOST',
        currency: 'UGX',
        assignedSalesperson: 'Willis K.',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const contribution = evaluateOpportunityForecastContribution(lostOpp);
      expect(contribution.effectiveProbability).toBe(0);
      expect(contribution.weightedValueUGX).toBe(0);
      expect(contribution.forecastCategory).toBe('EXCLUDED');
    });

    it('applies dwell time penalty and assigns AT_RISK category when stage max days is exceeded', () => {
      const oldDate = new Date(Date.now() - 25 * 24 * 60 * 60 * 1000).toISOString(); // 25 days ago
      const stalledOpp: Opportunity = {
        id: 'test_opp_stalled',
        leadId: 'test_lead_stalled',
        companyId: 'comp_boona_fm_default',
        companyName: 'Old Stalled Corp',
        contactName: 'Fred T.',
        district: 'Kabale',
        title: 'Stalled Proposal',
        productService: 'SPOT_CAMPAIGN',
        amountUGX: 15_000_000,
        probability: 70,
        stage: 'PROPOSAL',
        currency: 'UGX',
        assignedSalesperson: 'Willis K.',
        createdAt: oldDate,
        updatedAt: oldDate,
      };

      const contribution = evaluateOpportunityForecastContribution(stalledOpp);
      expect(contribution.daysInStage).toBeGreaterThanOrEqual(24);
      expect(contribution.effectiveProbability).toBeLessThan(70);
      expect(contribution.risks).toContain('STAGE_OVERDUE');
      expect(contribution.risks).toContain('PROPOSAL_SLIP');
      expect(contribution.risks).toContain('STALLED_DEAL');
      expect(contribution.forecastCategory).toBe('AT_RISK');
    });

    it('penalizes overdue follow-ups', () => {
      const opp: Opportunity = {
        id: 'test_opp_fu',
        leadId: 'lead_with_fu',
        companyId: 'comp_boona_fm_default',
        companyName: 'Followup Delay Co',
        contactName: 'James M.',
        district: 'Ntungamo',
        title: 'Drive Time Mention',
        productService: 'LIVE_PRESENTER_MENTION',
        amountUGX: 5_000_000,
        probability: 60,
        stage: 'NEGOTIATION',
        currency: 'UGX',
        assignedSalesperson: 'Willis K.',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const overdueFollowUp: FollowUp = {
        id: 'fu_overdue_1',
        leadId: 'lead_with_fu',
        companyName: 'Followup Delay Co',
        title: 'Follow up on discount approval',
        dueAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(), // 3 days ago
        status: 'PENDING',
        priority: 'HIGH',
        assignedTo: 'Willis K.',
      };

      const contribution = evaluateOpportunityForecastContribution(opp, new Date(), [], [overdueFollowUp]);
      expect(contribution.hasOverdueFollowUp).toBe(true);
      expect(contribution.risks).toContain('OVERDUE_FOLLOW_UP');
      expect(contribution.effectiveProbability).toBe(50); // 60 - 10
    });
  });

  // ==========================================================================
  // 2. DETERMINISTIC FORECAST SUMMARY & FINANCIAL INVARIANTS
  // ==========================================================================
  describe('2. Deterministic Forecast Summary & Financial Invariants', () => {
    it('preserves the financial invariant: projectedRevenue = closedWonRevenue + weightedPipeline', async () => {
      const forecast = await calculateDeterministicRevenueForecast({
        period: 'THIS_MONTH',
        companyId: 'comp_boona_fm_default',
      });

      const { summary } = forecast;
      expect(summary.projectedRevenueUGX).toBe(summary.closedWonRevenueUGX + summary.weightedPipelineUGX);
      expect(summary.explainability.reconciliationCheck).toBe(true);
    });

    it('calculates quota gap, attainment percentage and pipeline coverage correctly', async () => {
      const forecast = await calculateDeterministicRevenueForecast({
        period: 'THIS_MONTH',
        companyId: 'comp_boona_fm_default',
      });

      const { summary } = forecast;
      expect(summary.stationQuotaUGX).toBe(DEFAULT_STATION_MONTHLY_QUOTA_UGX);
      
      const expectedGap = Math.max(0, summary.stationQuotaUGX - summary.projectedRevenueUGX);
      expect(summary.forecastGapUGX).toBe(expectedGap);

      const expectedAttainment = Math.round((summary.projectedRevenueUGX / summary.stationQuotaUGX) * 1000) / 10;
      expect(summary.projectedAttainmentPercentage).toBe(expectedAttainment);

      const expectedCoverage = Math.round((summary.rawOpenPipelineUGX / summary.stationQuotaUGX) * 100) / 100;
      expect(summary.pipelineCoverageRatio).toBe(expectedCoverage);
    });

    it('scopes quota and pipeline correctly for SALES_REP role', async () => {
      const repForecast = await calculateDeterministicRevenueForecast({
        period: 'THIS_MONTH',
        companyId: 'comp_boona_fm_default',
        userRole: 'SALES_REP',
        currentUserId: 'demo_user_rep_1',
      });

      expect(repForecast.summary.stationQuotaUGX).toBe(DEFAULT_REP_MONTHLY_QUOTA_UGX);
    });
  });

  // ==========================================================================
  // 3. RISK ENGINE & REMEDIATION
  // ==========================================================================
  describe('3. Deterministic Risk Detection Engine', () => {
    it('detects high-value at-risk deals and assigns actionable mitigation', async () => {
      const forecast = await calculateDeterministicRevenueForecast({
        period: 'THIS_MONTH',
        companyId: 'comp_boona_fm_default',
      });

      expect(forecast.risks.length).toBeGreaterThan(0);
      const highValueRisk = forecast.risks.find((r) => r.type === 'HIGH_VALUE_AT_RISK' || r.dealValueUGX >= 10_000_000);
      if (highValueRisk) {
        expect(highValueRisk.severity).toBe('CRITICAL');
        expect(highValueRisk.recommendedAction.length).toBeGreaterThan(10);
      }
    });

    it('generates system-level quota shortfall risk if projected revenue is below target', () => {
      const fakeContributions = [];
      const fakeSummary = {
        stationQuotaUGX: 60_000_000,
        projectedRevenueUGX: 35_000_000,
        rawOpenPipelineUGX: 40_000_000,
        forecastGapUGX: 25_000_000,
      };

      const risks = detectDeterministicForecastRisks(fakeContributions, fakeSummary);
      const shortfallRisk = risks.find((r) => r.type === 'QUOTA_SHORTFALL');
      expect(shortfallRisk).toBeDefined();
      expect(shortfallRisk?.financialExposureUGX).toBe(25_000_000);
    });
  });

  // ==========================================================================
  // 4. QUOTA BREAKDOWNS (REP, TERRITORY, PRODUCT)
  // ==========================================================================
  describe('4. Multi-Dimensional Quota Breakdowns', () => {
    it('aggregates rep breakdowns with quota gap, deal counts, and trajectory flag', async () => {
      const forecast = await calculateDeterministicRevenueForecast();
      expect(forecast.repBreakdown.length).toBeGreaterThan(0);

      for (const rep of forecast.repBreakdown) {
        expect(rep.repName).toBeDefined();
        expect(rep.monthlyQuotaUGX).toBe(DEFAULT_REP_MONTHLY_QUOTA_UGX);
        expect(rep.projectedRevenueUGX).toBe(rep.closedWonRevenueUGX + rep.weightedPipelineUGX);
        expect(typeof rep.isOnTrajectory).toBe('boolean');
      }
    });

    it('aggregates Western Uganda core territories', async () => {
      const forecast = await calculateDeterministicRevenueForecast();
      const territories = forecast.territoryBreakdown.map((t) => t.territory);
      expect(territories).toContain('Mbarara');
      expect(territories).toContain('Bushenyi');
      expect(territories).toContain('Kabale');
    });

    it('aggregates product service lines', async () => {
      const forecast = await calculateDeterministicRevenueForecast();
      const products = forecast.productBreakdown.map((p) => p.product);
      expect(products).toContain('SPOT_CAMPAIGN');
      expect(products).toContain('PROGRAM_SPONSORSHIP');
    });
  });

  // ==========================================================================
  // 5. EPHEMERAL SCENARIO SIMULATOR
  // ==========================================================================
  describe('5. Read-Only Scenario Simulation', () => {
    it('computes UPSIDE, DOWNSIDE, and STRESS_TEST without mutating CRM records', async () => {
      const baseForecast = await calculateDeterministicRevenueForecast();
      const initialPipelineUGX = baseForecast.summary.rawOpenPipelineUGX;

      // 1. Stress Test
      const stressResult = await simulateForecastScenario({ scenarioType: 'STRESS_TEST' }, baseForecast);
      expect(stressResult.isEphemeral).toBe(true);
      expect(stressResult.simulatedForecastUGX).toBeLessThan(stressResult.originalForecastUGX);
      expect(stressResult.deltaUGX).toBeLessThan(0);
      expect(stressResult.simulationNotes.length).toBeGreaterThan(0);

      // 2. Upside Test
      const upsideResult = await simulateForecastScenario({ scenarioType: 'UPSIDE' }, baseForecast);
      expect(upsideResult.simulatedForecastUGX).toBeGreaterThanOrEqual(upsideResult.originalForecastUGX);

      // Verify underlying opportunities remained untouched
      const recheckedForecast = await calculateDeterministicRevenueForecast();
      expect(recheckedForecast.summary.rawOpenPipelineUGX).toBe(initialPipelineUGX);
    });

    it('handles simulated deal delays and force-won overrides', async () => {
      const baseForecast = await calculateDeterministicRevenueForecast();
      const firstOpenDeal = baseForecast.contributions.find((c) => c.stage !== 'WON' && c.stage !== 'LOST');
      expect(firstOpenDeal).toBeDefined();

      if (firstOpenDeal) {
        // Force Won
        const forceWonResult = await simulateForecastScenario(
          { forceWonDealIds: [firstOpenDeal.opportunityId] },
          baseForecast
        );
        expect(forceWonResult.simulatedForecastUGX).toBeGreaterThan(forceWonResult.originalForecastUGX);

        // Delay Deal
        const delayResult = await simulateForecastScenario(
          { simulatedDelayDealIds: [firstOpenDeal.opportunityId] },
          baseForecast
        );
        expect(delayResult.simulatedForecastUGX).toBeLessThan(delayResult.originalForecastUGX);
      }
    });
  });

  // ==========================================================================
  // 6. HISTORICAL SNAPSHOTS & ACCURACY RECONCILIATION
  // ==========================================================================
  describe('6. Historical Snapshots & Accuracy Engine', () => {
    it('creates, retrieves, and reconciles historical snapshots', async () => {
      const snap = await createForecastSnapshot('comp_boona_fm_default', 'THIS_MONTH', {
        id: 'manager_1',
        name: 'Station Manager',
      }, 'Test Snapshot');

      expect(snap.id).toBeDefined();
      expect(snap.quotaUGX).toBe(DEFAULT_STATION_MONTHLY_QUOTA_UGX);
      expect(snap.totalPipelineUGX).toBeGreaterThan(0);

      const snapshots = await getForecastSnapshots('comp_boona_fm_default');
      expect(snapshots.some((s) => s.id === snap.id)).toBe(true);
    });

    it('calculates historical forecast accuracy metrics and identifies directional bias', async () => {
      const accuracy = await calculateForecastAccuracy('comp_boona_fm_default');
      expect(accuracy.sampleSize).toBeGreaterThanOrEqual(2);
      expect(accuracy.isSufficientData).toBe(true);
      expect(accuracy.averageAccuracyPercentage).toBeGreaterThan(0);
      expect(['OVER_ESTIMATING', 'UNDER_ESTIMATING', 'BALANCED', 'INSUFFICIENT_DATA']).toContain(accuracy.forecastBias);
      expect(accuracy.categoryAccuracy.committedAccuracyPercentage).toBeGreaterThan(80);
    });
  });

  // ==========================================================================
  // 7. ADVISORY AI EXECUTIVE INTELLIGENCE BRIEF
  // ==========================================================================
  describe('7. Advisory AI Executive Decision Brief', () => {
    it('generates fully grounded executive brief with epistemic classifications and zero mutations', async () => {
      const brief = await generateAIExecutiveForecastBrief(
        { period: 'THIS_MONTH' },
        {
          id: 'demo_user_manager_1',
          name: 'Commercial Director',
          role: 'SALES_MANAGER',
          companyId: 'comp_boona_fm_default',
        }
      );

      expect(brief.isAdvisory).toBe(true);
      expect(brief.isGrounded).toBe(true);
      expect(brief.forecastHeadline).toBeDefined();
      expect(brief.executiveSummary).toContain('[FACT]');
      expect(brief.executiveSummary).toContain('[INFERENCE]');
      expect(brief.executiveSummary).toContain('[RECOMMENDATION]');
      expect(brief.majorRevenueDrivers.length).toBeGreaterThan(0);
      expect(brief.majorRevenueRisks.length).toBeGreaterThan(0);
      expect(brief.recommendedInterventions.length).toBeGreaterThan(0);
      expect(brief.confidence).toBeGreaterThanOrEqual(80);
    });

    it('returns structured fallback for empty company with insufficient evidence', async () => {
      const emptyBrief = await generateAIExecutiveForecastBrief(
        { period: 'THIS_MONTH' },
        {
          id: 'empty_user',
          name: 'New User',
          role: 'SALES_REP',
          companyId: 'comp_non_existent_empty',
        }
      );

      expect(emptyBrief.insufficientEvidence).toBe(true);
      expect(emptyBrief.forecastHeadline).toContain('INSUFFICIENT_EVIDENCE');
      expect(emptyBrief.isAdvisory).toBe(true);
    });
  });
});
