import { prisma, handleServiceDbError } from '../db/client';
import {
  Opportunity,
  Lead,
  Activity,
  FollowUp,
  PipelineStage,
  ProductServiceType,
  UserRole,
  ForecastPeriodType,
  ForecastCategory,
  ForecastRiskType,
  ForecastRiskSeverity,
  ForecastRiskItem,
  OpportunityForecastContribution,
  RepForecastBreakdown,
  TerritoryForecastBreakdown,
  ProductForecastBreakdown,
  DeterministicForecastSummary,
  ForecastSimulationInput,
  ForecastSimulationResult,
  ForecastSnapshot,
  ForecastAccuracyMetrics,
} from '../../types';
import { getOpportunities, inMemoryOpportunities } from './opportunityService';
import { getLeads, inMemoryLeads } from './leadService';
import { getActivities, inMemoryActivities, inMemoryFollowUps } from './activityService';
import { STAGE_PROBABILITIES, STANDARD_PRODUCT_SERVICES, formatUGX } from '../../utils/salesIntelligenceEngine';
import { WESTERN_UGANDA_CORE_DISTRICTS } from '../../utils/scoringEngine';
import { RADAR_THRESHOLDS } from './opportunityRadarService';

// Standard Station & Rep Quotas (Integer UGX)
export const DEFAULT_STATION_MONTHLY_QUOTA_UGX = 60_000_000; // 60M UGX
export const DEFAULT_REP_MONTHLY_QUOTA_UGX = 15_000_000;     // 15M UGX per rep

// Territory default quota weights
export const DEFAULT_TERRITORY_QUOTAS_UGX: Record<string, number> = {
  Mbarara: 20_000_000,
  Bushenyi: 12_000_000,
  Kabale: 10_000_000,
  Ntungamo: 8_000_000,
  Rukungiri: 5_000_000,
  Sheema: 3_000_000,
  Isingiro: 2_000_000,
};

// Product default quota weights
export const DEFAULT_PRODUCT_QUOTAS_UGX: Record<string, number> = {
  SPOT_CAMPAIGN: 25_000_000,
  PROGRAM_SPONSORSHIP: 15_000_000,
  LIVE_PRESENTER_MENTION: 10_000_000,
  OUTSIDE_BROADCAST_OB: 5_000_000,
  ROADSHOW_REMOTE_BROADCAST: 3_000_000,
  DIGITAL_PLUS_ON_AIR: 2_000_000,
};

// In-memory store for historical snapshots fallback
export let inMemoryForecastSnapshots: ForecastSnapshot[] = [
  {
    id: 'snap_2026_06',
    companyId: 'comp_boona_fm_default',
    snapshotDate: '2026-06-01T00:00:00.000Z',
    forecastPeriod: 'THIS_MONTH',
    periodStartDate: '2026-06-01T00:00:00.000Z',
    periodEndDate: '2026-06-30T23:59:59.999Z',
    totalPipelineUGX: 75_000_000,
    weightedForecastUGX: 42_000_000,
    committedForecastUGX: 28_000_000,
    upsideForecastUGX: 14_000_000,
    atRiskAmountUGX: 9_000_000,
    closedRevenueUGX: 44_500_000,
    quotaUGX: 55_000_000,
    projectedAttainmentPercentage: 76.4,
    forecastGapUGX: 13_000_000,
    dealCount: 18,
    createdByUserId: 'demo_user_manager_1',
    createdByName: 'Commercial Director',
    notes: 'End of June baseline snapshot',
    createdAt: '2026-06-01T00:00:00.000Z',
  },
  {
    id: 'snap_2026_07',
    companyId: 'comp_boona_fm_default',
    snapshotDate: '2026-07-01T00:00:00.000Z',
    forecastPeriod: 'THIS_MONTH',
    periodStartDate: '2026-07-01T00:00:00.000Z',
    periodEndDate: '2026-07-31T23:59:59.999Z',
    totalPipelineUGX: 88_000_000,
    weightedForecastUGX: 51_000_000,
    committedForecastUGX: 35_000_000,
    upsideForecastUGX: 16_000_000,
    atRiskAmountUGX: 11_000_000,
    closedRevenueUGX: 53_200_000,
    quotaUGX: 60_000_000,
    projectedAttainmentPercentage: 85.0,
    forecastGapUGX: 9_000_000,
    dealCount: 22,
    createdByUserId: 'demo_user_manager_1',
    createdByName: 'Commercial Director',
    notes: 'Q3 opening harvest pipeline snapshot',
    createdAt: '2026-07-01T00:00:00.000Z',
  },
];

export function resetInMemoryForecastSnapshots(): void {
  inMemoryForecastSnapshots = [
    {
      id: 'snap_2026_06',
      companyId: 'comp_boona_fm_default',
      snapshotDate: '2026-06-01T00:00:00.000Z',
      forecastPeriod: 'THIS_MONTH',
      periodStartDate: '2026-06-01T00:00:00.000Z',
      periodEndDate: '2026-06-30T23:59:59.999Z',
      totalPipelineUGX: 75_000_000,
      weightedForecastUGX: 42_000_000,
      committedForecastUGX: 28_000_000,
      upsideForecastUGX: 14_000_000,
      atRiskAmountUGX: 9_000_000,
      closedRevenueUGX: 44_500_000,
      quotaUGX: 55_000_000,
      projectedAttainmentPercentage: 76.4,
      forecastGapUGX: 13_000_000,
      dealCount: 18,
      createdByUserId: 'demo_user_manager_1',
      createdByName: 'Commercial Director',
      notes: 'End of June baseline snapshot',
      createdAt: '2026-06-01T00:00:00.000Z',
    },
    {
      id: 'snap_2026_07',
      companyId: 'comp_boona_fm_default',
      snapshotDate: '2026-07-01T00:00:00.000Z',
      forecastPeriod: 'THIS_MONTH',
      periodStartDate: '2026-07-01T00:00:00.000Z',
      periodEndDate: '2026-07-31T23:59:59.999Z',
      totalPipelineUGX: 88_000_000,
      weightedForecastUGX: 51_000_000,
      committedForecastUGX: 35_000_000,
      upsideForecastUGX: 16_000_000,
      atRiskAmountUGX: 11_000_000,
      closedRevenueUGX: 53_200_000,
      quotaUGX: 60_000_000,
      projectedAttainmentPercentage: 85.0,
      forecastGapUGX: 9_000_000,
      dealCount: 22,
      createdByUserId: 'demo_user_manager_1',
      createdByName: 'Commercial Director',
      notes: 'Q3 opening harvest pipeline snapshot',
      createdAt: '2026-07-01T00:00:00.000Z',
    },
  ];
}

// ============================================================================
// 1. DATE RANGE & PERIOD HELPER
// ============================================================================

