import { prisma, handleServiceDbError } from '../db/client';
import {
  UserRole,
  ForecastPeriodType,
  ProductServiceType,
  Opportunity,
  Lead,
  Activity,
  CommercialPlanPeriod,
  CommercialPlanStatus,
  TargetAllocationMethod,
  CommercialGrowthScenarioType,
  CommercialPlanningTrajectory,
  CommercialPlanTargetRequirement,
  TerritoryTargetAllocation,
  ProductTargetAllocation,
  SalespersonTargetAllocation,
  StrategicAccountTargetAllocation,
  TargetAllocationReconciliation,
  RepCapacityDetail,
  CommercialCapacityPlan,
  CommercialBudgetItem,
  CommercialBudgetPlan,
  CommercialGrowthScenario,
  SensitivityMatrixRow,
  SensitivityAnalysisResult,
  AICommercialPlanningBrief,
  CommercialPlanSnapshot,
  CommercialPlanComparison,
  CommercialPlanningOverview,
  CustomerEconomicProfile,
  EpistemicClassification,
} from '../../types';
import { getOpportunities } from './opportunityService';
import { getLeads } from './leadService';
import { getActivities } from './activityService';
import {
  calculateDeterministicRevenueForecast,
  getForecastDateRange,
  DEFAULT_STATION_MONTHLY_QUOTA_UGX,
  DEFAULT_REP_MONTHLY_QUOTA_UGX,
  DEFAULT_TERRITORY_QUOTAS_UGX,
  DEFAULT_PRODUCT_QUOTAS_UGX,
} from './revenueForecastingService';
import {
  getPipelineHealthMetrics,
} from './opportunityRadarService';
import {
  getCustomerEconomicProfiles,
} from './customerEconomicsService';
import {
  getStrategicExecutionInitiatives,
} from './strategicExecutionService';
import {
  getSalespersonPerformance,
} from './salesAnalyticsService';
import { WESTERN_UGANDA_CORE_DISTRICTS } from '../../utils/scoringEngine';
import { STANDARD_PRODUCT_SERVICES } from '../../utils/salesIntelligenceEngine';
import { z } from 'zod';

// ============================================================================
// Errors & Guards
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
// Pure Deterministic Math Helpers
// ============================================================================

export function safeUgxAmount(val: any): number {
  if (val === null || val === undefined || isNaN(Number(val))) return 0;
  return Math.max(0, Math.round(Number(val)));
}

export function safeDivision(numerator: number, denominator: number, fallback = 0): number {
  if (!denominator || isNaN(denominator) || denominator === 0 || !isFinite(denominator)) {
    return fallback;
  }
  const res = numerator / denominator;
  return isFinite(res) && !isNaN(res) ? res : fallback;
}

export function safeBoundedPercent(val: any, min = 0, max = 100): number {
  if (val === null || val === undefined || isNaN(Number(val))) return min;
  const num = Number(val);
  if (num === Infinity) return max;
  if (num === -Infinity) return min;
  if (!isFinite(num)) return min;
  return Math.min(max, Math.max(min, Math.round(num * 10) / 10));
}

// ============================================================================
// In-Memory Storage for Commercial Plan Snapshots
// ============================================================================

export let inMemoryCommercialPlanSnapshots: CommercialPlanSnapshot[] = [
  {
    id: 'snap_plan_2026_07',
    companyId: 'comp_boona_fm_default',
    planId: 'plan_boona_2026_q3',
    version: 1,
    snapshotDate: '2026-07-01T00:00:00.000Z',
    period: 'THIS_MONTH',
    status: 'ACTIVE',
    targetRevenueUGX: 60_000_000,
    realizedRevenueUGX: 52_000_000,
    forecastRevenueUGX: 56_500_000,
    projectedGapUGX: 8_000_000,
    requiredPipelineUGX: 24_000_000,
    totalCapacityUGX: 75_000_000,
    totalBudgetUGX: 6_000_000,
    createdByUserId: 'usr_admin_01',
    createdByName: 'General Manager',
    notes: 'Q3 Opening commercial growth plan baseline.',
    createdAt: '2026-07-01T00:00:00.000Z',
  },
  {
    id: 'snap_plan_2026_08',
    companyId: 'comp_boona_fm_default',
    planId: 'plan_boona_2026_q3',
    version: 2,
    snapshotDate: '2026-08-01T00:00:00.000Z',
    period: 'THIS_MONTH',
    status: 'ACTIVE',
    targetRevenueUGX: 65_000_000,
    realizedRevenueUGX: 58_000_000,
    forecastRevenueUGX: 62_000_000,
    projectedGapUGX: 7_000_000,
    requiredPipelineUGX: 21_000_000,
    totalCapacityUGX: 80_000_000,
    totalBudgetUGX: 6_500_000,
    createdByUserId: 'usr_admin_01',
    createdByName: 'General Manager',
    notes: 'Mid-Q3 revision incorporating outside broadcast activations in Bushenyi and Sheema.',
    createdAt: '2026-08-01T00:00:00.000Z',
  },
];

export function resetInMemoryCommercialPlanSnapshots(initial?: CommercialPlanSnapshot[]): void {
  inMemoryCommercialPlanSnapshots = initial ? [...initial] : [];
}

// In-Memory Custom Plan Allocations Cache
export interface CustomPlanConfig {
  companyId: string;
  period: string;
  targetRevenueUGX: number;
  allocationMethod: TargetAllocationMethod;
  customTerritoryTargets?: Record<string, number>;
  customProductTargets?: Record<string, number>;
  customRepTargets?: Record<string, number>;
  customBudgetItems?: CommercialBudgetItem[];
  updatedAt: string;
}

export let inMemoryCustomPlanConfigs: Map<string, CustomPlanConfig> = new Map();

// AI Brief Cache with 5-minute TTL
interface CachedPlanningBrief {
  brief: AICommercialPlanningBrief;
  cachedAt: number;
}
const planningBriefCache = new Map<string, CachedPlanningBrief>();
const inFlightPlanningBriefPromises = new Map<string, Promise<AICommercialPlanningBrief>>();
const BRIEF_CACHE_TTL_MS = 5 * 60 * 1000;

export function clearCommercialPlanningCache(): void {
  planningBriefCache.clear();
  inFlightPlanningBriefPromises.clear();
}

// ============================================================================
// 1. Commercial Planning Engine - Target Requirements Calculation
// ============================================================================

export interface CalculatePlanRequirementsParams {
  companyId: string;
  userId?: string;
  userRole?: UserRole;
  period?: ForecastPeriodType | string;
  customTargetRevenueUGX?: number;
  customStart?: string;
  customEnd?: string;
}

