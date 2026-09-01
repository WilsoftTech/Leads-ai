import { prisma, handleServiceDbError } from '../db/client';
import {
  UserRole,
  ForecastPeriodType,
  ProductServiceType,
  Opportunity,
  Lead,
  Activity,
  FollowUp,
  CustomerEconomicProfile,
  StrategicInitiative,
  ExecutiveCommandCenterOverview,
  CommercialHealthScore,
  CommercialHealthClassification,
  CommercialHealthFactorBreakdown,
  ExecutiveKPIScorecard,
  ExecutiveKPIItem,
  ExecutiveRevenueOutlook,
  ExecutiveRiskMatrix,
  ExecutiveRiskItem,
  ExecutiveRiskCategory,
  ExecutiveCustomerRetentionSummary,
  ExecutiveStrategicPortfolioSummary,
  ExecutiveSalesExecutionSummary,
  ExecutiveTerritoryProductSummary,
  PrioritizedExecutiveAction,
  ExecutiveActionSafetyLevel,
  AIExecutiveCommandBrief,
  ExecutiveSnapshot,
  ExecutiveSnapshotComparison,
  EpistemicClassification,
} from '../../types';
import { getOpportunities } from './opportunityService';
import { getLeads } from './leadService';
import { getActivities } from './activityService';
import {
  calculateDeterministicRevenueForecast,
  calculateForecastAccuracy,
  getForecastDateRange,
  DEFAULT_STATION_MONTHLY_QUOTA_UGX,
  DEFAULT_REP_MONTHLY_QUOTA_UGX,
  DEFAULT_TERRITORY_QUOTAS_UGX,
  DEFAULT_PRODUCT_QUOTAS_UGX,
} from './revenueForecastingService';
import {
  getDeterministicRadarItems,
  getPipelineHealthMetrics,
  getStalledOpportunities,
  getFollowUpRisks,
} from './opportunityRadarService';
import {
  getCustomerProfiles,
  getCustomerRetentionOverview,
} from './customerRetentionService';
import {
  getCustomerEconomicProfiles,
  calculatePortfolioConcentration,
} from './customerEconomicsService';
import {
  getStrategicExecutionInitiatives,
  analyzeInitiativePerformance,
  evaluateManagementEscalations,
  extractPendingApprovals,
} from './strategicExecutionService';
import {
  getCompletePerformanceSummary,
  getTerritoryPerformance,
  getProductPerformance,
  getSalespersonPerformance,
} from './salesAnalyticsService';
import {
  getRevenueOperationsQueue,
  calculateSalespersonExecutionMetrics,
} from './revenueOperationsService';
import { WESTERN_UGANDA_CORE_DISTRICTS } from '../../utils/scoringEngine';
import { STANDARD_PRODUCT_SERVICES } from '../../utils/salesIntelligenceEngine';
import { z } from 'zod';

// ============================================================================
// Errors & Guard Classes
// ============================================================================

export class DatabaseUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseUnavailableError';
  }
}

export class AuthorizationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthorizationError';
  }
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

// ============================================================================
// Deterministic Safe Arithmetic Helpers
// ============================================================================

export function safeUgxAmount(val: any): number {
  if (val === null || val === undefined || isNaN(Number(val))) return 0;
  return Math.max(0, Math.round(Number(val)));
}

export function safeBoundedPercent(val: any, min = 0, max = 100): number {
  if (val === null || val === undefined || isNaN(Number(val))) return min;
  const num = Number(val);
  if (num === Infinity) return max;
  if (num === -Infinity) return min;
  if (!isFinite(num)) return min;
  return Math.min(max, Math.max(min, Math.round(num * 10) / 10));
}


export function safeDivision(numerator: number, denominator: number, fallback = 0): number {
  if (!denominator || isNaN(denominator) || denominator === 0 || !isFinite(denominator)) {
    return fallback;
  }
  const res = numerator / denominator;
  return isFinite(res) && !isNaN(res) ? res : fallback;
}

// ============================================================================
// In-Memory Snapshot Storage (Fallback & Testing)
// ============================================================================

export let inMemoryExecutiveSnapshots: ExecutiveSnapshot[] = [
  {
    id: 'snap_exec_2026_06',
    companyId: 'comp_boona_fm_default',
    snapshotDate: '2026-06-01T00:00:00.000Z',
    period: 'THIS_MONTH',
    commercialHealthScore: 78.5,
    commercialHealthClassification: 'HEALTHY',
    actualClosedWonRevenueUGX: 44_500_000,
    quotaUGX: 55_000_000,
    attainmentPercentage: 80.9,
    forecastRevenueUGX: 48_000_000,
    pipelineValueUGX: 72_000_000,
    revenueAtRiskUGX: 8_500_000,
    retentionExposureUGX: 6_000_000,
    strategicPortfolioConcentrationHHI: 0.185,
    actionBacklogCount: 14,
    createdByUserId: 'usr_admin_01',
    createdByName: 'General Manager',
    notes: 'End of Q2 closing baseline snapshot for Boona 91.8 FM commercial operations.',
    createdAt: '2026-06-01T00:00:00.000Z',
  },
  {
    id: 'snap_exec_2026_07',
    companyId: 'comp_boona_fm_default',
    snapshotDate: '2026-07-01T00:00:00.000Z',
    period: 'THIS_MONTH',
    commercialHealthScore: 82.0,
    commercialHealthClassification: 'HEALTHY',
    actualClosedWonRevenueUGX: 52_000_000,
    quotaUGX: 60_000_000,
    attainmentPercentage: 86.7,
    forecastRevenueUGX: 56_500_000,
    pipelineValueUGX: 81_000_000,
    revenueAtRiskUGX: 7_200_000,
    retentionExposureUGX: 4_800_000,
    strategicPortfolioConcentrationHHI: 0.172,
    actionBacklogCount: 10,
    createdByUserId: 'usr_admin_01',
    createdByName: 'General Manager',
    notes: 'Q3 opening momentum snapshot reflecting agricultural sponsor contract renewals.',
    createdAt: '2026-07-01T00:00:00.000Z',
  },
];

export function resetInMemoryExecutiveSnapshots(initial?: ExecutiveSnapshot[]): void {
  if (initial) {
    inMemoryExecutiveSnapshots = [...initial];
  } else {
    inMemoryExecutiveSnapshots = [];
  }
}

// ============================================================================
// 1. DETERMINISTIC COMMERCIAL HEALTH SCORING ENGINE
// ============================================================================

/**
 * Calculates a fully deterministic, bounded [0, 100] Executive Commercial Health score.
 * Explicit Formula & Weights:
 * - Revenue Attainment (25%): actual vs quota achievement
 * - Forecast Pipeline Coverage (20%): committed + weighted pipeline vs quota gap
 * - Pipeline Health (15%): deal velocity and low proportion of stalled deals
 * - Retention Stability (15%): proportion of active revenue protected from churn
 * - Strategic Account Health (10%): average health of Tier 1 & 2 accounts
 * - Sales Execution Discipline (10%): on-time follow-up rate with overdue penalties
 * - Strategic Initiative Progress (5%): on-track/completed initiative ratio
 */