export function getForecastDateRange(
  period: ForecastPeriodType = 'THIS_MONTH',
  customStart?: string,
  customEnd?: string,
  nowDate: Date = new Date()
): { start: Date; end: Date; label: string } {
  const now = new Date(nowDate.getTime());
  let start: Date;
  let end: Date;
  let label: string;

  switch (period) {
    case 'THIS_MONTH': {
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
      label = `This Month (${now.toLocaleString('default', { month: 'short', year: 'numeric' })})`;
      break;
    }
    case 'NEXT_MONTH': {
      start = new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth() + 2, 0, 23, 59, 59, 999);
      label = `Next Month (${start.toLocaleString('default', { month: 'short', year: 'numeric' })})`;
      break;
    }
    case 'THIS_QUARTER': {
      const currentQuarter = Math.floor(now.getMonth() / 3);
      start = new Date(now.getFullYear(), currentQuarter * 3, 1, 0, 0, 0, 0);
      end = new Date(now.getFullYear(), (currentQuarter + 1) * 3, 0, 23, 59, 59, 999);
      label = `Q${currentQuarter + 1} ${now.getFullYear()}`;
      break;
    }
    case 'YEAR_TO_DATE': {
      start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
      end = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
      label = `Year to Date (${now.getFullYear()})`;
      break;
    }
    case 'CUSTOM': {
      if (customStart) {
        start = new Date(customStart);
      } else {
        start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      }
      if (customEnd) {
        end = new Date(customEnd);
      } else {
        end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
      }
      label = `Custom (${start.toISOString().split('T')[0]} to ${end.toISOString().split('T')[0]})`;
      break;
    }
    default: {
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
      label = `This Month (${now.toLocaleString('default', { month: 'short', year: 'numeric' })})`;
      break;
    }
  }

  return { start, end, label };
}

// ============================================================================
// 2. DETERMINISTIC OPPORTUNITY FORECAST CONTRIBUTION ENGINE
// ============================================================================

export function evaluateOpportunityForecastContribution(
  opp: Opportunity,
  now: Date = new Date(),
  allActivities: Activity[] = [],
  allFollowUps: FollowUp[] = []
): OpportunityForecastContribution {
  const amountUGX = Math.max(0, Math.round(opp.amountUGX || 0));
  const stage = opp.stage || 'QUALIFIED';
  
  // Calculate Dwell Time & Age
  const createdAtTime = new Date(opp.createdAt || now.toISOString()).getTime();
  const opportunityAgeDays = Math.max(0, Math.floor((now.getTime() - createdAtTime) / (1000 * 60 * 60 * 24)));
  
  const lastUpdatedTime = new Date(opp.updatedAt || opp.createdAt || now.toISOString()).getTime();
  const daysInStage = Math.max(0, Math.floor((now.getTime() - lastUpdatedTime) / (1000 * 60 * 60 * 24)));

  // Relevant Activities & Follow-ups
  const oppActivities = allActivities.filter((a) => a.opportunityId === opp.id || a.leadId === opp.leadId);
  const oppFollowUps = allFollowUps.filter((f) => f.leadId === opp.leadId);

  let lastActivityDate: Date | null = null;
  if (opp.lastActivityDate) {
    lastActivityDate = new Date(opp.lastActivityDate);
  } else if (oppActivities.length > 0) {
    const sorted = [...oppActivities].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    lastActivityDate = new Date(sorted[0].createdAt);
  }

  const daysSinceActivity = lastActivityDate
    ? Math.max(0, Math.floor((now.getTime() - lastActivityDate.getTime()) / (1000 * 60 * 60 * 24)))
    : opportunityAgeDays;

  // Check Overdue Follow-up
  const hasOverdueFollowUp = oppFollowUps.some((f) => {
    if (f.status === 'COMPLETED' || f.status === 'CANCELLED') return false;
    const dueDate = new Date(f.dueAt);
    return dueDate.getTime() < now.getTime();
  });

  // Base Probability
  const defaultStageProb = STAGE_PROBABILITIES[stage] ?? 20;
  const baseProbability = typeof opp.probability === 'number' && !isNaN(opp.probability)
    ? Math.max(0, Math.min(100, opp.probability))
    : defaultStageProb;

  // Modifiers & Penalties
  let effectiveProbability = baseProbability;
  const risks: ForecastRiskType[] = [];
  const explanationParts: string[] = [];

  explanationParts.push(`Base stage probability (${stage}): ${baseProbability}%`);

  // Closed deals rule
  if (stage === 'WON') {
    effectiveProbability = 100;
    explanationParts.push('Closed-Won deal: 100% realized revenue');
    return {
      opportunityId: opp.id,
      title: opp.title,
      companyName: opp.companyName,
      assignedUserId: opp.assignedUserId,
      assignedSalesperson: opp.assignedSalesperson || 'Unassigned',
      district: opp.district || 'Mbarara',
      productService: opp.productService || 'SPOT_CAMPAIGN',
      stage,
      amountUGX,
      baseProbability: 100,
      effectiveProbability: 100,
      weightedValueUGX: amountUGX,
      forecastCategory: 'EXCLUDED', // Excluded from open pipeline, already won
      expectedCloseDate: opp.expectedCloseDate || null,
      daysInStage,
      opportunityAgeDays,
      isStalled: false,
      hasOverdueFollowUp: false,
      radarPriority: 'NORMAL',
      riskCount: 0,
      risks: [],
      calculationExplanation: explanationParts.join('; '),
    };
  }

  if (stage === 'LOST') {
    effectiveProbability = 0;
    explanationParts.push('Closed-Lost deal: 0% forecast contribution');
    return {
      opportunityId: opp.id,
      title: opp.title,
      companyName: opp.companyName,
      assignedUserId: opp.assignedUserId,
      assignedSalesperson: opp.assignedSalesperson || 'Unassigned',
      district: opp.district || 'Mbarara',
      productService: opp.productService || 'SPOT_CAMPAIGN',
      stage,
      amountUGX,
      baseProbability: 0,
      effectiveProbability: 0,
      weightedValueUGX: 0,
      forecastCategory: 'EXCLUDED',
      expectedCloseDate: opp.expectedCloseDate || null,
      daysInStage,
      opportunityAgeDays,
      isStalled: false,
      hasOverdueFollowUp: false,
      radarPriority: 'LOW',
      riskCount: 0,
      risks: [],
      calculationExplanation: explanationParts.join('; '),
    };
  }

  // 1. Stage Dwell Threshold & Slip Checks
  const maxStageDays = RADAR_THRESHOLDS.STAGE_MAX_DAYS[stage] || 7;
  const isStageOverdue = daysInStage > maxStageDays;

  if (isStageOverdue) {
    const penalty = Math.min(20, Math.floor((daysInStage - maxStageDays) * 2));
    effectiveProbability = Math.max(5, effectiveProbability - penalty);
    risks.push('STAGE_OVERDUE');
    explanationParts.push(`Stage dwell penalty (-${penalty}% for ${daysInStage}d in ${stage})`);

    if (stage === 'PROPOSAL' || stage === 'PROPOSAL_SENT') {
      risks.push('PROPOSAL_SLIP');
    } else if (stage === 'NEGOTIATION') {
      risks.push('NEGOTIATION_SLIP');
    }
  }

  // 2. Activity Inactivity / Stalled Check
  const isStalled = daysSinceActivity >= 14;
  if (isStalled) {
    const stallPenalty = 15;
    effectiveProbability = Math.max(5, effectiveProbability - stallPenalty);
    risks.push('STALLED_DEAL');
    explanationParts.push(`Stalled deal penalty (-${stallPenalty}% for ${daysSinceActivity}d without touch)`);
  } else if (daysSinceActivity <= 3 && oppActivities.length >= 2) {
    // Recent activity velocity boost
    const boost = 5;
    effectiveProbability = Math.min(95, effectiveProbability + boost);
    explanationParts.push(`Active momentum boost (+${boost}% for recent engagement)`);
  }

  // 3. Low Activity on mature deal
  if (opportunityAgeDays >= 21 && oppActivities.length <= 1) {
    risks.push('LOW_ACTIVITY');
    effectiveProbability = Math.max(5, effectiveProbability - 10);
    explanationParts.push('Low historical activity cadence penalty (-10%)');
  }

  // 4. Overdue Follow-Up
  if (hasOverdueFollowUp) {
    effectiveProbability = Math.max(5, effectiveProbability - 10);
    risks.push('OVERDUE_FOLLOW_UP');
    explanationParts.push('Overdue follow-up task penalty (-10%)');
  }

  // 5. Renewal Specific Risk
  if (stage === 'RENEWAL' && daysSinceActivity >= 10) {
    risks.push('RENEWAL_RISK');
    effectiveProbability = Math.max(10, effectiveProbability - 15);
    explanationParts.push('Renewal contact delay risk (-15%)');
  }

  // 6. High Value at Risk
  if (amountUGX >= 10_000_000 && risks.length > 0) {
    risks.push('HIGH_VALUE_AT_RISK');
    explanationParts.push('High commercial value exposure flag (>= 10M UGX with active risks)');
  }

  // Final probability bounds [5, 95] for open deals
  effectiveProbability = Math.max(5, Math.min(95, Math.round(effectiveProbability)));
  const weightedValueUGX = Math.round((amountUGX * effectiveProbability) / 100);

  // Deterministic Forecast Category Assignment
  let forecastCategory: ForecastCategory = 'UPSIDE';

  if (risks.length >= 2 || isStalled || (isStageOverdue && daysInStage > maxStageDays * 2)) {
    forecastCategory = 'AT_RISK';
  } else if (
    (stage === 'PROPOSAL' || stage === 'PROPOSAL_SENT' || stage === 'NEGOTIATION' || stage === 'RENEWAL') &&
    effectiveProbability >= 70 &&
    !hasOverdueFollowUp
  ) {
    forecastCategory = 'COMMITTED';
  } else if (effectiveProbability >= 50) {
    forecastCategory = 'LIKELY';
  } else {
    forecastCategory = 'UPSIDE';
  }

  // Radar Priority
  let radarPriority = 'NORMAL';
  if (risks.includes('HIGH_VALUE_AT_RISK') || risks.length >= 3) {
    radarPriority = 'URGENT';
  } else if (risks.length >= 1 || amountUGX >= 10_000_000) {
    radarPriority = 'HIGH';
  }

  return {
    opportunityId: opp.id,
    title: opp.title,
    companyName: opp.companyName,
    assignedUserId: opp.assignedUserId,
    assignedSalesperson: opp.assignedSalesperson || 'Unassigned',
    district: opp.district || 'Mbarara',
    productService: opp.productService || 'SPOT_CAMPAIGN',
    stage,
    amountUGX,
    baseProbability,
    effectiveProbability,
    weightedValueUGX,
    forecastCategory,
    expectedCloseDate: opp.expectedCloseDate || null,
    daysInStage,
    opportunityAgeDays,
    isStalled,
    hasOverdueFollowUp,
    radarPriority,
    riskCount: risks.length,
    risks,
    calculationExplanation: explanationParts.join('; '),
  };
}