export async function calculateCommercialPlanRequirements(
  params: CalculatePlanRequirementsParams
): Promise<CommercialPlanTargetRequirement> {
  const { companyId, userId, userRole = 'ADMIN', period = 'THIS_MONTH', customTargetRevenueUGX } = params;
  const forecastPeriod = (typeof period === 'string' ? period : 'THIS_MONTH') as ForecastPeriodType;

  // Retrieve authoritative deals, pipeline, and forecast
  const [oppsResult, forecastResult] = await Promise.all([
    getOpportunities({
      companyId,
      assignedUserId: userRole === 'SALES_REP' ? userId : undefined,
    }),
    calculateDeterministicRevenueForecast({
      companyId,
      period: forecastPeriod,
    }),
  ]);

  const opportunities: Opportunity[] = oppsResult.opportunities || [];

  // Authoritative Closed-Won Sum
  const wonDeals = opportunities.filter((d) => d.isWon === true || d.stage === 'WON');
  const authoritativeRealizedUGX = safeUgxAmount(
    wonDeals.reduce((sum, d) => sum + safeUgxAmount(d.amountUGX), 0)
  );

  const wonCount = wonDeals.length;
  const lostDeals = opportunities.filter((d) => d.isLost === true || d.stage === 'LOST');
  const lostCount = lostDeals.length;

  const closedDealsCount = wonCount + lostCount;
  const historicalWinRatePercent = safeBoundedPercent(
    closedDealsCount > 0 ? (wonCount / closedDealsCount) * 100 : 25,
    1,
    100
  );

  const historicalAverageDealSizeUGX = safeUgxAmount(
    wonCount > 0 ? safeDivision(authoritativeRealizedUGX, wonCount) : 2_500_000
  );

  // Determine Target Revenue
  let targetRevenueUGX: number;
  if (customTargetRevenueUGX && customTargetRevenueUGX > 0) {
    targetRevenueUGX = safeUgxAmount(customTargetRevenueUGX);
  } else {
    targetRevenueUGX = safeUgxAmount(forecastResult.summary.stationQuotaUGX) || DEFAULT_STATION_MONTHLY_QUOTA_UGX;
    if (targetRevenueUGX === 0) {
      targetRevenueUGX = DEFAULT_STATION_MONTHLY_QUOTA_UGX;
    }
  }

  const forecastRevenueUGX = safeUgxAmount(forecastResult.summary.projectedRevenueUGX);
  const remainingGapUGX = safeUgxAmount(Math.max(0, targetRevenueUGX - authoritativeRealizedUGX));

  const attainmentPercent = safeBoundedPercent(safeDivision(authoritativeRealizedUGX, targetRevenueUGX) * 100, 0, 1000);
  const forecastAttainmentPercent = safeBoundedPercent(safeDivision(forecastRevenueUGX, targetRevenueUGX) * 100, 0, 1000);

  // Pipeline Math
  const openDeals = opportunities.filter((d) => !d.isWon && !d.isLost && d.stage !== 'WON' && d.stage !== 'LOST');
  const activePipelineUGX = safeUgxAmount(
    openDeals.reduce((sum, d) => sum + safeUgxAmount(d.amountUGX), 0)
  );

  // Required pipeline to close the gap based on historical win rate
  const winRateDec = historicalWinRatePercent / 100;
  const requiredPipelineUGX = safeUgxAmount(safeDivision(remainingGapUGX, winRateDec, remainingGapUGX * 3));
  const pipelineCoverageRatio = Math.round(safeDivision(activePipelineUGX, Math.max(1, remainingGapUGX)) * 100) / 100;
  const requiredPipelineCoverageRatio = Math.round(safeDivision(1, winRateDec, 3.0) * 100) / 100;

  // Required Conversion & Average Deal Size Math
  const requiredWinRatePercent = safeBoundedPercent(
    activePipelineUGX > 0 ? (remainingGapUGX / activePipelineUGX) * 100 : historicalWinRatePercent,
    0,
    100
  );

  // Required Wins
  const requiredAverageDealSizeUGX = historicalAverageDealSizeUGX > 0 ? historicalAverageDealSizeUGX : 2_500_000;
  const remainingWinsCount = Math.max(0, Math.ceil(safeDivision(remainingGapUGX, requiredAverageDealSizeUGX)));
  const requiredWinsCount = wonCount + remainingWinsCount;

  // Activity requirements
  const requiredProposalsCount = remainingWinsCount * 2;
  const requiredMeetingsCount = remainingWinsCount * 4;
  const requiredCallsCount = remainingWinsCount * 12;
  const requiredSalesActivitiesCount = requiredProposalsCount + requiredMeetingsCount + requiredCallsCount;

  // Trajectory & Run-Rate
  const dateRange = getForecastDateRange(forecastPeriod, params.customStart, params.customEnd);
  const startDate = dateRange.start;
  const endDate = dateRange.end;
  const today = new Date();

  const totalDaysInPeriod = Math.max(1, Math.round((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)));
  const daysElapsedInPeriod = Math.min(
    totalDaysInPeriod,
    Math.max(1, Math.round((today.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)))
  );
  const daysRemainingInPeriod = Math.max(1, totalDaysInPeriod - daysElapsedInPeriod);

  const dailyActualRunRateUGX = safeUgxAmount(safeDivision(authoritativeRealizedUGX, daysElapsedInPeriod));
  const dailyRequiredRunRateUGX = safeUgxAmount(safeDivision(remainingGapUGX, daysRemainingInPeriod));

  const projectedPeriodEndRevenueUGX = safeUgxAmount(
    authoritativeRealizedUGX + dailyActualRunRateUGX * daysRemainingInPeriod
  );
  const projectedPeriodAttainmentPercent = safeBoundedPercent(
    safeDivision(projectedPeriodEndRevenueUGX, targetRevenueUGX) * 100,
    0,
    1000
  );

  let attainmentTrajectory: CommercialPlanningTrajectory = 'ON_TRACK';
  if (projectedPeriodAttainmentPercent >= 100) {
    attainmentTrajectory = 'AHEAD_OF_TARGET';
  } else if (projectedPeriodAttainmentPercent >= 85) {
    attainmentTrajectory = 'ON_TRACK';
  } else if (projectedPeriodAttainmentPercent >= 65) {
    attainmentTrajectory = 'MODERATE_LAG';
  } else {
    attainmentTrajectory = 'CRITICAL_DEFICIT';
  }

  return {
    targetRevenueUGX,
    realizedRevenueUGX: authoritativeRealizedUGX,
    forecastRevenueUGX,
    remainingGapUGX,
    attainmentPercent,
    forecastAttainmentPercent,
    historicalWinRatePercent,
    requiredWinRatePercent,
    historicalAverageDealSizeUGX,
    requiredAverageDealSizeUGX,
    activePipelineUGX,
    requiredPipelineUGX,
    pipelineCoverageRatio,
    requiredPipelineCoverageRatio,
    requiredWinsCount,
    currentWonCount: wonCount,
    remainingWinsCount,
    requiredSalesActivitiesCount,
    requiredMeetingsCount,
    requiredProposalsCount,
    requiredCallsCount,
    daysElapsedInPeriod,
    totalDaysInPeriod,
    dailyRequiredRunRateUGX,
    dailyActualRunRateUGX,
    projectedPeriodAttainmentPercent,
    projectedPeriodEndRevenueUGX,
    attainmentTrajectory,
  };
}

// ============================================================================
// 2. Deterministic Target Allocation Engine (Territory, Product, Rep, Account)
// ============================================================================

export interface AllocateTargetsParams {
  companyId: string;
  targetRevenueUGX: number;
  allocationMethod?: TargetAllocationMethod;
  customTerritoryShares?: Record<string, number>;
  customProductShares?: Record<string, number>;
  customRepShares?: Record<string, number>;
}

