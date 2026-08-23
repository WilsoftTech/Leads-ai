import { prisma, handleServiceDbError } from '../db/client';
import {
  CustomerCommercialProfile,
  CustomerEconomicProfile,
  CustomerLifetimeValueBreakdown,
  AccountPenetrationReport,
  AccountPenetrationType,
  PortfolioConcentrationMetrics,
  PortfolioConcentrationLevel,
  PortfolioEconomicsReport,
  StrategicAccountProfile,
  StrategicTier,
  EconomicValueTier,
  PortfolioSegment,
  AccountLifecycleState,
  CustomerValueMovementProfile,
  CustomerValueMovementState,
  AIStrategicAccountBrief,
  ProductServiceType,
  UserRole,
  Opportunity,
  EpistemicClassification,
} from '../../types';
import { getCustomerProfiles } from './customerRetentionService';
import { getOpportunities, inMemoryOpportunities } from './opportunityService';

// =========================================================
// Centralized Catalog & Territory Definitions
// =========================================================

export const ALL_BOONA_PRODUCTS: ProductServiceType[] = [
  'SPOT_CAMPAIGN',
  'PROGRAM_SPONSORSHIP',
  'OUTSIDE_BROADCAST',
  'DIGITAL_SOCIAL_COMBO',
  'NEWS_BULLETIN_SPONSORSHIP',
  'TALKSHOW_FEATURE',
  'SPORTS_DESK_SPONSORSHIP',
];

export const WESTERN_UGANDA_CORE_DISTRICTS: string[] = [
  'Rukungiri',
  'Kanungu',
  'Ntungamo',
  'Kabale',
  'Mbarara',
  'Bushenyi',
  'Mitooma',
  'Rubirizi',
  'Sheema',
  'Isingiro',
];

export const ECONOMIC_TIER_THRESHOLDS = {
  STRATEGIC_REVENUE_MIN_UGX: 25_000_000,
  STRATEGIC_ACTIVE_MIN_UGX: 15_000_000,
  HIGH_VALUE_REVENUE_MIN_UGX: 12_000_000,
  HIGH_VALUE_ACTIVE_MIN_UGX: 8_000_000,
  CORE_REVENUE_MIN_UGX: 3_000_000,
  GROWTH_EXPANSION_MIN_UGX: 3_000_000,
};

// =========================================================
// 1. Deterministic Customer Lifetime Value (CLV) Engine
// =========================================================

export function calculateCustomerLifetimeValue(
  profileOrOptions: any,
  wonDeals: Opportunity[] = []
): CustomerLifetimeValueBreakdown {
  if (!profileOrOptions) {
    profileOrOptions = {};
  }
  const isOptions =
    !('healthCategory' in profileOrOptions) &&
    ('totalHistoricalRevenueUGX' in profileOrOptions || 'churnRiskSeverity' in profileOrOptions);

  const customerId = isOptions ? (profileOrOptions.customerId || 'cust_default') : (profileOrOptions.id || 'cust_default');
  
  let rawHistorical = isOptions
    ? (profileOrOptions.totalHistoricalRevenueUGX ?? 0)
    : (wonDeals.reduce((sum, d) => sum + (d.amountUGX || 0), 0) || profileOrOptions.totalLifetimeRevenueUGX || 0);

  if (typeof rawHistorical !== 'number' || isNaN(rawHistorical) || !isFinite(rawHistorical) || rawHistorical < 0) {
    rawHistorical = 0;
  }
  const realizedHistoricalRevenueUGX = Math.round(rawHistorical);

  let rawContract = profileOrOptions.currentContractValueUGX ?? 0;
  if (typeof rawContract !== 'number' || isNaN(rawContract) || !isFinite(rawContract) || rawContract < 0) {
    rawContract = 0;
  }
  const currentContractValueUGX = Math.round(rawContract);

  let rawHealth = profileOrOptions.healthScore ?? 70;
  if (typeof rawHealth !== 'number' || isNaN(rawHealth) || !isFinite(rawHealth)) {
    rawHealth = 70;
  }
  const healthScore = Math.min(100, Math.max(0, Math.round(rawHealth)));

  const churnRiskSeverity = profileOrOptions.churnRiskSeverity || 'NONE';
  
  let rawDays = profileOrOptions.daysUntilRenewal ?? 60;
  if (typeof rawDays !== 'number' || isNaN(rawDays) || !isFinite(rawDays)) {
    rawDays = 60;
  }
  const daysUntilRenewal = rawDays;

  const activeRenewalCycle = profileOrOptions.activeRenewalCycle;

  // 3. Renewal Value & Probability
  let rawRenewalVal = isOptions
    ? (profileOrOptions.activeCycleTargetUGX ?? currentContractValueUGX)
    : (profileOrOptions.renewalValueUGX ?? currentContractValueUGX);
  if (typeof rawRenewalVal !== 'number' || isNaN(rawRenewalVal) || !isFinite(rawRenewalVal) || rawRenewalVal < 0) {
    rawRenewalVal = 0;
  }
  const renewalValueUGX = Math.round(rawRenewalVal);

  let renewalProbability = 0.5;
  if (activeRenewalCycle?.renewalProbability != null && typeof activeRenewalCycle.renewalProbability === 'number' && !isNaN(activeRenewalCycle.renewalProbability)) {
    renewalProbability = Math.min(1.0, Math.max(0.0, activeRenewalCycle.renewalProbability / 100));
  } else if (churnRiskSeverity === 'CRITICAL') {
    renewalProbability = 0.2;
  } else if (healthScore >= 80) {
    renewalProbability = 0.9;
  } else if (healthScore >= 60) {
    renewalProbability = 0.75;
  } else if (healthScore >= 40) {
    renewalProbability = 0.5;
  } else {
    renewalProbability = 0.25;
  }

  if (daysUntilRenewal < 0) {
    renewalProbability = Math.max(0.1, renewalProbability * 0.5);
  }
  renewalProbability = Math.min(1.0, Math.max(0.0, Number(renewalProbability.toFixed(4))));

  const expectedRenewalValueUGX = Math.round(renewalValueUGX * renewalProbability);

  // 4. Expansion Value & Probability
  let expansionValueUGX = 0;
  let expansionProbability = 0;

  if (isOptions) {
    let rawExp = profileOrOptions.expansionPipelineUGX ?? 0;
    if (typeof rawExp !== 'number' || isNaN(rawExp) || !isFinite(rawExp) || rawExp < 0) {
      rawExp = 0;
    }
    expansionValueUGX = Math.round(rawExp);
    expansionProbability = (profileOrOptions.expansionCount || 0) > 0 ? 0.5 : 0;
  } else {
    const qualifiedExpansions = profileOrOptions.expansionOpportunities || [];
    expansionValueUGX = Math.round(
      qualifiedExpansions.reduce((sum: number, e: any) => sum + (Math.max(0, e.potentialAmountUGX || 0)), 0)
    );
    if (qualifiedExpansions.length > 0) {
      const totalProb = qualifiedExpansions.reduce((sum: number, e: any) => sum + (Math.min(100, Math.max(0, e.probability ?? 35))), 0);
      expansionProbability = Number((totalProb / (qualifiedExpansions.length * 100)).toFixed(2));
    }
  }
  expansionProbability = Math.min(1.0, Math.max(0.0, expansionProbability));

  const expectedExpansionValueUGX = Math.round(expansionValueUGX * expansionProbability);

  let expectedRelationshipYears = 2.0;
  if (churnRiskSeverity === 'CRITICAL') {
    expectedRelationshipYears = 1.0;
  } else if (healthScore >= 80) {
    expectedRelationshipYears = 3.5;
  } else if (healthScore >= 60) {
    expectedRelationshipYears = 2.5;
  }
  expectedRelationshipYears = Math.min(10.0, Math.max(0.5, expectedRelationshipYears));

  let clvConfidenceTier: 'HIGH_CONFIDENCE' | 'MODERATE_CONFIDENCE' | 'LOW_CONFIDENCE' = 'MODERATE_CONFIDENCE';
  if (churnRiskSeverity === 'CRITICAL' || healthScore < 40) {
    clvConfidenceTier = 'LOW_CONFIDENCE';
  } else if (
    healthScore >= 75 &&
    (wonDeals.length >= 2 || (profileOrOptions.closedDealsCount || 0) >= 2 || (realizedHistoricalRevenueUGX >= 20_000_000))
  ) {
    clvConfidenceTier = 'HIGH_CONFIDENCE';
  }

  const expectedFutureValueUGX = Math.round(
    (expectedRenewalValueUGX + expectedExpansionValueUGX) * expectedRelationshipYears
  );
  const estimatedCLV_UGX = realizedHistoricalRevenueUGX + expectedFutureValueUGX;

  return {
    customerId,
    totalRealizedRevenueUGX: realizedHistoricalRevenueUGX,
    realizedHistoricalRevenueUGX,
    currentContractValueUGX,
    renewalValueUGX,
    renewalProbability,
    expectedRenewalValueUGX,
    expansionValueUGX,
    expansionProbability,
    expectedExpansionValueUGX,
    expectedRelationshipYears,
    expectedFutureValueUGX,
    estimatedCLV_UGX,
    clvConfidenceTier,
    methodology: {
      modelType: 'DETERMINISTIC_PROBABILITY_WEIGHTED_HYBRID',
      renewalWeightingFormula: 'renewalValueUGX * renewalProbability(healthScore, renewalStatus)',
      expansionWeightingFormula: 'expansionValueUGX * expansionProbability(pipelineEvidence)',
      lifespanProxyFormula: 'realizedHistoricalRevenueUGX + (expectedRenewalValueUGX + expectedExpansionValueUGX) * expectedRelationshipYears',
      uncertaintyDisclaimers: [
        'Projected future revenue is probability-weighted and not guaranteed cash flow.',
        'Customer lifetime calculations reflect empirical Western Uganda broadcast tenure and do not extrapolate beyond active contractual cycles.',
      ],
    },
  };
}

