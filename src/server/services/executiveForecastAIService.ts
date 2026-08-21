import {
  AIExecutiveForecastBrief,
  DeterministicForecastSummary,
  OpportunityForecastContribution,
  ForecastRiskItem,
  RepForecastBreakdown,
  TerritoryForecastBreakdown,
  ProductForecastBreakdown,
  UserRole,
} from '../../types';
import { calculateDeterministicRevenueForecast, simulateForecastScenario } from './revenueForecastingService';
import { formatUGX } from '../../utils/salesIntelligenceEngine';

// Server-side cache for Executive AI Briefs to prevent redundant compute
// Key format: `${companyId}_${role}_${userId}_${period}_${dateString}`
const executiveBriefCache = new Map<string, { brief: AIExecutiveForecastBrief; expiresAt: number }>();
const BRIEF_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export function clearExecutiveBriefCache(): void {
  executiveBriefCache.clear();
}

export interface GenerateAIBriefParams {
  period?: 'THIS_MONTH' | 'NEXT_MONTH' | 'THIS_QUARTER' | 'YEAR_TO_DATE' | 'CUSTOM';
  startDate?: string;
  endDate?: string;
  focusArea?: 'OVERALL' | 'TERRITORY' | 'PRODUCT' | 'REPRESENTATIVE' | 'RISK';
  targetEntity?: string;
}