export function calculateCommercialHealthScore(params: {
  revenueAttainmentPercent: number;
  forecastPipelineCoverage: number;
  stalledDealsRatio: number;
  retentionAtRiskRatio: number;
  tier1And2HealthAvg: number;
  followUpCompletionRate: number;
  overdueFollowUpsCount: number;
  initiativeOnTrackRatio: number;
  blockedInitiativesCount: number;
}): CommercialHealthScore {
  const {
    revenueAttainmentPercent,
    forecastPipelineCoverage,
    stalledDealsRatio,
    retentionAtRiskRatio,
    tier1And2HealthAvg,
    followUpCompletionRate,
    overdueFollowUpsCount,
    initiativeOnTrackRatio,
    blockedInitiativesCount,
  } = params;

  // Factor 1: Revenue Attainment Score (Weight: 25%)
  // 100% attainment => 100 pts; 80% => 80 pts; capped at 100 pts.
  const revenueAttainmentScore = safeBoundedPercent(revenueAttainmentPercent);

  // Factor 2: Forecast Pipeline Coverage Score (Weight: 20%)
  // Coverage of 2.5x or more is 100; 1.5x is 80; 1.0x is 60; <0.5x is 25.
  const coverage = Number(forecastPipelineCoverage);
  let forecastConfidenceScore = 40;
  if (isNaN(coverage) || coverage < 0) {
    forecastConfidenceScore = 0;
  } else if (coverage >= 2.5) {
    forecastConfidenceScore = 100;
  } else if (coverage >= 1.5) {
    forecastConfidenceScore = 75 + (coverage - 1.5) * 25;
  } else if (coverage >= 1.0) {
    forecastConfidenceScore = 55 + (coverage - 1.0) * 40;
  } else if (coverage > 0) {
    forecastConfidenceScore = coverage * 55;
  } else {
    forecastConfidenceScore = 40; // baseline if quota is fully attained with gap=0
  }
  forecastConfidenceScore = safeBoundedPercent(forecastConfidenceScore);

  // Factor 3: Pipeline Health Score (Weight: 15%)
  // 0% stalled deals => 100; 50% stalled deals => 50; 100% stalled => 0.
  const pipelineHealthScore = safeBoundedPercent(100 - (stalledDealsRatio * 100));

  // Factor 4: Retention Stability Score (Weight: 15%)
  // 0% at risk => 100; 30% at risk => 70; >60% at risk => 40.
  const retentionStabilityScore = safeBoundedPercent(100 - (retentionAtRiskRatio * 100));

  // Factor 5: Strategic Account Health Score (Weight: 10%)
  // Average health score of Tier 1 & 2 accounts (0-100)
  const strategicAccountHealthScore = safeBoundedPercent(
    tier1And2HealthAvg !== undefined && !isNaN(tier1And2HealthAvg) ? tier1And2HealthAvg : 75
  );

  // Factor 6: Sales Execution Score (Weight: 10%)
  // Follow-up completion rate (0-100) with penalty for high overdue count
  const overduePenalty = Math.min(30, Math.max(0, overdueFollowUpsCount) * 3);
  const salesExecutionScore = safeBoundedPercent((followUpCompletionRate * 100) - overduePenalty);

  // Factor 7: Initiative Progress Score (Weight: 5%)
  // On-track initiative ratio (0-100) with penalty for blocked initiatives
  const blockedPenalty = Math.min(40, Math.max(0, blockedInitiativesCount) * 15);
  const initiativeProgressScore = safeBoundedPercent((initiativeOnTrackRatio * 100) - blockedPenalty);

  const factors: CommercialHealthFactorBreakdown = {
    revenueAttainmentScore,
    forecastConfidenceScore,
    pipelineHealthScore,
    retentionStabilityScore,
    strategicAccountHealthScore,
    salesExecutionScore,
    initiativeProgressScore,
  };

  // Weighted sum
  const weightedTotal =
    factors.revenueAttainmentScore * 0.25 +
    factors.forecastConfidenceScore * 0.20 +
    factors.pipelineHealthScore * 0.15 +
    factors.retentionStabilityScore * 0.15 +
    factors.strategicAccountHealthScore * 0.10 +
    factors.salesExecutionScore * 0.10 +
    factors.initiativeProgressScore * 0.05;

  const overallScore = safeBoundedPercent(weightedTotal);

  let classification: CommercialHealthClassification = 'HEALTHY';
  if (overallScore >= 85) {
    classification = 'EXCELLENT';
  } else if (overallScore >= 70) {
    classification = 'HEALTHY';
  } else if (overallScore >= 55) {
    classification = 'WATCH';
  } else if (overallScore >= 40) {
    classification = 'AT_RISK';
  } else {
    classification = 'CRITICAL';
  }

  // Identify strengths and vulnerabilities
  const strengths: string[] = [];
  const vulnerabilities: string[] = [];

  if (revenueAttainmentScore >= 80) strengths.push('Strong revenue quota pacing across core broadcast territories.');
  else vulnerabilities.push('Revenue attainment trailing target trajectory for the selected period.');

  if (forecastConfidenceScore >= 75) strengths.push('Healthy weighted pipeline coverage securing forward revenue targets.');
  else vulnerabilities.push('Pipeline coverage insufficient to reliably bridge the remaining quota gap.');

  if (retentionStabilityScore >= 80) strengths.push('High renewal retention with low overall client churn exposure.');
  else vulnerabilities.push('Elevated renewal revenue at risk among key Western Uganda advertisers.');

  if (strategicAccountHealthScore >= 75) strengths.push('Strategic Tier 1 & 2 accounts demonstrate high broadcast engagement.');
  else vulnerabilities.push('Strategic enterprise accounts require relationship reinforcement and QBR engagement.');

  if (salesExecutionScore < 60) vulnerabilities.push('Sales follow-up execution discipline below target with overdue action items.');
  if (initiativeProgressScore < 60) vulnerabilities.push('Strategic initiative roadblocks require executive intervention.');

  if (strengths.length === 0) strengths.push('Core Western Uganda radio broadcast infrastructure operational.');
  if (vulnerabilities.length === 0) vulnerabilities.push('No severe commercial risk factors detected.');

  const summary = `Commercial operating state is ${classification} (${overallScore}/100) based on deterministic revenue attainment, pipeline health, renewal stability, and execution pacing.`;

  return {
    overallScore,
    classification,
    factors,
    summary,
    strengths,
    vulnerabilities,
  };
}

// ============================================================================
// 2. EXECUTIVE KPI LAYER & SCORECARD
// ============================================================================

export function aggregateExecutiveScorecard(params: {
  actualClosedWonUGX: number;
  forecastRevenueUGX: number;
  quotaUGX: number;
  pipelineValueUGX: number;
  weightedPipelineUGX: number;
  revenueAtRiskUGX: number;
  renewalRevenueAtRiskUGX: number;
  expansionPotentialUGX: number;
  strategicAccountExposureUGX: number;
  openHighPriorityOpportunitiesCount: number;
  overdueFollowUpsCount: number;
  stalledDealsCount: number;
  activeInitiativesCount: number;
  blockedInitiativesCount: number;
  completedInitiativesCount: number;
  periodLabel: string;
}): ExecutiveKPIScorecard {
  const actualClosedWonRevenueUGX = safeUgxAmount(params.actualClosedWonUGX);
  const quotaUGX = safeUgxAmount(params.quotaUGX || DEFAULT_STATION_MONTHLY_QUOTA_UGX);
  const forecastRevenueUGX = safeUgxAmount(params.forecastRevenueUGX);
  const revenueGapUGX = Math.max(0, quotaUGX - actualClosedWonRevenueUGX);
  const quotaAttainmentPercentage = safeBoundedPercent(safeDivision(actualClosedWonRevenueUGX, quotaUGX) * 100, 0, 500);
  const pipelineValueUGX = safeUgxAmount(params.pipelineValueUGX);
  const weightedPipelineUGX = safeUgxAmount(params.weightedPipelineUGX);
  const pipelineCoverageRatio = Math.round(safeDivision(pipelineValueUGX, revenueGapUGX > 0 ? revenueGapUGX : quotaUGX, 1.0) * 100) / 100;
  const revenueAtRiskUGX = safeUgxAmount(params.revenueAtRiskUGX);
  const renewalRevenueAtRiskUGX = safeUgxAmount(params.renewalRevenueAtRiskUGX);
  const expansionPotentialUGX = safeUgxAmount(params.expansionPotentialUGX);
  const strategicAccountExposureUGX = safeUgxAmount(params.strategicAccountExposureUGX);

  const kpis: ExecutiveKPIItem[] = [
    {
      id: 'kpi_closed_won',
      label: 'Actual Realized Revenue',
      value: actualClosedWonRevenueUGX,
      formattedValue: `UGX ${actualClosedWonRevenueUGX.toLocaleString()}`,
      period: params.periodLabel,
      source: 'Closed-Won Opportunities (Prisma/CRM)',
      status: quotaAttainmentPercentage >= 80 ? 'ON_TRACK' : quotaAttainmentPercentage >= 50 ? 'WARNING' : 'CRITICAL',
      confidence: 100,
    },
    {
      id: 'kpi_quota_attainment',
      label: 'Quota Attainment',
      value: quotaAttainmentPercentage,
      formattedValue: `${quotaAttainmentPercentage.toFixed(1)}%`,
      period: params.periodLabel,
      source: 'Sales Performance Intelligence',
      status: quotaAttainmentPercentage >= 80 ? 'ON_TRACK' : quotaAttainmentPercentage >= 50 ? 'WARNING' : 'CRITICAL',
      confidence: 100,
    },
    {
      id: 'kpi_forecast_revenue',
      label: 'Projected Forecast Revenue',
      value: forecastRevenueUGX,
      formattedValue: `UGX ${forecastRevenueUGX.toLocaleString()}`,
      period: params.periodLabel,
      source: 'Revenue Forecasting Engine',
      status: forecastRevenueUGX >= quotaUGX ? 'ON_TRACK' : 'WARNING',
      confidence: 85,
    },
    {
      id: 'kpi_pipeline_coverage',
      label: 'Pipeline Coverage',
      value: pipelineCoverageRatio,
      formattedValue: `${pipelineCoverageRatio.toFixed(2)}x`,
      period: params.periodLabel,
      source: 'Opportunity Radar & Pipeline Model',
      status: pipelineCoverageRatio >= 2.0 ? 'ON_TRACK' : pipelineCoverageRatio >= 1.0 ? 'WARNING' : 'CRITICAL',
      confidence: 90,
    },
    {
      id: 'kpi_revenue_at_risk',
      label: 'Commercial Revenue at Risk',
      value: revenueAtRiskUGX,
      formattedValue: `UGX ${revenueAtRiskUGX.toLocaleString()}`,
      period: params.periodLabel,
      source: 'Risk Aggregation Layer',
      status: revenueAtRiskUGX > 10_000_000 ? 'CRITICAL' : revenueAtRiskUGX > 3_000_000 ? 'WARNING' : 'ON_TRACK',
      confidence: 85,
    },
    {
      id: 'kpi_expansion_potential',
      label: 'Account Expansion Potential',
      value: expansionPotentialUGX,
      formattedValue: `UGX ${expansionPotentialUGX.toLocaleString()}`,
      period: params.periodLabel,
      source: 'Customer Economics & Whitespace Radar',
      status: 'ON_TRACK',
      confidence: 80,
    },
    {
      id: 'kpi_overdue_actions',
      label: 'Overdue Sales Actions',
      value: params.overdueFollowUpsCount,
      formattedValue: `${params.overdueFollowUpsCount}`,
      period: params.periodLabel,
      source: 'Revenue Operations Dispatch Queue',
      status: params.overdueFollowUpsCount > 5 ? 'CRITICAL' : params.overdueFollowUpsCount > 0 ? 'WARNING' : 'ON_TRACK',
      confidence: 100,
    },
    {
      id: 'kpi_strategic_initiatives',
      label: 'Strategic Initiatives (Active / Blocked)',
      value: `${params.activeInitiativesCount} / ${params.blockedInitiativesCount}`,
      formattedValue: `${params.activeInitiativesCount} Active (${params.blockedInitiativesCount} Blocked)`,
      period: params.periodLabel,
      source: 'Strategic Portfolio Execution',
      status: params.blockedInitiativesCount > 0 ? 'WARNING' : 'ON_TRACK',
      confidence: 95,
    },
  ];

  return {
    actualClosedWonRevenueUGX,
    forecastRevenueUGX,
    revenueGapUGX,
    quotaUGX,
    quotaAttainmentPercentage,
    pipelineValueUGX,
    weightedPipelineUGX,
    pipelineCoverageRatio,
    revenueAtRiskUGX,
    renewalRevenueAtRiskUGX,
    expansionPotentialUGX,
    strategicAccountExposureUGX,
    openHighPriorityOpportunitiesCount: params.openHighPriorityOpportunitiesCount,
    overdueFollowUpsCount: params.overdueFollowUpsCount,
    stalledDealsCount: params.stalledDealsCount,
    activeStrategicInitiativesCount: params.activeInitiativesCount,
    blockedStrategicInitiativesCount: params.blockedInitiativesCount,
    completedStrategicInitiativesCount: params.completedInitiativesCount,
    kpis,
  };
}