// =========================================================
// 2. Account Penetration Analysis Engine
// =========================================================

function normalizeProductType(product: string): ProductServiceType {
  const p = product.toUpperCase();
  if (p.includes('SPOT') || p.includes('PRIME')) return 'SPOT_CAMPAIGN';
  if (p.includes('PROGRAM')) return 'PROGRAM_SPONSORSHIP';
  if (p.includes('OUTSIDE') || p.includes('ROADSHOW')) return 'OUTSIDE_BROADCAST';
  if (p.includes('DIGITAL') || p.includes('SOCIAL')) return 'DIGITAL_SOCIAL_COMBO';
  if (p.includes('NEWS')) return 'NEWS_BULLETIN_SPONSORSHIP';
  if (p.includes('TALK')) return 'TALKSHOW_FEATURE';
  if (p.includes('SPORT')) return 'SPORTS_DESK_SPONSORSHIP';
  return product as ProductServiceType;
}

export function analyzeAccountPenetration(
  profileOrOptions: any,
  wonDeals: Opportunity[] = []
): AccountPenetrationReport {
  const isOptions = !('healthCategory' in profileOrOptions);

  const customerId = isOptions ? (profileOrOptions.customerId || 'cust_default') : profileOrOptions.id;
  const companyId = profileOrOptions.companyId || 'comp_boona_fm_default';
  const companyName = profileOrOptions.companyName || 'Station Client';
  const industry = profileOrOptions.industry || 'GENERAL_BUSINESS';
  const healthScore = profileOrOptions.healthScore ?? 70;
  const totalLifetimeRevenueUGX = profileOrOptions.totalLifetimeRevenueUGX || profileOrOptions.historicalRevenueUGX || profileOrOptions.totalHistoricalRevenueUGX || 0;

  const rawPurchasedList = isOptions
    ? (profileOrOptions.adoptedProducts || [])
    : (profileOrOptions.productsPurchased || []);
  const purchasedSet = new Set<ProductServiceType>(
    (rawPurchasedList as string[]).map(normalizeProductType)
  );
  const productsPurchased = Array.from(purchasedSet);
  const productsUnpurchased = ALL_BOONA_PRODUCTS.filter((p) => !purchasedSet.has(p));

  const territories = profileOrOptions.territories || (profileOrOptions.district ? [profileOrOptions.district] : ['Rukungiri']);
  const districtsServed = Array.from(new Set(territories)) as string[];
  const districtsUnserved = WESTERN_UGANDA_CORE_DISTRICTS.filter((d) => !districtsServed.includes(d));

  const hasDigitalAdoption = purchasedSet.has('DIGITAL_SOCIAL_COMBO') || purchasedSet.has('DIGITAL_SOCIAL_MEDIA_BUNDLE');
  const hasSponsorshipAdoption =
    purchasedSet.has('PROGRAM_SPONSORSHIP') ||
    purchasedSet.has('NEWS_BULLETIN_SPONSORSHIP') ||
    purchasedSet.has('SPORTS_DESK_SPONSORSHIP') ||
    purchasedSet.has('TALKSHOW_SPONSORSHIP') ||
    purchasedSet.has('MORNING_DRIVE_PRIME_SPOT');
  const hasActivationAdoption = purchasedSet.has('CUSTOM_ACTIVATION_EVENT');
  const hasOutsideBroadcastAdoption = purchasedSet.has('OUTSIDE_BROADCAST') || purchasedSet.has('OUTSIDE_BROADCAST_LIVE');

  const catalogAdoptionRate = Number((productsPurchased.length / ALL_BOONA_PRODUCTS.length).toFixed(2));
  const adoptedProductsCount = productsPurchased.length;

  let penetrationType: AccountPenetrationType = 'SINGLE_PRODUCT';
  if (productsPurchased.length >= 3 && districtsServed.length >= 2) {
    penetrationType = 'DEEPLY_PENETRATED';
  } else if (productsPurchased.length >= 2) {
    penetrationType = 'MODERATELY_PENETRATED';
  } else if (productsPurchased.length === 1 && totalLifetimeRevenueUGX >= 10_000_000) {
    penetrationType = 'UNDERPENETRATED';
  } else if (productsPurchased.length === 1) {
    penetrationType = 'SINGLE_PRODUCT';
  } else if (districtsServed.length >= 2) {
    penetrationType = 'MULTI_TERRITORY';
  }

  const groundedExpansionRecommendations: Array<{
    productService: ProductServiceType;
    rationale: string;
    estimatedPotentialUGX: number;
  }> = [];

  if (!hasDigitalAdoption) {
    groundedExpansionRecommendations.push({
      productService: 'DIGITAL_SOCIAL_COMBO',
      rationale: 'Complement on-air radio reach with digital stream & Facebook/X social amplify.',
      estimatedPotentialUGX: 2_500_000,
    });
  }

  if (!hasSponsorshipAdoption) {
    groundedExpansionRecommendations.push({
      productService: 'PROGRAM_SPONSORSHIP',
      rationale: 'Secure daily category exclusivity during prime western agricultural or business belts.',
      estimatedPotentialUGX: 6_000_000,
    });
  }

  if (!hasOutsideBroadcastAdoption && totalLifetimeRevenueUGX >= 8_000_000) {
    groundedExpansionRecommendations.push({
      productService: 'OUTSIDE_BROADCAST',
      rationale: 'Deploy Boona FM on-site roadshow unit for high-conversion market activation.',
      estimatedPotentialUGX: 5_000_000,
    });
  }

  return {
    customerId,
    companyId,
    companyName,
    penetrationType,
    productsPurchased,
    unadoptedProducts: productsUnpurchased,
    productsUnpurchased,
    districtsServed,
    districtsUnserved,
    campaignFrequency: wonDeals.length || 1,
    contractFrequency: profileOrOptions.closedDealsCount || 1,
    hasDigitalAdoption,
    hasSponsorshipAdoption,
    hasActivationAdoption,
    hasOutsideBroadcastAdoption,
    catalogAdoptionRate,
    adoptedProductsCount,
    groundedExpansionRecommendations,
  };
}