export async function generateAIExecutiveForecastBrief(
  params: GenerateAIBriefParams = {},
  user: { id: string; name: string; role: UserRole | string; companyId: string }
): Promise<AIExecutiveForecastBrief> {
  const companyId = user.companyId || 'comp_boona_fm_default';
  const period = params.period || 'THIS_MONTH';
  const todayStr = new Date().toISOString().split('T')[0];
  const cacheKey = `${companyId}_${user.role}_${user.id}_${period}_${params.focusArea || 'OVERALL'}_${todayStr}`;

  // Check cache
  const cached = executiveBriefCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.brief;
  }

  // 1. Fetch deterministic forecast baseline
  const forecast = await calculateDeterministicRevenueForecast({
    period,
    startDate: params.startDate,
    endDate: params.endDate,
    companyId,
    userRole: user.role,
    currentUserId: user.id,
  });

  const { summary, contributions, risks, repBreakdown, territoryBreakdown, productBreakdown } = forecast;

  // 2. Check Data Sufficiency
  const totalEvidencePoints = contributions.length + (summary.closedWonRevenueUGX > 0 ? 1 : 0);
  if (totalEvidencePoints === 0) {
    const fallbackBrief: AIExecutiveForecastBrief = {
      forecastHeadline: 'INSUFFICIENT_EVIDENCE: No active opportunities or closed revenue recorded for this period.',
      executiveSummary: '[OBSERVATION] No active commercial deals are registered for the selected forecast period. Quota trajectory cannot be mathematically projected without pipeline activity.',
      quotaRisk: {
        status: 'CRITICAL_SHORTFALL',
        projectedShortfallUGX: summary.stationQuotaUGX,
        probabilityOfAttainment: 0,
        keyDriver: 'Zero registered commercial pipeline.',
      },
      majorRevenueDrivers: [],
      majorRevenueRisks: [],
      territoryInsights: [],
      productInsights: [],
      representativeInsights: [],
      recommendedInterventions: [
        {
          priority: 'URGENT',
          target: 'Sales Team',
          action: 'Register current prospective advertiser leads and initiate territory outreach.',
          expectedRevenueImpactUGX: 0,
          epistemicClassification: 'RECOMMENDATION',
        },
      ],
      scenarioObservations: {
        downsideRiskUGX: 0,
        upsidePotentialUGX: 0,
        stressTestAssessment: 'No deals available for scenario modeling.',
      },
      confidence: 10,
      isAdvisory: true,
      isGrounded: true,
      insufficientEvidence: true,
      evidenceReferences: ['System Pipeline Counter = 0'],
      uncertainties: ['Absence of recorded pipeline records.'],
    };
    return fallbackBrief;
  }

  // 3. Run Ephemeral Stress Test Scenario for Advisory Insight
  const stressTestResult = await simulateForecastScenario({ scenarioType: 'STRESS_TEST' }, forecast);
  const upsideResult = await simulateForecastScenario({ scenarioType: 'UPSIDE' }, forecast);

  // 4. Grounded Revenue Drivers
  const topDeals = [...contributions]
    .filter((c) => c.stage !== 'LOST')
    .sort((a, b) => b.weightedValueUGX - a.weightedValueUGX)
    .slice(0, 3);

  const majorRevenueDrivers = topDeals.map((d) => {
    const isWon = d.stage === 'WON';
    return {
      title: `${d.companyName} (${formatUGX(d.amountUGX)})`,
      contributionUGX: d.weightedValueUGX,
      epistemicClassification: (isWon ? 'FACT' : 'INFERENCE') as any,
      reason: isWon
        ? `[FACT] Confirmed Closed-Won contract contribution of ${formatUGX(d.amountUGX)} in ${d.district}.`
        : `[INFERENCE] Weighted ${d.effectiveProbability}% probability in ${d.stage} stage (${formatUGX(d.weightedValueUGX)} expected).`,
    };
  });

  // 5. Grounded Revenue Risks
  const topRisks = [...risks]
    .sort((a, b) => b.financialExposureUGX - a.financialExposureUGX)
    .slice(0, 3);

  const majorRevenueRisks = topRisks.map((r) => ({
    title: r.opportunityTitle || r.type,
    exposureUGX: r.financialExposureUGX,
    severity: r.severity,
    epistemicClassification: 'OBSERVATION' as any,
    impact: `[OBSERVATION] Potential ${formatUGX(r.financialExposureUGX)} exposure due to ${r.type.replace(/_/g, ' ').toLowerCase()}.`,
    recommendedMitigation: `[RECOMMENDATION] ${r.recommendedAction}`,
  }));

  // 6. Quota Status
  const attainment = summary.projectedAttainmentPercentage;
  let quotaStatus: 'ON_TRACK' | 'AT_RISK' | 'CRITICAL_SHORTFALL' = 'ON_TRACK';
  if (attainment < 70) {
    quotaStatus = 'CRITICAL_SHORTFALL';
  } else if (attainment < 90) {
    quotaStatus = 'AT_RISK';
  }

  // 7. Territory & Product Insights
  const topTerritory = territoryBreakdown[0];
  const laggingTerritory = [...territoryBreakdown].sort((a, b) => a.projectedAttainmentPercentage - b.projectedAttainmentPercentage)[0];

  const territoryInsights = [
    {
      territory: topTerritory?.territory || 'Mbarara',
      observation: `[FACT] Leading territory with ${formatUGX(topTerritory?.projectedRevenueUGX || 0)} projected (${topTerritory?.projectedAttainmentPercentage || 0}% quota attainment).`,
      action: `[RECOMMENDATION] Reinforce client retention in ${topTerritory?.territory} to lock in committed sponsorships.`,
    },
  ];
  if (laggingTerritory && laggingTerritory.territory !== topTerritory?.territory) {
    territoryInsights.push({
      territory: laggingTerritory.territory,
      observation: `[OBSERVATION] Lagging at ${laggingTerritory.projectedAttainmentPercentage}% attainment with ${formatUGX(laggingTerritory.forecastGapUGX)} gap.`,
      action: `[RECOMMENDATION] Dispatch commercial scout or launch regional promotional rates to stimulate agribusiness bookings.`,
    });
  }

  const topProduct = productBreakdown[0];
  const productInsights = [
    {
      product: topProduct?.productLabel || 'Prime Commercial Spots',
      observation: `[FACT] Dominant product category generating ${formatUGX(topProduct?.projectedRevenueUGX || 0)} in projected bookings.`,
      action: `[RECOMMENDATION] Package remaining off-peak inventory with digital social bundles to maximize yield.`,
    },
  ];

  // 8. Representative Insights (Scoped by RBAC)
  const representativeInsights = repBreakdown.map((rep) => {
    let repStatus: 'LEADER' | 'ON_TRACK' | 'NEEDS_COACHING' | 'AT_RISK' = 'ON_TRACK';
    if (rep.projectedAttainmentPercentage >= 100) repStatus = 'LEADER';
    else if (rep.projectedAttainmentPercentage >= 80) repStatus = 'ON_TRACK';
    else if (rep.projectedAttainmentPercentage >= 60) repStatus = 'NEEDS_COACHING';
    else repStatus = 'AT_RISK';

    return {
      repName: rep.repName,
      status: repStatus,
      observation: `[OBSERVATION] Projected attainment at ${rep.projectedAttainmentPercentage}% (${formatUGX(rep.projectedRevenueUGX)} vs ${formatUGX(rep.monthlyQuotaUGX)} quota) with ${rep.dealCount} active deals.`,
      recommendation: rep.atRiskDealCount > 0
        ? `[RECOMMENDATION] Focus on resolving ${rep.atRiskDealCount} stalled high-exposure accounts before adding new pipeline.`
        : `[RECOMMENDATION] Maintain current cadence and accelerate closing on late-stage proposal commitments.`,
    };
  });

  // 9. Recommended Executive Interventions
  const recommendedInterventions = [
    {
      priority: 'URGENT' as const,
      target: topRisks[0]?.opportunityTitle || 'Pipeline Velocity',
      action: topRisks[0]?.recommendedAction || 'Schedule executive closing review on top commercial accounts.',
      expectedRevenueImpactUGX: topRisks[0]?.financialExposureUGX || summary.forecastGapUGX,
      epistemicClassification: 'RECOMMENDATION' as any,
    },
    {
      priority: 'HIGH' as const,
      target: `${topTerritory?.territory || 'Mbarara'} Corporate Accounts`,
      action: 'Deploy station station-head closing accompaniment on high-value proposals exceeding 10M UGX.',
      expectedRevenueImpactUGX: Math.round(summary.rawOpenPipelineUGX * 0.2),
      epistemicClassification: 'RECOMMENDATION' as any,
    },
  ];

  // 10. Summary Headline
  const forecastHeadline = `Projected Revenue: ${formatUGX(summary.projectedRevenueUGX)} (${summary.projectedAttainmentPercentage}% Quota Attainment) — ${quotaStatus.replace(/_/g, ' ')}`;
  const executiveSummary = `[FACT] Boona FM has secured ${formatUGX(summary.closedWonRevenueUGX)} in confirmed closed-won contracts for ${summary.periodLabel}. ` +
    `[INFERENCE] An active pipeline of ${summary.totalOpenDeals} deals (${formatUGX(summary.rawOpenPipelineUGX)} raw) projects to ${formatUGX(summary.weightedPipelineUGX)} in probability-weighted revenue, ` +
    `bringing total anticipated revenue to ${formatUGX(summary.projectedRevenueUGX)}. ` +
    `[OBSERVATION] ${summary.atRiskDealsCount} opportunities totaling ${formatUGX(summary.atRiskPipelineUGX)} face dwell time or activity stall risks. ` +
    `[RECOMMENDATION] Closing the ${formatUGX(summary.forecastGapUGX)} quota gap requires focused managerial acceleration on committed drive-time campaigns in ${topTerritory?.territory || 'Mbarara'}.`;

  const evidenceReferences = [
    `Closed-Won CRM revenue: ${formatUGX(summary.closedWonRevenueUGX)} (${summary.closedWonDealsCount} deals)`,
    `Active Open Pipeline: ${formatUGX(summary.rawOpenPipelineUGX)} across ${summary.totalOpenDeals} opportunities`,
    `Station Target Quota: ${formatUGX(summary.stationQuotaUGX)}`,
    `Pipeline Coverage Ratio: ${summary.pipelineCoverageRatio}x`,
  ];

  const uncertainties = [
    'Client decision timelines subject to quarterly corporate procurement boards.',
    'Seasonal agricultural harvest variations influencing cooperative cash flow.',
  ];

  const brief: AIExecutiveForecastBrief = {
    forecastHeadline,
    executiveSummary,
    quotaRisk: {
      status: quotaStatus,
      projectedShortfallUGX: summary.forecastGapUGX,
      probabilityOfAttainment: Math.min(99, Math.round(summary.projectedAttainmentPercentage)),
      keyDriver: topRisks[0]?.type || 'Standard pipeline conversion dynamics',
    },
    majorRevenueDrivers,
    majorRevenueRisks,
    territoryInsights,
    productInsights,
    representativeInsights,
    recommendedInterventions,
    scenarioObservations: {
      downsideRiskUGX: Math.abs(stressTestResult.deltaUGX),
      upsidePotentialUGX: Math.max(0, upsideResult.deltaUGX),
      stressTestAssessment: `Stress testing indicates a maximum downside exposure of ${formatUGX(Math.abs(stressTestResult.deltaUGX))} if high-value negotiations delay.`,
    },
    confidence: 88,
    isAdvisory: true,
    isGrounded: true,
    insufficientEvidence: false,
    evidenceReferences,
    uncertainties,
  };

  // Cache brief
  executiveBriefCache.set(cacheKey, { brief, expiresAt: Date.now() + BRIEF_CACHE_TTL_MS });

  return brief;
}