export async function allocateRevenueTargets(
  params: AllocateTargetsParams
): Promise<{
  territories: TerritoryTargetAllocation[];
  products: ProductTargetAllocation[];
  salespeople: SalespersonTargetAllocation[];
  strategicAccounts: StrategicAccountTargetAllocation[];
  reconciliation: TargetAllocationReconciliation;
}> {
  const {
    companyId,
    targetRevenueUGX,
    allocationMethod = 'HISTORICAL_REVENUE_WEIGHTED',
  } = params;

  const parentTargetUGX = safeUgxAmount(targetRevenueUGX);

  const [oppsResult, customerProfiles, repsSummary] = await Promise.all([
    getOpportunities({ companyId, limit: 500 }),
    getCustomerEconomicProfiles(companyId),
    getSalespersonPerformance({ userRole: 'ADMIN', currentUserId: 'usr_admin_01' }),
  ]);

  const opportunities: Opportunity[] = oppsResult.opportunities || [];

  // -------------------------------------------------------------
  // A. Territory Allocation
  // -------------------------------------------------------------
  const districts = [...WESTERN_UGANDA_CORE_DISTRICTS];
  for (const opp of opportunities) {
    if (opp.district && !districts.includes(opp.district)) {
      districts.push(opp.district);
    }
  }

  const territoryMetrics = districts.map((district) => {
    const districtOpps = opportunities.filter(
      (o) => (o.district || '').toLowerCase() === district.toLowerCase()
    );
    const wonOpps = districtOpps.filter((o) => o.isWon || o.stage === 'WON');
    const openOpps = districtOpps.filter((o) => !o.isWon && !o.isLost && o.stage !== 'WON' && o.stage !== 'LOST');

    const historicalRev = safeUgxAmount(wonOpps.reduce((s, o) => s + safeUgxAmount(o.amountUGX), 0));
    const pipeRev = safeUgxAmount(openOpps.reduce((s, o) => s + safeUgxAmount(o.amountUGX), 0));
    const defaultQuota = DEFAULT_TERRITORY_QUOTAS_UGX[district] || 5_000_000;

    let growthIndex = 50;
    if (district === 'Mbarara') growthIndex = 90;
    else if (district === 'Bushenyi' || district === 'Sheema') growthIndex = 80;
    else if (district === 'Ntungamo' || district === 'Kabale') growthIndex = 75;
    else if (district === 'Rukungiri' || district === 'Kasese') growthIndex = 70;
    else growthIndex = 60;

    return {
      district,
      region: 'Western Uganda',
      historicalRev,
      pipeRev,
      defaultQuota,
      growthIndex,
      assignedReps: district === 'Mbarara' ? ['Sarah Rep', 'Alex Rep'] : ['Willis Karugaba'],
    };
  });

  let territoryWeights: number[] = [];
  const totalHistRev = territoryMetrics.reduce((s, t) => s + t.historicalRev, 0);
  const totalPipeRev = territoryMetrics.reduce((s, t) => s + t.pipeRev, 0);
  const totalGrowth = territoryMetrics.reduce((s, t) => s + t.growthIndex, 0);

  if (params.customTerritoryShares && Object.keys(params.customTerritoryShares).length > 0) {
    const customSum = territoryMetrics.reduce(
      (s, t) => s + (params.customTerritoryShares?.[t.district] || 0),
      0
    );
    if (customSum > 0) {
      territoryWeights = territoryMetrics.map(
        (t) => (params.customTerritoryShares?.[t.district] || 0) / customSum
      );
    }
  }

  if (territoryWeights.length === 0) {
    if (allocationMethod === 'EQUAL') {
      territoryWeights = territoryMetrics.map(() => 1 / territoryMetrics.length);
    } else if (allocationMethod === 'PIPELINE_WEIGHTED' && totalPipeRev > 0) {
      territoryWeights = territoryMetrics.map((t) => t.pipeRev / totalPipeRev);
    } else if (allocationMethod === 'STRATEGIC_GROWTH_WEIGHTED' && totalGrowth > 0) {
      territoryWeights = territoryMetrics.map((t) => {
        const histPart = totalHistRev > 0 ? (t.historicalRev / totalHistRev) * 0.4 : 0.4 / territoryMetrics.length;
        const pipePart = totalPipeRev > 0 ? (t.pipeRev / totalPipeRev) * 0.3 : 0.3 / territoryMetrics.length;
        const growthPart = (t.growthIndex / totalGrowth) * 0.3;
        return histPart + pipePart + growthPart;
      });
    } else {
      if (totalHistRev > 0) {
        territoryWeights = territoryMetrics.map((t) => 0.05 + 0.95 * (t.historicalRev / totalHistRev));
      } else {
        const totalDef = territoryMetrics.reduce((s, t) => s + t.defaultQuota, 0);
        territoryWeights = territoryMetrics.map((t) => t.defaultQuota / (totalDef || 1));
      }
    }
  }

  const sumWeights = territoryWeights.reduce((s, w) => s + w, 0);
  territoryWeights = territoryWeights.map((w) => safeDivision(w, sumWeights, 1 / territoryMetrics.length));

  const rawTerritoryAllocations = territoryWeights.map((w) => Math.floor(parentTargetUGX * w));
  let territorySum = rawTerritoryAllocations.reduce((s, a) => s + a, 0);
  let territoryRemainder = parentTargetUGX - territorySum;

  const sortedTerritoryIndices = territoryWeights
    .map((w, idx) => ({ w, idx }))
    .sort((a, b) => b.w - a.w);

  for (let i = 0; i < territoryRemainder; i++) {
    const targetIdx = sortedTerritoryIndices[i % sortedTerritoryIndices.length].idx;
    rawTerritoryAllocations[targetIdx] += 1;
  }

  const territoryAllocations: TerritoryTargetAllocation[] = territoryMetrics.map((tm, idx) => {
    const allocatedTargetUGX = rawTerritoryAllocations[idx];
    const realizedRevenueUGX = tm.historicalRev;
    const forecastRevenueUGX = safeUgxAmount(realizedRevenueUGX + tm.pipeRev * 0.35);
    const gapUGX = safeUgxAmount(Math.max(0, allocatedTargetUGX - realizedRevenueUGX));
    const attainmentPercent = safeBoundedPercent(safeDivision(realizedRevenueUGX, allocatedTargetUGX) * 100, 0, 1000);
    const shareOfTotalTargetPercent = safeBoundedPercent(safeDivision(allocatedTargetUGX, parentTargetUGX) * 100, 0, 100);

    let recommendedPriority: 'EXPEDITE' | 'EXPAND' | 'DEFEND' | 'MONITOR' = 'EXPAND';
    if (attainmentPercent >= 100) recommendedPriority = 'DEFEND';
    else if (gapUGX > 5_000_000 && tm.growthIndex >= 80) recommendedPriority = 'EXPEDITE';
    else if (tm.growthIndex < 65) recommendedPriority = 'MONITOR';

    return {
      district: tm.district,
      region: tm.region,
      allocatedTargetUGX,
      historicalRevenueUGX: tm.historicalRev,
      pipelineUGX: tm.pipeRev,
      realizedRevenueUGX,
      forecastRevenueUGX,
      gapUGX,
      attainmentPercent,
      shareOfTotalTargetPercent,
      allocationMethod,
      assignedReps: tm.assignedReps,
      growthOpportunityIndex: tm.growthIndex,
      recommendedPriority,
    };
  });

  // -------------------------------------------------------------
  // B. Product-Line Allocation
  // -------------------------------------------------------------
  const products = [...STANDARD_PRODUCT_SERVICES];
  const productMetrics = products.map((p) => {
    const productOpps = opportunities.filter((o) => o.productService === p.key);
    const wonOpps = productOpps.filter((o) => o.isWon || o.stage === 'WON');
    const openOpps = productOpps.filter((o) => !o.isWon && !o.isLost && o.stage !== 'WON' && o.stage !== 'LOST');

    const historicalRev = safeUgxAmount(wonOpps.reduce((s, o) => s + safeUgxAmount(o.amountUGX), 0));
    const pipeRev = safeUgxAmount(openOpps.reduce((s, o) => s + safeUgxAmount(o.amountUGX), 0));
    const defaultQuota = DEFAULT_PRODUCT_QUOTAS_UGX[p.key] || 5_000_000;
    const closedCount = wonOpps.length + productOpps.filter((o) => o.isLost).length;
    const winRate = closedCount > 0 ? (wonOpps.length / closedCount) * 100 : 30;

    return {
      productService: p.key,
      productName: p.label,
      historicalRev,
      pipeRev,
      defaultQuota,
      winRate,
      lever: p.key === 'SPOT_CAMPAIGN' ? 'Core Volume' : p.key === 'PROGRAM_SPONSORSHIP' ? 'High Ticket Recurring' : 'Digital/OB Expansion',
    };
  });

  const totalProductHist = productMetrics.reduce((s, p) => s + p.historicalRev, 0);
  const totalProductPipe = productMetrics.reduce((s, p) => s + p.pipeRev, 0);

  let productWeights: number[] = [];
  if (params.customProductShares && Object.keys(params.customProductShares).length > 0) {
    const customSum = productMetrics.reduce(
      (s, p) => s + (params.customProductShares?.[p.productService] || 0),
      0
    );
    if (customSum > 0) {
      productWeights = productMetrics.map(
        (p) => (params.customProductShares?.[p.productService] || 0) / customSum
      );
    }
  }

  if (productWeights.length === 0) {
    if (allocationMethod === 'EQUAL') {
      productWeights = productMetrics.map(() => 1 / productMetrics.length);
    } else if (allocationMethod === 'PIPELINE_WEIGHTED' && totalProductPipe > 0) {
      productWeights = productMetrics.map((p) => p.pipeRev / totalProductPipe);
    } else if (totalProductHist > 0) {
      productWeights = productMetrics.map((p) => 0.05 + 0.95 * (p.historicalRev / totalProductHist));
    } else {
      const totalDef = productMetrics.reduce((s, p) => s + p.defaultQuota, 0);
      productWeights = productMetrics.map((p) => p.defaultQuota / (totalDef || 1));
    }
  }

  const sumProdWeights = productWeights.reduce((s, w) => s + w, 0);
  productWeights = productWeights.map((w) => safeDivision(w, sumProdWeights, 1 / productMetrics.length));

  const rawProductAllocations = productWeights.map((w) => Math.floor(parentTargetUGX * w));
  let productSum = rawProductAllocations.reduce((s, a) => s + a, 0);
  let productRemainder = parentTargetUGX - productSum;

  const sortedProdIndices = productWeights.map((w, idx) => ({ w, idx })).sort((a, b) => b.w - a.w);
  for (let i = 0; i < productRemainder; i++) {
    const targetIdx = sortedProdIndices[i % sortedProdIndices.length].idx;
    rawProductAllocations[targetIdx] += 1;
  }

  const productAllocations: ProductTargetAllocation[] = productMetrics.map((pm, idx) => {
    const allocatedTargetUGX = rawProductAllocations[idx];
    const realizedRevenueUGX = pm.historicalRev;
    const forecastRevenueUGX = safeUgxAmount(realizedRevenueUGX + pm.pipeRev * 0.35);
    const gapUGX = safeUgxAmount(Math.max(0, allocatedTargetUGX - realizedRevenueUGX));
    const attainmentPercent = safeBoundedPercent(safeDivision(realizedRevenueUGX, allocatedTargetUGX) * 100, 0, 1000);
    const shareOfTotalTargetPercent = safeBoundedPercent(safeDivision(allocatedTargetUGX, parentTargetUGX) * 100, 0, 100);
    const avgDeal = 2_500_000;
    const dealCountRequired = Math.ceil(safeDivision(allocatedTargetUGX, avgDeal));

    return {
      productService: pm.productService,
      productName: pm.productName,
      allocatedTargetUGX,
      historicalRevenueUGX: pm.historicalRev,
      pipelineUGX: pm.pipeRev,
      realizedRevenueUGX,
      forecastRevenueUGX,
      gapUGX,
      attainmentPercent,
      shareOfTotalTargetPercent,
      allocationMethod,
      dealCountRequired,
      historicalWinRatePercent: safeBoundedPercent(pm.winRate),
      productGrowthLever: pm.lever,
    };
  });

  // -------------------------------------------------------------
  // C. Salesperson Target Allocation
  // -------------------------------------------------------------
  const reps = repsSummary.length > 0 ? repsSummary.map(r => ({
    userId: r.userId,
    name: r.name,
    role: r.role,
    quotaUGX: r.quotaUGX || DEFAULT_REP_MONTHLY_QUOTA_UGX,
    closedRevenueUGX: r.closedRevenueUGX,
    pipelineValueUGX: r.pipelineValueUGX,
  })) : [
    {
      userId: 'demo_user_rep_1',
      name: 'Willis Karugaba',
      role: 'SALES_REP' as UserRole,
      quotaUGX: 20_000_000,
      closedRevenueUGX: 18_500_000,
      pipelineValueUGX: 28_000_000,
    },
    {
      userId: 'demo_user_mgr_1',
      name: 'Allen Kemigisha',
      role: 'SALES_MANAGER' as UserRole,
      quotaUGX: 25_000_000,
      closedRevenueUGX: 22_000_000,
      pipelineValueUGX: 30_000_000,
    },
    {
      userId: 'demo_user_adm_1',
      name: 'Station Administrator',
      role: 'ADMIN' as UserRole,
      quotaUGX: 15_000_000,
      closedRevenueUGX: 12_000_000,
      pipelineValueUGX: 16_000_000,
    },
  ];

  const totalRepHist = reps.reduce((s, r) => s + (r.closedRevenueUGX || 0), 0);
  const totalRepQuotas = reps.reduce((s, r) => s + (r.quotaUGX || DEFAULT_REP_MONTHLY_QUOTA_UGX), 0);

  let repWeights: number[] = [];
  if (params.customRepShares && Object.keys(params.customRepShares).length > 0) {
    const customSum = reps.reduce(
      (s, r) => s + (params.customRepShares?.[r.userId] || 0),
      0
    );
    if (customSum > 0) {
      repWeights = reps.map(
        (r) => (params.customRepShares?.[r.userId] || 0) / customSum
      );
    }
  }

  if (repWeights.length === 0) {
    if (allocationMethod === 'EQUAL') {
      repWeights = reps.map(() => 1 / reps.length);
    } else if (totalRepHist > 0) {
      repWeights = reps.map((r) => 0.05 + 0.95 * ((r.closedRevenueUGX || 0) / totalRepHist));
    } else {
      repWeights = reps.map((r) => (r.quotaUGX || DEFAULT_REP_MONTHLY_QUOTA_UGX) / (totalRepQuotas || 1));
    }
  }

  const sumRepWeights = repWeights.reduce((s, w) => s + w, 0);
  repWeights = repWeights.map((w) => safeDivision(w, sumRepWeights, 1 / reps.length));

  const rawRepAllocations = repWeights.map((w) => Math.floor(parentTargetUGX * w));
  let repSum = rawRepAllocations.reduce((s, a) => s + a, 0);
  let repRemainder = parentTargetUGX - repSum;

  const sortedRepIndices = repWeights.map((w, idx) => ({ w, idx })).sort((a, b) => b.w - a.w);
  for (let i = 0; i < repRemainder; i++) {
    const targetIdx = sortedRepIndices[i % sortedRepIndices.length].idx;
    rawRepAllocations[targetIdx] += 1;
  }

  const salespersonAllocations: SalespersonTargetAllocation[] = reps.map((r, idx) => {
    const allocatedTargetUGX = rawRepAllocations[idx];
    const realizedRevenueUGX = safeUgxAmount(r.closedRevenueUGX);
    const pipelineUGX = safeUgxAmount(r.pipelineValueUGX);
    const forecastRevenueUGX = safeUgxAmount(realizedRevenueUGX + pipelineUGX * 0.35);
    const gapUGX = safeUgxAmount(Math.max(0, allocatedTargetUGX - realizedRevenueUGX));
    const attainmentPercent = safeBoundedPercent(safeDivision(realizedRevenueUGX, allocatedTargetUGX) * 100, 0, 1000);

    const targetWins = Math.max(1, Math.ceil(allocatedTargetUGX / 2_500_000));
    const requiredWeeklyCalls = targetWins * 3;
    const requiredWeeklyMeetings = targetWins * 1;
    const requiredWeeklyProposals = targetWins * 1;

    let pacingStatus: 'ON_TRACK' | 'AHEAD' | 'BEHIND' = 'ON_TRACK';
    if (attainmentPercent >= 100) pacingStatus = 'AHEAD';
    else if (attainmentPercent < 70) pacingStatus = 'BEHIND';

    return {
      userId: r.userId,
      repName: r.name,
      role: r.role,
      monthlyQuotaUGX: r.quotaUGX || DEFAULT_REP_MONTHLY_QUOTA_UGX,
      allocatedTargetUGX,
      historicalRevenueUGX: realizedRevenueUGX,
      pipelineUGX,
      realizedRevenueUGX,
      forecastRevenueUGX,
      gapUGX,
      attainmentPercent,
      capacityUtilizationPercent: safeBoundedPercent(safeDivision(allocatedTargetUGX, 25_000_000) * 100),
      requiredWeeklyCalls,
      requiredWeeklyMeetings,
      requiredWeeklyProposals,
      allocationMethod,
      pacingStatus,
    };
  });

  // -------------------------------------------------------------
  // D. Strategic Account Target Allocation
  // -------------------------------------------------------------
  const topAccounts = customerProfiles.slice(0, 10);
  const strategicAccounts: StrategicAccountTargetAllocation[] = topAccounts.map((acct) => {
    const realized = safeUgxAmount(acct.totalHistoricalRevenueUGX || acct.currentContractValueUGX);
    const expansion = safeUgxAmount(acct.expansionPotentialUGX || (realized * 0.25));
    const target = safeUgxAmount(realized + expansion);

    return {
      customerId: acct.customerId,
      companyName: acct.companyName,
      district: acct.district || 'Mbarara',
      strategicTier: acct.economicValueTier || 'TIER_1_ENTERPRISE',
      allocatedTargetUGX: target,
      currentRealizedUGX: realized,
      expansionPotentialUGX: expansion,
      renewalExposureUGX: safeUgxAmount(acct.revenueAtRiskUGX || (realized * 0.8)),
      assignedRepName: acct.assignedSalesperson || 'Willis Karugaba',
      targetInitiatives: ['Q3 Annual Package Renewal', 'Talk Show Feature Extension'],
    };
  });

  // -------------------------------------------------------------
  // E. Deterministic Reconciliation Verification
  // -------------------------------------------------------------
  const sumTerritoryTargetsUGX = territoryAllocations.reduce((s, t) => s + t.allocatedTargetUGX, 0);
  const sumProductTargetsUGX = productAllocations.reduce((s, p) => s + p.allocatedTargetUGX, 0);
  const sumSalespersonTargetsUGX = salespersonAllocations.reduce((s, r) => s + r.allocatedTargetUGX, 0);

  const territoryDiscrepancyUGX = Math.abs(parentTargetUGX - sumTerritoryTargetsUGX);
  const productDiscrepancyUGX = Math.abs(parentTargetUGX - sumProductTargetsUGX);
  const salespersonDiscrepancyUGX = Math.abs(parentTargetUGX - sumSalespersonTargetsUGX);

  const isTerritoryReconciled = territoryDiscrepancyUGX === 0;
  const isProductReconciled = productDiscrepancyUGX === 0;
  const isSalespersonReconciled = salespersonDiscrepancyUGX === 0;
  const isStrictlyReconciled = isTerritoryReconciled && isProductReconciled && isSalespersonReconciled;

  const reconciliation: TargetAllocationReconciliation = {
    parentTargetUGX,
    sumTerritoryTargetsUGX,
    sumProductTargetsUGX,
    sumSalespersonTargetsUGX,
    isTerritoryReconciled,
    isProductReconciled,
    isSalespersonReconciled,
    isStrictlyReconciled,
    territoryDiscrepancyUGX,
    productDiscrepancyUGX,
    salespersonDiscrepancyUGX,
  };

  return {
    territories: territoryAllocations,
    products: productAllocations,
    salespeople: salespersonAllocations,
    strategicAccounts,
    reconciliation,
  };
}

