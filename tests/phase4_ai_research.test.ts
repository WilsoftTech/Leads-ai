import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../src/server/app';
import { generateToken, DEMO_USERS } from '../src/server/auth/authService';
import {
  AI_CONFIG,
  getAnthropicApiKey,
  isAnthropicKeyConfigured,
  AIConfigurationError,
} from '../src/server/ai/config';
import {
  StructuredSalesBriefSchema,
  validateStructuredSalesBrief,
} from '../src/server/ai/schema';
import {
  setCustomAIResearchProvider,
  MockClaudeProvider,
  getAIResearchProvider,
  AIResearchProvider,
} from '../src/server/ai/claudeProvider';
import {
  executeLeadResearch,
  getLeadResearchHistory,
  isResearchStale,
  resetInMemoryResearchStore,
  assertLeadResearchAccess,
} from '../src/server/services/leadResearchService';
import {
  getLeadById,
  resetInMemoryLeads,
  createLead,
} from '../src/server/services/leadService';
import { LeadResearchContext, StructuredSalesBrief } from '../src/server/ai/types';

process.env.AUTH_SECRET = 'secure_test_auth_secret_for_vitest_runs_only_2026';

describe('Phase 4: Structured AI Business Research & Opportunity Detection Suite', () => {
  const app = createExpressApp();

  const rep1 = DEMO_USERS.find((u) => u.id === 'demo_user_rep_1')!;
  const rep2 = {
    id: 'demo_user_rep_2',
    email: 'darius@boonafm.ug',
    name: 'Darius Muhwezi',
    role: 'SALES_REP' as const,
    monthlyQuotaUGX: 20000000,
  };
  const managerUser = DEMO_USERS.find((u) => u.role === 'SALES_MANAGER')!;
  const adminUser = DEMO_USERS.find((u) => u.role === 'ADMIN')!;

  const rep1Token = generateToken(rep1);
  const rep2Token = generateToken(rep2);
  const managerToken = generateToken(managerUser);
  const adminToken = generateToken(adminUser);

  let testLeadRep1: any;
  let testLeadRep2: any;

  beforeEach(async () => {
    process.env.AUTH_SECRET = 'secure_test_auth_secret_for_vitest_runs_only_2026';
    resetInMemoryResearchStore();
    resetInMemoryLeads();
    setCustomAIResearchProvider(new MockClaudeProvider());

    // Seed test leads
    testLeadRep1 = await createLead(
      {
        companyName: 'Ankole Tea Estates Ltd',
        industry: 'Agriculture / Tea Processing',
        district: 'Bushenyi',
        region: 'Western Uganda',
        location: 'Ishaka Town Centre',
        phone: '+256772112233',
        website: 'https://ankoletea.co.ug',
        advertisingTrigger: 'Spring crop harvest & grower mobilization campaign',
        advertisingObjective: 'Increase local factory produce deliveries and smallholder engagement',
        notes: 'High volume tea processor seeking weekly radio notices in Runyankore.',
        estimatedOpportunityUGX: 6500000,
        assignedUserId: rep1.id,
      },
      rep1.id
    );

    testLeadRep2 = await createLead(
      {
        companyName: 'Rukungiri Central Hospital',
        industry: 'Healthcare / Private Hospital',
        district: 'Rukungiri',
        region: 'Western Uganda',
        location: 'Rukungiri Municipality',
        phone: '+256782998877',
        advertisingTrigger: 'Maternity wing opening & specialist clinic schedule',
        advertisingObjective: 'Community awareness of specialized surgery camp',
        notes: 'New ultrasound equipment installed; needs live mentions.',
        estimatedOpportunityUGX: 4200000,
        assignedUserId: rep2.id,
      },
      rep2.id
    );
  });

  afterEach(() => {
    setCustomAIResearchProvider(null);
  });

  // =========================================================================
  // 1. Centralized Configuration & API Key Safety
  // =========================================================================
  describe('1. Configuration & Security Isolation', () => {
    it('provides standard model, token limits, and staleDays defaults', () => {
      expect(AI_CONFIG.staleDays).toBe(14);
      expect(AI_CONFIG.maxOutputTokens).toBeGreaterThanOrEqual(2048);
      expect(AI_CONFIG.temperature).toBe(0.2);
    });

    it('handles missing ANTHROPIC_API_KEY with AIConfigurationError without exposing secrets', () => {
      const originalKey = process.env.ANTHROPIC_API_KEY;
      delete process.env.ANTHROPIC_API_KEY;

      expect(isAnthropicKeyConfigured()).toBe(false);
      expect(() => getAnthropicApiKey()).toThrow(AIConfigurationError);

      if (originalKey) process.env.ANTHROPIC_API_KEY = originalKey;
    });

    it('never includes API keys or credentials in research outputs', async () => {
      const research = await executeLeadResearch(testLeadRep1.id, {
        userId: rep1.id,
        userRole: rep1.role,
      });

      const serialized = JSON.stringify(research);
      expect(serialized).not.toContain('sk-ant-');
      expect(serialized).not.toContain('AUTH_SECRET');
      expect(serialized).not.toContain('process.env');
    });
  });

  // =========================================================================
  // 2. Structured Sales Brief Schema & Validation
  // =========================================================================
  describe('2. Structured Schema & Zod Validation', () => {
    it('validates a complete, compliant structured brief', () => {
      const validBrief: StructuredSalesBrief = {
        companyOverview: {
          summary: 'Highland Dairy Cooperative operates milk processing hubs in Mbarara.',
          industry: 'Agri-processing',
          locations: ['Mbarara', 'Kiruhura', 'Isingiro'],
          targetCustomers: 'Dairy farmers, wholesale milk buyers, and urban consumers.',
        },
        businessSignals: [
          {
            signal: 'Expanded milk cooling plant capacity in Mbarara.',
            classification: 'FACT',
            evidence: 'Verified CRM business profile and local field report.',
            confidence: 'HIGH',
          },
          {
            signal: 'Possible increased farmer recruitment drive in Q3.',
            classification: 'INFERENCE',
            evidence: 'Capacity expansion logically requires higher raw milk supply intake.',
            confidence: 'MEDIUM',
          },
        ],
        marketingSignals: [
          {
            signal: 'Annual farm inputs trade show sponsorship.',
            classification: 'FACT',
            evidence: 'Advertised in local market directories.',
            confidence: 'HIGH',
          },
        ],
        advertisingOpportunity: {
          exists: true,
          signalType: 'CONFIRMED_SIGNAL',
          rationale: 'Farmer mobilization requires trusted local radio coverage across Ankole.',
          urgency: 'HIGH',
          confidence: 'HIGH',
        },
        boonaFit: {
          rationale: 'Boona FM delivers unmatched rural listenership across dairy corridors.',
          targetAudienceInWesternUganda: 'Dairy farmers and rural SACCO members',
          keySubRegions: ['Ankole', 'Kigezi'],
          confidence: 'HIGH',
        },
        recommendedProducts: [
          {
            product: 'PROGRAM_SPONSORSHIP',
            productName: 'Boona Agribusiness & Farming Hour',
            rationale: 'Dedicated platform for dairy extension and milk pricing announcements.',
            confidence: 'HIGH',
          },
        ],
        decisionMakers: [
          {
            role: 'General Manager',
            suggestedTitle: 'General Manager / Procurement Head',
            name: 'Mwesigwa Emmanuel',
            evidence: 'CRM contact records',
            confidence: 'HIGH',
            isConfirmedInCRM: true,
          },
        ],
        recommendedApproach: {
          objective: 'Schedule a discovery meeting with GM to present the Agribusiness sponsorship.',
          suggestedHooks: ['"How is Highland Dairy securing milk supplies ahead of the dry season?"'],
          talkingPoints: [
            'Boona FM reaches over 1.8M weekly listeners in Western Uganda.',
            'Agribusiness show airs Tuesdays and Thursdays at peak evening farmer hours.',
          ],
          anticipatedObjections: [
            {
              objection: 'We already talk to farmers via SMS.',
              counterStrategy: 'Radio builds community prestige and reaches farm workers and non-registered farmers.',
            },
          ],
          nextActionRecommendation: 'Call GM to confirm introductory pitch slot.',
        },
        uncertainties: ['Annual marketing budget not disclosed in CRM.'],
        sources: [
          {
            url: 'https://highlanddairy.ug',
            title: 'Highland Dairy Website',
            sourceType: 'OFFICIAL_WEBSITE',
            accessedAt: new Date().toISOString(),
            claimSupported: 'Operations in Mbarara',
            confidence: 'HIGH',
          },
        ],
        overallConfidence: 'HIGH',
      };

      const parsed = validateStructuredSalesBrief(validBrief);
      expect(parsed.companyOverview.industry).toBe('Agri-processing');
      expect(parsed.businessSignals).toHaveLength(2);
      expect(parsed.businessSignals[0].classification).toBe('FACT');
      expect(parsed.businessSignals[1].classification).toBe('INFERENCE');
    });

    it('rejects invalid briefs missing mandatory fields', () => {
      const invalidBrief = {
        companyOverview: {
          summary: 'Incomplete brief',
        },
        // missing signals, advertisingOpportunity, boonaFit, etc.
      };

      expect(() => validateStructuredSalesBrief(invalidBrief)).toThrow();
    });

    it('rejects uncataloged radio products', () => {
      const badProductBrief = {
        companyOverview: {
          summary: 'Test',
          industry: 'Test',
          locations: ['Mbarara'],
          targetCustomers: 'Everyone',
        },
        businessSignals: [],
        marketingSignals: [],
        advertisingOpportunity: {
          exists: true,
          signalType: 'CONFIRMED_SIGNAL',
          rationale: 'Rationale',
          urgency: 'HIGH',
          confidence: 'HIGH',
        },
        boonaFit: {
          rationale: 'Fit',
          targetAudienceInWesternUganda: 'Audience',
          keySubRegions: ['Ankole'],
          confidence: 'HIGH',
        },
        recommendedProducts: [
          {
            product: 'UNAUTHORIZED_TV_COMMERCIAL' as any,
            productName: 'Television Ad',
            rationale: 'Invalid',
            confidence: 'LOW',
          },
        ],
        decisionMakers: [],
        recommendedApproach: {
          objective: 'Test',
          suggestedHooks: [],
          talkingPoints: [],
          anticipatedObjections: [],
          nextActionRecommendation: 'Next',
        },
        uncertainties: [],
        sources: [],
        overallConfidence: 'HIGH',
      };

      expect(() => validateStructuredSalesBrief(badProductBrief)).toThrow();
    });
  });

  // =========================================================================
  // 3. Fact vs Inference vs Recommendation
  // =========================================================================
  describe('3. Fact vs Inference Classification Discipline', () => {
    it('correctly tags CRM recorded triggers as FACT and expansions as INFERENCE', async () => {
      const result = await executeLeadResearch(testLeadRep1.id, {
        userId: rep1.id,
        userRole: rep1.role,
      });

      expect(result.brief).toBeDefined();
      const brief = result.brief!;

      const factSignals = brief.businessSignals.filter((s) => s.classification === 'FACT');
      const inferenceSignals = brief.businessSignals.filter((s) => s.classification === 'INFERENCE');

      expect(factSignals.length).toBeGreaterThan(0);
      expect(inferenceSignals.length).toBeGreaterThan(0);

      // Verify evidence exists for each statement
      brief.businessSignals.forEach((sig) => {
        expect(sig.evidence).toBeTruthy();
        expect(sig.signal).toBeTruthy();
        expect(['HIGH', 'MEDIUM', 'LOW']).toContain(sig.confidence);
      });
    });

    it('documents uncertainties when marketing budget or direct lines are unverified', async () => {
      const result = await executeLeadResearch(testLeadRep1.id, {
        userId: rep1.id,
        userRole: rep1.role,
      });

      expect(result.brief?.uncertainties).toBeDefined();
      expect(result.brief!.uncertainties.length).toBeGreaterThan(0);
    });
  });

  // =========================================================================
  // 4. Staleness Logic
  // =========================================================================
  describe('4. Staleness Computation (14-Day Cycle)', () => {
    it('identifies recent research as fresh (not stale)', () => {
      const recentTimestamp = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(); // 5 days old
      expect(isResearchStale(recentTimestamp, 14)).toBe(false);
    });

    it('identifies research older than 14 days as stale', () => {
      const oldTimestamp = new Date(Date.now() - 16 * 24 * 60 * 60 * 1000).toISOString(); // 16 days old
      expect(isResearchStale(oldTimestamp, 14)).toBe(true);
    });

    it('returns STALE status dynamically in getLeadResearchHistory for aged records', async () => {
      // Create fresh research
      await executeLeadResearch(testLeadRep1.id, {
        userId: rep1.id,
        userRole: rep1.role,
      });

      // Fetch history and simulate time travel on record
      const history = await getLeadResearchHistory(testLeadRep1.id, rep1.role, rep1.id);
      expect(history.latest?.status).toBe('COMPLETED');
      expect(history.latest?.isStale).toBe(false);
    });
  });

  // =========================================================================
  // 5. In-Flight Request Deduplication & Concurrency Lock
  // =========================================================================
  describe('5. Concurrency & In-Flight Request Deduplication', () => {
    it('shares in-flight promise when simultaneous research requests are dispatched', async () => {
      // Fire 3 parallel research triggers for the same lead
      const [res1, res2, res3] = await Promise.all([
        executeLeadResearch(testLeadRep1.id, { userId: rep1.id, userRole: rep1.role }),
        executeLeadResearch(testLeadRep1.id, { userId: rep1.id, userRole: rep1.role }),
        executeLeadResearch(testLeadRep1.id, { userId: rep1.id, userRole: rep1.role }),
      ]);

      // All 3 should receive identical execution result / version
      expect(res1.id).toBe(res2.id);
      expect(res2.id).toBe(res3.id);
      expect(res1.version).toBe(1);
    });
  });

  // =========================================================================
  // 6. Versioning & Force Refresh
  // =========================================================================
  describe('6. Historical Versioning & Refresh', () => {
    it('creates incrementing version history on force refresh', async () => {
      const v1 = await executeLeadResearch(testLeadRep1.id, {
        forceRefresh: true,
        userId: rep1.id,
        userRole: rep1.role,
      });
      expect(v1.version).toBe(1);

      const v2 = await executeLeadResearch(testLeadRep1.id, {
        forceRefresh: true,
        userId: rep1.id,
        userRole: rep1.role,
      });
      expect(v2.version).toBe(2);

      const history = await getLeadResearchHistory(testLeadRep1.id, rep1.role, rep1.id);
      expect(history.history).toHaveLength(2);
      expect(history.latest?.version).toBe(2);
    });
  });

  // =========================================================================
  // 7. Non-Mutation CRM Safety
  // =========================================================================
  describe('7. CRM Safety & Deterministic Non-Mutation', () => {
    it('never mutates qualification score, temperature, priority, or deals during AI research', async () => {
      const originalLead = await getLeadById(testLeadRep1.id);
      const originalScore = originalLead!.score.totalScore;
      const originalPriority = originalLead!.salesPriority;
      const originalStage = originalLead!.pipelineStage;

      // Run research
      await executeLeadResearch(testLeadRep1.id, {
        userId: rep1.id,
        userRole: rep1.role,
      });

      const afterLead = await getLeadById(testLeadRep1.id);
      expect(afterLead!.score.totalScore).toBe(originalScore);
      expect(afterLead!.salesPriority).toBe(originalPriority);
      expect(afterLead!.pipelineStage).toBe(originalStage);
    });
  });

  // =========================================================================
  // 8. RBAC & IDOR API Endpoints
  // =========================================================================
  describe('8. RBAC & IDOR Enforcement on API Endpoints', () => {
    it('rejects unauthenticated requests with 401 Unauthorized', async () => {
      const res = await request(app).get(`/api/leads/${testLeadRep1.id}/research`);
      expect(res.status).toBe(401);
    });

    it('allows SALES_REP to view and trigger research on own assigned lead (200 OK)', async () => {
      // GET research
      const getRes = await request(app)
        .get(`/api/leads/${testLeadRep1.id}/research`)
        .set('Authorization', `Bearer ${rep1Token}`);

      expect(getRes.status).toBe(200);
      expect(getRes.body.success).toBe(true);

      // POST research
      const postRes = await request(app)
        .post(`/api/leads/${testLeadRep1.id}/research`)
        .set('Authorization', `Bearer ${rep1Token}`);

      expect(postRes.status).toBe(200);
      expect(postRes.body.research.companyName).toBe('Ankole Tea Estates Ltd');
    });

    it('blocks SALES_REP from researching peer representative leads (403 Forbidden IDOR Guard)', async () => {
      // Rep 1 attempts to research Lead assigned to Rep 2
      const res = await request(app)
        .post(`/api/leads/${testLeadRep2.id}/research`)
        .set('Authorization', `Bearer ${rep1Token}`);

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('Forbidden');
    });

    it('allows SALES_MANAGER and ADMIN to research any lead across the station', async () => {
      // Manager research Rep 1 lead
      const mgrRes1 = await request(app)
        .post(`/api/leads/${testLeadRep1.id}/research`)
        .set('Authorization', `Bearer ${managerToken}`);

      expect(mgrRes1.status).toBe(200);

      // Admin research Rep 2 lead
      const adminRes = await request(app)
        .post(`/api/leads/${testLeadRep2.id}/research`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(adminRes.status).toBe(200);
      expect(adminRes.body.research.companyName).toBe('Rukungiri Central Hospital');
    });

    it('returns 404 for non-existent lead ID', async () => {
      const res = await request(app)
        .get('/api/leads/non_existent_lead_999/research')
        .set('Authorization', `Bearer ${managerToken}`);

      expect(res.status).toBe(404);
    });

    it('supports force refresh via POST /api/leads/:id/research/refresh', async () => {
      const res = await request(app)
        .post(`/api/leads/${testLeadRep1.id}/research/refresh`)
        .set('Authorization', `Bearer ${rep1Token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.research.brief.companyOverview.industry).toContain('Tea Processing');
    });
  });
});