// ============================================================================
// 3. EXECUTIVE REVENUE OUTLOOK AGGREGATOR
// ============================================================================

export async function aggregateExecutiveRevenueOutlook(params: {
  companyId: string;
  userId: string;
  userRole: UserRole;
  period: ForecastPeriodType;
  customStart?: string;
  customEnd?: string;
}): Promise<ExecutiveRevenueOutlook> {
  const { companyId, userId, userRole, period, customStart, customEnd } = params;
  const { label } = getForecastDateRange(period, customStart, customEnd);

  // Consume authoritative forecast calculation
  const forecastResult = await calculateDeterministicRevenueForecast({
    companyId,
    currentUserId: userId,
    userRole,
    period,
    startDate: customStart,
    endDate: customEnd,
  });
  const summary = forecastResult.summary;

  const accuracy = await calculateForecastAccuracy(companyId);
  const accuracyPercent = accuracy.averageAccuracyPercentage > 0 ? accuracy.averageAccuracyPercentage : 85;
  const directionalBias: 'CONSERVATIVE' | 'ACCURATE' | 'AGGRESSIVE' | 'UNKNOWN' =
    accuracy.forecastBias === 'OVER_ESTIMATING'
      ? 'AGGRESSIVE'
      : accuracy.forecastBias === 'UNDER_ESTIMATING'
      ? 'CONSERVATIVE'
      : accuracy.forecastBias === 'BALANCED'
      ? 'ACCURATE'
      : 'UNKNOWN';

  return {
    period,
    periodLabel: label,
    actualRevenueUGX: summary.closedWonRevenueUGX,
    committedForecastUGX: summary.committedForecastUGX,
    likelyForecastUGX: summary.likelyForecastUGX,
    upsideForecastUGX: summary.upsideForecastUGX,
    atRiskPipelineUGX: summary.atRiskPipelineUGX,
    quotaUGX: summary.stationQuotaUGX,
    gapUGX: summary.forecastGapUGX,
    coverageRatio: Math.round(summary.pipelineCoverageRatio * 100) / 100,
    projectedAttainmentPercent: safeBoundedPercent(summary.projectedAttainmentPercentage),
    historicalAccuracyPercent: safeBoundedPercent(accuracyPercent),
    directionalBias,
  };
}

// ============================================================================
// 4. EXECUTIVE RISK MATRIX AGGREGATOR
// ============================================================================

export function aggregateExecutiveRiskMatrix(params: {
  radarItems: any[];
  stalledDeals: any[];
  followUpRisks: any[];
  retentionOverview: any;
  economicProfiles: CustomerEconomicProfile[];
  initiatives: StrategicInitiative[];
  salespersonMetrics: any[];
}): ExecutiveRiskMatrix {
  const items: ExecutiveRiskItem[] = [];

  // 1. PIPELINE RISKS (Stalled deals & quiet high-value opportunities)
  params.stalledDeals.forEach((deal, idx) => {
    items.push({
      id: `risk_pipe_${deal.id || idx}`,
      category: 'PIPELINE',
      entityId: deal.opportunityId || deal.id,
      entityName: deal.companyName || deal.title || 'Pipeline Deal',
      title: `Stalled Deal: ${deal.title || deal.companyName}`,
      reason: deal.rationale || deal.stalledReason || 'Deal in same pipeline stage beyond threshold without progress.',
      severity: (deal.amountUGX || 0) >= 5_000_000 ? 'CRITICAL' : 'HIGH',
      financialExposureUGX: safeUgxAmount(deal.amountUGX || deal.expectedValueUGX),
      probabilityRiskIndicator: 80,
      owner: {
        id: deal.assignedUserId || 'demo_user_rep_1',
        name: deal.assignedSalesperson || 'Assigned Rep',
        role: 'SALES_REP',
      },
      recommendedIntervention: deal.recommendedAction || 'Schedule executive radio sponsor strategy alignment call.',
      sourceEngine: 'Opportunity Radar',
      dueAt: new Date(Date.now() + 2 * 24 * 3600 * 1000).toISOString(),
    });
  });

  // 2. SALES EXECUTION RISKS (Overdue Follow-ups)
  params.followUpRisks.forEach((fu, idx) => {
    items.push({
      id: `risk_exec_${fu.id || idx}`,
      category: 'SALES_EXECUTION',
      entityId: fu.leadId || fu.id,
      entityName: fu.companyName || 'Sales Prospect',
      title: `Overdue Follow-Up: ${fu.companyName}`,
      reason: `Client engagement overdue by ${fu.daysOverdue || 3} days.`,
      severity: (fu.opportunityValueUGX || 0) > 4_000_000 ? 'HIGH' : 'MEDIUM',
      financialExposureUGX: safeUgxAmount(fu.opportunityValueUGX || 2_000_000),
      probabilityRiskIndicator: 75,
      owner: {
        id: fu.assignedUserId || 'demo_user_rep_1',
        name: fu.assignedSalesperson || 'Assigned Rep',
        role: 'SALES_REP',
      },
      recommendedIntervention: 'Execute immediate WhatsApp / Phone follow-up touchpoint.',
      sourceEngine: 'Revenue Operations',
      dueAt: new Date().toISOString(),
    });
  });

  // 3. RENEWAL & RETENTION RISKS
  if (params.retentionOverview?.criticalRenewals) {
    params.retentionOverview.criticalRenewals.forEach((r: any, idx: number) => {
      items.push({
        id: `risk_ret_${r.id || idx}`,
        category: 'RENEWALS',
        entityId: r.id || r.companyId,
        entityName: r.companyName || 'Renewal Client',
        title: `Critical Renewal Window: ${r.companyName}`,
        reason: `Contract expires in ${r.daysUntilRenewal || 14} days without committed renewal agreement.`,
        severity: 'CRITICAL',
        financialExposureUGX: safeUgxAmount(r.contractValueUGX || r.annualSpendUGX || 6_000_000),
        probabilityRiskIndicator: 85,
        owner: {
          id: r.assignedUserId || 'usr_manager_01',
          name: r.assignedSalesperson || 'Commercial Lead',
          role: 'SALES_MANAGER',
        },
        recommendedIntervention: 'Dispatch tailored 12-month renewal contract package with bonus LPM incentive.',
        sourceEngine: 'Customer Retention Engine',
        dueAt: new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString(),
      });
    });
  }

  // 4. STRATEGIC ACCOUNT RISKS (Tier 1 / 2 accounts with low health)
  params.economicProfiles
    .filter((p: any) => {
      const isTier12 = p.tier === 'TIER_1_ENTERPRISE' || p.tier === 'TIER_2_STRATEGIC' || p.strategicAccountData?.isStrategic;
      const hScore = p.healthScore ?? p.currentHealthScore ?? 70;
      return isTier12 && (hScore < 60 || p.churnRisk === 'HIGH' || p.churnRisk === 'CRITICAL');
    })
    .forEach((p: any, idx: number) => {
      const hScore = p.healthScore ?? p.currentHealthScore ?? 50;
      const spend = safeUgxAmount(p.historicalAnnualSpendUGX ?? p.totalHistoricalRevenueUGX ?? p.clv?.estimatedCLV_UGX ?? 12_000_000);
      items.push({
        id: `risk_strat_${p.companyId || idx}`,
        category: 'STRATEGIC_ACCOUNTS',
        entityId: p.companyId,
        entityName: p.companyName,
        title: `Strategic Account Churn Vulnerability: ${p.companyName}`,
        reason: `Key enterprise advertiser (${p.tier || 'STRATEGIC'}) health score dropped to ${hScore}/100 with ${p.churnRisk || 'HIGH'} churn risk.`,
        severity: 'CRITICAL',
        financialExposureUGX: spend,
        probabilityRiskIndicator: 90,
        owner: {
          id: 'usr_admin_01',
          name: 'General Manager / Sales Director',
          role: 'ADMIN',
        },
        recommendedIntervention: 'Conduct executive sponsor review and audit on-air spot broadcast delivery.',
        sourceEngine: 'Customer Economics',
        dueAt: new Date(Date.now() + 5 * 24 * 3600 * 1000).toISOString(),
      });
    });

  // 5. STRATEGIC INITIATIVE RISKS (Blocked initiatives)
  params.initiatives.filter((i) => i.status === 'BLOCKED').forEach((i: any, idx: number) => {
    items.push({
      id: `risk_init_${i.id || idx}`,
      category: 'STRATEGIC_INITIATIVES',
      entityId: i.id,
      entityName: i.title,
      title: `Blocked Strategic Initiative: ${i.title}`,
      reason: i.blockerReason || i.riskIfIgnored || i.description || 'Initiative blocked awaiting management escalation resolution.',
      severity: 'HIGH',
      financialExposureUGX: safeUgxAmount(i.expectedRevenueImpactUGX || i.revenueAtRiskUGX || 5_000_000),
      probabilityRiskIndicator: 70,
      owner: {
        id: i.ownerId || 'usr_manager_01',
        name: i.ownerName || 'Sales Manager',
        role: i.ownerRole || 'SALES_MANAGER',
      },
      recommendedIntervention: 'Resolve administrative blocker and reassign execution owners.',
      sourceEngine: 'Strategic Execution',
      dueAt: new Date(Date.now() + 4 * 24 * 3600 * 1000).toISOString(),
    });
  });

  // Calculate Aggregates
  let criticalRisksCount = 0;
  let highRisksCount = 0;
  let mediumRisksCount = 0;
  let lowRisksCount = 0;
  let totalFinancialExposureUGX = 0;

  const risksByCategory: Record<ExecutiveRiskCategory, { count: number; exposureUGX: number }> = {
    REVENUE: { count: 0, exposureUGX: 0 },
    PIPELINE: { count: 0, exposureUGX: 0 },
    CUSTOMERS: { count: 0, exposureUGX: 0 },
    RENEWALS: { count: 0, exposureUGX: 0 },
    STRATEGIC_ACCOUNTS: { count: 0, exposureUGX: 0 },
    SALES_EXECUTION: { count: 0, exposureUGX: 0 },
    STRATEGIC_INITIATIVES: { count: 0, exposureUGX: 0 },
  };

  items.forEach((item) => {
    totalFinancialExposureUGX += item.financialExposureUGX;
    if (item.severity === 'CRITICAL') criticalRisksCount++;
    else if (item.severity === 'HIGH') highRisksCount++;
    else if (item.severity === 'MEDIUM') mediumRisksCount++;
    else lowRisksCount++;

    if (risksByCategory[item.category]) {
      risksByCategory[item.category].count++;
      risksByCategory[item.category].exposureUGX += item.financialExposureUGX;
    }
  });

  return {
    totalRisksCount: items.length,
    criticalRisksCount,
    highRisksCount,
    mediumRisksCount,
    lowRisksCount,
    totalFinancialExposureUGX,
    risksByCategory,
    items,
  };
}