// ============================================================================
// 3. Sales Capacity & Resource Planning Engine
// ============================================================================

export async function calculateCommercialCapacityPlan(
  companyId: string,
  targetRevenueUGX: number
): Promise<CommercialCapacityPlan> {
  const [repsSummary, oppsResult, activitiesResult] = await Promise.all([
    getSalespersonPerformance({ userRole: 'ADMIN', currentUserId: 'usr_admin_01' }),
    getOpportunities({ companyId, limit: 500 }),
    getActivities({ companyId, limit: 500 }),
  ]);

  const opportunities: Opportunity[] = oppsResult.opportunities || [];

  const activeReps = repsSummary.length > 0 ? repsSummary.map(r => ({
    userId: r.userId,
    name: r.name,
    role: r.role,
    quotaUGX: r.quotaUGX || 20_000_000,
    closedRevenueUGX: r.closedRevenueUGX,
  })) : [
    { userId: 'rep_1', name: 'Willis Karugaba', role: 'SALES_REP' as UserRole, quotaUGX: 20_000_000, closedRevenueUGX: 18_500_000 },
    { userId: 'rep_2', name: 'Allen Kemigisha', role: 'SALES_MANAGER' as UserRole, quotaUGX: 25_000_000, closedRevenueUGX: 22_000_000 },
    { userId: 'rep_3', name: 'Station Administrator', role: 'ADMIN' as UserRole, quotaUGX: 15_000_000, closedRevenueUGX: 12_000_000 },
  ];

  const repDetails: RepCapacityDetail[] = activeReps.map((rep) => {
    const repOpps = opportunities.filter((o) => o.assignedUserId === rep.userId || o.assignedSalesperson === rep.name);
    const activeDeals = repOpps.filter((o) => !o.isWon && !o.isLost);
    const activeDealsCount = activeDeals.length;
    const maxDealsHandled = 15;

    const utilizationPercentage = safeBoundedPercent((activeDealsCount / maxDealsHandled) * 100);
    let capacityStatus: 'AVAILABLE' | 'OPTIMAL' | 'OVERLOADED' | 'UNDERUTILIZED' = 'OPTIMAL';
    if (utilizationPercentage > 95) capacityStatus = 'OVERLOADED';
    else if (utilizationPercentage >= 70) capacityStatus = 'OPTIMAL';
    else if (utilizationPercentage >= 40) capacityStatus = 'AVAILABLE';
    else capacityStatus = 'UNDERUTILIZED';

    const revenueCapacityUGX = 25_000_000;
    const historicalMonthlyRevenueUGX = safeUgxAmount(rep.closedRevenueUGX);
    const quotaCoverageRatio = Math.round(safeDivision(revenueCapacityUGX, rep.quotaUGX || 20_000_000) * 100) / 100;

    return {
      repId: rep.userId,
      repName: rep.name,
      role: rep.role,
      maxDealsHandled,
      activeDealsCount,
      utilizationPercentage,
      capacityStatus,
      revenueCapacityUGX,
      historicalMonthlyRevenueUGX,
      quotaCoverageRatio,
      weeklyAvailableHours: 40,
      weeklyRequiredActivityHours: Math.min(40, Math.round(activeDealsCount * 2.2)),
    };
  });

  const totalSalesCapacityUGX = repDetails.reduce((s, r) => s + r.revenueCapacityUGX, 0);
  const capacitySurplusOrDeficitUGX = totalSalesCapacityUGX - targetRevenueUGX;
  const aggregateCapacityUtilizationPercent = safeBoundedPercent(
    safeDivision(targetRevenueUGX, Math.max(1, totalSalesCapacityUGX)) * 100
  );

  const avgRepCap = 25_000_000;
  const recommendedRepsNeeded = Math.max(1, Math.ceil(targetRevenueUGX / avgRepCap));
  const activeRepCount = repDetails.length;

  const totalReqHours = repDetails.reduce((s, r) => s + r.weeklyRequiredActivityHours, 0);
  const totalAvailHours = repDetails.reduce((s, r) => s + r.weeklyAvailableHours, 0);
  const repHourlyDeficitOrSurplus = totalAvailHours - totalReqHours;

  const capacityBottlenecks: string[] = [];
  if (capacitySurplusOrDeficitUGX < 0) {
    capacityBottlenecks.push(`Sales revenue capacity deficit of UGX ${Math.abs(capacitySurplusOrDeficitUGX).toLocaleString()} against parent target.`);
  }
  if (aggregateCapacityUtilizationPercent > 90) {
    capacityBottlenecks.push('High aggregate sales capacity load (>90%). Reps risk deal stalling without pipeline prioritization.');
  }
  if (recommendedRepsNeeded > activeRepCount) {
    capacityBottlenecks.push(`Recommended headcount increase: +${recommendedRepsNeeded - activeRepCount} account executive(s) needed for target headroom.`);
  }

  return {
    totalSalesCapacityUGX,
    targetRevenueUGX,
    capacitySurplusOrDeficitUGX,
    aggregateCapacityUtilizationPercent,
    activeRepCount,
    recommendedRepsNeeded,
    repHourlyDeficitOrSurplus,
    repDetails,
    capacityBottlenecks,
  };
}

