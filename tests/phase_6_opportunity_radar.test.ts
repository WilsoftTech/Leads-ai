import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../src/server/app';
import { generateToken, DEMO_USERS } from '../src/server/auth/authService';
import { 
  evaluateDeterministicRadarScore, 
  getDeterministicRadarItems, 
  getDailySalesPlan, 
  getPipelineHealthMetrics, 
  getRevenueOutlook, 
  getQuotaRiskMetrics, 
  getTerritoryRadarMetrics, 
  getProductRadarMetrics, 
  getActivityEffectivenessMetrics,
  RADAR_THRESHOLDS
} from '../src/server/services/opportunityRadarService';
import { executeSalesManagerBrief, resetInMemorySalesManagerAICache } from '../src/server/services/salesManagerAIService';
import { AISalesManagerBriefSchema } from '../src/server/ai/salesManagerSchema';
import { MockClaudeProvider, setCustomAIResearchProvider } from '../src/server/ai/claudeProvider';
import { inMemoryOpportunities } from '../src/server/services/opportunityService';
import { inMemoryLeads } from '../src/server/services/leadService';
import { inMemoryFollowUps } from '../src/server/services/activityService';

process.env.AUTH_SECRET = 'secure_test_auth_secret_for_vitest_runs_only_2026';

const app = createExpressApp();
const repUser = DEMO_USERS.find((u) => u.role === 'SALES_REP')!;
const managerUser = DEMO_USERS.find((u) => u.role === 'SALES_MANAGER')!;
const repToken = generateToken(repUser);
const managerToken = generateToken(managerUser);