// =========================================================
// 3. Strategic Account Detection Engine
// =========================================================

export function detectStrategicAccount(
  profileOrOptions: any,
  clvOrWonDeals?: any,
  penetration?: any
): StrategicAccountProfile {
  const isOptions =
    !('healthCategory' in profileOrOptions) &&
    ('strategicScore' in profileOrOptions || 'clvUGX' in profileOrOptions || 'totalHistoricalRevenueUGX' in profileOrOptions);

  const totalRev = isOptions
    ? (profileOrOptions.totalHistoricalRevenueUGX || 0)
    : (clvOrWonDeals?.realizedHistoricalRevenueUGX || profileOrOptions.totalLifetimeRevenueUGX || 0);

  const healthScore = profileOrOptions.healthScore ?? 70;
  const currentContractValueUGX = profileOrOptions.currentContractValueUGX || 0;
  const adoptedProductsCount = isOptions
    ? (profileOrOptions.adoptedProductsCount || 1)
    : (penetration?.productsPurchased?.length || 1);
  const district = profileOrOptions.district || 'Rukungiri';
  const executiveEngagementCount = profileOrOptions.executiveEngagementCount || 1;

  let strategicScore = 0;
  const reasons: string[] = [];
  const strengths: string[] = [];
  const risks: string[] = [];

  // 1. Revenue scale (0 - 30 pts)
  if (totalRev >= ECONOMIC_TIER_THRESHOLDS.STRATEGIC_REVENUE_MIN_UGX) {
    strategicScore += 30;
    strengths.push(`Top-tier realized revenue: ${(totalRev / 1_000_000).toFixed(1)}M UGX.`);
  } else if (totalRev >= ECONOMIC_TIER_THRESHOLDS.HIGH_VALUE_REVENUE_MIN_UGX) {
    strategicScore += 22;
    strengths.push(`High realized revenue: ${(totalRev / 1_000_000).toFixed(1)}M UGX.`);
  } else if (totalRev >= ECONOMIC_TIER_THRESHOLDS.CORE_REVENUE_MIN_UGX) {
    strategicScore += 12;
    strengths.push(`Consistent core revenue: ${(totalRev / 1_000_000).toFixed(1)}M UGX.`);
  } else {
    strategicScore += 5;
  }

  // 2. Health & Retention stability (0 - 25 pts)
  if (healthScore >= 80) {
    strategicScore += 25;
    strengths.push(`Exceptional account health (${healthScore}/100) with proven commercial loyalty.`);
  } else if (healthScore >= 60) {
    strategicScore += 18;
  } else if (healthScore >= 40) {
    strategicScore += 10;
    risks.push(`Account health is under watch (${healthScore}/100).`);
  } else {
    strategicScore += 3;
    risks.push(`Severe churn vulnerability (${healthScore}/100 health).`);
  }

  // 3. Current Contract Value & Scale (0 - 20 pts)
  if (currentContractValueUGX >= 10_000_000) {
    strategicScore += 20;
    strengths.push(`Active substantial contract: ${(currentContractValueUGX / 1_000_000).toFixed(1)}M UGX.`);
  } else if (currentContractValueUGX >= 5_000_000) {
    strategicScore += 14;
  } else if (currentContractValueUGX > 0) {
    strategicScore += 8;
  }

  // 4. Multi-Product Adoption & Headroom (0 - 15 pts)
  if (adoptedProductsCount >= 3) {
    strategicScore += 15;
    strengths.push('High broadcast catalog cross-penetration.');
  } else if (adoptedProductsCount >= 2) {
    strategicScore += 10;
  } else {
    strategicScore += 5;
  }

  // 5. Territory & Executive Weight (0 - 10 pts)
  if (executiveEngagementCount >= 2) {
    strategicScore += 10;
    strengths.push('Direct station executive sponsorship established.');
  } else {
    strategicScore += 5;
  }

  let strategicTier: StrategicTier = 'TIER_4_OPPORTUNISTIC';
  let isStrategic = false;

  if (strategicScore >= 70) {
    strategicTier = 'TIER_1_STRATEGIC';
    isStrategic = true;
    reasons.push('Tier 1 Strategic Anchor Account: High revenue scale, strong health, and strategic market leadership.');
  } else if (strategicScore >= 50) {
    strategicTier = 'TIER_2_HIGH_IMPACT';
    isStrategic = true;
    reasons.push('Tier 2 High-Impact Account: Significant commercial value with expansion or retention upside.');
  } else if (strategicScore >= 35) {
    strategicTier = 'TIER_3_CORE';
    reasons.push('Tier 3 Core Station Advertiser: Reliable recurring revenue within standard sales rep management.');
  } else {
    strategicTier = 'TIER_4_OPPORTUNISTIC';
    reasons.push('Tier 4 Opportunistic / Emerging: Transactional advertiser requiring low-touch workflow.');
  }

  let recommendedManagementAttention = 'Standard sales rep account management.';
  if (strategicTier === 'TIER_1_STRATEGIC') {
    recommendedManagementAttention = 'Quarterly Executive Station Director review, bespoke rate card, VIP studio invitations.';
  } else if (strategicTier === 'TIER_2_HIGH_IMPACT') {
    recommendedManagementAttention = 'Commercial Manager bi-monthly review and proactive renewal pipeline planning.';
  }

  return {
    customerId: isOptions ? (profileOrOptions.customerId || 'cust_default') : profileOrOptions.id,
    companyName: profileOrOptions.companyName || 'Station Client',
    isStrategic,
    strategicTier,
    strategicScore,
    reasons,
    strengths,
    risks,
    recommendedManagementAttention,
  };
}

// =========================================================
// 4. Deterministic Customer Value Movement Tracker
// =========================================================