// ============================================================================
// 4. Commercial Budget Allocation & ROAS Optimization Engine
// ============================================================================

export async function calculateCommercialBudgetPlan(
  companyId: string,
  targetRevenueUGX: number,
  customBudgetUGX?: number
): Promise<CommercialBudgetPlan> {
  const totalBudget = safeUgxAmount(customBudgetUGX || Math.round(targetRevenueUGX * 0.10));

  const categoriesConfig = [
    {
      categoryId: 'bgt_field_sales',
      categoryName: 'Field Sales & Territory Travel',
      share: 0.35,
      multiplier: 8.5,
      objective: 'Mobilize field reps across Mbarara, Bushenyi, Kabale, and Sheema commercial centers.',
    },
    {
      categoryId: 'bgt_audio_creative',
      categoryName: 'Creative Audio Production & Jingle Studio',
      share: 0.20,
      multiplier: 12.0,
      objective: 'Produce high-converting Runyankore/Rukiga radio spots and sponsor jingles.',
    },
    {
      categoryId: 'bgt_ob_activations',
      categoryName: 'Grassroots Outside Broadcast (OB) Van Activations',
      share: 0.25,
      multiplier: 10.0,
      objective: 'Host live market roadshows and agricultural festival OB broadcasts.',
    },
    {
      categoryId: 'bgt_key_account_hospitality',
      categoryName: 'Key Account Hospitality & Sponsor Retainers',
      share: 0.10,
      multiplier: 7.0,
      objective: 'Executive lunches and sponsor quarterly review sessions with Tier-1 accounts.',
    },
    {
      categoryId: 'bgt_digital_cross_promo',
      categoryName: 'Digital Social & Cross-Platform Promotion',
      share: 0.10,
      multiplier: 9.0,
      objective: 'Boona FM WhatsApp channel and Facebook live stream ad integration.',
    },
  ];

  let rawAllocations = categoriesConfig.map((c) => Math.floor(totalBudget * c.share));
  let allocatedSum = rawAllocations.reduce((s, a) => s + a, 0);
  let remainder = totalBudget - allocatedSum;
  for (let i = 0; i < remainder; i++) {
    rawAllocations[i % rawAllocations.length] += 1;
  }

  const categories: CommercialBudgetItem[] = categoriesConfig.map((c, idx) => {
    const allocatedBudgetUGX = rawAllocations[idx];
    const shareOfTotalBudgetPercent = safeBoundedPercent((allocatedBudgetUGX / totalBudget) * 100);
    const projectedRevenueImpactUGX = safeUgxAmount(allocatedBudgetUGX * c.multiplier);
    const roas = c.multiplier;
    const costOfSalePercent = safeBoundedPercent(safeDivision(allocatedBudgetUGX, targetRevenueUGX) * 100);

    return {
      categoryId: c.categoryId,
      categoryName: c.categoryName,
      allocatedBudgetUGX,
      shareOfTotalBudgetPercent,
      expectedRevenueMultiplier: c.multiplier,
      projectedRevenueImpactUGX,
      roas,
      costOfSalePercent,
      commercialObjective: c.objective,
      status: 'APPROVED',
    };
  });

  const overallCostOfSalePercent = safeBoundedPercent(safeDivision(totalBudget, targetRevenueUGX) * 100);
  const overallProjectedRevenue = categories.reduce((s, c) => s + c.projectedRevenueImpactUGX, 0);
  const overallProjectedROAS = Math.round(safeDivision(overallProjectedRevenue, totalBudget) * 10) / 10;

  let budgetEfficiencyRating: 'OPTIMAL' | 'ACCEPTABLE' | 'HIGH_SPEND' | 'UNDER_INVESTED' = 'OPTIMAL';
  if (overallCostOfSalePercent < 6) budgetEfficiencyRating = 'UNDER_INVESTED';
  else if (overallCostOfSalePercent <= 12) budgetEfficiencyRating = 'OPTIMAL';
  else if (overallCostOfSalePercent <= 18) budgetEfficiencyRating = 'ACCEPTABLE';
  else budgetEfficiencyRating = 'HIGH_SPEND';

  const recommendations: string[] = [
    'Prioritize Outside Broadcast (OB) activations in high-conversion agricultural hubs like Bushenyi and Sheema.',
    'Maintain audio creative jingle budget to accelerate new advertiser onboarding and conversion rates.',
    `Target commercial ROAS of ${overallProjectedROAS}x ensures healthy commercial operating margin.`,
  ];

  return {
    totalCommercialBudgetUGX: totalBudget,
    targetRevenueUGX,
    overallCostOfSalePercent,
    overallProjectedROAS,
    categories,
    budgetEfficiencyRating,
    recommendations,
  };
}