describe('Phase 6: Opportunity Radar & AI Sales Manager Test Suite', () => {
  beforeEach(() => {
    process.env.AUTH_SECRET = 'secure_test_auth_secret_for_vitest_runs_only_2026';
    setCustomAIResearchProvider(new MockClaudeProvider());
    resetInMemorySalesManagerAICache();
  });

  // =========================================================================
  // 1. Deterministic Opportunity Radar Scoring Engine
  // =========================================================================
  describe('1. Deterministic Opportunity Radar Scoring Engine', () => {
    it('calculates deterministic priority scores reproducibly given identical inputs', () => {
      const input = {
        leadScore: 80,
        dealValueUGX: 15_000_000,
        stage: 'PROPOSAL' as const,
        daysSinceActivity: 8,
        daysInStage: 8,
        followUpStatus: 'OVERDUE' as const,
        hasAdvertisingTrigger: true,
        isCoreDistrict: true,
        isHighB2C: true,
      };

      const eval1 = evaluateDeterministicRadarScore(input);
      const eval2 = evaluateDeterministicRadarScore(input);

      expect(eval1.priorityScore).toBe(eval2.priorityScore);
      expect(eval1.priorityLevel).toBe('CRITICAL');
      expect(eval1.urgency).toBe('IMMEDIATE');
      expect(eval1.primaryType).toBe('OVERDUE_FOLLOWUP');
      expect(eval1.evidence).toContain('High commercial value: 15.0M UGX');
    });

    it('classifies high-value quiet opportunities correctly', () => {
      const evalResult = evaluateDeterministicRadarScore({
        leadScore: 70,
        dealValueUGX: 12_000_000,
        stage: 'ENGAGED' as const,
        daysSinceActivity: 9,
        daysInStage: 4,
        followUpStatus: 'FUTURE' as const,
        hasAdvertisingTrigger: false,
        isCoreDistrict: true,
        isHighB2C: false,
      });

      expect(evalResult.primaryType).toBe('QUIET_HIGH_VALUE');
      expect(evalResult.reasons[0]).toContain('High-value opportunity (12.0M UGX) has gone quiet');
    });

    it('identifies stalled proposals based on configurable threshold', () => {
      const evalResult = evaluateDeterministicRadarScore({
        leadScore: 60,
        dealValueUGX: 5_000_000,
        stage: 'PROPOSAL' as const,
        daysSinceActivity: RADAR_THRESHOLDS.PROPOSAL_STALL_DAYS + 1,
        daysInStage: RADAR_THRESHOLDS.PROPOSAL_STALL_DAYS + 1,
        followUpStatus: 'NONE' as const,
        hasAdvertisingTrigger: false,
        isCoreDistrict: false,
        isHighB2C: false,
      });

      expect(evalResult.primaryType).toBe('PROPOSAL_AT_RISK');
    });

    it('sorts radar items strictly by priorityScore DESC, expectedValue DESC, id ASC', async () => {
      const items = await getDeterministicRadarItems({ limit: 10 });
      expect(items.length).toBeGreaterThan(0);

      for (let i = 0; i < items.length - 1; i++) {
        const curr = items[i];
        const next = items[i + 1];

        if (curr.priorityScore !== next.priorityScore) {
          expect(curr.priorityScore).toBeGreaterThanOrEqual(next.priorityScore);
        } else if (curr.expectedValue !== next.expectedValue) {
          expect(curr.expectedValue).toBeGreaterThanOrEqual(next.expectedValue);
        } else {
          expect(curr.id.localeCompare(next.id)).toBeLessThanOrEqual(0);
        }
      }
    });
  });

  // =========================================================================
  // 2. Daily Sales Plan (Today's Top 5 Priorities)
  // =========================================================================
  describe("2. Daily Sales Plan (Today's Top 5 Priorities)", () => {
    it("builds today's sales plan with top 5 ranked priorities and stats", async () => {
      const plan = await getDailySalesPlan('demo_user_rep_1', 'SALES_REP');

      expect(plan).toHaveProperty('date');
      expect(plan.topPriorities.length).toBeLessThanOrEqual(5);
      expect(plan.topPriorities[0].rank).toBe(1);
      expect(plan.todayStats.totalExpectedValueUGX).toBeGreaterThan(0);
      expect(plan.todayStats.actionsCount).toBe(plan.topPriorities.length);
    });

    it('provides concrete action labels and channels for each top priority item', async () => {
      const plan = await getDailySalesPlan('demo_user_rep_1', 'SALES_REP');
      for (const item of plan.topPriorities) {
        expect(item.recommendedAction).toBeDefined();
        expect(['PHONE', 'WHATSAPP', 'MEETING', 'EMAIL', 'PROPOSAL']).toContain(item.suggestedChannel);
        expect(item.expectedValue).toBeGreaterThan(0);
      }
    });
  });

  // =========================================================================
  // 3. Pipeline Health & Velocity Analytics
  // =========================================================================
  describe('3. Pipeline Health & Velocity Analytics', () => {
    it('computes aggregated pipeline value, weighted value, and coverage ratio', async () => {
      const health = await getPipelineHealthMetrics('demo_user_manager', 'SALES_MANAGER');

      expect(health.totalPipelineUGX).toBeGreaterThanOrEqual(0);
      expect(health.totalWeightedPipelineUGX).toBeGreaterThanOrEqual(0);
      expect(health.stageDistribution.length).toBeGreaterThan(0);
      expect(health.pipelineCoverageRatio).toBeGreaterThan(0);
      expect(health.winRatePercent).toBeGreaterThanOrEqual(0);
      expect(health.winRatePercent).toBeLessThanOrEqual(100);
    });
  });

  // =========================================================================
  // 4. Revenue Outlook & Quota Risk
  // =========================================================================
  describe('4. Revenue Outlook & Quota Risk', () => {
    it('calculates monthly target attainment and forecasted revenue accurately', async () => {
      const outlook = await getRevenueOutlook('demo_user_manager', 'SALES_MANAGER');

      expect(outlook.monthlyTargetUGX).toBe(50_000_000);
      expect(outlook.targetAttainmentPercent).toBeGreaterThanOrEqual(0);
      expect(outlook.forecastedAttainmentPercent).toBeGreaterThanOrEqual(outlook.targetAttainmentPercent);
      expect(outlook.projectedRevenueGapUGX).toBeGreaterThanOrEqual(0);
    });

    it('evaluates rep quota attainment and risk levels', async () => {
      const riskMetrics = await getQuotaRiskMetrics('demo_user_manager', 'SALES_MANAGER');

      expect(riskMetrics.length).toBeGreaterThan(0);
      for (const rep of riskMetrics) {
        expect(rep.monthlyQuotaUGX).toBeGreaterThan(0);
        expect(['ON_TRACK', 'MODERATE_RISK', 'HIGH_RISK', 'CRITICAL_RISK']).toContain(rep.riskLevel);
        expect(rep.pipelineCoverage).toBeGreaterThanOrEqual(0);
      }
    });
  });

  // =========================================================================
  // 5. Territory & Product Mix Radar
  // =========================================================================
  describe('5. Territory & Product Mix Radar', () => {
    it('calculates territory metrics and attention level for Western Uganda districts', async () => {
      const territories = await getTerritoryRadarMetrics('demo_user_manager', 'SALES_MANAGER');

      expect(territories.length).toBeGreaterThan(0);
      const mbarara = territories.find(t => t.district.toLowerCase().includes('mbarara'));
      expect(mbarara).toBeDefined();
      expect(['NORMAL', 'ATTENTION_NEEDED', 'CRITICAL']).toContain(mbarara?.attentionLevel);
    });

    it('breaks down commercial performance by broadcast product service', async () => {
      const products = await getProductRadarMetrics('demo_user_manager', 'SALES_MANAGER');

      expect(products.length).toBeGreaterThan(0);
      const spots = products.find(p => p.product === 'SPOT_CAMPAIGN');
      expect(spots).toBeDefined();
      expect(spots?.winRatePercent).toBeGreaterThanOrEqual(0);
    });
  });

  // =========================================================================
  // 6. Sales Activity Channel Effectiveness & Correlation Guardrails
  // =========================================================================
  describe('6. Sales Activity Channel Effectiveness', () => {
    it('tracks response and conversion rates by channel with correlation disclaimer', async () => {
      const metrics = await getActivityEffectivenessMetrics('demo_user_manager', 'SALES_MANAGER');

      expect(metrics.length).toBeGreaterThan(0);
      for (const m of metrics) {
        expect(m.responseRatePercent).toBeGreaterThanOrEqual(0);
        expect(m.noteOnCausation).toContain('correlation, not isolated causation');
      }
    });
  });

  // =========================================================================
  // 7. AI Sales Manager Brief (Advisory & Non-Mutating)
  // =========================================================================
  describe('7. AI Sales Manager Brief (Advisory & Non-Mutating)', () => {
    it('generates an advisory executive brief validated by Zod schema', async () => {
      const brief = await executeSalesManagerBrief({
        userId: 'demo_user_manager',
        userRole: 'SALES_MANAGER',
        forceRefresh: true,
      });

      expect(brief).toBeDefined();
      expect(brief.isAdvisory).toBe(true);
      expect(brief.priorities.length).toBeGreaterThan(0);
      expect(brief.risks.length).toBeGreaterThan(0);
      expect(brief.recommendations.length).toBeGreaterThan(0);

      // Validate with schema
      const parseResult = AISalesManagerBriefSchema.safeParse(brief);
      expect(parseResult.success).toBe(true);
    });

    it('guarantees ZERO CRM record mutations during AI brief generation', async () => {
      const oppsCountBefore = inMemoryOpportunities.length;
      const leadsCountBefore = inMemoryLeads.length;
      const firstLeadScoreBefore = inMemoryLeads[0]?.calculatedScore;

      await executeSalesManagerBrief({
        userId: 'demo_user_manager',
        userRole: 'SALES_MANAGER',
        forceRefresh: true,
      });

      expect(inMemoryOpportunities.length).toBe(oppsCountBefore);
      expect(inMemoryLeads.length).toBe(leadsCountBefore);
      expect(inMemoryLeads[0]?.calculatedScore).toBe(firstLeadScoreBefore);
    });
  });

  // =========================================================================
  // 8. REST API Endpoints Integration
  // =========================================================================
  describe('8. REST API Endpoints Integration', () => {
    it('GET /api/radar/today returns 200 and DailySalesPlan', async () => {
      const res = await request(app)
        .get('/api/radar/today')
        .set('Authorization', `Bearer ${managerToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.plan).toBeDefined();
      expect(res.body.plan.topPriorities).toBeInstanceOf(Array);
    });

    it('GET /api/radar/items returns 200 and ranked radar items', async () => {
      const res = await request(app)
        .get('/api/radar/items')
        .set('Authorization', `Bearer ${managerToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.items).toBeInstanceOf(Array);
    });

    it('GET /api/radar/pipeline-health returns 200 and health metrics', async () => {
      const res = await request(app)
        .get('/api/radar/pipeline-health')
        .set('Authorization', `Bearer ${managerToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.pipelineHealth.totalPipelineUGX).toBeGreaterThanOrEqual(0);
    });

    it('GET /api/radar/revenue-outlook returns 200 and outlook metrics', async () => {
      const res = await request(app)
        .get('/api/radar/revenue-outlook')
        .set('Authorization', `Bearer ${managerToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.revenueOutlook.monthlyTargetUGX).toBeGreaterThan(0);
    });

    it('GET /api/radar/quota-risk returns 200 and quota risk array', async () => {
      const res = await request(app)
        .get('/api/radar/quota-risk')
        .set('Authorization', `Bearer ${managerToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.quotaRisk).toBeInstanceOf(Array);
    });

    it('GET /api/radar/territories returns 200 and territory metrics', async () => {
      const res = await request(app)
        .get('/api/radar/territories')
        .set('Authorization', `Bearer ${managerToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.territories).toBeInstanceOf(Array);
    });

    it('GET /api/radar/products returns 200 and product mix metrics', async () => {
      const res = await request(app)
        .get('/api/radar/products')
        .set('Authorization', `Bearer ${managerToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.products).toBeInstanceOf(Array);
    });

    it('GET /api/radar/activity-effectiveness returns 200 and channel analytics', async () => {
      const res = await request(app)
        .get('/api/radar/activity-effectiveness')
        .set('Authorization', `Bearer ${managerToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.activityEffectiveness).toBeInstanceOf(Array);
    });

    it('POST /api/radar/ai-brief returns 200 and executive brief', async () => {
      const res = await request(app)
        .post('/api/radar/ai-brief')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({ forceRefresh: true });
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.brief.isAdvisory).toBe(true);
      expect(res.body.brief.summary).toBeDefined();
    });
  });
});