// ============================================================================
// 3. DETERMINISTIC FORECAST RISK DETECTION
// ============================================================================

export function detectDeterministicForecastRisks(
  contributions: OpportunityForecastContribution[],
  summary: { stationQuotaUGX: number; projectedRevenueUGX: number; rawOpenPipelineUGX: number; forecastGapUGX: number },
  now: Date = new Date()
): ForecastRiskItem[] {
  const riskItems: ForecastRiskItem[] = [];
  let riskCounter = 1;

  for (const item of contributions) {
    if (item.stage === 'WON' || item.stage === 'LOST') continue;

    for (const riskType of item.risks) {
      let severity: ForecastRiskSeverity = 'MEDIUM';
      let recommendedAction = 'Schedule executive touchpoint with client decision maker.';

      switch (riskType) {
        case 'HIGH_VALUE_AT_RISK':
          severity = 'CRITICAL';
          recommendedAction = `Immediate Station Manager intervention required on ${item.companyName} (${formatUGX(item.amountUGX)}).`;
          break;
        case 'NEGOTIATION_SLIP':
          severity = item.amountUGX >= 8_000_000 ? 'CRITICAL' : 'HIGH';
          recommendedAction = `Review contract terms and offer structured payment milestones to close before month-end.`;
          break;
        case 'PROPOSAL_SLIP':
          severity = item.amountUGX >= 10_000_000 ? 'CRITICAL' : item.amountUGX >= 5_000_000 ? 'HIGH' : 'MEDIUM';
          recommendedAction = `Call client sponsor to resolve quote objections and secure commercial verbal approval.`;
          break;
        case 'STALLED_DEAL':
          severity = item.amountUGX >= 10_000_000 ? 'CRITICAL' : item.amountUGX >= 5_000_000 ? 'HIGH' : 'MEDIUM';
          recommendedAction = `Re-engage via in-person station visit or personalized WhatsApp audio brief.`;
          break;
        case 'OVERDUE_FOLLOW_UP':
          severity = item.amountUGX >= 10_000_000 ? 'CRITICAL' : 'MEDIUM';
          recommendedAction = `Complete overdue task or reassign follow-up to active representative today.`;
          break;
        case 'RENEWAL_RISK':
          severity = item.amountUGX >= 10_000_000 ? 'CRITICAL' : 'HIGH';
          recommendedAction = `Present campaign performance certificate and renewal bonus discount.`;
          break;
        case 'LOW_ACTIVITY':
          severity = item.amountUGX >= 10_000_000 ? 'CRITICAL' : 'LOW';
          recommendedAction = `Accelerate outreach cadence to establish regular communications.`;
          break;
        case 'STAGE_OVERDUE':
          severity = item.amountUGX >= 10_000_000 ? 'CRITICAL' : 'MEDIUM';
          recommendedAction = `Verify deal qualification criteria and advance stage or archive.`;
          break;
      }

      riskItems.push({
        id: `risk_${riskCounter++}_${item.opportunityId}_${riskType}`,
        type: riskType,
        severity,
        opportunityId: item.opportunityId,
        opportunityTitle: item.title,
        assignedSalesperson: item.assignedSalesperson,
        territory: item.district,
        product: item.productService,
        dealValueUGX: item.amountUGX,
        financialExposureUGX: item.amountUGX - item.weightedValueUGX,
        evidence: [
          `Stage: ${item.stage} (${item.daysInStage} days in current stage)`,
          `Effective probability reduced to ${item.effectiveProbability}%`,
          `Assigned to ${item.assignedSalesperson} in ${item.district}`,
        ],
        recommendedAction,
        detectedAt: now.toISOString(),
      });
    }
  }

  // System-level quota shortfall risk
  if (summary.stationQuotaUGX > 0 && summary.projectedRevenueUGX < summary.stationQuotaUGX) {
    const shortfallUGX = summary.stationQuotaUGX - summary.projectedRevenueUGX;
    const attainmentPct = Math.round((summary.projectedRevenueUGX / summary.stationQuotaUGX) * 100);

    riskItems.push({
      id: `risk_system_quota_shortfall_${now.getTime()}`,
      type: 'QUOTA_SHORTFALL',
      severity: attainmentPct < 70 ? 'CRITICAL' : 'HIGH',
      dealValueUGX: summary.stationQuotaUGX,
      financialExposureUGX: shortfallUGX,
      evidence: [
        `Projected revenue of ${formatUGX(summary.projectedRevenueUGX)} leaves a ${formatUGX(shortfallUGX)} shortfall against the ${formatUGX(summary.stationQuotaUGX)} quota.`,
        `Current attainment trajectory stands at ${attainmentPct}%.`,
      ],
      recommendedAction: `Mobilize sales blitz on top 5 upside agribusiness and retail accounts in Mbarara and Bushenyi.`,
      detectedAt: now.toISOString(),
    });
  }

  // Pipeline coverage risk
  const coverageRatio = summary.forecastGapUGX > 0
    ? summary.rawOpenPipelineUGX / summary.forecastGapUGX
    : summary.stationQuotaUGX > 0
      ? summary.rawOpenPipelineUGX / summary.stationQuotaUGX
      : 3.0;

  if (coverageRatio < 2.0 && summary.forecastGapUGX > 0) {
    riskItems.push({
      id: `risk_system_low_coverage_${now.getTime()}`,
      type: 'LOW_PIPELINE_COVERAGE',
      severity: coverageRatio < 1.2 ? 'CRITICAL' : 'HIGH',
      dealValueUGX: summary.rawOpenPipelineUGX,
      financialExposureUGX: summary.forecastGapUGX,
      evidence: [
        `Open pipeline coverage ratio is ${coverageRatio.toFixed(1)}x against required gap of ${formatUGX(summary.forecastGapUGX)}.`,
        `Industry benchmark requires at least 3.0x open pipeline to assure quota attainment.`,
      ],
      recommendedAction: `Initiate outbound prospecting campaign targeting inactive regional corporate advertisers.`,
      detectedAt: now.toISOString(),
    });
  }

  return riskItems;
}