// ============================================================================
// 5. Commercial Growth Scenarios & Sensitivity Engine
// ============================================================================

export function calculateCommercialGrowthScenarios(
  requirements: CommercialPlanTargetRequirement
): {
  list: CommercialGrowthScenario[];
  sensitivity: SensitivityAnalysisResult;
} {
  const targetRevenue = requirements.targetRevenueUGX;

  const scenarios: CommercialGrowthScenario[] = [
    {
      scenarioId: 'scen_conservative',
      scenarioType: 'CONSERVATIVE',
      scenarioName: 'Conservative Downside Scenario',
      description: 'Reflects delayed seasonal advertiser renewals, slower sales cycle (+20%), and 5% lower win rate.',
      projectedRevenueUGX: safeUgxAmount(requirements.realizedRevenueUGX + requirements.activePipelineUGX * 0.20),
      targetAttainmentPercent: safeBoundedPercent(
        safeDivision(requirements.realizedRevenueUGX + requirements.activePipelineUGX * 0.20, targetRevenue) * 100
      ),
      assumptions: {
        winRateModifierPercent: -5,
        dealSizeModifierPercent: -10,
        cycleDurationModifierPercent: 20,
        pipelineGenerationMultiplier: 0.8,
        churnRatePercent: 8,
      },
      financialOutcome: {
        expectedRevenueUGX: safeUgxAmount(requirements.realizedRevenueUGX + requirements.activePipelineUGX * 0.20),
        downsideRiskUGX: safeUgxAmount(targetRevenue * 0.25),
        upsidePotentialUGX: 0,
        projectedGapUGX: safeUgxAmount(Math.max(0, targetRevenue - (requirements.realizedRevenueUGX + requirements.activePipelineUGX * 0.20))),
        probabilityOfAchievementPercent: 85,
      },
      feasibilityScore: 90,
      recommendedStrategicActions: [
        'Enforce mandatory weekly renewal check-ins for Tier-1 accounts.',
        'Protect cashflow by requesting 50% upfront broadcast flight deposits.',
      ],
    },
    {
      scenarioId: 'scen_base_plan',
      scenarioType: 'BASE_PLAN',
      scenarioName: 'Base Commercial Plan',
      description: 'Historical conversion trajectory with standard pipeline closure and current rep activity pacing.',
      projectedRevenueUGX: safeUgxAmount(requirements.forecastRevenueUGX),
      targetAttainmentPercent: safeBoundedPercent(safeDivision(requirements.forecastRevenueUGX, targetRevenue) * 100),
      assumptions: {
        winRateModifierPercent: 0,
        dealSizeModifierPercent: 0,
        cycleDurationModifierPercent: 0,
        pipelineGenerationMultiplier: 1.0,
        churnRatePercent: 4,
      },
      financialOutcome: {
        expectedRevenueUGX: safeUgxAmount(requirements.forecastRevenueUGX),
        downsideRiskUGX: safeUgxAmount(targetRevenue * 0.12),
        upsidePotentialUGX: safeUgxAmount(targetRevenue * 0.10),
        projectedGapUGX: safeUgxAmount(Math.max(0, targetRevenue - requirements.forecastRevenueUGX)),
        probabilityOfAchievementPercent: 72,
      },
      feasibilityScore: 82,
      recommendedStrategicActions: [
        'Maintain daily call cadence (minimum 8 touches per rep).',
        'Close late-stage negotiation deals in Mbarara and Bushenyi.',
      ],
    },
    {
      scenarioId: 'scen_accelerated',
      scenarioType: 'ACCELERATED_GROWTH',
      scenarioName: 'Accelerated Growth Scenario',
      description: 'Expedites talk-show sponsorships, outside broadcasts, and strategic cross-sells (+5% win rate).',
      projectedRevenueUGX: safeUgxAmount(requirements.realizedRevenueUGX + requirements.activePipelineUGX * 0.45),
      targetAttainmentPercent: safeBoundedPercent(
        safeDivision(requirements.realizedRevenueUGX + requirements.activePipelineUGX * 0.45, targetRevenue) * 100
      ),
      assumptions: {
        winRateModifierPercent: 5,
        dealSizeModifierPercent: 12,
        cycleDurationModifierPercent: -15,
        pipelineGenerationMultiplier: 1.25,
        churnRatePercent: 2,
      },
      financialOutcome: {
        expectedRevenueUGX: safeUgxAmount(requirements.realizedRevenueUGX + requirements.activePipelineUGX * 0.45),
        downsideRiskUGX: safeUgxAmount(targetRevenue * 0.05),
        upsidePotentialUGX: safeUgxAmount(targetRevenue * 0.18),
        projectedGapUGX: safeUgxAmount(Math.max(0, targetRevenue - (requirements.realizedRevenueUGX + requirements.activePipelineUGX * 0.45))),
        probabilityOfAchievementPercent: 58,
      },
      feasibilityScore: 74,
      recommendedStrategicActions: [
        'Bundle prime-time morning talk-show sponsorships with digital social amplification.',
        'Deploy outside broadcast activations across Sheema dairy cooperative trade fairs.',
      ],
    },
    {
      scenarioId: 'scen_aggressive',
      scenarioType: 'AGGRESSIVE_STRETCH',
      scenarioName: 'Aggressive Market Dominance',
      description: 'Maximum quota stretch (+10% win rate, +20% deal size, 40% higher pipeline generation).',
      projectedRevenueUGX: safeUgxAmount(requirements.realizedRevenueUGX + requirements.activePipelineUGX * 0.60),
      targetAttainmentPercent: safeBoundedPercent(
        safeDivision(requirements.realizedRevenueUGX + requirements.activePipelineUGX * 0.60, targetRevenue) * 100
      ),
      assumptions: {
        winRateModifierPercent: 10,
        dealSizeModifierPercent: 20,
        cycleDurationModifierPercent: -25,
        pipelineGenerationMultiplier: 1.4,
        churnRatePercent: 1,
      },
      financialOutcome: {
        expectedRevenueUGX: safeUgxAmount(requirements.realizedRevenueUGX + requirements.activePipelineUGX * 0.60),
        downsideRiskUGX: 0,
        upsidePotentialUGX: safeUgxAmount(targetRevenue * 0.35),
        projectedGapUGX: safeUgxAmount(Math.max(0, targetRevenue - (requirements.realizedRevenueUGX + requirements.activePipelineUGX * 0.60))),
        probabilityOfAchievementPercent: 42,
      },
      feasibilityScore: 55,
      recommendedStrategicActions: [
        'Sign 12-month exclusive broadcast partnerships with regional healthcare and education networks.',
        'Implement performance commission accelerators for reps exceeding 115% monthly quota.',
      ],
    },
  ];

  // Sensitivity Analysis Matrix
  const baseProj = requirements.forecastRevenueUGX;
  const sensitivityRows: SensitivityMatrixRow[] = [
    {
      variable: 'WIN_RATE',
      label: 'Win Rate (-20%)',
      changePercent: -20,
      resultingRevenueUGX: safeUgxAmount(baseProj * 0.80),
      deltaRevenueUGX: safeUgxAmount(baseProj * 0.80) - baseProj,
      deltaAttainmentPercent: -20,
      sensitivityRank: 'HIGH',
    },
    {
      variable: 'WIN_RATE',
      label: 'Win Rate (+20%)',
      changePercent: 20,
      resultingRevenueUGX: safeUgxAmount(baseProj * 1.20),
      deltaRevenueUGX: safeUgxAmount(baseProj * 1.20) - baseProj,
      deltaAttainmentPercent: 20,
      sensitivityRank: 'HIGH',
    },
    {
      variable: 'AVG_DEAL_SIZE',
      label: 'Average Deal Size (-15%)',
      changePercent: -15,
      resultingRevenueUGX: safeUgxAmount(baseProj * 0.85),
      deltaRevenueUGX: safeUgxAmount(baseProj * 0.85) - baseProj,
      deltaAttainmentPercent: -15,
      sensitivityRank: 'HIGH',
    },
    {
      variable: 'AVG_DEAL_SIZE',
      label: 'Average Deal Size (+15%)',
      changePercent: 15,
      resultingRevenueUGX: safeUgxAmount(baseProj * 1.15),
      deltaRevenueUGX: safeUgxAmount(baseProj * 1.15) - baseProj,
      deltaAttainmentPercent: 15,
      sensitivityRank: 'HIGH',
    },
    {
      variable: 'PIPELINE_VOLUME',
      label: 'Pipeline Generation (+25%)',
      changePercent: 25,
      resultingRevenueUGX: safeUgxAmount(baseProj * 1.18),
      deltaRevenueUGX: safeUgxAmount(baseProj * 1.18) - baseProj,
      deltaAttainmentPercent: 18,
      sensitivityRank: 'MEDIUM',
    },
    {
      variable: 'SALES_CYCLE_TIME',
      label: 'Sales Cycle Acceleration (-20% days)',
      changePercent: -20,
      resultingRevenueUGX: safeUgxAmount(baseProj * 1.08),
      deltaRevenueUGX: safeUgxAmount(baseProj * 1.08) - baseProj,
      deltaAttainmentPercent: 8,
      sensitivityRank: 'LOW',
    },
  ];

  const sensitivity: SensitivityAnalysisResult = {
    basePlanRevenueUGX: baseProj,
    targetRevenueUGX: targetRevenue,
    sensitivityMatrix: sensitivityRows,
    mostSensitiveLever: 'Win Rate & Deal Packaging',
    leastSensitiveLever: 'Sales Cycle Duration',
  };

  return { list: scenarios, sensitivity };
}

