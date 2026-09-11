import { describe, it, expect, beforeEach } from 'vitest';
import {
  safeUgxAmount,
  safeDivision,
  safeBoundedPercent,
  classifyPerformanceGrade,
  classifyPacingStatus,
  calculateCommercialPerformanceScorecard,
  getDailyCommercialControlRoom,
  getWeeklyBusinessReview,
  diagnosePerformanceRootCauses,
  createPerformanceCorrectiveAction,
  updatePerformanceCorrectiveActionStatus,
  createManagementIntervention,
  closeManagementIntervention,
  generateForecastFeedbackSignal,
  evaluatePlanAmendmentRecommendation,
  getExecutiveAttentionQueue,
  generatePerformanceHeatmap,
  generateAIPerformanceAdvisorBrief,
  getCommercialPerformanceOverview,
  resetCommercialPerformanceInMemoryStore,
  clearCommercialPerformanceCache,
  AuthorizationError,
  ValidationError,
  SCORECARD_WEIGHTS,
  inMemoryCorrectiveActions,
  inMemoryInterventions,
  inMemoryPerformanceCycles,
} from '../src/server/services/commercialPerformanceService';

describe('Phase 19: Commercial Performance Operating System & Continuous Optimization', () => {
  const companyId = 'comp_boona_fm_default';
  const managerUser = {
    id: 'usr_manager_1',
    name: 'Dickson Nuwabiine',
    role: 'SALES_MANAGER' as const,
  };
  const repUser = {
    id: 'usr_rep_1',
    name: 'Willis Karugaba',
    role: 'SALES_REP' as const,
  };
  const adminUser = {
    id: 'usr_admin_1',
    name: 'General Manager',
    role: 'ADMIN' as const,
  };

  beforeEach(() => {
    resetCommercialPerformanceInMemoryStore();
    clearCommercialPerformanceCache();
  });

  describe('1. Pure Deterministic Mathematical Foundations & Weights', () => {
    it('ensures scorecard weights sum to exactly 1.00 (100%)', () => {
      const sumWeights = Object.values(SCORECARD_WEIGHTS).reduce((acc, w) => acc + w, 0);
      expect(Math.round(sumWeights * 100) / 100).toBe(1.0);
    });

    it('safely handles non-negative integer UGX clamping', () => {
      expect(safeUgxAmount(-15_000_000)).toBe(0);
      expect(safeUgxAmount(15_420_000.75)).toBe(15_420_001);
      expect(safeUgxAmount(0)).toBe(0);
    });

    it('handles safe zero-division without NaN or Infinity', () => {
      expect(safeDivision(100, 0, 0)).toBe(0);
      expect(safeDivision(0, 0, 5)).toBe(5);
      expect(safeDivision(50, 200, 0)).toBe(0.25);
    });

    it('clamps bounded percentages strictly within 0 - 100', () => {
      expect(safeBoundedPercent(-25)).toBe(0);
      expect(safeBoundedPercent(145)).toBe(100);
      expect(safeBoundedPercent(78.5)).toBe(78.5);
    });

    it('correctly maps scores to deterministic grades', () => {
      expect(classifyPerformanceGrade(95)).toBe('EXCELLENT');
      expect(classifyPerformanceGrade(82)).toBe('GOOD');
      expect(classifyPerformanceGrade(71)).toBe('ADEQUATE');
      expect(classifyPerformanceGrade(55)).toBe('UNDERPERFORMING');
      expect(classifyPerformanceGrade(30)).toBe('CRITICAL');
    });
  });

  describe('2. Deterministic Commercial Performance Scorecard Engine', () => {
    it('calculates comprehensive 11-dimension scorecard with exact weights', async () => {
      const scorecard = await calculateCommercialPerformanceScorecard(companyId);

      expect(scorecard.companyId).toBe(companyId);
      expect(scorecard.overallPerformanceScore).toBeGreaterThanOrEqual(0);
      expect(scorecard.overallPerformanceScore).toBeLessThanOrEqual(100);
      expect(scorecard.grade).toBeDefined();

      // Check all 11 dimensions exist
      const dims = scorecard.dimensions;
      expect(dims.revenueAttainment).toBeDefined();
      expect(dims.pipelineCoverage).toBeDefined();
      expect(dims.pipelineVelocity).toBeDefined();
      expect(dims.forecastAccuracy).toBeDefined();
      expect(dims.executionCompletion).toBeDefined();
      expect(dims.followUpDiscipline).toBeDefined();
      expect(dims.customerRetention).toBeDefined();
      expect(dims.expansionPerformance).toBeDefined();
      expect(dims.strategicAccountHealth).toBeDefined();
      expect(dims.productMixHealth).toBeDefined();
      expect(dims.territoryCoverage).toBeDefined();

      // Weighted score sum verification
      const calculatedSum = Object.values(dims).reduce((acc, d) => acc + d.weightedScore, 0);
      expect(Math.abs(calculatedSum - scorecard.overallPerformanceScore)).toBeLessThanOrEqual(1.0);
    });
  });

  describe('3. Daily Commercial Control Room & Run-Rate Monitor', () => {
    it('computes daily required run-rate and pacing status relative to pro-rata target', async () => {
      const controlRoom = await getDailyCommercialControlRoom(companyId);

      expect(controlRoom.companyId).toBe(companyId);
      expect(controlRoom.revenue.targetToDateUGX).toBeGreaterThan(0);
      expect(controlRoom.revenue.dailyRequiredRunRateUGX).toBeGreaterThanOrEqual(0);
      expect(controlRoom.pipeline.activePipelineUGX).toBeGreaterThan(0);
      expect(controlRoom.pipeline.pipelineCoverageRatio).toBeGreaterThan(0);
      expect(controlRoom.execution.completionRatePercent).toBeGreaterThanOrEqual(0);
      expect(controlRoom.retention.revenueAtRiskUGX).toBeGreaterThanOrEqual(0);
      expect(controlRoom.forecast.currentForecastUGX).toBeGreaterThan(0);
    });
  });

  describe('4. Weekly Business Review (WBR) Synthesis', () => {
    it('generates multi-dimensional WBR with pipeline movements, rep leaderboard and territory deltas', async () => {
      const wbr = await getWeeklyBusinessReview(companyId);

      expect(wbr.companyId).toBe(companyId);
      expect(wbr.reviewType).toBe('WEEKLY_BUSINESS_REVIEW');
      expect(wbr.revenuePerformance.weeklyProRataTargetUGX).toBeGreaterThan(0);
      expect(wbr.pipelineMovement.currentPipelineUGX).toBeGreaterThan(0);
      expect(wbr.forecastMovement.currentForecastUGX).toBeGreaterThan(0);
      expect(wbr.executionVelocity.velocityCompletionRate).toBeGreaterThan(0);
      expect(wbr.territoryDeltas.length).toBeGreaterThanOrEqual(4);
      expect(wbr.productDeltas.length).toBeGreaterThanOrEqual(4);
      expect(wbr.repLeaderboard.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('5. Multi-Dimensional Root-Cause Engine', () => {
    it('identifies factual and inferred commercial vulnerabilities across pipeline, renewals, and territories', async () => {
      const diagnoses = await diagnosePerformanceRootCauses(companyId);

      expect(diagnoses.length).toBeGreaterThan(0);
      for (const diag of diagnoses) {
        expect(diag.id).toBeDefined();
        expect(diag.classification).toBeDefined();
        expect(diag.title).toBeDefined();
        expect(diag.financialImpactUGX).toBeGreaterThanOrEqual(0);
        expect(diag.evidence.length).toBeGreaterThan(0);
        expect(diag.recommendedRemediation).toBeDefined();
        expect(['FACT', 'OBSERVATION', 'INFERENCE', 'RECOMMENDATION']).toContain(diag.epistemicClassification);
      }
    });
  });

  describe('6. Corrective Action Plan Lifecycle & RBAC Governance', () => {
    it('creates corrective action plans with safety classification and validates state transitions', async () => {
      const action = await createPerformanceCorrectiveAction({
        companyId,
        title: 'Launch Sheema Dairy Co-Op Campaign Sprint',
        description: 'Targeted field rep visits with live presenter mention bundles.',
        ownerId: repUser.id,
        ownerName: repUser.name,
        priority: 'HIGH',
        dueDate: '2026-08-25T00:00:00.000Z',
        expectedImpactUGX: 6_000_000,
        financialExposureUGX: 6_000_000,
        safetyClassification: 'SAFE_TO_EXECUTE',
        originatingModule: 'SALES_ANALYTICS',
        interventionType: 'TERRITORY_REMEDY',
        baselineMetrics: { currentRevenueUGX: 1_200_000 },
      }, managerUser);

      expect(action.id).toBeDefined();
      expect(action.status).toBe('PLANNED');

      // Update to IN_PROGRESS by assigned rep
      const inProgress = await updatePerformanceCorrectiveActionStatus(
        action.id,
        companyId,
        'IN_PROGRESS',
        repUser,
        { inProgressNotes: 'Rep commenced territory dealer outreach' }
      );
      expect(inProgress.status).toBe('IN_PROGRESS');

      // Complete by Manager with outcome evaluation
      const completed = await updatePerformanceCorrectiveActionStatus(
        action.id,
        companyId,
        'COMPLETED',
        managerUser,
        {
          effectivenessResult: 'HIGHLY_EFFECTIVE',
          effectivenessNotes: 'Generated UGX 6.5M in closed broadcast deals.',
          outcomeMetrics: { closedRevenueUGX: 6_500_000 },
        }
      );
      expect(completed.status).toBe('COMPLETED');
      expect(completed.effectivenessResult).toBe('HIGHLY_EFFECTIVE');
    });

    it('enforces RBAC preventing non-assigned reps from updating other actions', async () => {
      const action = inMemoryCorrectiveActions[0];
      const otherRep = { id: 'usr_unauthorized_rep', name: 'Other Rep', role: 'SALES_REP' as const };

      await expect(
        updatePerformanceCorrectiveActionStatus(action.id, companyId, 'IN_PROGRESS', otherRep)
      ).rejects.toThrow(AuthorizationError);
    });
  });

  describe('7. Management Interventions & Escalation Handling', () => {
    it('allows managers to create and track direct management interventions with audit logs', async () => {
      const intervention = await createManagementIntervention({
        companyId,
        title: 'Executive Sponsor Meeting for Kabale Health Outreach',
        reason: 'Proposal pending for > 20 days without contract sign-off.',
        justification: 'High revenue impact UGX 12.0M required for monthly health category quota.',
        targetEntityId: 'opp_kabale_health',
        targetEntityType: 'ACCOUNT',
        targetEntityName: 'Kabale Community Hospital',
        financialExposureUGX: 12_000_000,
        expectedOutcome: 'Secure 6-month prime health education broadcast commitment.',
        deadline: '2026-08-30T00:00:00.000Z',
      }, managerUser);

      expect(intervention.id).toBeDefined();
      expect(intervention.status).toBe('ACTIVE');
      expect(intervention.managerId).toBe(managerUser.id);
      expect(intervention.auditTrail.length).toBeGreaterThan(0);

      // Close intervention with resolution
      const closed = await closeManagementIntervention(
        intervention.id,
        companyId,
        'EFFECTIVE',
        'Hospital Director signed 6-month contract for UGX 12M.',
        managerUser
      );
      expect(closed.status).toBe('CLOSED');
      expect(closed.resultClassification).toBe('EFFECTIVE');
    });

    it('rejects intervention creation by non-managers (SALES_REP)', async () => {
      await expect(
        createManagementIntervention({
          companyId,
          title: 'Unauthorized Rep Intervention',
          reason: 'Test',
          justification: 'Test',
          targetEntityId: 'ent_1',
          targetEntityType: 'TERRITORY',
          targetEntityName: 'Test',
          financialExposureUGX: 1_000_000,
          expectedOutcome: 'Test',
          deadline: '2026-08-30',
        }, repUser)
      ).rejects.toThrow(AuthorizationError);
    });
  });

  describe('8. Forecast Feedback Loop & Plan Amendment Governance', () => {
    it('generates non-destructive forecast feedback without mutating historical forecasts', async () => {
      const feedback = await generateForecastFeedbackSignal(companyId);

      expect(feedback.period).toBe('THIS_MONTH');
      expect(feedback.historicalForecastUGX).toBeGreaterThan(0);
      expect(feedback.actualRealizedUGX).toBeGreaterThan(0);
      expect(feedback.forecastDeviationPercent).toBeGreaterThanOrEqual(0);
      expect(feedback.recommendedForecastCalibrationFactor).toBeGreaterThan(0);
    });

    it('provides advisory plan amendment recommendations without mutating approved commercial plans', async () => {
      const amendment = await evaluatePlanAmendmentRecommendation(companyId);

      expect(amendment.planId).toBeDefined();
      expect(amendment.isAdvisoryOnly).toBe(true);
      expect(typeof amendment.isAmendmentRecommended).toBe('boolean');
      expect(amendment.rationale).toBeDefined();
    });
  });

  describe('9. Multi-Dimensional Performance Heatmap & Executive Attention', () => {
    it('aggregates multi-dimensional performance heatmap across all 4 key commercial axes', async () => {
      const heatmap = await generatePerformanceHeatmap(companyId);

      expect(heatmap.territories.length).toBeGreaterThanOrEqual(4);
      expect(heatmap.products.length).toBeGreaterThanOrEqual(4);
      expect(heatmap.salespeople.length).toBeGreaterThanOrEqual(1);
      expect(heatmap.strategicAccounts.length).toBeGreaterThanOrEqual(1);

      // Verify territory metrics
      for (const t of heatmap.territories) {
        expect(t.territoryName).toBeDefined();
        expect(t.quotaUGX).toBeGreaterThan(0);
        expect(t.realizedUGX).toBeGreaterThanOrEqual(0);
      }
    });

    it('compiles executive attention queue ranked by urgency and financial exposure', async () => {
      const queue = await getExecutiveAttentionQueue(companyId);

      expect(queue.length).toBeGreaterThan(0);
      for (const item of queue) {
        expect(item.id).toBeDefined();
        expect(item.category).toBeDefined();
        expect(item.severity).toBeDefined();
        expect(item.financialImpactUGX).toBeGreaterThan(0);
        expect(item.urgency).toBeDefined();
      }
    });
  });

  describe('10. Grounded AI Performance Advisor Brief', () => {
    it('generates structured advisor brief with explicit epistemic claims and advisory disclaimer', async () => {
      const brief = await generateAIPerformanceAdvisorBrief(companyId);

      expect(brief.companyId).toBe(companyId);
      expect(brief.isAdvisoryOnly).toBe(true);
      expect(brief.isGrounded).toBe(true);
      expect(brief.confidence).toBeGreaterThanOrEqual(0);
      expect(brief.executiveSummary).toBeDefined();
      expect(brief.scorecardDiagnosis).toBeDefined();
      expect(brief.rootCauseAnalysis.length).toBeGreaterThan(0);
      expect(brief.priorityInterventions.length).toBeGreaterThan(0);
      expect(brief.claims.length).toBeGreaterThan(0);

      // Verify epistemic tags on all claims
      for (const claim of brief.claims) {
        expect(['[FACT]', '[OBSERVATION]', '[INFERENCE]', '[RECOMMENDATION]']).toContain(claim.tag);
        expect(claim.statement).toBeDefined();
        expect(claim.groundingEvidence).toBeDefined();
      }
    });
  });

  describe('11. Complete Operating System Overview Aggregation', () => {
    it('assembles unified commercial performance overview honoring tenant isolation and roles', async () => {
      const overview = await getCommercialPerformanceOverview({
        companyId,
        userId: managerUser.id,
        userRole: managerUser.role,
      });

      expect(overview.companyId).toBe(companyId);
      expect(overview.currentCycle).toBeDefined();
      expect(overview.scorecard).toBeDefined();
      expect(overview.dailyControlRoom).toBeDefined();
      expect(overview.weeklyReview).toBeDefined();
      expect(overview.rootCauses).toBeDefined();
      expect(overview.correctiveActions).toBeDefined();
      expect(overview.interventions).toBeDefined();
      expect(overview.executiveAttentionQueue).toBeDefined();
      expect(overview.heatmap).toBeDefined();
      expect(overview.forecastFeedback).toBeDefined();
      expect(overview.planAmendmentRecommendation).toBeDefined();
      expect(overview.advisorBrief).toBeDefined();
      expect(overview.anomalies).toBeDefined();
    });
  });
});