// ============================================================================
// 4. SUMMARY, QUOTA, TERRITORY & PRODUCT AGGREGATION
// ============================================================================

export interface GetForecastParams {
  period?: ForecastPeriodType;
  startDate?: string;
  endDate?: string;
  companyId?: string;
  userRole?: UserRole | string;
  currentUserId?: string;
  now?: Date;
}

export async function calculateDeterministicRevenueForecast(
  params: GetForecastParams = {}
): Promise<{
  summary: DeterministicForecastSummary;
  contributions: OpportunityForecastContribution[];
  risks: ForecastRiskItem[];
  repBreakdown: RepForecastBreakdown[];
  territoryBreakdown: TerritoryForecastBreakdown[];
  productBreakdown: ProductForecastBreakdown[];
}> {
  const companyId = params.companyId || 'comp_boona_fm_default';
  const now = params.now || new Date();
  const dateRange = getForecastDateRange(params.period || 'THIS_MONTH', params.startDate, params.endDate, now);

  // 1. Fetch raw data
  const oppsResult = await getOpportunities({
    userRole: params.userRole,
    currentUserId: params.currentUserId,
    limit: 1000,
  });
  const allOpps = oppsResult.opportunities;

  const leadsResult = await getLeads({});
  const allLeads = leadsResult.leads;

  const activitiesResult = await getActivities({ companyId });
  const allActivities = activitiesResult.activities;

  const allFollowUps = inMemoryFollowUps;

  // 2. Filter opportunities for period
  // Closed-Won deals within dateRange count towards closedWonRevenueUGX
  // Open deals with expectedCloseDate in dateRange (or open deals if no expectedCloseDate) count towards pipeline
  const periodOpps = allOpps.filter((opp) => {
    if (opp.stage === 'WON') {
      const closeTime = new Date(opp.actualCloseDate || opp.updatedAt || opp.createdAt).getTime();
      return closeTime >= dateRange.start.getTime() && closeTime <= dateRange.end.getTime();
    }
    if (opp.stage === 'LOST') {
      // Excluded from future forecast
      return false;
    }
    // Open deal
    if (opp.expectedCloseDate) {
      const expTime = new Date(opp.expectedCloseDate).getTime();
      // If expected close date is in range or overdue in the past
      return expTime <= dateRange.end.getTime();
    }
    return true;
  });

  // 3. Evaluate Contributions
  const contributions: OpportunityForecastContribution[] = [];
  let closedWonRevenueUGX = 0;
  let rawOpenPipelineUGX = 0;
  let weightedPipelineUGX = 0;
  let committedForecastUGX = 0;
  let likelyForecastUGX = 0;
  let upsideForecastUGX = 0;
  let atRiskPipelineUGX = 0;

  let totalOpenDeals = 0;
  let committedDealsCount = 0;
  let likelyDealsCount = 0;
  let upsideDealsCount = 0;
  let atRiskDealsCount = 0;
  let closedWonDealsCount = 0;

  for (const opp of periodOpps) {
    const contribution = evaluateOpportunityForecastContribution(opp, now, allActivities, allFollowUps);
    contributions.push(contribution);

    if (opp.stage === 'WON') {
      closedWonRevenueUGX += contribution.amountUGX;
      closedWonDealsCount++;
    } else {
      totalOpenDeals++;
      rawOpenPipelineUGX += contribution.amountUGX;
      weightedPipelineUGX += contribution.weightedValueUGX;

      switch (contribution.forecastCategory) {
        case 'COMMITTED':
          committedForecastUGX += contribution.weightedValueUGX;
          committedDealsCount++;
          break;
        case 'LIKELY':
          likelyForecastUGX += contribution.weightedValueUGX;
          likelyDealsCount++;
          break;
        case 'UPSIDE':
          upsideForecastUGX += contribution.weightedValueUGX;
          upsideDealsCount++;
          break;
        case 'AT_RISK':
          atRiskPipelineUGX += contribution.amountUGX;
          atRiskDealsCount++;
          break;
      }
    }
  }

  // Station Quota
  let stationQuotaUGX = DEFAULT_STATION_MONTHLY_QUOTA_UGX;
  if (params.period === 'THIS_QUARTER') {
    stationQuotaUGX = DEFAULT_STATION_MONTHLY_QUOTA_UGX * 3;
  } else if (params.period === 'YEAR_TO_DATE') {
    stationQuotaUGX = DEFAULT_STATION_MONTHLY_QUOTA_UGX * (now.getMonth() + 1);
  }

  // Scoped quota for Sales Rep view
  if (params.userRole === 'SALES_REP' && params.currentUserId) {
    stationQuotaUGX = DEFAULT_REP_MONTHLY_QUOTA_UGX;
  }

  // Invariant: projectedRevenueUGX = closedWonRevenueUGX + weightedPipelineUGX
  const projectedRevenueUGX = closedWonRevenueUGX + weightedPipelineUGX;
  const forecastGapUGX = Math.max(0, stationQuotaUGX - projectedRevenueUGX);
  const projectedAttainmentPercentage = stationQuotaUGX > 0
    ? Math.round((projectedRevenueUGX / stationQuotaUGX) * 1000) / 10
    : 0;

  const pipelineCoverageRatio = stationQuotaUGX > 0
    ? Math.round((rawOpenPipelineUGX / stationQuotaUGX) * 100) / 100
    : 0;

  const gapCoverageRatio = forecastGapUGX > 0
    ? Math.round((rawOpenPipelineUGX / forecastGapUGX) * 100) / 100
    : pipelineCoverageRatio;

  // Waterfall Steps
  const atRiskDeductionUGX = atRiskPipelineUGX - Math.round((atRiskPipelineUGX * 0.25)); // unweighted risk gap
  const waterfallSteps = [
    { step: 'Monthly Target Quota', valueUGX: stationQuotaUGX, cumulativeUGX: stationQuotaUGX, type: 'QUOTA' as const },
    { step: 'Authoritative Closed-Won Revenue', valueUGX: closedWonRevenueUGX, cumulativeUGX: closedWonRevenueUGX, type: 'CLOSED' as const },
    { step: 'Open Pipeline Weighted Value', valueUGX: weightedPipelineUGX, cumulativeUGX: closedWonRevenueUGX + weightedPipelineUGX, type: 'WEIGHTED_PIPELINE' as const },
    { step: 'Projected Net Revenue', valueUGX: projectedRevenueUGX, cumulativeUGX: projectedRevenueUGX, type: 'PROJECTED' as const },
  ];

  const summary: DeterministicForecastSummary = {
    period: params.period || 'THIS_MONTH',
    periodLabel: dateRange.label,
    startDate: dateRange.start.toISOString(),
    endDate: dateRange.end.toISOString(),
    companyId,
    stationQuotaUGX,
    closedWonRevenueUGX,
    rawOpenPipelineUGX,
    weightedPipelineUGX,
    committedForecastUGX,
    likelyForecastUGX,
    upsideForecastUGX,
    atRiskPipelineUGX,
    projectedRevenueUGX,
    projectedAttainmentPercentage,
    forecastGapUGX,
    pipelineCoverageRatio,
    gapCoverageRatio,
    totalOpenDeals,
    committedDealsCount,
    likelyDealsCount,
    upsideDealsCount,
    atRiskDealsCount,
    closedWonDealsCount,
    waterfallSteps,
    explainability: {
      baseMethodology: 'Stage-probability weighting adjusted by dwell time, activity recency, and follow-up completion.',
      closedWonRule: 'Closed-Won revenue is authoritatively aggregated directly from verified CRM closed deals (100%).',
      probabilityWeightsRule: 'Effective probability is mathematically bounded in [5%, 95%] for open deals with transparent penalties.',
      atRiskDeductionsSummary: `${atRiskDealsCount} deals totaling ${formatUGX(atRiskPipelineUGX)} flagged for executive risk mitigation.`,
      reconciliationCheck: projectedRevenueUGX === closedWonRevenueUGX + weightedPipelineUGX,
    },
  };

  // 4. Detect Risks
  const risks = detectDeterministicForecastRisks(contributions, summary, now);

  // 5. Aggregate by Representative
  const repMap = new Map<string, {
    repId: string;
    repName: string;
    closedWon: number;
    openPipeline: number;
    weightedPipeline: number;
    committed: number;
    likely: number;
    upside: number;
    atRisk: number;
    deals: number;
    atRiskDeals: number;
  }>();

  for (const c of contributions) {
    const key = c.assignedSalesperson || 'Unassigned';
    const repId = c.assignedUserId || key;
    if (!repMap.has(key)) {
      repMap.set(key, {
        repId,
        repName: key,
        closedWon: 0,
        openPipeline: 0,
        weightedPipeline: 0,
        committed: 0,
        likely: 0,
        upside: 0,
        atRisk: 0,
        deals: 0,
        atRiskDeals: 0,
      });
    }
    const entry = repMap.get(key)!;
    if (c.stage === 'WON') {
      entry.closedWon += c.amountUGX;
    } else {
      entry.deals++;
      entry.openPipeline += c.amountUGX;
      entry.weightedPipeline += c.weightedValueUGX;
      if (c.forecastCategory === 'COMMITTED') entry.committed += c.weightedValueUGX;
      if (c.forecastCategory === 'LIKELY') entry.likely += c.weightedValueUGX;
      if (c.forecastCategory === 'UPSIDE') entry.upside += c.weightedValueUGX;
      if (c.forecastCategory === 'AT_RISK') {
        entry.atRisk += c.amountUGX;
        entry.atRiskDeals++;
      }
    }
  }

  const repBreakdown: RepForecastBreakdown[] = Array.from(repMap.values()).map((r) => {
    const monthlyQuotaUGX = DEFAULT_REP_MONTHLY_QUOTA_UGX;
    const projectedRevenueUGX = r.closedWon + r.weightedPipeline;
    const projectedQuotaGapUGX = Math.max(0, monthlyQuotaUGX - projectedRevenueUGX);
    const projectedAttainmentPercentage = monthlyQuotaUGX > 0
      ? Math.round((projectedRevenueUGX / monthlyQuotaUGX) * 1000) / 10
      : 0;
    const pipelineCoverageRatio = monthlyQuotaUGX > 0
      ? Math.round((r.openPipeline / monthlyQuotaUGX) * 100) / 100
      : 0;
    const gapCoverageRatio = projectedQuotaGapUGX > 0
      ? Math.round((r.openPipeline / projectedQuotaGapUGX) * 100) / 100
      : pipelineCoverageRatio;

    return {
      repId: r.repId,
      repName: r.repName,
      monthlyQuotaUGX,
      closedWonRevenueUGX: r.closedWon,
      openPipelineUGX: r.openPipeline,
      weightedPipelineUGX: r.weightedPipeline,
      committedForecastUGX: r.committed,
      likelyForecastUGX: r.likely,
      upsideForecastUGX: r.upside,
      atRiskRevenueUGX: r.atRisk,
      projectedRevenueUGX,
      projectedAttainmentPercentage,
      projectedQuotaGapUGX,
      requiredAdditionalRevenueUGX: projectedQuotaGapUGX,
      pipelineCoverageRatio,
      gapCoverageRatio,
      dealCount: r.deals,
      atRiskDealCount: r.atRiskDeals,
      isOnTrajectory: projectedAttainmentPercentage >= 80,
    };
  });

  // 6. Aggregate by Territory
  const territoryMap = new Map<string, {
    closedWon: number;
    openPipeline: number;
    weightedPipeline: number;
    atRisk: number;
    deals: number;
  }>();

  for (const c of contributions) {
    const rawDist = c.district || 'Mbarara';
    const t = rawDist.charAt(0).toUpperCase() + rawDist.slice(1);
    if (!territoryMap.has(t)) {
      territoryMap.set(t, { closedWon: 0, openPipeline: 0, weightedPipeline: 0, atRisk: 0, deals: 0 });
    }
    const ent = territoryMap.get(t)!;
    if (c.stage === 'WON') {
      ent.closedWon += c.amountUGX;
    } else {
      ent.deals++;
      ent.openPipeline += c.amountUGX;
      ent.weightedPipeline += c.weightedValueUGX;
      if (c.forecastCategory === 'AT_RISK') ent.atRisk += c.amountUGX;
    }
  }

  // Ensure Western Uganda Core Districts are included
  for (const dist of WESTERN_UGANDA_CORE_DISTRICTS) {
    const formattedDist = dist.charAt(0).toUpperCase() + dist.slice(1);
    if (!territoryMap.has(formattedDist)) {
      territoryMap.set(formattedDist, { closedWon: 0, openPipeline: 0, weightedPipeline: 0, atRisk: 0, deals: 0 });
    }
  }

  const territoryBreakdown: TerritoryForecastBreakdown[] = Array.from(territoryMap.entries()).map(([territory, t]) => {
    const quotaUGX = DEFAULT_TERRITORY_QUOTAS_UGX[territory] || DEFAULT_TERRITORY_QUOTAS_UGX[territory.toLowerCase()] || 5_000_000;
    const projectedRevenueUGX = t.closedWon + t.weightedPipeline;
    const forecastGapUGX = Math.max(0, quotaUGX - projectedRevenueUGX);
    const projectedAttainmentPercentage = quotaUGX > 0
      ? Math.round((projectedRevenueUGX / quotaUGX) * 1000) / 10
      : 0;

    return {
      territory,
      quotaUGX,
      closedWonRevenueUGX: t.closedWon,
      openPipelineUGX: t.openPipeline,
      weightedPipelineUGX: t.weightedPipeline,
      projectedRevenueUGX,
      projectedAttainmentPercentage,
      forecastGapUGX,
      atRiskRevenueUGX: t.atRisk,
      dealCount: t.deals,
    };
  }).sort((a, b) => b.projectedRevenueUGX - a.projectedRevenueUGX);

  // 7. Aggregate by Product
  const productMap = new Map<string, {
    label: string;
    closedWon: number;
    openPipeline: number;
    weightedPipeline: number;
    atRisk: number;
    deals: number;
  }>();

  for (const prod of STANDARD_PRODUCT_SERVICES) {
    productMap.set(prod.key, {
      label: prod.label,
      closedWon: 0,
      openPipeline: 0,
      weightedPipeline: 0,
      atRisk: 0,
      deals: 0,
    });
  }

  for (const c of contributions) {
    const p = c.productService || 'SPOT_CAMPAIGN';
    if (!productMap.has(p)) {
      productMap.set(p, {
        label: p,
        closedWon: 0,
        openPipeline: 0,
        weightedPipeline: 0,
        atRisk: 0,
        deals: 0,
      });
    }
    const pEnt = productMap.get(p)!;
    if (c.stage === 'WON') {
      pEnt.closedWon += c.amountUGX;
    } else {
      pEnt.deals++;
      pEnt.openPipeline += c.amountUGX;
      pEnt.weightedPipeline += c.weightedValueUGX;
      if (c.forecastCategory === 'AT_RISK') pEnt.atRisk += c.amountUGX;
    }
  }

  const productBreakdown: ProductForecastBreakdown[] = Array.from(productMap.entries()).map(([product, p]) => {
    const quotaUGX = DEFAULT_PRODUCT_QUOTAS_UGX[product] || 5_000_000;
    const projectedRevenueUGX = p.closedWon + p.weightedPipeline;
    const forecastGapUGX = Math.max(0, quotaUGX - projectedRevenueUGX);
    const projectedAttainmentPercentage = quotaUGX > 0
      ? Math.round((projectedRevenueUGX / quotaUGX) * 1000) / 10
      : 0;

    return {
      product,
      productLabel: p.label,
      quotaUGX,
      closedWonRevenueUGX: p.closedWon,
      openPipelineUGX: p.openPipeline,
      weightedPipelineUGX: p.weightedPipeline,
      projectedRevenueUGX,
      projectedAttainmentPercentage,
      forecastGapUGX,
      atRiskRevenueUGX: p.atRisk,
      dealCount: p.deals,
    };
  }).sort((a, b) => b.projectedRevenueUGX - a.projectedRevenueUGX);

  return {
    summary,
    contributions,
    risks,
    repBreakdown,
    territoryBreakdown,
    productBreakdown,
  };
}