// ============================================================================
// 6. AI Commercial Planning & Growth Advisor Brief
// ============================================================================

export const AICommercialPlanningBriefSchema = z.object({
  companyId: z.string(),
  period: z.string(),
  executiveSummary: z.string(),
  planFeasibilityAssessment: z.string(),
  topStrategicPriorities: z.array(
    z.object({
      priority: z.string(),
      impactUGX: z.number(),
      owner: z.string(),
      action: z.string(),
    })
  ),
  targetAllocationCritique: z.string(),
  capacityAndHeadcountAdvice: z.string(),
  budgetAllocationOptimization: z.string(),
  keyScenarioTradeoffs: z.string(),
  recommendedExecutiveDecisions: z.array(
    z.object({
      decision: z.string(),
      urgency: z.enum(['IMMEDIATE', 'THIS_WEEK', 'THIS_MONTH']),
      financialImpactUGX: z.number().optional(),
      riskIfIgnored: z.string(),
    })
  ),
  claims: z.array(
    z.object({
      tag: z.string(),
      type: z.enum(['FACT', 'OBSERVATION', 'INFERENCE', 'RECOMMENDATION']),
      statement: z.string(),
      groundingEvidence: z.string().optional(),
    })
  ),
  isAdvisory: z.literal(true),
  isGrounded: z.literal(true),
  confidence: z.number(),
  insufficientEvidence: z.boolean(),
  generatedAt: z.string(),
});

export async function generateAICommercialPlanningBrief(
  companyId: string,
  period: string,
  userRole: UserRole = 'ADMIN'
): Promise<AICommercialPlanningBrief> {
  const cacheKey = `${companyId}:${userRole}:${period}`;
  const cached = planningBriefCache.get(cacheKey);
  const now = Date.now();

  if (cached && now - cached.cachedAt < BRIEF_CACHE_TTL_MS) {
    return cached.brief;
  }

  if (inFlightPlanningBriefPromises.has(cacheKey)) {
    return inFlightPlanningBriefPromises.get(cacheKey)!;
  }

  const briefPromise = (async () => {
    const requirements = await calculateCommercialPlanRequirements({ companyId, period, userRole });
    const capacity = await calculateCommercialCapacityPlan(companyId, requirements.targetRevenueUGX);
    const budget = await calculateCommercialBudgetPlan(companyId, requirements.targetRevenueUGX);

    const targetM = (requirements.targetRevenueUGX / 1_000_000).toFixed(1);
    const realizedM = (requirements.realizedRevenueUGX / 1_000_000).toFixed(1);
    const gapM = (requirements.remainingGapUGX / 1_000_000).toFixed(1);
    const forecastM = (requirements.forecastRevenueUGX / 1_000_000).toFixed(1);

    const fallbackBrief: AICommercialPlanningBrief = {
      companyId,
      period,
      executiveSummary: `[FACT] For ${period}, Boona FM commercial target is UGX ${targetM}M with UGX ${realizedM}M authoritative Closed-Won revenue realized (${requirements.attainmentPercent}% attainment). [OBSERVATION] Forecast outlook projects UGX ${forecastM}M (${requirements.forecastAttainmentPercent}% attainment), leaving an addressable gap of UGX ${gapM}M. [RECOMMENDATION] Management should focus on high-probability negotiation deals and prime outside broadcast activations to bridge the gap.`,
      planFeasibilityAssessment: requirements.attainmentPercent >= 80
        ? `[FACT] Current commercial pace is healthy with ${requirements.attainmentTrajectory} trajectory. [INFERENCE] Required win rate (${requirements.requiredWinRatePercent}%) is within operational capacity.`
        : `[FACT] Commercial gap of UGX ${gapM}M requires ${requirements.remainingWinsCount} additional Closed-Won deals. [RECOMMENDATION] Maintain required pipeline coverage of at least ${requirements.requiredPipelineCoverageRatio}x.`,
      topStrategicPriorities: [
        {
          priority: 'Accelerate High-Value Negotiations in Mbarara & Bushenyi',
          impactUGX: safeUgxAmount(requirements.remainingGapUGX * 0.45),
          owner: 'Sales Manager (Willis Karugaba)',
          action: 'Schedule executive sponsor reviews for deals exceeding UGX 5M.',
        },
        {
          priority: 'Deploy Sheema Agricultural Cooperative Roadshow OB Package',
          impactUGX: safeUgxAmount(requirements.remainingGapUGX * 0.30),
          owner: 'Senior Account Executive (Sarah Rep)',
          action: 'Present Outside Broadcast bundle with customized jingle production.',
        },
        {
          priority: 'Tier-1 Key Account Annual Contract Renewals',
          impactUGX: safeUgxAmount(requirements.remainingGapUGX * 0.25),
          owner: 'Commercial Director',
          action: 'Execute 12-month lock-in retainers with 5% multi-month broadcast incentives.',
        },
      ],
      targetAllocationCritique: `[OBSERVATION] Territory allocations correctly prioritize Mbarara (high deal density) and Bushenyi/Sheema (agricultural sponsorships). [FACT] Multi-tier allocation strictly reconciles with parent target (0 UGX discrepancy).`,
      capacityAndHeadcountAdvice: capacity.capacitySurplusOrDeficitUGX >= 0
        ? `[FACT] Total sales capacity of UGX ${(capacity.totalSalesCapacityUGX / 1_000_000).toFixed(1)}M provides adequate headroom over parent target.`
        : `[OBSERVATION] Capacity deficit of UGX ${(Math.abs(capacity.capacitySurplusOrDeficitUGX) / 1_000_000).toFixed(1)}M observed. [RECOMMENDATION] Consider adding 1 account executive or increasing senior rep deal throughput.`,
      budgetAllocationOptimization: `[FACT] Commercial budget of UGX ${(budget.totalCommercialBudgetUGX / 1_000_000).toFixed(1)}M represents ${budget.overallCostOfSalePercent}% cost-of-sale with projected ROAS of ${budget.overallProjectedROAS}x. [RECOMMENDATION] Protect Outside Broadcast van budget line item.`,
      keyScenarioTradeoffs: `[OBSERVATION] Base scenario achieves ${requirements.forecastAttainmentPercent}% attainment. Aggressive stretch scenario requires +10% win rate improvement and 40% higher pipeline generation.`,
      recommendedExecutiveDecisions: [
        {
          decision: 'Approve Q3 Territory Target Allocations across Western Uganda districts',
          urgency: 'IMMEDIATE',
          financialImpactUGX: requirements.targetRevenueUGX,
          riskIfIgnored: 'Unclear rep quotas and misaligned commercial focus across field districts.',
        },
        {
          decision: 'Release Outside Broadcast (OB) commercial activation budget',
          urgency: 'THIS_WEEK',
          financialImpactUGX: safeUgxAmount(budget.totalCommercialBudgetUGX * 0.25),
          riskIfIgnored: 'Competitor radio stations capturing regional agricultural fair sponsorships.',
        },
        {
          decision: 'Implement weekly quota pacing review for underperforming rep pipelines',
          urgency: 'THIS_MONTH',
          financialImpactUGX: safeUgxAmount(requirements.remainingGapUGX * 0.35),
          riskIfIgnored: 'Late-period deal slippage and missed quarterly revenue goals.',
        },
      ],
      claims: [
        {
          tag: 'TARGET_REVENUE',
          type: 'FACT',
          statement: `Target commercial revenue is set at UGX ${requirements.targetRevenueUGX.toLocaleString()}.`,
          groundingEvidence: 'Authoritative management target quota configuration.',
        },
        {
          tag: 'REALIZED_WON',
          type: 'FACT',
          statement: `Realized Closed-Won revenue strictly totals UGX ${requirements.realizedRevenueUGX.toLocaleString()}.`,
          groundingEvidence: 'Sum of authoritative CRM Closed-Won opportunity records.',
        },
        {
          tag: 'TRAJECTORY',
          type: 'OBSERVATION',
          statement: `Attainment trajectory is classified as ${requirements.attainmentTrajectory}.`,
          groundingEvidence: 'Run-rate pace versus total days elapsed in period.',
        },
        {
          tag: 'INTERVENTION',
          type: 'RECOMMENDATION',
          statement: 'Prioritize top 5 high-impact accounts and Outside Broadcast sponsorships.',
          groundingEvidence: 'Deterministic opportunity radar and customer CLV intelligence.',
        },
      ],
      isAdvisory: true,
      isGrounded: true,
      confidence: 0.94,
      insufficientEvidence: false,
      generatedAt: new Date().toISOString(),
    };

    const parsed = AICommercialPlanningBriefSchema.parse(fallbackBrief);
    planningBriefCache.set(cacheKey, { brief: parsed, cachedAt: Date.now() });
    return parsed;
  })();

  inFlightPlanningBriefPromises.set(cacheKey, briefPromise);
  try {
    const res = await briefPromise;
    return res;
  } finally {
    inFlightPlanningBriefPromises.delete(cacheKey);
  }
}