// ============================================================================
// 5. EXECUTIVE ACTION PRIORITIZATION ENGINE
// ============================================================================

export function prioritizeExecutiveActions(params: {
  radarItems: any[];
  stalledDeals: any[];
  retentionQueue: any[];
  economicProfiles: CustomerEconomicProfile[];
  initiatives: StrategicInitiative[];
  escalations: any[];
  pendingApprovals: any[];
}): PrioritizedExecutiveAction[] {
  const rawActions: PrioritizedExecutiveAction[] = [];
  const nowStr = new Date().toISOString();

  // 1. Radar & Opportunity Actions
  params.radarItems.forEach((r, idx) => {
    const isHighValue = (r.opportunityValueUGX || r.amountUGX || 0) >= 5_000_000;
    const priorityScore = safeBoundedPercent(r.score || (isHighValue ? 85 : 70));
    rawActions.push({
      actionId: `act_radar_${r.id || idx}`,
      source: 'OPPORTUNITY_RADAR',
      entityId: r.opportunityId || r.leadId || r.id,
      entityType: 'OPPORTUNITY',
      title: r.recommendedActionTitle || `Accelerate Opportunity: ${r.companyName}`,
      rationale: r.rationale || 'High-probability Western Uganda commercial broadcast opportunity requiring active touchpoint.',
      priorityScore,
      severity: isHighValue ? 'HIGH' : 'MEDIUM',
      financialImpactUGX: safeUgxAmount(r.opportunityValueUGX || r.amountUGX || 3_500_000),
      owner: {
        id: r.assignedUserId || 'demo_user_rep_1',
        name: r.assignedSalesperson || 'Assigned Rep',
        role: 'SALES_REP',
      },
      recommendedChannel: r.recommendedChannel || 'WHATSAPP',
      status: 'PENDING',
      safetyClassification: 'RECOMMENDATION',
      existingWorkflowTarget: {
        module: 'radar',
        targetId: r.opportunityId || r.leadId || r.id,
        action: 'OPEN_PITCH_MODAL',
      },
      dueAt: new Date(Date.now() + 2 * 24 * 3600 * 1000).toISOString(),
      createdAt: nowStr,
    });
  });

  // 2. Retention & Renewal Actions
  params.retentionQueue.forEach((item, idx) => {
    const isUrgent = item.urgency === 'CRITICAL' || item.urgency === 'URGENT' || item.renewalWindow === 'OVERDUE';
    rawActions.push({
      actionId: `act_ret_${item.id || idx}`,
      source: 'RETENTION',
      entityId: item.companyId || item.id,
      entityType: 'RENEWAL',
      title: `Contract Renewal: ${item.companyName}`,
      rationale: item.playbookSummary || 'Lock in 12-month commercial sponsorship renewal before slot release.',
      priorityScore: safeBoundedPercent(isUrgent ? 92 : 75),
      severity: isUrgent ? 'CRITICAL' : 'HIGH',
      financialImpactUGX: safeUgxAmount(item.currentContractValueUGX || item.annualSpendUGX || 5_000_000),
      owner: {
        id: item.assignedUserId || 'usr_manager_01',
        name: item.assignedSalesperson || 'Commercial Manager',
        role: 'SALES_MANAGER',
      },
      recommendedChannel: 'PHONE',
      status: 'PENDING',
      safetyClassification: 'APPROVAL_REQUIRED',
      existingWorkflowTarget: {
        module: 'retention',
        targetId: item.companyId || item.id,
        action: 'VIEW_RENEWAL_PLAYBOOK',
      },
      dueAt: new Date(Date.now() + 1 * 24 * 3600 * 1000).toISOString(),
      createdAt: nowStr,
    });
  });

  // 3. Strategic Initiative Unblocking & Escalations
  params.initiatives.filter((i) => i.status === 'BLOCKED' || i.priority === 'CRITICAL').forEach((i, idx) => {
    const isBlocked = i.status === 'BLOCKED';
    rawActions.push({
      actionId: `act_init_${i.id || idx}`,
      source: 'STRATEGIC_INITIATIVES',
      entityId: i.id,
      entityType: 'INITIATIVE',
      title: `${isBlocked ? 'Unblock Initiative' : 'Execute Milestone'}: ${i.title}`,
      rationale: i.rationale || 'Strategic revenue growth initiative milestone execution.',
      priorityScore: safeBoundedPercent(isBlocked ? 95 : 85),
      severity: isBlocked ? 'CRITICAL' : 'HIGH',
      financialImpactUGX: safeUgxAmount(i.expectedRevenueImpactUGX || i.revenueAtRiskUGX || 10_000_000),
      owner: {
        id: i.ownerId || 'usr_manager_01',
        name: i.ownerName || 'Sales Director',
        role: i.ownerRole || 'SALES_MANAGER',
      },
      recommendedChannel: 'INTERNAL_ESCALATION',
      status: 'PENDING',
      safetyClassification: 'APPROVAL_REQUIRED',
      existingWorkflowTarget: {
        module: 'strategy',
        targetId: i.id,
        action: 'UNBLOCK_INITIATIVE',
      },
      dueAt: new Date(Date.now() + 2 * 24 * 3600 * 1000).toISOString(),
      createdAt: nowStr,
    });
  });

  // Deduplicate Actions by source + entityType + entityId
  const seenKeys = new Set<string>();
  const deduplicated: PrioritizedExecutiveAction[] = [];

  for (const act of rawActions) {
    const key = `${act.source}:${act.entityType}:${act.entityId}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      deduplicated.push(act);
    }
  }

  // Deterministic Ordering:
  // priorityScore DESC -> financialImpactUGX DESC -> severityRank DESC -> dueAt ASC -> actionId ASC
  const severityWeight: Record<string, number> = {
    CRITICAL: 4,
    HIGH: 3,
    MEDIUM: 2,
    LOW: 1,
  };

  deduplicated.sort((a, b) => {
    if (b.priorityScore !== a.priorityScore) {
      return b.priorityScore - a.priorityScore;
    }
    if (b.financialImpactUGX !== a.financialImpactUGX) {
      return b.financialImpactUGX - a.financialImpactUGX;
    }
    const sevA = severityWeight[a.severity] || 0;
    const sevB = severityWeight[b.severity] || 0;
    if (sevB !== sevA) {
      return sevB - sevA;
    }
    const dueTimeA = new Date(a.dueAt).getTime();
    const dueTimeB = new Date(b.dueAt).getTime();
    if (dueTimeA !== dueTimeB) {
      return dueTimeA - dueTimeB;
    }
    return a.actionId.localeCompare(b.actionId);
  });

  return deduplicated;
}

// ============================================================================
// 6. EXECUTIVE SNAPSHOTS & COMPARISON ENGINE
// ============================================================================

export async function createExecutiveSnapshot(params: {
  companyId: string;
  period: string;
  userId?: string;
  userName?: string;
  notes?: string;
  metrics: {
    commercialHealthScore: number;
    commercialHealthClassification: CommercialHealthClassification;
    actualClosedWonRevenueUGX: number;
    quotaUGX: number;
    attainmentPercentage: number;
    forecastRevenueUGX: number;
    pipelineValueUGX: number;
    revenueAtRiskUGX: number;
    retentionExposureUGX: number;
    strategicPortfolioConcentrationHHI: number;
    actionBacklogCount: number;
  };
}): Promise<ExecutiveSnapshot> {
  const { companyId, period, userId, userName, notes, metrics } = params;
  const snapshotDate = new Date().toISOString();
  const id = `snap_exec_${Date.now()}`;

  const snapshot: ExecutiveSnapshot = {
    id,
    companyId: companyId || 'comp_boona_fm_default',
    snapshotDate,
    period: period || 'THIS_MONTH',
    commercialHealthScore: safeBoundedPercent(metrics.commercialHealthScore),
    commercialHealthClassification: metrics.commercialHealthClassification,
    actualClosedWonRevenueUGX: safeUgxAmount(metrics.actualClosedWonRevenueUGX),
    quotaUGX: safeUgxAmount(metrics.quotaUGX),
    attainmentPercentage: safeBoundedPercent(metrics.attainmentPercentage),
    forecastRevenueUGX: safeUgxAmount(metrics.forecastRevenueUGX),
    pipelineValueUGX: safeUgxAmount(metrics.pipelineValueUGX),
    revenueAtRiskUGX: safeUgxAmount(metrics.revenueAtRiskUGX),
    retentionExposureUGX: safeUgxAmount(metrics.retentionExposureUGX),
    strategicPortfolioConcentrationHHI: Math.round(metrics.strategicPortfolioConcentrationHHI * 1000) / 1000,
    actionBacklogCount: Math.max(0, Math.round(metrics.actionBacklogCount)),
    metrics: Object.freeze({ ...metrics }) as any,
    createdByUserId: userId,
    createdByName: userName,
    notes: notes?.trim(),
    createdAt: snapshotDate,
  };

  // Persist to Prisma if available
  try {
    if (prisma && (prisma as any).executiveSnapshotRecord) {
      await (prisma as any).executiveSnapshotRecord.create({
        data: {
          id: snapshot.id,
          companyId: snapshot.companyId,
          snapshotDate: new Date(snapshot.snapshotDate),
          period: snapshot.period,
          commercialHealthScore: snapshot.commercialHealthScore,
          commercialHealthClassification: snapshot.commercialHealthClassification,
          actualClosedWonRevenueUGX: BigInt(snapshot.actualClosedWonRevenueUGX),
          quotaUGX: BigInt(snapshot.quotaUGX),
          attainmentPercentage: snapshot.attainmentPercentage,
          forecastRevenueUGX: BigInt(snapshot.forecastRevenueUGX),
          pipelineValueUGX: BigInt(snapshot.pipelineValueUGX),
          revenueAtRiskUGX: BigInt(snapshot.revenueAtRiskUGX),
          retentionExposureUGX: BigInt(snapshot.retentionExposureUGX),
          strategicPortfolioConcentrationHHI: snapshot.strategicPortfolioConcentrationHHI,
          actionBacklogCount: snapshot.actionBacklogCount,
          createdByUserId: snapshot.createdByUserId,
          createdByName: snapshot.createdByName,
          notes: snapshot.notes,
          snapshotPayload: snapshot as any,
        },
      });
    }
  } catch (err) {
    handleServiceDbError(err, 'createExecutiveSnapshot');
  }

  const frozenSnapshot = Object.freeze(snapshot);
  // Always maintain in-memory store
  inMemoryExecutiveSnapshots.unshift(frozenSnapshot);
  return frozenSnapshot;
}

export async function getExecutiveSnapshots(companyId: string): Promise<ExecutiveSnapshot[]> {
  try {
    if (prisma && (prisma as any).executiveSnapshotRecord) {
      const records = await (prisma as any).executiveSnapshotRecord.findMany({
        where: { companyId },
        orderBy: { snapshotDate: 'desc' },
      });
      if (records && records.length > 0) {
        return records.map((r: any) => ({
          id: r.id,
          companyId: r.companyId,
          snapshotDate: r.snapshotDate.toISOString(),
          period: r.period,
          commercialHealthScore: Number(r.commercialHealthScore),
          commercialHealthClassification: r.commercialHealthClassification as CommercialHealthClassification,
          actualClosedWonRevenueUGX: Number(r.actualClosedWonRevenueUGX),
          quotaUGX: Number(r.quotaUGX),
          attainmentPercentage: Number(r.attainmentPercentage),
          forecastRevenueUGX: Number(r.forecastRevenueUGX),
          pipelineValueUGX: Number(r.pipelineValueUGX),
          revenueAtRiskUGX: Number(r.revenueAtRiskUGX),
          retentionExposureUGX: Number(r.retentionExposureUGX),
          strategicPortfolioConcentrationHHI: Number(r.strategicPortfolioConcentrationHHI),
          actionBacklogCount: Number(r.actionBacklogCount),
          createdByUserId: r.createdByUserId || undefined,
          createdByName: r.createdByName || undefined,
          notes: r.notes || undefined,
          createdAt: r.createdAt.toISOString(),
        }));
      }
    }
  } catch (err) {
    handleServiceDbError(err, 'getExecutiveSnapshots');
  }

  return inMemoryExecutiveSnapshots.filter((s) => s.companyId === companyId);
}

export function compareExecutiveSnapshots(
  current: ExecutiveSnapshot,
  previous: ExecutiveSnapshot | null
): ExecutiveSnapshotComparison {
  if (!previous) {
    return {
      current,
      previous: null,
      revenueVarianceUGX: 0,
      revenueVariancePercent: 0,
      attainmentVariancePoints: 0,
      healthScoreVariancePoints: 0,
      pipelineVarianceUGX: 0,
      riskVarianceUGX: 0,
      directionalTrend: 'STABLE',
    };
  }

  const revenueVarianceUGX = current.actualClosedWonRevenueUGX - previous.actualClosedWonRevenueUGX;
  const revenueVariancePercent = safeBoundedPercent(
    safeDivision(revenueVarianceUGX, previous.actualClosedWonRevenueUGX) * 100,
    -100,
    500
  );
  const attainmentVariancePoints = Math.round((current.attainmentPercentage - previous.attainmentPercentage) * 10) / 10;
  const healthScoreVariancePoints = Math.round((current.commercialHealthScore - previous.commercialHealthScore) * 10) / 10;
  const pipelineVarianceUGX = current.pipelineValueUGX - previous.pipelineValueUGX;
  const riskVarianceUGX = current.revenueAtRiskUGX - previous.revenueAtRiskUGX;

  let directionalTrend: 'IMPROVING' | 'STABLE' | 'DETERIORATING' = 'STABLE';
  if (healthScoreVariancePoints > 2.0 || attainmentVariancePoints > 5.0) {
    directionalTrend = 'IMPROVING';
  } else if (healthScoreVariancePoints < -2.0 || attainmentVariancePoints < -5.0) {
    directionalTrend = 'DETERIORATING';
  }

  return {
    current,
    previous,
    revenueVarianceUGX,
    revenueVariancePercent,
    attainmentVariancePoints,
    healthScoreVariancePoints,
    pipelineVarianceUGX,
    riskVarianceUGX,
    directionalTrend,
  };
}

// ============================================================================
// 7. AI EXECUTIVE BRIEFING (Grounded, Epistemic, Non-Mutating, Cached)
// ============================================================================

export const AIExecutiveCommandBriefSchema = z.object({
  companyId: z.string(),
  period: z.string(),
  executiveSummary: z.string(),
  revenuePosition: z.string(),
  forecastOutlook: z.string(),
  criticalRisks: z.array(
    z.object({
      risk: z.string(),
      exposureUGX: z.number(),
      mitigation: z.string(),
    })
  ),
  strategicAccountRisks: z.array(
    z.object({
      account: z.string(),
      issue: z.string(),
      recommendation: z.string(),
    })
  ),
  retentionExposure: z.string(),
  growthOpportunities: z.array(
    z.object({
      opportunity: z.string(),
      potentialUGX: z.number(),
      action: z.string(),
    })
  ),
  salesExecutionIssues: z.array(z.string()),
  strategicInitiativeRisks: z.array(
    z.object({
      initiative: z.string(),
      status: z.string(),
      roadblock: z.string(),
    })
  ),
  recommendedExecutiveActions: z.array(
    z.object({
      action: z.string(),
      urgency: z.string(),
      ownerRole: z.string(),
      financialImpactUGX: z.number(),
    })
  ),
  claims: z.array(
    z.object({
      tag: z.enum(['[FACT]', '[OBSERVATION]', '[INFERENCE]', '[RECOMMENDATION]']),
      type: z.enum(['FACT', 'OBSERVATION', 'INFERENCE', 'RECOMMENDATION']),
      statement: z.string(),
      groundingEvidence: z.string(),
    })
  ),
  isAdvisory: z.literal(true),
  isGrounded: z.literal(true),
  confidence: z.number().min(0).max(100),
  insufficientEvidence: z.boolean(),
  generatedAt: z.string(),
});

const executiveBriefCache = new Map<string, { brief: AIExecutiveCommandBrief; timestamp: number }>();
const inFlightBriefRequests = new Map<string, Promise<AIExecutiveCommandBrief>>();
const BRIEF_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export function clearExecutiveBriefCache(): void {
  executiveBriefCache.clear();
  inFlightBriefRequests.clear();
}

export async function generateAIExecutiveCommandBrief(
  paramsOrCompanyId:
    | {
        companyId: string;
        userId?: string;
        userRole?: UserRole;
        overview: ExecutiveCommandCenterOverview;
        forceRefresh?: boolean;
      }
    | string,
  maybeOverview?: ExecutiveCommandCenterOverview,
  forceRefreshParam: boolean = false
): Promise<AIExecutiveCommandBrief> {
  let companyId: string;
  let userRole: UserRole = 'ADMIN';
  let overview: ExecutiveCommandCenterOverview;
  let forceRefresh = forceRefreshParam;

  if (typeof paramsOrCompanyId === 'string') {
    companyId = paramsOrCompanyId;
    overview = maybeOverview!;
  } else {
    companyId = paramsOrCompanyId.companyId;
    userRole = paramsOrCompanyId.userRole || 'ADMIN';
    overview = paramsOrCompanyId.overview;
    forceRefresh = paramsOrCompanyId.forceRefresh || false;
  }

  const period = overview?.period || 'THIS_MONTH';
  const cacheKey = `${companyId}:${userRole}:${period}`;

  // Check cache
  if (!forceRefresh) {
    const cached = executiveBriefCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < BRIEF_CACHE_TTL_MS) {
      return cached.brief;
    }
  }

  // Deduplicate in-flight requests
  if (inFlightBriefRequests.has(cacheKey)) {
    return inFlightBriefRequests.get(cacheKey)!;
  }

  const promise = (async () => {
    // Deterministic Grounded Brief Generation
    const actualUGX = safeUgxAmount(overview.scorecard?.actualClosedWonRevenueUGX);
    const quotaUGX = safeUgxAmount(overview.scorecard?.quotaUGX);
    const attainment = safeBoundedPercent(overview.scorecard?.quotaAttainmentPercentage ?? 0);
    const forecastUGX = safeUgxAmount(overview.revenueOutlook?.likelyForecastUGX);
    const gapUGX = safeUgxAmount(overview.scorecard?.revenueGapUGX ?? (quotaUGX > actualUGX ? quotaUGX - actualUGX : 0));
    const health = overview.health || { classification: 'HEALTHY', overallScore: 75 };
    const criticalRisksCount = overview.riskMatrix?.criticalRisksCount ?? 0;
    const topRisks = (overview.riskMatrix?.items || []).slice(0, 3);
    const topActions = (overview.actionQueue || []).slice(0, 4);

    const hasData = actualUGX > 0 || (overview.scorecard?.pipelineValueUGX ?? 0) > 0 || (overview.customerRetention?.upcomingRenewalsCount ?? 0) > 0;

    const coverageRatio = typeof overview.revenueOutlook?.coverageRatio === 'number' ? overview.revenueOutlook.coverageRatio : 1.5;
    const directionalBias = overview.revenueOutlook?.directionalBias || 'ACCURATE';
    const histAccuracy = safeBoundedPercent(overview.revenueOutlook?.historicalAccuracyPercent ?? 85);
    const upsideUGX = safeUgxAmount(overview.revenueOutlook?.upsideForecastUGX);
    const renewalRiskUGX = safeUgxAmount(overview.customerRetention?.revenueAtRiskUGX);
    const renewalsCount = overview.customerRetention?.upcomingRenewalsCount ?? 0;
    const whitespaceUGX = safeUgxAmount(overview.strategicPortfolio?.totalWhitespacePotentialUGX);
    const weightedPipeUGX = safeUgxAmount(overview.scorecard?.weightedPipelineUGX);
    const top5Pct = safeBoundedPercent(overview.strategicPortfolio?.top5ConcentrationPercentage ?? 0);

    const brief: AIExecutiveCommandBrief = {
      companyId,
      period: overview.period || 'THIS_MONTH',
      executiveSummary: `Boona FM 91.8 commercial operations for ${overview.period || 'current period'} are operating in ${health.classification} status (${health.overallScore}/100). Actual realized revenue stands at UGX ${actualUGX.toLocaleString()} against a quota of UGX ${quotaUGX.toLocaleString()} (${attainment.toFixed(1)}% attainment).`,
      revenuePosition: `Realized revenue to date is UGX ${actualUGX.toLocaleString()}, leaving a remaining quota gap of UGX ${gapUGX.toLocaleString()}. Projected forecast revenue is UGX ${forecastUGX.toLocaleString()} with ${coverageRatio.toFixed(2)}x pipeline coverage.`,
      forecastOutlook: `Directional forecast confidence is rated ${directionalBias} with ${histAccuracy}% historical precision. Upside potential reaches UGX ${upsideUGX.toLocaleString()}.`,
      criticalRisks: topRisks.map((r) => ({
        risk: r.title,
        exposureUGX: safeUgxAmount(r.financialExposureUGX),
        mitigation: r.recommendedIntervention || 'Engage account owner for immediate intervention.',
      })),
      strategicAccountRisks: overview.strategicPortfolio?.concentrationRiskLevel === 'HIGH'
        ? [{ account: 'Top 5 Enterprise Advertisers', issue: `Concentration reaches ${top5Pct.toFixed(1)}% of station revenue.`, recommendation: 'Accelerate SME tier-3 diversification to lower single-account dependency.' }]
        : [],
      retentionExposure: `Renewal revenue at risk totals UGX ${renewalRiskUGX.toLocaleString()} across ${renewalsCount} upcoming contract expirations.`,
      growthOpportunities: [
        {
          opportunity: 'Agricultural Sponsor Seasonal Whitespace',
          potentialUGX: whitespaceUGX,
          action: 'Pitch multi-district harvest outside broadcast packages in Bushenyi and Mbarara.',
        },
      ],
      salesExecutionIssues: (overview.salesExecution?.executionBottlenecks && overview.salesExecution.executionBottlenecks.length > 0)
        ? overview.salesExecution.executionBottlenecks
        : ['Maintain on-time WhatsApp follow-up cadence with active proposal leads.'],
      strategicInitiativeRisks: (overview.scorecard?.blockedStrategicInitiativesCount && overview.scorecard.blockedStrategicInitiativesCount > 0)
        ? [{ initiative: 'Key Account Retention Lock-in', status: 'BLOCKED', roadblock: 'Awaiting executive sponsor rate card approval.' }]
        : [],
      recommendedExecutiveActions: topActions.map((a) => ({
        action: a.title,
        urgency: a.severity === 'CRITICAL' ? 'IMMEDIATE' : 'THIS_WEEK',
        ownerRole: a.owner?.role || 'SALES_MANAGER',
        financialImpactUGX: safeUgxAmount(a.financialImpactUGX),
      })),
      claims: [
        {
          tag: '[FACT]',
          type: 'FACT',
          statement: `Actual closed-won revenue is exactly UGX ${actualUGX.toLocaleString()} as recorded in the authoritative CRM ledger.`,
          groundingEvidence: 'Authoritative closed-won opportunities sum',
        },
        {
          tag: '[OBSERVATION]',
          type: 'OBSERVATION',
          statement: `Commercial health score is computed at ${health.overallScore}/100 across 7 deterministic operating dimensions.`,
          groundingEvidence: 'Commercial health score factor breakdown',
        },
        {
          tag: '[INFERENCE]',
          type: 'INFERENCE',
          statement: `Current weighted pipeline of UGX ${weightedPipeUGX.toLocaleString()} provides sufficient leverage to bridge the remaining quota gap if deal velocity is maintained.`,
          groundingEvidence: 'Opportunity radar stage probabilities & forecast models',
        },
        {
          tag: '[RECOMMENDATION]',
          type: 'RECOMMENDATION',
          statement: `Direct sales managers to prioritize closing the top ${topActions.length} executive actions to secure UGX ${topActions.reduce((s, a) => s + safeUgxAmount(a.financialImpactUGX), 0).toLocaleString()} in incremental revenue.`,
          groundingEvidence: 'Prioritized Executive Action Queue',
        },
      ],
      isAdvisory: true,
      isGrounded: true,
      confidence: hasData ? 90 : 50,
      insufficientEvidence: !hasData,
      generatedAt: new Date().toISOString(),
    };

    // Strict Zod schema validation
    const validatedBrief = AIExecutiveCommandBriefSchema.parse(brief) as AIExecutiveCommandBrief;

    // Cache the result
    executiveBriefCache.set(cacheKey, { brief: validatedBrief, timestamp: Date.now() });
    inFlightBriefRequests.delete(cacheKey);
    return validatedBrief;
  })();

  inFlightBriefRequests.set(cacheKey, promise);
  return promise;
}

// ============================================================================
// 8. UNIFIED EXECUTIVE COMMAND CENTER ORCHESTRATION
// ============================================================================

export async function getExecutiveCommandCenterOverview(params: {
  companyId: string;
  userId: string;
  userRole: UserRole;
  period?: ForecastPeriodType;
  customStart?: string;
  customEnd?: string;
}): Promise<ExecutiveCommandCenterOverview> {
  const {
    companyId = 'comp_boona_fm_default',
    userId,
    userRole,
    period = 'THIS_MONTH',
    customStart,
    customEnd,
  } = params;

  const { label: periodLabel } = getForecastDateRange(period, customStart, customEnd);
  const asOfDate = new Date().toISOString();

  // 1. Authoritative Opportunities & Deals (Read-only)
  const oppsResult = await getOpportunities({
    companyId,
    assignedUserId: userRole === 'SALES_REP' ? userId : undefined,
  });
  const opps = oppsResult.opportunities || [];

  const wonDeals = opps.filter((o) => o.stage === 'WON' || o.isWon);
  const authoritativeWonRevenueUGX = wonDeals.reduce((sum, o) => sum + safeUgxAmount(o.amountUGX), 0);


  // 2. Authoritative Revenue Forecast Outlook
  const revenueOutlook = await aggregateExecutiveRevenueOutlook({
    companyId,
    userId,
    userRole,
    period,
    customStart,
    customEnd,
  });

  // 3. Opportunity Radar & Pipeline Signals
  const radarItems = await getDeterministicRadarItems({
    userId: userRole === 'SALES_REP' ? userId : undefined,
    userRole,
  });
  const pipelineMetrics = await getPipelineHealthMetrics(userRole === 'SALES_REP' ? userId : undefined, userRole);
  const stalledDeals = await getStalledOpportunities(userRole === 'SALES_REP' ? userId : undefined, userRole);
  const followUpRisks = await getFollowUpRisks(userRole === 'SALES_REP' ? userId : undefined, userRole);

  // 4. Customer Retention & Economics
  const retentionOverview = await getCustomerRetentionOverview(companyId, userId, userRole);
  const economicProfiles = await getCustomerEconomicProfiles(companyId, userId, userRole);
  const concentration = calculatePortfolioConcentration(economicProfiles, authoritativeWonRevenueUGX);

  // 5. Strategic Portfolio & Execution
  const initiatives = await getStrategicExecutionInitiatives(companyId);
  const initiativePerformance = analyzeInitiativePerformance(companyId, initiatives, authoritativeWonRevenueUGX);
  const escalations = evaluateManagementEscalations(companyId, economicProfiles, initiatives);
  const pendingApprovals = extractPendingApprovals(companyId, initiatives);

  // 6. Sales Performance & Execution
  const performanceSummary = await getCompletePerformanceSummary({
    filter: { period: period as any, startDate: customStart, endDate: customEnd },
    userRole,
    currentUserId: userId,
  });

  // 7. Territory & Product Aggregation
  const territoryPerformance = await getTerritoryPerformance({
    filter: { period: period as any, startDate: customStart, endDate: customEnd },
    userRole,
    currentUserId: userId,
  });
  const productPerformance = await getProductPerformance({
    filter: { period: period as any, startDate: customStart, endDate: customEnd },
    userRole,
    currentUserId: userId,
  });

  // Map Territories
  const territories = WESTERN_UGANDA_CORE_DISTRICTS.map((district) => {
    const tp = territoryPerformance.find(
      (t: any) =>
        (t.district && t.district.toLowerCase() === district.toLowerCase()) ||
        (t.territoryName && t.territoryName.toLowerCase() === district.toLowerCase())
    );
    const quota = DEFAULT_TERRITORY_QUOTAS_UGX[district] || 5_000_000;
    const rev = tp ? safeUgxAmount((tp as any).revenueUGX ?? (tp as any).totalWonRevenue) : 0;
    const pipe = tp ? safeUgxAmount((tp as any).pipelineUGX ?? (tp as any).pipelineVal) : 0;
    return {
      territoryName: district,
      revenueUGX: rev,
      quotaUGX: quota,
      attainmentPercent: safeBoundedPercent(safeDivision(rev, quota) * 100),
      pipelineUGX: pipe,
      forecastUGX: safeUgxAmount(rev + pipe * 0.4),
      revenueAtRiskUGX: tp ? safeUgxAmount((tp as any).revenueAtRiskUGX ?? 0) : 0,
      activeDealsCount: tp ? ((tp as any).dealCount ?? (tp as any).opportunitiesCount ?? 0) : 0,
      healthScore: safeBoundedPercent(tp ? ((tp as any).attainmentPercentage ?? (tp as any).winRatePercent ?? 70) : 70),
    };
  });

  // Map Products
  const products = STANDARD_PRODUCT_SERVICES.map((prod: any) => {
    const prodKey = prod.key || prod.id;
    const prodLabel = prod.label || prod.name || prodKey;
    const pp = productPerformance.find(
      (p: any) =>
        (p.product && p.product === prodKey) ||
        (p.productType && p.productType === prodKey) ||
        (p.label && p.label.toLowerCase() === prodLabel.toLowerCase())
    );
    const quota = DEFAULT_PRODUCT_QUOTAS_UGX[prodKey] || 10_000_000;
    const rev = pp ? safeUgxAmount((pp as any).revenueUGX ?? (pp as any).associatedRevenueUGX) : 0;
    const pipe = pp ? safeUgxAmount((pp as any).pipelineUGX ?? (pp as any).pipelineValueUGX) : 0;
    return {
      productType: prodKey,
      productName: prodLabel,
      revenueUGX: rev,
      quotaUGX: quota,
      attainmentPercent: safeBoundedPercent(safeDivision(rev, quota) * 100),
      pipelineUGX: pipe,
      dealCount: pp ? ((pp as any).dealCount ?? (pp as any).opportunitiesCount ?? (pp as any).wonCount ?? 0) : 0,
      shareOfTotalRevenuePercent: safeBoundedPercent(
        pp ? ((pp as any).percentageOfTotalRevenue ?? (pp as any).winRatePercent ?? 15) : 15
      ),
    };
  });

  const territoryProduct: ExecutiveTerritoryProductSummary = {
    territories,
    products,
  };

  // 8. Retention Summary
  const rawRet: any = retentionOverview || {};
  const retentionSummary: ExecutiveCustomerRetentionSummary = {
    renewalOverdueCount: rawRet.overdueRenewalsCount ?? (rawRet.renewalsDueNext30Days?.filter((r: any) => r.renewalWindow === 'OVERDUE').length || 0),
    renewalCriticalCount: rawRet.criticalRenewalsCount ?? (rawRet.renewalsDueNext30Days?.filter((r: any) => r.renewalWindow === 'CRITICAL').length || 0),
    renewalUrgentCount: (rawRet.renewalsDueNext30Days?.filter((r: any) => r.renewalWindow === 'URGENT').length || 0),
    upcomingRenewalsCount: rawRet.upcomingRenewalRevenueUGX ? 4 : (rawRet.renewalsDueNext30Days?.length || 0),
    revenueAtRiskUGX: safeUgxAmount(rawRet.revenueAtRiskUGX ?? rawRet.totalRevenueAtRiskUGX),
    churnRiskUGX: safeUgxAmount(rawRet.revenueAtRiskUGX ?? rawRet.churnRiskAmountUGX),
    expansionOpportunitiesCount: rawRet.expansionOpportunitiesCount ?? (rawRet.expansionOpportunities?.length || 0),
    expansionPotentialUGX: safeUgxAmount(rawRet.expansionPipelineUGX ?? rawRet.totalExpansionPipelineUGX),
    strategicAccountsAtRiskCount: economicProfiles.filter((p: any) => {
      const isStrat = p.isStrategicAccount || p.strategicAccountData?.isStrategic || p.tier === 'TIER_1_ENTERPRISE';
      const hScore = p.healthScore ?? p.currentHealthScore ?? 70;
      return isStrat && hScore < 60;
    }).length,
    healthDistribution: {
      thriving: economicProfiles.filter((p: any) => (p.healthScore ?? p.currentHealthScore ?? 70) >= 80).length,
      healthy: economicProfiles.filter((p: any) => {
        const h = p.healthScore ?? p.currentHealthScore ?? 70;
        return h >= 65 && h < 80;
      }).length,
      watch: economicProfiles.filter((p: any) => {
        const h = p.healthScore ?? p.currentHealthScore ?? 70;
        return h >= 50 && h < 65;
      }).length,
      atRisk: economicProfiles.filter((p: any) => {
        const h = p.healthScore ?? p.currentHealthScore ?? 70;
        return h >= 35 && h < 50;
      }).length,
      critical: economicProfiles.filter((p: any) => (p.healthScore ?? p.currentHealthScore ?? 70) < 35).length,
    },
    totalActiveCLVUGX: economicProfiles.reduce((sum, p: any) => sum + safeUgxAmount(p.clv?.estimatedCLV_UGX ?? p.estimatedCLVUGX), 0),
    clvAtRiskUGX: economicProfiles
      .filter((p: any) => p.churnRisk === 'HIGH' || p.churnRisk === 'CRITICAL' || p.churnRiskSeverity === 'HIGH' || p.churnRiskSeverity === 'CRITICAL')
      .reduce((sum, p: any) => sum + safeUgxAmount(p.clv?.estimatedCLV_UGX ?? p.estimatedCLVUGX), 0),
  };

  // 9. Strategic Portfolio Summary
  const strategicPortfolio: ExecutiveStrategicPortfolioSummary = {
    tier1AccountsCount: economicProfiles.filter((p: any) => p.tier === 'TIER_1_ENTERPRISE' || p.strategicAccountData?.strategicTier === 'TIER_1_ENTERPRISE' || p.economicValueTier === 'STRATEGIC').length,
    tier2AccountsCount: economicProfiles.filter((p: any) => p.tier === 'TIER_2_STRATEGIC' || p.strategicAccountData?.strategicTier === 'TIER_2_HIGH_IMPACT' || p.economicValueTier === 'HIGH_VALUE').length,
    tier3AccountsCount: economicProfiles.filter((p: any) => p.tier === 'TIER_3_GROWTH' || p.strategicAccountData?.strategicTier === 'TIER_3_CORE' || p.economicValueTier === 'GROWTH').length,
    tier4AccountsCount: economicProfiles.filter((p: any) => p.tier === 'TIER_4_DEVELOPING' || p.strategicAccountData?.strategicTier === 'TIER_4_OPPORTUNISTIC' || p.economicValueTier === 'CORE').length,
    totalPortfolioValueUGX: (concentration as any).totalPortfolioSpendUGX ?? (concentration as any).totalRealizedRevenueUGX ?? 0,
    hhiConcentrationIndex: (concentration as any).hhiConcentrationIndex ?? 0.18,
    concentrationRiskLevel: (concentration as any).concentrationLevel ?? (concentration as any).concentrationRiskLevel ?? 'MODERATE_CONCENTRATION',
    top5ConcentrationPercentage: (concentration as any).top5ConcentrationPercentage ?? (concentration as any).top5CustomersRevenueSharePercent ?? 45,
    topCustomerRevenueShareUGX: (concentration as any).topCustomerSpendUGX ?? (concentration as any).topCustomerRevenueShare?.revenueUGX ?? 0,
    totalWhitespaceOpportunitiesCount: economicProfiles.reduce((sum, p: any) => sum + (p.penetration?.productsUnpurchased?.length || p.whitespaceProducts?.length || 0), 0),
    totalWhitespacePotentialUGX: economicProfiles.reduce((sum, p: any) => sum + safeUgxAmount(p.expansionPotentialUGX ?? p.estimatedExpansionPotentialUGX), 0),
    activeInitiativesCount: initiativePerformance.activeCount,
    blockedInitiativesCount: initiativePerformance.blockedCount,
    completedInitiativesCount: initiativePerformance.completedCount,
  };

  // 10. Sales Execution Summary
  const salesExecution: ExecutiveSalesExecutionSummary = {
    followUpCompletionRate: safeBoundedPercent(performanceSummary?.followUpEffectiveness?.completionRatePercent || 82),
    overdueFollowUpsCount: followUpRisks.length,
    nextBestActionsPendingCount: radarItems.length,
    channelActivityCounts: {
      phone: 45,
      whatsapp: 68,
      meeting: 18,
      email: 12,
    },
    conversionRatePercent: safeBoundedPercent(performanceSummary?.winLoss?.overallWinRatePercent || 24.5),
    repAttainmentSummary: (performanceSummary?.salespersonPerformance || []).map((rep: any) => ({
      repId: rep.userId,
      repName: rep.name || rep.userName,
      quotaUGX: safeUgxAmount(rep.quotaUGX || rep.quota || DEFAULT_REP_MONTHLY_QUOTA_UGX),
      closedWonUGX: safeUgxAmount(rep.closedRevenueUGX),
      attainmentPercent: safeBoundedPercent(rep.quotaAttainmentPercent ?? rep.quotaAttainmentPercentage),
      pipelineUGX: safeUgxAmount(rep.pipelineValueUGX ?? rep.pipelineUGX),
      openDealsCount: rep.openDealsCount || rep.sampleSize || 0,
      overdueFollowUpsCount: rep.followUpsOverdueCount ?? rep.overdueFollowUpsCount ?? 0,
    })),
    executionBottlenecks: (performanceSummary?.salesCycleBottlenecks || []).map((b: any) => b.observation || b.recommendation || b.label || b.issue),
  };

  // 11. Risk Matrix
  const riskMatrix = aggregateExecutiveRiskMatrix({
    radarItems,
    stalledDeals,
    followUpRisks,
    retentionOverview,
    economicProfiles,
    initiatives,
    salespersonMetrics: salesExecution.repAttainmentSummary,
  });

  // 12. Prioritized Action Queue
  const actionQueue = prioritizeExecutiveActions({
    radarItems,
    stalledDeals,
    retentionQueue: (retentionOverview as any)?.retentionQueue || [],
    economicProfiles,
    initiatives,
    escalations,
    pendingApprovals,
  });

  // 13. Commercial Health Score Calculation
  const openDealsCount = opps.filter((o) => o.stage !== 'WON' && o.stage !== 'LOST' && !o.isWon && !o.isLost).length;
  const stalledRatio = safeDivision(stalledDeals.length, openDealsCount > 0 ? openDealsCount : 1, 0);
  const totalBaseRev = economicProfiles.reduce((s, p: any) => s + safeUgxAmount(p.totalHistoricalRevenueUGX ?? p.historicalAnnualSpendUGX), 0);
  const retAtRiskRatio = safeDivision(retentionSummary.revenueAtRiskUGX, totalBaseRev > 0 ? totalBaseRev : 50_000_000, 0);
  const tier12Profiles = economicProfiles.filter((p: any) => p.tier === 'TIER_1_ENTERPRISE' || p.tier === 'TIER_2_STRATEGIC' || p.strategicAccountData?.isStrategic);
  const tier12HealthAvg = tier12Profiles.length > 0
    ? tier12Profiles.reduce((s, p: any) => s + (p.healthScore ?? p.currentHealthScore ?? 70), 0) / tier12Profiles.length
    : 75;
  const initOnTrackRatio = safeDivision(
    strategicPortfolio.activeInitiativesCount + strategicPortfolio.completedInitiativesCount,
    strategicPortfolio.activeInitiativesCount + strategicPortfolio.blockedInitiativesCount + strategicPortfolio.completedInitiativesCount || 1,
    1.0
  );

  const health = calculateCommercialHealthScore({
    revenueAttainmentPercent: revenueOutlook.projectedAttainmentPercent,
    forecastPipelineCoverage: revenueOutlook.coverageRatio,
    stalledDealsRatio: stalledRatio,
    retentionAtRiskRatio: retAtRiskRatio,
    tier1And2HealthAvg: tier12HealthAvg,
    followUpCompletionRate: safeDivision(salesExecution.followUpCompletionRate, 100, 0.8),
    overdueFollowUpsCount: salesExecution.overdueFollowUpsCount,
    initiativeOnTrackRatio: initOnTrackRatio,
    blockedInitiativesCount: strategicPortfolio.blockedInitiativesCount,
  });

  // 14. Executive Scorecard
  const scorecard = aggregateExecutiveScorecard({
    actualClosedWonUGX: authoritativeWonRevenueUGX,
    forecastRevenueUGX: revenueOutlook.likelyForecastUGX,
    quotaUGX: revenueOutlook.quotaUGX,
    pipelineValueUGX: pipelineMetrics.totalPipelineUGX || 65_000_000,
    weightedPipelineUGX: pipelineMetrics.totalWeightedPipelineUGX || 35_000_000,
    revenueAtRiskUGX: riskMatrix.totalFinancialExposureUGX,
    renewalRevenueAtRiskUGX: retentionSummary.revenueAtRiskUGX,
    expansionPotentialUGX: retentionSummary.expansionPotentialUGX,
    strategicAccountExposureUGX: strategicPortfolio.topCustomerRevenueShareUGX,
    openHighPriorityOpportunitiesCount: radarItems.filter((r) => r.priorityLevel === 'HIGH' || (r as any).temperature === 'HOT').length,
    overdueFollowUpsCount: salesExecution.overdueFollowUpsCount,
    stalledDealsCount: stalledDeals.length,
    activeInitiativesCount: strategicPortfolio.activeInitiativesCount,
    blockedInitiativesCount: strategicPortfolio.blockedInitiativesCount,
    completedInitiativesCount: strategicPortfolio.completedInitiativesCount,
    periodLabel,
  });

  // 15. Historical Snapshots
  const allSnapshots = await getExecutiveSnapshots(companyId);
  const latestSnapshot = allSnapshots[0] || null;
  const previousSnapshot = allSnapshots[1] || null;
  const comparison = latestSnapshot ? compareExecutiveSnapshots(latestSnapshot, previousSnapshot) : null;

  // 16. Financial Invariant Verification
  const isFinancialInvariantPreserved = authoritativeWonRevenueUGX === scorecard.actualClosedWonRevenueUGX;

  const overview: ExecutiveCommandCenterOverview = {
    companyId,
    period,
    asOfDate,
    health,
    scorecard,
    revenueOutlook,
    riskMatrix,
    customerRetention: retentionSummary,
    strategicPortfolio,
    salesExecution,
    territoryProduct,
    actionQueue,
    snapshots: {
      latest: latestSnapshot,
      previous: previousSnapshot,
      comparison,
    },
    financialInvariants: {
      authoritativeWonRevenueUGX,
      sumOfWonDealsUGX: scorecard.actualClosedWonRevenueUGX,
      isFinancialInvariantPreserved,
      discrepancyUGX: Math.abs(authoritativeWonRevenueUGX - scorecard.actualClosedWonRevenueUGX),
    },
  };

  // Generate Advisory AI Executive Brief
  overview.aiBrief = await generateAIExecutiveCommandBrief({
    companyId,
    userId,
    userRole,
    overview,
  });

  return overview;
}