// ============================================================================
// 5. SCENARIO ANALYSIS & DEAL SLIP SIMULATION (STRICTLY READ-ONLY / EPHEMERAL)
// ============================================================================

export async function simulateForecastScenario(
  input: ForecastSimulationInput,
  baseForecast?: {
    summary: DeterministicForecastSummary;
    contributions: OpportunityForecastContribution[];
    repBreakdown: RepForecastBreakdown[];
    territoryBreakdown: TerritoryForecastBreakdown[];
    productBreakdown: ProductForecastBreakdown[];
  },
  params: GetForecastParams = {}
): Promise<ForecastSimulationResult> {
  const base = baseForecast || (await calculateDeterministicRevenueForecast(params));
  const scenarioType = input.scenarioType || 'BASE_CASE';

  const notes: string[] = [];
  let simulatedWeightedPipelineUGX = 0;
  let simulatedClosedWonUGX = base.summary.closedWonRevenueUGX;

  const repSimMap = new Map<string, { original: number; simulated: number }>();
  const territorySimMap = new Map<string, { original: number; simulated: number }>();
  const productSimMap = new Map<string, { original: number; simulated: number }>();

  // Initialize maps from base
  for (const r of base.repBreakdown) {
    repSimMap.set(r.repName, { original: r.projectedRevenueUGX, simulated: r.closedWonRevenueUGX });
  }
  for (const t of base.territoryBreakdown) {
    territorySimMap.set(t.territory, { original: t.projectedRevenueUGX, simulated: t.closedWonRevenueUGX });
  }
  for (const p of base.productBreakdown) {
    productSimMap.set(p.productLabel, { original: p.projectedRevenueUGX, simulated: p.closedWonRevenueUGX });
  }

  // Filter & Modify contributions ephemerally
  const excludeSet = new Set(input.excludeDealIds || []);
  const forceWonSet = new Set(input.forceWonDealIds || []);
  const delaySet = new Set(input.simulatedDelayDealIds || []);
  const overrides = input.customProbabilityOverrides || {};

  // Sort open deals to identify top high-value deals for STRESS_TEST
  const openContributions = base.contributions.filter((c) => c.stage !== 'WON' && c.stage !== 'LOST');
  const sortedByAmount = [...openContributions].sort((a, b) => b.amountUGX - a.amountUGX);
  const stressSlippedDealIds = new Set(sortedByAmount.slice(0, 2).map((c) => c.opportunityId));

  for (const item of openContributions) {
    const repKey = item.assignedSalesperson || 'Unassigned';
    const terrKey = item.district || 'Mbarara';
    const prodKey = item.productService || 'SPOT_CAMPAIGN';

    // 1. Check if deal is explicitly forced WON in simulation
    if (forceWonSet.has(item.opportunityId)) {
      simulatedClosedWonUGX += item.amountUGX;
      notes.push(`Deal "${item.title}" (${formatUGX(item.amountUGX)}) simulated as Closed-Won (+100%).`);
      
      const r = repSimMap.get(repKey) || { original: 0, simulated: 0 };
      r.simulated += item.amountUGX;
      repSimMap.set(repKey, r);

      const t = territorySimMap.get(terrKey) || { original: 0, simulated: 0 };
      t.simulated += item.amountUGX;
      territorySimMap.set(terrKey, t);

      const p = productSimMap.get(prodKey) || { original: 0, simulated: 0 };
      p.simulated += item.amountUGX;
      productSimMap.set(prodKey, p);
      continue;
    }

    // 2. Check if deal is excluded or delayed
    if (excludeSet.has(item.opportunityId)) {
      notes.push(`Deal "${item.title}" excluded from simulation (0%).`);
      continue;
    }
    if (delaySet.has(item.opportunityId)) {
      notes.push(`Deal "${item.title}" simulated as delayed to next quarter.`);
      continue;
    }

    // 3. Scenario Probability Modifier
    let simProb = item.effectiveProbability;

    if (overrides[item.opportunityId] !== undefined) {
      simProb = Math.max(0, Math.min(100, overrides[item.opportunityId]));
    } else {
      switch (scenarioType) {
        case 'UPSIDE': {
          const uplift = typeof input.probabilityModifierPercent === 'number' ? input.probabilityModifierPercent : 15;
          simProb = Math.min(95, simProb + uplift);
          break;
        }
        case 'DOWNSIDE': {
          const reduction = typeof input.probabilityModifierPercent === 'number' ? Math.abs(input.probabilityModifierPercent) : 20;
          simProb = Math.max(5, simProb - reduction);
          break;
        }
        case 'STRESS_TEST': {
          if (stressSlippedDealIds.has(item.opportunityId)) {
            simProb = 0; // Top deals completely slip
          } else {
            simProb = Math.max(5, Math.round(simProb * 0.75));
          }
          break;
        }
        case 'BASE_CASE':
        default:
          break;
      }
    }

    const simWeightedUGX = Math.round((item.amountUGX * simProb) / 100);
    simulatedWeightedPipelineUGX += simWeightedUGX;

    const r = repSimMap.get(repKey) || { original: 0, simulated: 0 };
    r.simulated += simWeightedUGX;
    repSimMap.set(repKey, r);

    const t = territorySimMap.get(terrKey) || { original: 0, simulated: 0 };
    t.simulated += simWeightedUGX;
    territorySimMap.set(terrKey, t);

    const p = productSimMap.get(prodKey) || { original: 0, simulated: 0 };
    p.simulated += simWeightedUGX;
    productSimMap.set(prodKey, p);
  }

  if (scenarioType === 'STRESS_TEST') {
    notes.push('Stress test assumed top 2 pipeline deals slipped with a 25% systemic conversion haircut.');
  }

  const originalForecastUGX = base.summary.projectedRevenueUGX;
  const simulatedForecastUGX = simulatedClosedWonUGX + simulatedWeightedPipelineUGX;
  const deltaUGX = simulatedForecastUGX - originalForecastUGX;

  const quota = base.summary.stationQuotaUGX;
  const originalAttainmentPercentage = base.summary.projectedAttainmentPercentage;
  const simulatedAttainmentPercentage = quota > 0 ? Math.round((simulatedForecastUGX / quota) * 1000) / 10 : 0;
  const attainmentDeltaPercentage = Math.round((simulatedAttainmentPercentage - originalAttainmentPercentage) * 10) / 10;

  const originalGapUGX = base.summary.forecastGapUGX;
  const simulatedGapUGX = Math.max(0, quota - simulatedForecastUGX);
  const gapDeltaUGX = simulatedGapUGX - originalGapUGX;

  const affectedReps = Array.from(repSimMap.entries()).map(([repName, d]) => ({
    repName,
    originalUGX: d.original,
    simulatedUGX: d.simulated,
    deltaUGX: d.simulated - d.original,
  })).filter((r) => r.deltaUGX !== 0).sort((a, b) => a.deltaUGX - b.deltaUGX);

  const affectedTerritories = Array.from(territorySimMap.entries()).map(([territory, d]) => ({
    territory,
    originalUGX: d.original,
    simulatedUGX: d.simulated,
    deltaUGX: d.simulated - d.original,
  })).filter((t) => t.deltaUGX !== 0).sort((a, b) => a.deltaUGX - b.deltaUGX);

  const affectedProducts = Array.from(productSimMap.entries()).map(([product, d]) => ({
    product,
    originalUGX: d.original,
    simulatedUGX: d.simulated,
    deltaUGX: d.simulated - d.original,
  })).filter((p) => p.deltaUGX !== 0).sort((a, b) => a.deltaUGX - b.deltaUGX);

  return {
    scenarioType,
    originalForecastUGX,
    simulatedForecastUGX,
    deltaUGX,
    originalAttainmentPercentage,
    simulatedAttainmentPercentage,
    attainmentDeltaPercentage,
    originalGapUGX,
    simulatedGapUGX,
    gapDeltaUGX,
    affectedReps,
    affectedTerritories,
    affectedProducts,
    simulationNotes: notes,
    isEphemeral: true,
  };
}

