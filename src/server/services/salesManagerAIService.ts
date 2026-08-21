import { AISalesManagerBrief, UserRole } from '../../types';
import { getAIResearchProvider } from '../ai/claudeProvider';
import { AISalesManagerBriefSchema } from '../ai/salesManagerSchema';
import {
  getDeterministicRadarItems,
  getPipelineHealthMetrics,
  getRevenueOutlook,
  getQuotaRiskMetrics,
  getTerritoryRadarMetrics,
  getProductRadarMetrics,
  getActivityEffectivenessMetrics,
} from './opportunityRadarService';

// In-flight concurrency lock to prevent duplicate simultaneous generation calls
const inFlightManagerBriefJobs = new Map<string, Promise<AISalesManagerBrief>>();

// In-memory cache map for recent AI Sales Manager briefs (isolated per user/role/date, 30m TTL)
const cachedManagerBriefsMap = new Map<string, { brief: AISalesManagerBrief; expiresAt: number }>();

export function resetInMemorySalesManagerAICache(): void {
  cachedManagerBriefsMap.clear();
  inFlightManagerBriefJobs.clear();
}

/**
 * Assembles deterministic CRM context and generates an advisory AI Sales Manager Brief.
 * Strictly guarantees ZERO mutation of any CRM entities, scores, stages, or financial records.
 */
export async function executeSalesManagerBrief(params: {
  userId?: string;
  userRole?: UserRole;
  forceRefresh?: boolean;
}): Promise<AISalesManagerBrief> {
  const userRole = params.userRole || 'SALES_MANAGER';
  const userId = params.userId || 'system_manager';
  const todayDate = new Date().toISOString().split('T')[0];
  const cacheKey = `${todayDate}-${userRole}-${userRole === 'SALES_REP' ? userId : 'station'}`;

  // Prune expired cache entries
  const now = Date.now();
  for (const [k, v] of cachedManagerBriefsMap.entries()) {
    if (v.expiresAt <= now) {
      cachedManagerBriefsMap.delete(k);
    }
  }

  // Check cache unless force refresh requested
  if (!params.forceRefresh && cachedManagerBriefsMap.has(cacheKey)) {
    const entry = cachedManagerBriefsMap.get(cacheKey)!;
    if (entry.expiresAt > now) {
      return entry.brief;
    }
  }

  // Deduplicate in-flight jobs
  if (inFlightManagerBriefJobs.has(cacheKey)) {
    return inFlightManagerBriefJobs.get(cacheKey)!;
  }

  const jobPromise = (async () => {
    try {
      // 1. Gather all deterministic inputs
      const [
        topRadarItems,
        pipelineHealth,
        revenueOutlook,
        quotaRisk,
        territoryMetrics,
        productMetrics,
        activityMetrics,
      ] = await Promise.all([
        getDeterministicRadarItems({ userId, userRole, limit: 10 }),
        getPipelineHealthMetrics(userId, userRole),
        getRevenueOutlook(userId, userRole),
        getQuotaRiskMetrics(userId, userRole),
        getTerritoryRadarMetrics(userId, userRole),
        getProductRadarMetrics(userId, userRole),
        getActivityEffectivenessMetrics(userId, userRole),
      ]);

      // 2. Build summarized context for AI (sanitized, no secrets or raw tokens)
      const context = {
        date: todayDate,
        userRole,
        topRadarItems: topRadarItems.map((item) => ({
          companyName: item.companyName,
          type: item.type,
          priorityScore: item.priorityScore,
          expectedValue: item.expectedValue,
          urgency: item.urgency,
          stage: item.stage,
          territory: item.territory,
          reason: item.reason,
          recommendedAction: item.recommendedAction.label,
        })),
        pipelineHealth: {
          totalPipelineUGX: pipelineHealth.totalPipelineUGX,
          totalWeightedPipelineUGX: pipelineHealth.totalWeightedPipelineUGX,
          closedWonRevenueUGX: pipelineHealth.closedWonRevenueUGX,
          pipelineCoverageRatio: pipelineHealth.pipelineCoverageRatio,
          stalledCount: pipelineHealth.stalledOpportunitiesCount,
          winRatePercent: pipelineHealth.winRatePercent,
        },
        revenueOutlook: {
          closedWonMonthToDateUGX: revenueOutlook.closedWonMonthToDateUGX,
          expectedNearTermRevenueUGX: revenueOutlook.expectedNearTermRevenueUGX,
          monthlyTargetUGX: revenueOutlook.monthlyTargetUGX,
          forecastedAttainmentPercent: revenueOutlook.forecastedAttainmentPercent,
          projectedRevenueGapUGX: revenueOutlook.projectedRevenueGapUGX,
        },
        quotaRisk: quotaRisk.map((r) => ({
          repName: r.repName,
          attainmentPercent: r.attainmentPercent,
          expectedGapUGX: r.expectedGapUGX,
          riskLevel: r.riskLevel,
        })),
        territoryMetrics: territoryMetrics.slice(0, 5).map((t) => ({
          district: t.district,
          wonRevenueUGX: t.wonRevenueUGX,
          pipelineUGX: t.pipelineUGX,
          attentionLevel: t.attentionLevel,
        })),
        productMetrics: productMetrics.slice(0, 4).map((p) => ({
          label: p.label,
          wonRevenueUGX: p.wonRevenueUGX,
          winRatePercent: p.winRatePercent,
        })),
        activityMetrics: activityMetrics.map((a) => ({
          label: a.label,
          totalActivities: a.totalActivities,
          responseRatePercent: a.responseRatePercent,
          wonConversionPercent: a.wonConversionPercent,
        })),
      };

      // 3. Invoke provider
      const provider = getAIResearchProvider();
      let briefResult: any;

      if (provider.generateSalesManagerBrief) {
        const res = await provider.generateSalesManagerBrief(context);
        briefResult = res.brief;
      } else {
        // Fallback to offline brief generator
        const res = await new (await import('../ai/claudeProvider')).MockClaudeProvider().generateSalesManagerBrief(context);
        briefResult = res.brief;
      }

      // 4. Validate output with Zod
      const validated = AISalesManagerBriefSchema.parse({
        ...briefResult,
        id: `brief-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        generatedAt: new Date().toISOString(),
        isAdvisory: true,
      });

      const finalBrief: AISalesManagerBrief = {
        id: validated.id || `brief-${Date.now()}`,
        generatedAt: validated.generatedAt || new Date().toISOString(),
        summary: validated.summary,
        priorities: validated.priorities,
        risks: validated.risks,
        opportunities: validated.opportunities,
        territoryInsights: validated.territoryInsights,
        activityInsights: validated.activityInsights,
        recommendations: validated.recommendations,
        uncertainties: validated.uncertainties,
        confidence: validated.confidence,
        isAdvisory: true,
      };

      // Cache for 30 minutes
      cachedManagerBriefsMap.set(cacheKey, {
        brief: finalBrief,
        expiresAt: Date.now() + 30 * 60 * 1000,
      });

      return finalBrief;
    } finally {
      inFlightManagerBriefJobs.delete(cacheKey);
    }
  })();

  inFlightManagerBriefJobs.set(cacheKey, jobPromise);
  return jobPromise;
}