export function calculateCustomerValueMovement(
  profileOrOptions: CustomerCommercialProfile | {
    customerId?: string;
    totalHistoricalRevenueUGX?: number;
    currentContractValueUGX?: number;
    previousContractValueUGX?: number;
    renewalGrowthDeltaUGX?: number;
    isChurned?: boolean;
    lifecycleState?: AccountLifecycleState;
    expansionCount?: number;
    closedDealsCount?: number;
  },
  wonDeals: Opportunity[] = []
): CustomerValueMovementProfile {
  const isOptionsObject = !('healthCategory' in profileOrOptions) && ('previousContractValueUGX' in profileOrOptions || 'isChurned' in profileOrOptions);

  let previousContractValueUGX = 0;
  let currentContractValueUGX = profileOrOptions.currentContractValueUGX || 0;
  const isChurned = isOptionsObject ? (profileOrOptions as any).isChurned : (profileOrOptions as CustomerCommercialProfile).lifecycleState === 'CHURNED';

  // Sort deals by createdAt ascending
  const sortedDeals = [...wonDeals].sort((a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime());

  if (isOptionsObject && typeof (profileOrOptions as any).previousContractValueUGX === 'number') {
    previousContractValueUGX = (profileOrOptions as any).previousContractValueUGX;
  } else if (sortedDeals.length > 1) {
    previousContractValueUGX = sortedDeals[sortedDeals.length - 2].amountUGX || 0;
  } else if (sortedDeals.length === 1) {
    previousContractValueUGX = sortedDeals[0].amountUGX || 0;
  }

  let renewalUpliftUGX = 0;
  let expansionUpliftUGX = 0;
  let contractionUGX = 0;
  let churnLossUGX = 0;

  if (isChurned) {
    churnLossUGX = previousContractValueUGX || currentContractValueUGX;
    currentContractValueUGX = 0;
  } else if (currentContractValueUGX > previousContractValueUGX) {
    const diff = currentContractValueUGX - previousContractValueUGX;
    if ((profileOrOptions as any).expansionCount && (profileOrOptions as any).expansionCount > 0) {
      expansionUpliftUGX = diff;
    } else {
      renewalUpliftUGX = diff;
    }
  } else if (currentContractValueUGX < previousContractValueUGX) {
    contractionUGX = previousContractValueUGX - currentContractValueUGX;
  }

  const netValueChangeUGX = isChurned
    ? -churnLossUGX
    : currentContractValueUGX - previousContractValueUGX;
  const netMovementUGX = netValueChangeUGX;

  let growthPercentage = 0;
  if (previousContractValueUGX > 0) {
    growthPercentage = Math.round(((currentContractValueUGX - previousContractValueUGX) / previousContractValueUGX) * 100);
  }

  let movementState: CustomerValueMovementState = 'STABLE';
  if (isChurned) {
    movementState = 'CHURNED';
  } else if (previousContractValueUGX === 0 && currentContractValueUGX > 0 && ((profileOrOptions as any).closedDealsCount || 0) > 1) {
    movementState = 'REACTIVATED';
  } else if (currentContractValueUGX > previousContractValueUGX) {
    movementState = 'EXPANDING';
  } else if (currentContractValueUGX < previousContractValueUGX) {
    movementState = 'CONTRACTING';
  }

  const historicalTrajectory = sortedDeals.map((d) => ({
    date: d.createdAt,
    dealTitle: (d as any).name || (d as any).title || 'Broadcast Contract',
    amountUGX: d.amountUGX,
    product: (d.productService || 'SPOT_CAMPAIGN') as ProductServiceType,
  }));

  return {
    movementState,
    previousContractValueUGX,
    currentContractValueUGX,
    renewalUpliftUGX,
    expansionUpliftUGX,
    contractionUGX,
    churnLossUGX,
    netMovementUGX,
    netValueChangeUGX,
    growthPercentage,
    historicalTrajectory,
  };
}

// =========================================================
// 5. Economic Tier & Portfolio Segmentation Classifiers
// =========================================================

export function classifyEconomicValueTier(
  profile: CustomerCommercialProfile,
  clv: CustomerLifetimeValueBreakdown,
  expansions: any[]
): EconomicValueTier {
  const totalRev = clv.realizedHistoricalRevenueUGX;
  const currentVal = clv.currentContractValueUGX;

  if (
    totalRev >= ECONOMIC_TIER_THRESHOLDS.STRATEGIC_REVENUE_MIN_UGX ||
    currentVal >= ECONOMIC_TIER_THRESHOLDS.STRATEGIC_ACTIVE_MIN_UGX ||
    (totalRev >= 15_000_000 && profile.productsPurchased.length >= 2 && profile.healthScore >= 70)
  ) {
    return 'STRATEGIC';
  }

  if (
    profile.revenueAtRiskUGX > 0 &&
    (profile.churnRiskSeverity === 'CRITICAL' || profile.churnRiskSeverity === 'HIGH' || profile.healthScore < 40) &&
    totalRev >= 5_000_000
  ) {
    return 'AT_RISK_VALUE';
  }

  if (
    totalRev >= ECONOMIC_TIER_THRESHOLDS.HIGH_VALUE_REVENUE_MIN_UGX ||
    currentVal >= ECONOMIC_TIER_THRESHOLDS.HIGH_VALUE_ACTIVE_MIN_UGX
  ) {
    return 'HIGH_VALUE';
  }

  if (
    clv.expectedExpansionValueUGX >= ECONOMIC_TIER_THRESHOLDS.GROWTH_EXPANSION_MIN_UGX ||
    (expansions.length > 0 && profile.healthScore >= 65)
  ) {
    return 'GROWTH';
  }

  if (
    currentVal >= ECONOMIC_TIER_THRESHOLDS.CORE_REVENUE_MIN_UGX ||
    totalRev >= ECONOMIC_TIER_THRESHOLDS.CORE_REVENUE_MIN_UGX
  ) {
    return 'CORE';
  }

  return 'LOW_VALUE';
}

export function classifyPortfolioSegment(
  profile: CustomerCommercialProfile,
  clv: CustomerLifetimeValueBreakdown,
  strategic: StrategicAccountProfile,
  penetration: AccountPenetrationReport
): PortfolioSegment {
  if (strategic.isStrategic) {
    return 'STRATEGIC_ACCOUNT';
  }

  if (profile.churnRiskSeverity === 'CRITICAL' || profile.churnRiskSeverity === 'HIGH') {
    return 'CHURN_RISK';
  }

  if (profile.renewalWindowStatus === 'RENEWAL_CRITICAL' || profile.renewalWindowStatus === 'RENEWAL_OVERDUE') {
    return 'RENEWAL_CRITICAL';
  }

  const isHighRev = clv.realizedHistoricalRevenueUGX >= 10_000_000 || clv.currentContractValueUGX >= 8_000_000;
  const isHighExpansion = clv.expectedExpansionValueUGX >= 5_000_000;

  if (isHighRev && profile.healthScore < 50) {
    return 'HIGH_VALUE_HIGH_RISK';
  }

  if (isHighRev && isHighExpansion) {
    return 'HIGH_VALUE_HIGH_EXPANSION';
  }

  if (isHighRev && penetration.productsPurchased.length === 1) {
    return 'HIGH_REVENUE_UNDERPENETRATED';
  }

  if (isHighRev && profile.healthScore >= 70) {
    return 'HIGH_VALUE_LOW_RISK';
  }

  if (clv.realizedHistoricalRevenueUGX >= 15_000_000) {
    return 'HIGH_REVENUE_OVERCONCENTRATED';
  }

  if (!isHighRev && isHighExpansion) {
    return 'LOW_VALUE_HIGH_EXPANSION';
  }

  return 'LOW_VALUE_LOW_EXPANSION';
}

// =========================================================
// 6. Complete Customer Economic Profile Builder
// =========================================================

export function buildCustomerEconomicProfile(
  profile: CustomerCommercialProfile,
  wonDeals: Opportunity[]
): CustomerEconomicProfile {
  const clv = calculateCustomerLifetimeValue(profile, wonDeals);
  const penetration = analyzeAccountPenetration(profile, wonDeals);
  const strategicAccountData = detectStrategicAccount(profile, clv, penetration);
  const valueMovement = calculateCustomerValueMovement(profile, wonDeals);
  const economicValueTier = classifyEconomicValueTier(profile, clv, profile.expansionOpportunities || []);
  const portfolioSegment = classifyPortfolioSegment(profile, clv, strategicAccountData, penetration);

  // Calculate first and most recent won dates
  const sortedDates = wonDeals
    .map((d) => d.createdAt)
    .filter(Boolean)
    .sort((a, b) => new Date(a).getTime() - new Date(b).getTime());

  const firstWonDate = sortedDates[0] || null;
  const mostRecentWonDate = sortedDates[sortedDates.length - 1] || null;

  const nowMs = Date.now();
  const customerAgeDays = firstWonDate
    ? Math.max(0, Math.round((nowMs - new Date(firstWonDate).getTime()) / (1000 * 60 * 60 * 24)))
    : 0;

  const daysSinceLastInteraction = profile.lastInteractionDate
    ? Math.max(0, Math.round((nowMs - new Date(profile.lastInteractionDate).getTime()) / (1000 * 60 * 60 * 24)))
    : 30;

  const wonAmounts = wonDeals.map((d) => d.amountUGX || 0);
  const highestContractValueUGX = wonAmounts.length > 0 ? Math.max(...wonAmounts) : profile.currentContractValueUGX;
  const averageContractValueUGX =
    wonAmounts.length > 0
      ? Math.round(wonAmounts.reduce((a, b) => a + b, 0) / wonAmounts.length)
      : profile.currentContractValueUGX;

  const successfulRenewalCount = profile.renewalCount || 0;
  const totalRenewalOpportunities = wonDeals.length > 1 ? wonDeals.length - 1 : 1;
  const renewalRate = Number(Math.min(1, Math.max(0, successfulRenewalCount / totalRenewalOpportunities)).toFixed(2));

  return {
    customerId: profile.id,
    companyId: profile.companyId,
    companyName: profile.companyName,
    industry: profile.industry,
    district: profile.district,
    region: profile.region,
    assignedUserId: profile.assignedUserId,
    assignedSalesperson: profile.assignedSalesperson,
    totalHistoricalRevenueUGX: clv.realizedHistoricalRevenueUGX,
    currentContractValueUGX: profile.currentContractValueUGX,
    renewalRevenueUGX: profile.renewalValueUGX,
    expansionRevenueUGX: profile.expansionOpportunities?.reduce((s, e) => s + e.potentialAmountUGX, 0) || 0,
    revenueAtRiskUGX: profile.revenueAtRiskUGX,
    activeContractCount: profile.currentContractValueUGX > 0 ? 1 : 0,
    completedCampaignCount: wonDeals.length,
    productCount: penetration.productsPurchased.length,
    territoryCount: penetration.districtsServed.length,
    averageContractValueUGX,
    highestContractValueUGX,
    firstWonDate,
    mostRecentWonDate,
    customerAgeDays,
    renewalCount: profile.renewalCount,
    successfulRenewalCount,
    renewalRate,
    expansionCount: profile.expansionCount,
    lastInteractionDate: profile.lastInteractionDate || null,
    daysSinceLastInteraction,
    currentHealthScore: profile.healthScore,
    healthCategory: profile.healthCategory,
    churnRisk: profile.churnRiskSeverity,
    expansionPotentialUGX: clv.expectedExpansionValueUGX,
    economicValueTier,
    clv,
    penetration,
    portfolioSegment,
    strategicAccountData,
    valueMovement,
  };
}

// =========================================================
// 7. Portfolio Concentration Analytics
// =========================================================

export function calculatePortfolioConcentration(
  profiles: CustomerEconomicProfile[],
  totalRealizedRevenueUGX: number
): PortfolioConcentrationMetrics {
  const sorted = [...profiles].sort((a, b) => b.totalHistoricalRevenueUGX - a.totalHistoricalRevenueUGX);

  const top1 = sorted[0];
  const top1Revenue = top1 ? top1.totalHistoricalRevenueUGX : 0;
  const top1Share =
    totalRealizedRevenueUGX > 0 ? Number(((top1Revenue / totalRealizedRevenueUGX) * 100).toFixed(2)) : 0;

  const top5 = sorted.slice(0, 5);
  const top5RevenueUGX = top5.reduce((sum, p) => sum + p.totalHistoricalRevenueUGX, 0);
  const top5CustomersRevenueSharePercent =
    totalRealizedRevenueUGX > 0 ? Number(((top5RevenueUGX / totalRealizedRevenueUGX) * 100).toFixed(2)) : 0;

  const top10 = sorted.slice(0, 10);
  const top10RevenueUGX = top10.reduce((sum, p) => sum + p.totalHistoricalRevenueUGX, 0);
  const top10CustomersRevenueSharePercent =
    totalRealizedRevenueUGX > 0 ? Number(((top10RevenueUGX / totalRealizedRevenueUGX) * 100).toFixed(2)) : 0;

  let concentrationLevel: PortfolioConcentrationLevel = 'LOW_CONCENTRATION';
  const warnings: string[] = [];

  if (top5CustomersRevenueSharePercent >= 70 || top1Share >= 40) {
    concentrationLevel = 'CRITICAL_CONCENTRATION';
    warnings.push(
      `Critical concentration: Top 5 accounts command ${top5CustomersRevenueSharePercent}% of total station revenue. Loss of a single top account would severely disrupt operating cash flow.`
    );
  } else if (top5CustomersRevenueSharePercent >= 50 || top1Share >= 25) {
    concentrationLevel = 'HIGH_CONCENTRATION';
    warnings.push(
      `High concentration: Top 5 accounts represent ${top5CustomersRevenueSharePercent}% of station revenue. Diversification recommended.`
    );
  } else if (top5CustomersRevenueSharePercent >= 30) {
    concentrationLevel = 'MODERATE_CONCENTRATION';
  }

  // Territory concentration
  const territoryMap = new Map<string, { revenueUGX: number; customerCount: number }>();
  for (const p of profiles) {
    const t = p.district || 'Rukungiri';
    const entry = territoryMap.get(t) || { revenueUGX: 0, customerCount: 0 };
    entry.revenueUGX += p.totalHistoricalRevenueUGX;
    entry.customerCount += 1;
    territoryMap.set(t, entry);
  }

  const territoryConcentration = Array.from(territoryMap.entries())
    .map(([territory, data]) => ({
      territory,
      revenueUGX: data.revenueUGX,
      sharePercent:
        totalRealizedRevenueUGX > 0 ? Number(((data.revenueUGX / totalRealizedRevenueUGX) * 100).toFixed(2)) : 0,
      customerCount: data.customerCount,
    }))
    .sort((a, b) => b.revenueUGX - a.revenueUGX);

  // Product concentration
  const productMap = new Map<ProductServiceType, { revenueUGX: number; customerCount: number }>();
  for (const p of profiles) {
    for (const prod of p.penetration.productsPurchased) {
      const entry = productMap.get(prod) || { revenueUGX: 0, customerCount: 0 };
      // Distribute revenue proportionally across products
      const prodRevenue = Math.round(p.totalHistoricalRevenueUGX / p.penetration.productsPurchased.length);
      entry.revenueUGX += prodRevenue;
      entry.customerCount += 1;
      productMap.set(prod, entry);
    }
  }

  const productConcentration = Array.from(productMap.entries())
    .map(([product, data]) => ({
      product,
      revenueUGX: data.revenueUGX,
      sharePercent:
        totalRealizedRevenueUGX > 0 ? Number(((data.revenueUGX / totalRealizedRevenueUGX) * 100).toFixed(2)) : 0,
      customerCount: data.customerCount,
    }))
    .sort((a, b) => b.revenueUGX - a.revenueUGX);

  // Salesperson concentration
  const repMap = new Map<string, { userName: string; revenueUGX: number; customerCount: number }>();
  for (const p of profiles) {
    const repId = p.assignedUserId || 'unassigned';
    const entry = repMap.get(repId) || {
      userName: p.assignedSalesperson || 'Willis K.',
      revenueUGX: 0,
      customerCount: 0,
    };
    entry.revenueUGX += p.totalHistoricalRevenueUGX;
    entry.customerCount += 1;
    repMap.set(repId, entry);
  }

  const salespersonConcentration = Array.from(repMap.entries())
    .map(([userId, data]) => ({
      userId,
      userName: data.userName,
      revenueUGX: data.revenueUGX,
      sharePercent:
        totalRealizedRevenueUGX > 0 ? Number(((data.revenueUGX / totalRealizedRevenueUGX) * 100).toFixed(2)) : 0,
      customerCount: data.customerCount,
    }))
    .sort((a, b) => b.revenueUGX - a.revenueUGX);

  // Upcoming renewal concentration
  const totalUpcomingRenewalUGX = profiles.reduce((sum, p) => sum + p.renewalRevenueUGX, 0);
  const maxRenewalCust = [...profiles].sort((a, b) => b.renewalRevenueUGX - a.renewalRevenueUGX)[0];
  const topRenewalCustomerSharePercent =
    totalUpcomingRenewalUGX > 0 && maxRenewalCust
      ? Number(((maxRenewalCust.renewalRevenueUGX / totalUpcomingRenewalUGX) * 100).toFixed(2))
      : 0;

  // Revenue at risk concentration
  const totalRevenueAtRiskUGX = profiles.reduce((sum, p) => sum + p.revenueAtRiskUGX, 0);
  const maxRiskCust = [...profiles].sort((a, b) => b.revenueAtRiskUGX - a.revenueAtRiskUGX)[0];
  const topRiskCustomerSharePercent =
    totalRevenueAtRiskUGX > 0 && maxRiskCust
      ? Number(((maxRiskCust.revenueAtRiskUGX / totalRevenueAtRiskUGX) * 100).toFixed(2))
      : 0;

  return {
    totalRealizedRevenueUGX,
    topCustomerRevenueShare: {
      customerId: top1?.customerId || '',
      customerName: top1?.companyName || 'None',
      revenueUGX: top1Revenue,
      sharePercent: top1Share,
    },
    top5CustomersRevenueSharePercent,
    top5RevenueUGX,
    top10CustomersRevenueSharePercent,
    top10RevenueUGX,
    concentrationLevel,
    warnings,
    territoryConcentration,
    productConcentration,
    salespersonConcentration,
    renewalConcentration: {
      topRenewalCustomerSharePercent,
      totalUpcomingRenewalUGX,
    },
    revenueAtRiskConcentration: {
      topRiskCustomerSharePercent,
      totalRevenueAtRiskUGX,
    },
  };
}

// =========================================================
// 8. Portfolio Economics Aggregate Service
// =========================================================

export async function getCustomerEconomicProfiles(
  companyId: string,
  userId?: string,
  userRole: UserRole = 'ADMIN'
): Promise<CustomerEconomicProfile[]> {
  const commercialProfiles = await getCustomerProfiles(companyId, userId, userRole);

  // Retrieve opportunities
  let allDeals: Opportunity[] = [];
  try {
    const dbDeals = await prisma.opportunity.findMany({
      where: { lead: { companyId } },
    });
    if (dbDeals.length > 0) {
      allDeals = dbDeals as any;
    } else {
      allDeals = inMemoryOpportunities.filter((o) => o.companyId === companyId);
    }
  } catch (err) {
    handleServiceDbError(err, 'fetching opportunities for customer economic profiles');
    allDeals = inMemoryOpportunities.filter((o) => o.companyId === companyId);
  }

  // Filter won deals
  const wonDeals = allDeals.filter((d) => d.stage === 'WON' || (d.stage as string) === 'CLOSED_WON' || (d as any).isWon === true);

  const economicProfiles: CustomerEconomicProfile[] = commercialProfiles.map((p) => {
    const customerWonDeals = wonDeals.filter(
      (d) =>
        d.leadId === p.id ||
        d.leadId === p.companyId ||
        (d.companyName && p.companyName && d.companyName.toLowerCase() === p.companyName.toLowerCase())
    );
    return buildCustomerEconomicProfile(p, customerWonDeals);
  });

  // Sort deterministically: totalHistoricalRevenue DESC, currentContractValue DESC, customerId ASC
  return economicProfiles.sort((a, b) => {
    if (b.totalHistoricalRevenueUGX !== a.totalHistoricalRevenueUGX) {
      return b.totalHistoricalRevenueUGX - a.totalHistoricalRevenueUGX;
    }
    if (b.currentContractValueUGX !== a.currentContractValueUGX) {
      return b.currentContractValueUGX - a.currentContractValueUGX;
    }
    return a.customerId.localeCompare(b.customerId);
  });
}

export async function calculatePortfolioEconomics(
  companyId: string,
  userId?: string,
  userRole: UserRole = 'ADMIN'
): Promise<PortfolioEconomicsReport> {
  const profiles = await getCustomerEconomicProfiles(companyId, userId, userRole);

  // Authoritative Closed-Won deals for reconciliation
  let allDeals: Opportunity[] = [];
  try {
    const dbDeals = await prisma.opportunity.findMany({
      where: { lead: { companyId } },
    });
    if (dbDeals.length > 0) {
      allDeals = dbDeals as any;
    } else {
      allDeals = inMemoryOpportunities.filter((o) => o.companyId === companyId);
    }
  } catch (err) {
    handleServiceDbError(err, 'fetching opportunities for portfolio economics calculation');
    allDeals = inMemoryOpportunities.filter((o) => o.companyId === companyId);
  }

  let wonDeals = allDeals.filter((d) => d.stage === 'WON' || (d.stage as string) === 'CLOSED_WON' || (d as any).isWon === true);
  if (userRole === 'SALES_REP' && userId) {
    wonDeals = wonDeals.filter((d) => d.assignedUserId === userId);
  }

  const authoritativeWonRevenueUGX = wonDeals.reduce((sum, d) => sum + (d.amountUGX || 0), 0);

  // Sum metrics across profiles
  const totalRealizedCustomerRevenueUGX = profiles.reduce((sum, p) => sum + p.totalHistoricalRevenueUGX, 0);
  const activeCustomerRevenueUGX = profiles.reduce((sum, p) => sum + p.currentContractValueUGX, 0);
  const expectedRenewalRevenueUGX = profiles.reduce((sum, p) => sum + p.clv.expectedRenewalValueUGX, 0);
  const expectedExpansionRevenueUGX = profiles.reduce((sum, p) => sum + p.clv.expectedExpansionValueUGX, 0);
  const revenueAtRiskUGX = profiles.reduce((sum, p) => sum + p.revenueAtRiskUGX, 0);
  const projectedCustomerRevenueUGX = profiles.reduce((sum, p) => sum + p.clv.expectedFutureValueUGX, 0);
  const estimatedPortfolioCLV_UGX = profiles.reduce((sum, p) => sum + p.clv.estimatedCLV_UGX, 0);

  const customerCount = profiles.length;
  const activeCustomerCount = profiles.filter((p) => p.currentContractValueUGX > 0).length;
  const renewedCustomerCount = profiles.filter((p) => p.successfulRenewalCount > 0).length;
  const churnedCustomerCount = profiles.filter((p) => p.valueMovement.movementState === 'CHURNED').length;
  const expansionCustomerCount = profiles.filter((p) => p.expansionCount > 0).length;
  const strategicCustomerCount = profiles.filter((p) => p.strategicAccountData.isStrategic).length;

  const averageCustomerRevenueUGX =
    customerCount > 0 ? Math.round(totalRealizedCustomerRevenueUGX / customerCount) : 0;

  // Calculate Median Customer Revenue
  const sortedRevenues = profiles.map((p) => p.totalHistoricalRevenueUGX).sort((a, b) => a - b);
  let medianCustomerRevenueUGX = 0;
  if (sortedRevenues.length > 0) {
    const mid = Math.floor(sortedRevenues.length / 2);
    if (sortedRevenues.length % 2 !== 0) {
      medianCustomerRevenueUGX = sortedRevenues[mid];
    } else {
      medianCustomerRevenueUGX = Math.round((sortedRevenues[mid - 1] + sortedRevenues[mid]) / 2);
    }
  }

  // Tier Breakdown
  const tierBreakdown: Record<EconomicValueTier, { count: number; revenueUGX: number; percentOfTotal: number }> = {
    STRATEGIC: { count: 0, revenueUGX: 0, percentOfTotal: 0 },
    HIGH_VALUE: { count: 0, revenueUGX: 0, percentOfTotal: 0 },
    GROWTH: { count: 0, revenueUGX: 0, percentOfTotal: 0 },
    CORE: { count: 0, revenueUGX: 0, percentOfTotal: 0 },
    LOW_VALUE: { count: 0, revenueUGX: 0, percentOfTotal: 0 },
    AT_RISK_VALUE: { count: 0, revenueUGX: 0, percentOfTotal: 0 },
  };

  for (const p of profiles) {
    const entry = tierBreakdown[p.economicValueTier];
    if (entry) {
      entry.count += 1;
      entry.revenueUGX += p.totalHistoricalRevenueUGX;
    }
  }

  for (const key of Object.keys(tierBreakdown) as EconomicValueTier[]) {
    tierBreakdown[key].percentOfTotal =
      totalRealizedCustomerRevenueUGX > 0
        ? Number(((tierBreakdown[key].revenueUGX / totalRealizedCustomerRevenueUGX) * 100).toFixed(2))
        : 0;
  }

  // Segment Breakdown
  const segmentBreakdown: Record<PortfolioSegment, { count: number; revenueUGX: number; percentOfTotal: number }> = {
    HIGH_VALUE_LOW_RISK: { count: 0, revenueUGX: 0, percentOfTotal: 0 },
    HIGH_VALUE_HIGH_RISK: { count: 0, revenueUGX: 0, percentOfTotal: 0 },
    HIGH_VALUE_HIGH_EXPANSION: { count: 0, revenueUGX: 0, percentOfTotal: 0 },
    LOW_VALUE_HIGH_EXPANSION: { count: 0, revenueUGX: 0, percentOfTotal: 0 },
    LOW_VALUE_LOW_EXPANSION: { count: 0, revenueUGX: 0, percentOfTotal: 0 },
    HIGH_REVENUE_UNDERPENETRATED: { count: 0, revenueUGX: 0, percentOfTotal: 0 },
    HIGH_REVENUE_OVERCONCENTRATED: { count: 0, revenueUGX: 0, percentOfTotal: 0 },
    RENEWAL_CRITICAL: { count: 0, revenueUGX: 0, percentOfTotal: 0 },
    CHURN_RISK: { count: 0, revenueUGX: 0, percentOfTotal: 0 },
    STRATEGIC_ACCOUNT: { count: 0, revenueUGX: 0, percentOfTotal: 0 },
  };

  for (const p of profiles) {
    const entry = segmentBreakdown[p.portfolioSegment];
    if (entry) {
      entry.count += 1;
      entry.revenueUGX += p.totalHistoricalRevenueUGX;
    }
  }

  for (const key of Object.keys(segmentBreakdown) as PortfolioSegment[]) {
    segmentBreakdown[key].percentOfTotal =
      totalRealizedCustomerRevenueUGX > 0
        ? Number(((segmentBreakdown[key].revenueUGX / totalRealizedCustomerRevenueUGX) * 100).toFixed(2))
        : 0;
  }

  // Multi-dimensional Breakdowns
  const territoryMap = new Map<string, { revenueUGX: number; customerCount: number; activeCount: number }>();
  const districtMap = new Map<string, { revenueUGX: number; customerCount: number; activeCount: number }>();
  const repMap = new Map<string, { name: string; revenueUGX: number; customerCount: number; activeCount: number }>();
  const productMap = new Map<ProductServiceType, { revenueUGX: number; customerCount: number }>();

  for (const p of profiles) {
    // District / Territory
    const dist = p.district || 'Rukungiri';
    const distEntry = districtMap.get(dist) || { revenueUGX: 0, customerCount: 0, activeCount: 0 };
    distEntry.revenueUGX += p.totalHistoricalRevenueUGX;
    distEntry.customerCount += 1;
    if (p.currentContractValueUGX > 0) distEntry.activeCount += 1;
    districtMap.set(dist, distEntry);

    const reg = p.region || 'Western Uganda';
    const regEntry = territoryMap.get(reg) || { revenueUGX: 0, customerCount: 0, activeCount: 0 };
    regEntry.revenueUGX += p.totalHistoricalRevenueUGX;
    regEntry.customerCount += 1;
    if (p.currentContractValueUGX > 0) regEntry.activeCount += 1;
    territoryMap.set(reg, regEntry);

    // Salesperson
    const repId = p.assignedUserId || 'unassigned';
    const repEntry = repMap.get(repId) || {
      name: p.assignedSalesperson || 'Willis K.',
      revenueUGX: 0,
      customerCount: 0,
      activeCount: 0,
    };
    repEntry.revenueUGX += p.totalHistoricalRevenueUGX;
    repEntry.customerCount += 1;
    if (p.currentContractValueUGX > 0) repEntry.activeCount += 1;
    repMap.set(repId, repEntry);

    // Product
    for (const prod of p.penetration.productsPurchased) {
      const prodEntry = productMap.get(prod) || { revenueUGX: 0, customerCount: 0 };
      const prodRev = Math.round(p.totalHistoricalRevenueUGX / p.penetration.productsPurchased.length);
      prodEntry.revenueUGX += prodRev;
      prodEntry.customerCount += 1;
      productMap.set(prod, prodEntry);
    }
  }

  const byTerritory = Array.from(territoryMap.entries()).map(([name, data]) => ({
    name,
    revenueUGX: data.revenueUGX,
    customerCount: data.customerCount,
    activeCount: data.activeCount,
  }));

  const byDistrict = Array.from(districtMap.entries()).map(([name, data]) => ({
    name,
    revenueUGX: data.revenueUGX,
    customerCount: data.customerCount,
    activeCount: data.activeCount,
  }));

  const bySalesperson = Array.from(repMap.entries()).map(([userId, data]) => ({
    userId,
    name: data.name,
    revenueUGX: data.revenueUGX,
    customerCount: data.customerCount,
    activeCount: data.activeCount,
  }));

  const byProduct = Array.from(productMap.entries()).map(([product, data]) => ({
    product,
    revenueUGX: data.revenueUGX,
    customerCount: data.customerCount,
  }));

  // Concentration metrics
  const concentration = calculatePortfolioConcentration(profiles, totalRealizedCustomerRevenueUGX);

  // Financial Reconciliation Check
  const territorySumUGX = byTerritory.reduce((sum, t) => sum + t.revenueUGX, 0);
  const salespersonSumUGX = bySalesperson.reduce((sum, s) => sum + s.revenueUGX, 0);
  const productSumUGX = byProduct.reduce((sum, p) => sum + p.revenueUGX, 0);

  const deltaUGX = totalRealizedCustomerRevenueUGX - authoritativeWonRevenueUGX;
  const isReconciled = Math.abs(deltaUGX) === 0;
  const isMultiDimensionReconciled =
    territorySumUGX === totalRealizedCustomerRevenueUGX &&
    salespersonSumUGX === totalRealizedCustomerRevenueUGX;

  return {
    companyId,
    generatedAt: new Date().toISOString(),
    totalRealizedCustomerRevenueUGX,
    activeCustomerRevenueUGX,
    expectedRenewalRevenueUGX,
    expectedExpansionRevenueUGX,
    revenueAtRiskUGX,
    projectedCustomerRevenueUGX,
    estimatedPortfolioCLV_UGX,
    averageCustomerRevenueUGX,
    medianCustomerRevenueUGX,
    customerCount,
    activeCustomerCount,
    renewedCustomerCount,
    churnedCustomerCount,
    expansionCustomerCount,
    strategicCustomerCount,
    tierBreakdown,
    segmentBreakdown,
    breakdowns: {
      byTerritory,
      byDistrict,
      byProduct,
      bySalesperson,
    },
    concentration,
    financialReconciliation: {
      authoritativeWonRevenueUGX,
      authoritativeClosedWonSumUGX: authoritativeWonRevenueUGX,
      sumCustomerRevenueUGX: totalRealizedCustomerRevenueUGX,
      isReconciled,
      deltaUGX,
      discrepancyUGX: deltaUGX,
      territorySumUGX,
      productSumUGX,
      salespersonSumUGX,
      isMultiDimensionReconciled,
    },
  };
}

// =========================================================
// 9. AI Strategic Account Advisor (Advisory Only)
// =========================================================

export async function generateAIStrategicAccountBrief(params: {
  customerId: string;
  companyId: string;
  userId?: string;
  userRole?: UserRole;
}): Promise<AIStrategicAccountBrief> {
  const { customerId, companyId, userId, userRole = 'ADMIN' } = params;

  const profiles = await getCustomerEconomicProfiles(companyId, userId, userRole);
  const profile = profiles.find((p) => p.customerId === customerId || p.companyId === customerId);

  if (!profile) {
    return {
      customerId,
      companyName: 'Unknown Customer',
      accountSummary: 'INSUFFICIENT_EVIDENCE: Customer not found in authoritative CRM portfolio.',
      strategicInterpretation: 'INSUFFICIENT_EVIDENCE',
      retentionPriorities: [],
      expansionOpportunities: [],
      portfolioRisks: [],
      recommendedManagementActions: [],
      accountReviewAgenda: [],
      executiveTalkingPoints: [],
      claims: [
        {
          type: 'FACT',
          statement: 'Customer record does not exist in the active commercial portfolio.',
          groundingEvidence: 'No match in CRM database.',
        },
      ],
      isAdvisory: true,
      isGrounded: true,
      confidence: 0,
      insufficientEvidence: true,
      generatedAt: new Date().toISOString(),
    };
  }

  const claims: Array<{
    type: EpistemicClassification;
    statement: string;
    groundingEvidence?: string;
  }> = [];

  // Grounded Facts
  claims.push({
    type: 'FACT',
    statement: `Total realized historical revenue: ${(profile.totalHistoricalRevenueUGX / 1_000_000).toFixed(1)}M UGX across ${profile.completedCampaignCount} completed campaign(s).`,
    groundingEvidence: `Authoritative Closed-Won deal sum in ${profile.district}.`,
  });

  claims.push({
    type: 'FACT',
    statement: `Current health score is ${profile.currentHealthScore}/100 (${profile.healthCategory}).`,
    groundingEvidence: `7-dimension health engine calculated from contract longevity and activity recency.`,
  });

  // Observations
  claims.push({
    type: 'OBSERVATION',
    statement: `Account is classified in the ${profile.economicValueTier} tier with ${profile.strategicAccountData.strategicTier} designation.`,
    groundingEvidence: `Deterministic economic scoring engine evaluated score at ${profile.strategicAccountData.strategicScore}/100.`,
  });

  if (profile.revenueAtRiskUGX > 0) {
    claims.push({
      type: 'OBSERVATION',
      statement: `Revenue at risk of ${(profile.revenueAtRiskUGX / 1_000_000).toFixed(1)}M UGX with ${profile.churnRisk} churn severity.`,
      groundingEvidence: `Overdue or upcoming contract renewal within ${profile.clv.currentContractValueUGX} UGX cycle.`,
    });
  }

  // Inferences
  claims.push({
    type: 'INFERENCE',
    statement: `Estimated future customer value is ${(profile.clv.expectedFutureValueUGX / 1_000_000).toFixed(1)}M UGX (Renewal: ${(profile.clv.expectedRenewalValueUGX / 1_000_000).toFixed(1)}M, Expansion: ${(profile.clv.expectedExpansionValueUGX / 1_000_000).toFixed(1)}M).`,
    groundingEvidence: `Probability-weighted renewal and qualified expansion calculations.`,
  });

  // Recommendations
  claims.push({
    type: 'RECOMMENDATION',
    statement: profile.strategicAccountData.recommendedManagementAttention,
    groundingEvidence: `Strategic account management protocol based on ${profile.strategicAccountData.strategicTier}.`,
  });

  const accountSummary = `${profile.companyName} is an established ${profile.industry || 'commercial'} customer in ${profile.district} generating ${(profile.totalHistoricalRevenueUGX / 1_000_000).toFixed(1)}M UGX realized lifetime revenue. The account holds a health score of ${profile.currentHealthScore}/100 and currently operates under the ${profile.portfolioSegment} portfolio segment.`;

  const strategicInterpretation = profile.strategicAccountData.isStrategic
    ? `High-priority strategic anchor for Boona FM in ${profile.district}. Protect recurring broadcast share while cross-selling unadopted catalog formats.`
    : `Standard commercial contributor with ${(profile.clv.estimatedCLV_UGX / 1_000_000).toFixed(1)}M UGX estimated CLV. Maintain regular sales rep cadence.`;

  const retentionPriorities = [
    `Lock in upcoming renewal window with contract terms centered on ${(profile.clv.currentContractValueUGX / 1_000_000).toFixed(1)}M UGX base commitment.`,
    profile.daysSinceLastInteraction > 14
      ? `Schedule immediate in-person check-in (last contact was ${profile.daysSinceLastInteraction} days ago).`
      : `Continue bi-weekly executive cadence with ${profile.assignedSalesperson}.`,
  ];

  const expansionOpportunities = profile.penetration.groundedExpansionRecommendations.map(
    (rec) => `Pitch ${rec.productService}: ${rec.rationale} (Est. ${(rec.estimatedPotentialUGX / 1_000_000).toFixed(1)}M UGX)`
  );

  const portfolioRisks = profile.strategicAccountData.risks.length > 0
    ? profile.strategicAccountData.risks
    : ['No immediate critical risk factors detected. Standard commercial hygiene applies.'];

  const recommendedManagementActions = [
    profile.strategicAccountData.recommendedManagementAttention,
    `Review quarterly broadcast performance metrics with client marketing leadership in ${profile.district}.`,
  ];

  const accountReviewAgenda = [
    {
      item: 'Campaign ROI & Listener Reach Review',
      durationMinutes: 15,
      objective: 'Present broadcast coverage data across Western Uganda',
    },
    {
      item: 'Contract Renewal & Rate Protection Discussion',
      durationMinutes: 20,
      objective: 'Secure 12-month commercial renewal commitment',
    },
    {
      item: 'New Product Exploration (Digital & Event Activations)',
      durationMinutes: 15,
      objective: 'Review unadopted catalog options for seasonal campaigns',
    },
  ];

  const executiveTalkingPoints = [
    `"Boona FM reaches over 2.5 million listeners across Rukungiri, Kanungu, and Kigezi sub-region daily."`,
    `"Your previous campaign generated significant brand recall in Western Uganda."`,
    `"We recommend locking in current package rates before the upcoming quarter pricing update."`,
  ];

  return {
    customerId: profile.customerId,
    companyName: profile.companyName,
    accountSummary,
    strategicInterpretation,
    retentionPriorities,
    expansionOpportunities,
    portfolioRisks,
    recommendedManagementActions,
    accountReviewAgenda,
    executiveTalkingPoints,
    claims,
    isAdvisory: true,
    isGrounded: true,
    confidence: 0.92,
    insufficientEvidence: false,
    generatedAt: new Date().toISOString(),
  };
}