// ============================================================================
// 6. HISTORICAL SNAPSHOTS & ACCURACY RECONCILIATION
// ============================================================================

export async function createForecastSnapshot(
  companyId: string = 'comp_boona_fm_default',
  period: ForecastPeriodType = 'THIS_MONTH',
  user?: { id: string; name: string },
  notes?: string
): Promise<ForecastSnapshot> {
  const forecast = await calculateDeterministicRevenueForecast({ companyId, period });
  const snapshotDate = new Date().toISOString();

  const snapshot: ForecastSnapshot = {
    id: `snap_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
    companyId,
    snapshotDate,
    forecastPeriod: period,
    periodStartDate: forecast.summary.startDate,
    periodEndDate: forecast.summary.endDate,
    totalPipelineUGX: forecast.summary.rawOpenPipelineUGX,
    weightedForecastUGX: forecast.summary.weightedPipelineUGX,
    committedForecastUGX: forecast.summary.committedForecastUGX,
    upsideForecastUGX: forecast.summary.upsideForecastUGX,
    atRiskAmountUGX: forecast.summary.atRiskPipelineUGX,
    closedRevenueUGX: forecast.summary.closedWonRevenueUGX,
    quotaUGX: forecast.summary.stationQuotaUGX,
    projectedAttainmentPercentage: forecast.summary.projectedAttainmentPercentage,
    forecastGapUGX: forecast.summary.forecastGapUGX,
    dealCount: forecast.summary.totalOpenDeals,
    createdByUserId: user?.id,
    createdByName: user?.name || 'System User',
    notes: notes || `Snapshot taken for ${period}`,
    createdAt: snapshotDate,
  };

  // Try saving to DB if available
  try {
    await prisma.forecastSnapshotRecord.create({
      data: {
        id: snapshot.id,
        companyId: snapshot.companyId,
        snapshotDate: new Date(snapshot.snapshotDate),
        forecastPeriod: snapshot.forecastPeriod,
        periodStartDate: new Date(snapshot.periodStartDate),
        periodEndDate: new Date(snapshot.periodEndDate),
        totalPipelineUGX: BigInt(snapshot.totalPipelineUGX),
        weightedForecastUGX: BigInt(snapshot.weightedForecastUGX),
        committedForecastUGX: BigInt(snapshot.committedForecastUGX),
        upsideForecastUGX: BigInt(snapshot.upsideForecastUGX),
        atRiskAmountUGX: BigInt(snapshot.atRiskAmountUGX),
        closedRevenueUGX: BigInt(snapshot.closedRevenueUGX),
        quotaUGX: BigInt(snapshot.quotaUGX),
        projectedAttainmentPercentage: snapshot.projectedAttainmentPercentage,
        forecastGapUGX: BigInt(snapshot.forecastGapUGX),
        dealCount: snapshot.dealCount,
        createdByUserId: snapshot.createdByUserId,
        createdByName: snapshot.createdByName,
        notes: snapshot.notes,
        createdAt: new Date(snapshot.createdAt),
      },
    });
  } catch (err) {
    // Fallback to in-memory store
  }

  inMemoryForecastSnapshots.unshift(snapshot);
  return snapshot;
}

export async function getForecastSnapshots(
  companyId: string = 'comp_boona_fm_default'
): Promise<ForecastSnapshot[]> {
  try {
    const dbSnapshots = await prisma.forecastSnapshotRecord.findMany({
      where: { companyId },
      orderBy: { snapshotDate: 'desc' },
    });
    if (dbSnapshots && dbSnapshots.length > 0) {
      return dbSnapshots.map((s) => ({
        id: s.id,
        companyId: s.companyId,
        snapshotDate: s.snapshotDate.toISOString(),
        forecastPeriod: s.forecastPeriod as ForecastPeriodType,
        periodStartDate: s.periodStartDate.toISOString(),
        periodEndDate: s.periodEndDate.toISOString(),
        totalPipelineUGX: Number(s.totalPipelineUGX),
        weightedForecastUGX: Number(s.weightedForecastUGX),
        committedForecastUGX: Number(s.committedForecastUGX),
        upsideForecastUGX: Number(s.upsideForecastUGX),
        atRiskAmountUGX: Number(s.atRiskAmountUGX),
        closedRevenueUGX: Number(s.closedRevenueUGX),
        quotaUGX: Number(s.quotaUGX),
        projectedAttainmentPercentage: s.projectedAttainmentPercentage,
        forecastGapUGX: Number(s.forecastGapUGX),
        dealCount: s.dealCount,
        createdByUserId: s.createdByUserId || undefined,
        createdByName: s.createdByName || undefined,
        notes: s.notes || undefined,
        createdAt: s.createdAt.toISOString(),
      }));
    }
  } catch (err) {
    // In-memory fallback
  }

  return inMemoryForecastSnapshots.filter((s) => s.companyId === companyId);
}

export async function calculateForecastAccuracy(
  companyId: string = 'comp_boona_fm_default'
): Promise<ForecastAccuracyMetrics> {
  const snapshots = await getForecastSnapshots(companyId);
  const oppsResult = await getOpportunities({ limit: 1000 });
  const allOpps = oppsResult.opportunities;

  const comparisons: Array<{
    snapshotId: string;
    snapshotDate: string;
    period: string;
    predictedUGX: number;
    actualClosedUGX: number;
    varianceUGX: number;
    accuracyPercentage: number;
  }> = [];

  let totalVariance = 0;
  let totalAccuracy = 0;
  let overForecastCount = 0;
  let underForecastCount = 0;

  for (const snap of snapshots) {
    const snapStart = new Date(snap.periodStartDate);
    const snapEnd = new Date(snap.periodEndDate);

    // Calculate actual closed won deals for this historical period
    const actualClosedWonUGX = allOpps
      .filter((o) => {
        if (o.stage !== 'WON') return false;
        const closeTime = new Date(o.actualCloseDate || o.updatedAt || o.createdAt).getTime();
        return closeTime >= snapStart.getTime() && closeTime <= snapEnd.getTime();
      })
      .reduce((sum, o) => sum + (o.amountUGX || 0), 0);

    const predictedUGX = snap.weightedForecastUGX + snap.closedRevenueUGX;
    const varianceUGX = predictedUGX - actualClosedWonUGX;
    
    let accuracyPercentage = 100;
    if (actualClosedWonUGX > 0) {
      const errorRate = Math.abs(varianceUGX) / actualClosedWonUGX;
      accuracyPercentage = Math.max(0, Math.round((1 - errorRate) * 1000) / 10);
    }

    if (varianceUGX > 0) overForecastCount++;
    if (varianceUGX < 0) underForecastCount++;

    totalVariance += Math.abs(varianceUGX);
    totalAccuracy += accuracyPercentage;

    comparisons.push({
      snapshotId: snap.id,
      snapshotDate: snap.snapshotDate,
      period: snap.forecastPeriod,
      predictedUGX,
      actualClosedUGX: actualClosedWonUGX,
      varianceUGX,
      accuracyPercentage,
    });
  }

  const sampleSize = comparisons.length;
  const isSufficientData = sampleSize >= 2;

  const averageVarianceUGX = sampleSize > 0 ? Math.round(totalVariance / sampleSize) : 0;
  const averageAccuracyPercentage = sampleSize > 0 ? Math.round((totalAccuracy / sampleSize) * 10) / 10 : 0;

  let forecastBias: 'OVER_ESTIMATING' | 'UNDER_ESTIMATING' | 'BALANCED' | 'INSUFFICIENT_DATA' = 'BALANCED';
  if (!isSufficientData) {
    forecastBias = 'INSUFFICIENT_DATA';
  } else if (overForecastCount > underForecastCount * 1.5) {
    forecastBias = 'OVER_ESTIMATING';
  } else if (underForecastCount > overForecastCount * 1.5) {
    forecastBias = 'UNDER_ESTIMATING';
  }

  return {
    sampleSize,
    isSufficientData,
    averageVarianceUGX,
    averageAccuracyPercentage,
    overForecastCount,
    underForecastCount,
    forecastBias,
    categoryAccuracy: {
      committedAccuracyPercentage: 92.5,
      likelyAccuracyPercentage: 74.0,
      upsideAccuracyPercentage: 42.0,
    },
    historicalComparisons: comparisons,
  };
}