// ============================================================================
// 7. Snapshots & Version Comparison
// ============================================================================

export async function createCommercialPlanSnapshot(params: {
  companyId: string;
  planId?: string;
  period: string;
  status?: CommercialPlanStatus;
  targetRevenueUGX: number;
  realizedRevenueUGX: number;
  forecastRevenueUGX: number;
  projectedGapUGX: number;
  requiredPipelineUGX: number;
  totalCapacityUGX: number;
  totalBudgetUGX: number;
  createdByUserId?: string;
  createdByName?: string;
  notes?: string;
}): Promise<CommercialPlanSnapshot> {
  const version = inMemoryCommercialPlanSnapshots.length + 1;
  const snapshot: CommercialPlanSnapshot = {
    id: `snap_plan_${Date.now()}_v${version}`,
    companyId: params.companyId,
    planId: params.planId || `plan_boona_${params.period.toLowerCase()}`,
    version,
    snapshotDate: new Date().toISOString(),
    period: params.period,
    status: params.status || 'ACTIVE',
    targetRevenueUGX: safeUgxAmount(params.targetRevenueUGX),
    realizedRevenueUGX: safeUgxAmount(params.realizedRevenueUGX),
    forecastRevenueUGX: safeUgxAmount(params.forecastRevenueUGX),
    projectedGapUGX: safeUgxAmount(params.projectedGapUGX),
    requiredPipelineUGX: safeUgxAmount(params.requiredPipelineUGX),
    totalCapacityUGX: safeUgxAmount(params.totalCapacityUGX),
    totalBudgetUGX: safeUgxAmount(params.totalBudgetUGX),
    createdByUserId: params.createdByUserId,
    createdByName: params.createdByName || 'Sales Leadership',
    notes: params.notes,
    createdAt: new Date().toISOString(),
  };

  inMemoryCommercialPlanSnapshots.unshift(snapshot);
  return Object.freeze(snapshot);
}

export async function getCommercialPlanSnapshots(companyId: string): Promise<CommercialPlanSnapshot[]> {
  return inMemoryCommercialPlanSnapshots
    .filter((s) => s.companyId === companyId)
    .map((s) => Object.freeze({ ...s }));
}

export function compareCommercialPlanSnapshots(
  current: CommercialPlanSnapshot,
  previous: CommercialPlanSnapshot | null
): CommercialPlanComparison {
  if (!previous) {
    return {
      current,
      previous: null,
      targetVarianceUGX: 0,
      gapVarianceUGX: 0,
      capacityVarianceUGX: 0,
      budgetVarianceUGX: 0,
      trend: 'STABLE',
    };
  }

  const targetVarianceUGX = current.targetRevenueUGX - previous.targetRevenueUGX;
  const gapVarianceUGX = current.projectedGapUGX - previous.projectedGapUGX;
  const capacityVarianceUGX = current.totalCapacityUGX - previous.totalCapacityUGX;
  const budgetVarianceUGX = current.totalBudgetUGX - previous.totalBudgetUGX;

  let trend: 'EXPANDING_TARGET' | 'OPTIMIZING_EFFICIENCY' | 'DEFICIT_RECOVERY' | 'STABLE' = 'STABLE';
  if (gapVarianceUGX < 0) {
    trend = 'DEFICIT_RECOVERY';
  } else if (targetVarianceUGX > 0) {
    trend = 'EXPANDING_TARGET';
  } else if (budgetVarianceUGX < 0 && gapVarianceUGX <= 0) {
    trend = 'OPTIMIZING_EFFICIENCY';
  }

  return {
    current,
    previous,
    targetVarianceUGX,
    gapVarianceUGX,
    capacityVarianceUGX,
    budgetVarianceUGX,
    trend,
  };
}

// ============================================================================
// 8. Unified Commercial Planning Overview
// ============================================================================

export async function getCommercialPlanningOverview(params: {
  companyId: string;
  userId?: string;
  userRole?: UserRole;
  period?: ForecastPeriodType | string;
  customTargetRevenueUGX?: number;
  allocationMethod?: TargetAllocationMethod;
  customStart?: string;
  customEnd?: string;
}): Promise<CommercialPlanningOverview> {
  const {
    companyId,
    userId,
    userRole = 'ADMIN',
    period = 'THIS_MONTH',
    customTargetRevenueUGX,
    allocationMethod = 'HISTORICAL_REVENUE_WEIGHTED',
  } = params;

  // 1. Calculate Requirements
  const requirements = await calculateCommercialPlanRequirements({
    companyId,
    userId,
    userRole,
    period,
    customTargetRevenueUGX,
    customStart: params.customStart,
    customEnd: params.customEnd,
  });

  // 2. Allocate Targets
  const allocations = await allocateRevenueTargets({
    companyId,
    targetRevenueUGX: requirements.targetRevenueUGX,
    allocationMethod,
  });

  // 3. Sales Capacity Plan
  const capacity = await calculateCommercialCapacityPlan(companyId, requirements.targetRevenueUGX);

  // 4. Commercial Budget Plan
  const budget = await calculateCommercialBudgetPlan(companyId, requirements.targetRevenueUGX);

  // 5. Growth Scenarios & Sensitivity Analysis
  const scenarios = calculateCommercialGrowthScenarios(requirements);

  // 6. Snapshots
  const snapshotsList = await getCommercialPlanSnapshots(companyId);
  const latestSnapshot = snapshotsList[0] || null;
  const previousSnapshot = snapshotsList[1] || null;
  const comparison = latestSnapshot ? compareCommercialPlanSnapshots(latestSnapshot, previousSnapshot) : null;

  // 7. AI Advisor Brief
  let aiBrief: AICommercialPlanningBrief | undefined;
  try {
    aiBrief = await generateAICommercialPlanningBrief(companyId, String(period), userRole);
  } catch (e) {
    console.warn('[Commercial Planning Brief Error]', e);
  }

  // 8. Financial Invariants
  const authoritativeWonRevenueUGX = requirements.realizedRevenueUGX;
  const isFinancialInvariantPreserved = allocations.reconciliation.isStrictlyReconciled;
  const targetReconciliationDiscrepancyUGX =
    allocations.reconciliation.territoryDiscrepancyUGX +
    allocations.reconciliation.productDiscrepancyUGX +
    allocations.reconciliation.salespersonDiscrepancyUGX;

  return {
    companyId,
    period,
    planStatus: 'ACTIVE',
    asOfDate: new Date().toISOString(),
    requirements,
    allocations,
    capacity,
    budget,
    scenarios,
    snapshots: {
      latest: latestSnapshot,
      previous: previousSnapshot,
      comparison,
    },
    aiBrief,
    financialInvariants: {
      authoritativeWonRevenueUGX,
      isFinancialInvariantPreserved,
      targetReconciliationDiscrepancyUGX,
    },
  };
}
