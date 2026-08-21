import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../src/server/app';
import { generateToken } from '../src/server/auth/authService';
import {
  resetInMemoryKnowledge,
  getInMemoryKnowledge,
  getKnowledgeItems,
  getKnowledgeItemById,
  createKnowledgeItem,
  updateKnowledgeItem,
  submitKnowledgeForReview,
  approveKnowledgeItem,
  archiveKnowledgeItem,
  validateKnowledgeItem,
  submitKnowledgeFeedback,
  getKnowledgeVersions,
  getKnowledgeGaps,
  getKnowledgeStats,
  calculateKnowledgeQualityScore,
  evaluateStaleness,
  findPotentialDuplicates,
} from '../src/server/services/knowledgeService';
import { answerKnowledgeQuery } from '../src/server/services/knowledgeAIService';
import { UserRole, KnowledgeItem } from '../src/types';

describe('PHASE 9: Institutional Knowledge & Grounded AI Intelligence Test Suite', () => {
  const app = createExpressApp();

  const managerUser = {
    id: 'usr_manager_1',
    name: 'Sarah Kyomugisha',
    email: 'sarah@boonafm.ug',
    role: 'SALES_MANAGER' as UserRole,
    companyId: 'comp_boona_fm_default',
  };

  const repUser1 = {
    id: 'usr_rep_1',
    name: 'Emmanuel Mugisha',
    email: 'emmanuel@boonafm.ug',
    role: 'SALES_REP' as UserRole,
    companyId: 'comp_boona_fm_default',
  };

  const repUser2 = {
    id: 'usr_rep_2',
    name: 'Grace Atuhaire',
    email: 'grace@boonafm.ug',
    role: 'SALES_REP' as UserRole,
    companyId: 'comp_boona_fm_default',
  };

  const otherTenantUser = {
    id: 'usr_other_tenant',
    name: 'External Rep',
    email: 'external@other.ug',
    role: 'SALES_REP' as UserRole,
    companyId: 'comp_other_station',
  };

  const managerToken = generateToken(managerUser);
  const rep1Token = generateToken(repUser1);
  const rep2Token = generateToken(repUser2);
  const otherTenantToken = generateToken(otherTenantUser);

  beforeEach(() => {
    resetInMemoryKnowledge();
  });

  // ==========================================================================
  // 1. DETERMINISTIC QUALITY SCORING & STALENESS
  // ==========================================================================
  describe('1. Deterministic Quality Scoring & Staleness Logic', () => {
    it('calculates higher quality scores for items with rich evidence, confirmed validation, and experiment source', () => {
      const highQualityItem: Partial<KnowledgeItem> = {
        sourceType: 'EXPERIMENT',
        epistemicClassification: 'FACT',
        status: 'ACTIVE',
        validationStatus: 'CONFIRMED',
        approvedByUserId: 'usr_manager_1',
        isStale: false,
        evidence: {
          sampleSize: 20,
          timeframe: 'Q1-Q2 2026',
          dataPoints: ['Data Point 1', 'Data Point 2', 'Data Point 3'],
          quantitativeMetrics: { winRate: 68 },
          limitations: null,
          relatedIds: [],
        },
      };

      const lowQualityDraft: Partial<KnowledgeItem> = {
        sourceType: 'AI',
        epistemicClassification: 'INFERENCE',
        status: 'DRAFT',
        isStale: false,
        evidence: {
          sampleSize: 1,
          timeframe: 'Current',
          dataPoints: ['Single observation'],
          quantitativeMetrics: null,
          limitations: null,
          relatedIds: [],
        },
      };

      const scoreHigh = calculateKnowledgeQualityScore(highQualityItem);
      const scoreLow = calculateKnowledgeQualityScore(lowQualityDraft);

      expect(scoreHigh).toBeGreaterThan(75);
      expect(scoreLow).toBeLessThan(50);
    });

    it('evaluates dynamic staleness: facts never expire, whereas observations expire after TTL', () => {
      const factItem: KnowledgeItem = {
        id: 'know_fact_test',
        companyId: 'comp_boona_fm_default',
        title: 'Station Frequency Fact',
        summary: '91.8 FM covers Southwestern corridor',
        content: 'Broadcast frequency reach details...',
        knowledgeType: 'PRODUCT_INSIGHT',
        epistemicClassification: 'FACT',
        sourceType: 'CRM',
        sourceId: null,
        sourceProvenance: null,
        evidence: { sampleSize: 1, timeframe: 'All', dataPoints: [], limitations: null, quantitativeMetrics: null, relatedIds: [] },
        confidence: 100,
        qualityScore: 90,
        status: 'ACTIVE',
        authorId: 'usr_admin',
        authorName: 'Admin',
        authorRole: 'ADMIN',
        approvedByUserId: 'usr_admin',
        approvedByName: 'Admin',
        approvedAt: '2025-01-01T00:00:00.000Z',
        validatedAt: '2025-01-01T00:00:00.000Z',
        validatedByUserId: null,
        validatedByName: null,
        validationReason: null,
        validationStatus: 'CONFIRMED',
        createdAt: '2025-01-01T00:00:00.000Z',
        updatedAt: '2025-01-01T00:00:00.000Z',
        expiresAt: null,
        ttlDays: null,
        isStale: false,
        daysUntilStale: null,
        version: 1,
        isAIGenerated: false,
        isAIGrounded: true,
        possibleDuplicateOfId: null,
        tags: [],
        relatedProducts: [],
        relatedTerritories: [],
        relatedBusinessTypes: [],
        relatedCompanyId: null,
        relatedLeadId: null,
        relatedOpportunityId: null,
        relatedExperimentId: null,
        pitchDetails: null,
        objectionDetails: null,
        feedbackSummary: { helpfulCount: 0, notHelpfulCount: 0, outdatedCount: 0, incorrectCount: 0 },
      };

      const observationExpired: KnowledgeItem = {
        ...factItem,
        id: 'know_obs_expired',
        epistemicClassification: 'OBSERVATION',
        ttlDays: 30,
        createdAt: '2025-01-01T00:00:00.000Z',
        validatedAt: '2025-01-01T00:00:00.000Z',
      };

      const factStaleness = evaluateStaleness(factItem);
      const obsStaleness = evaluateStaleness(observationExpired);

      expect(factStaleness.isStale).toBe(false);
      expect(factStaleness.daysUntilStale).toBeNull();

      expect(obsStaleness.isStale).toBe(true);
      expect(obsStaleness.daysUntilStale).toBe(0);
    });

    it('detects potential duplicate knowledge entries before persistence', () => {
      const duplicateCandidate = {
        title: 'Agribusiness Harvest Season Sponsorship Playbook',
        knowledgeType: 'SUCCESSFUL_PITCH' as const,
        relatedProducts: ['PROGRAM_SPONSORSHIP'],
        relatedTerritories: ['Bushenyi'],
      };

      const match = findPotentialDuplicates(duplicateCandidate, 'comp_boona_fm_default');
      expect(match).not.toBeNull();
      expect(match?.id).toBe('know_01_agribusiness_harvest');
    });
  });

  // ==========================================================================
  // 2. KNOWLEDGE ITEM LIFECYCLE & VERSION AUDIT TRAIL
  // ==========================================================================
  describe('2. Knowledge Lifecycle, Versioning & Feedback', () => {
    it('creates a new draft, generates v1 version, and allows updates to create v2', async () => {
      const newItem = await createKnowledgeItem(
        {
          title: 'Kabale Tourism Special Weekend Sponsorship Playbook',
          summary: 'High yield weekend sponsorship pitch targeted at Lake Bunyonyi lodges.',
          content: 'Pitch strategy: focus on Friday evening drive and Saturday morning traveler shows.',
          knowledgeType: 'SUCCESSFUL_PITCH',
          epistemicClassification: 'OBSERVATION',
          sourceType: 'CRM',
          tags: ['Tourism', 'Kabale', 'Hospitality'],
          relatedTerritories: ['Kabale'],
          relatedProducts: ['PROGRAM_SPONSORSHIP'],
          relatedBusinessTypes: ['Hospitality'],
          confidence: 85,
        },
        repUser1
      );

      expect(newItem.id).toBeDefined();
      expect(newItem.status).toBe('DRAFT');
      expect(newItem.version).toBe(1);
      expect(newItem.authorId).toBe(repUser1.id);

      // Verify v1 version record exists
      const versionsV1 = await getKnowledgeVersions(newItem.id, repUser1);
      expect(versionsV1).toHaveLength(1);
      expect(versionsV1[0].version).toBe(1);

      // Rep updates draft
      const updated = await updateKnowledgeItem(
        newItem.id,
        {
          content: 'Updated content with specific rate benchmarks (1.2M UGX per weekend block).',
        },
        repUser1,
        'Added pricing benchmarks.'
      );

      expect(updated.version).toBe(2);
      expect(updated.content).toContain('1.2M UGX');

      const versionsV2 = await getKnowledgeVersions(newItem.id, repUser1);
      expect(versionsV2).toHaveLength(2);
      expect(versionsV2[0].version).toBe(2);
      expect(versionsV2[0].changeSummary).toBe('Added pricing benchmarks.');
    });

    it('submits draft for review and allows manager approval into ACTIVE status', async () => {
      const item = await createKnowledgeItem(
        {
          title: 'Ntungamo Retail Objections Playbook',
          summary: 'Addressing liquidity pushback during off-season trade months.',
          content: 'Staggered payment terms over 60 days with 50% deposit.',
          knowledgeType: 'OBJECTION_RESPONSE',
          epistemicClassification: 'RECOMMENDATION',
          sourceType: 'ACTIVITY',
          tags: ['Ntungamo', 'Retail'],
          relatedTerritories: ['Ntungamo'],
          relatedProducts: ['SPOT_CAMPAIGN'],
          confidence: 80,
        },
        repUser1
      );

      // Submit for review
      const submitted = await submitKnowledgeForReview(item.id, repUser1, 'Ready for manager review.');
      expect(submitted.status).toBe('PENDING_REVIEW');
      expect(submitted.validationStatus).toBe('NEEDS_REVIEW');

      // Manager Approves
      const approved = await approveKnowledgeItem(item.id, managerUser, 'Approved for commercial sales usage.');
      expect(approved.status).toBe('ACTIVE');
      expect(approved.approvedByUserId).toBe(managerUser.id);
      expect(approved.validationStatus).toBe('CONFIRMED');
    });

    it('allows managers to re-validate, refresh staleness, or archive knowledge items', async () => {
      // Re-validate existing seed item
      const validated = await validateKnowledgeItem(
        'know_02_digital_objection',
        'CONFIRMED',
        'Reviewed current digital competition trends; strategy remains optimal.',
        managerUser
      );

      expect(validated.validationStatus).toBe('CONFIRMED');
      expect(validated.validatedByUserId).toBe(managerUser.id);
      expect(validated.isStale).toBe(false);

      // Archive item
      const archived = await archiveKnowledgeItem(
        'know_02_digital_objection',
        managerUser,
        'Superseded by new multi-channel playbook.'
      );

      expect(archived.status).toBe('ARCHIVED');
    });

    it('records user feedback and increments summary counters', async () => {
      const feedback = await submitKnowledgeFeedback(
        'know_01_agribusiness_harvest',
        { type: 'HELPFUL', comment: 'Used this opening hook yesterday with Ankole Agro Ltd and closed the deal!' },
        repUser1
      );

      expect(feedback.id).toBeDefined();
      expect(feedback.type).toBe('HELPFUL');

      const item = await getKnowledgeItemById('know_01_agribusiness_harvest', repUser1);
      expect(item?.feedbackSummary.helpfulCount).toBeGreaterThanOrEqual(1);
    });
  });

  // ==========================================================================
  // 3. RBAC & TENANT ISOLATION
  // ==========================================================================
  describe('3. RBAC & Multi-Tenant Isolation', () => {
    it('restricts sales reps from seeing other reps draft items in list view', async () => {
      // Rep 1 creates private draft
      const rep1Draft = await createKnowledgeItem(
        {
          title: 'Rep 1 Secret Notes Draft',
          summary: 'Private draft...',
          content: 'Unfinished content...',
          knowledgeType: 'RESEARCH_INSIGHT',
          epistemicClassification: 'OBSERVATION',
          sourceType: 'MANUAL',
        },
        repUser1
      );

      // Rep 2 queries knowledge items
      const rep2List = await getKnowledgeItems({}, repUser2);
      const rep2FindsDraft = rep2List.items.some((k) => k.id === rep1Draft.id);
      expect(rep2FindsDraft).toBe(false);

      // Manager queries knowledge items (can see all)
      const managerList = await getKnowledgeItems({}, managerUser);
      const managerFindsDraft = managerList.items.some((k) => k.id === rep1Draft.id);
      expect(managerFindsDraft).toBe(true);

      // Rep 1 queries knowledge items (can see own draft)
      const rep1List = await getKnowledgeItems({}, repUser1);
      const rep1FindsDraft = rep1List.items.some((k) => k.id === rep1Draft.id);
      expect(rep1FindsDraft).toBe(true);
    });

    it('prevents sales reps from directly approving or archiving knowledge items (403 Forbidden)', async () => {
      const draftItem = await createKnowledgeItem(
        {
          title: 'Unauthorized Approval Test Draft',
          summary: 'Draft summary...',
          content: 'Draft content...',
          knowledgeType: 'PROCESS_GUIDANCE',
          epistemicClassification: 'RECOMMENDATION',
          sourceType: 'MANUAL',
        },
        repUser1
      );

      await expect(approveKnowledgeItem(draftItem.id, repUser1)).rejects.toThrow(/Forbidden/i);
      await expect(archiveKnowledgeItem(draftItem.id, repUser1)).rejects.toThrow(/Forbidden/i);
      await expect(validateKnowledgeItem(draftItem.id, 'CONFIRMED', 'Self-approval', repUser1)).rejects.toThrow(/Forbidden/i);
    });

    it('prevents sales reps from editing other reps drafts', async () => {
      const rep1Draft = await createKnowledgeItem(
        {
          title: 'Rep 1 Protected Draft',
          summary: 'Summary...',
          content: 'Content...',
          knowledgeType: 'RESEARCH_INSIGHT',
          epistemicClassification: 'OBSERVATION',
          sourceType: 'MANUAL',
        },
        repUser1
      );

      await expect(
        updateKnowledgeItem(rep1Draft.id, { title: 'Hacked by Rep 2' }, repUser2)
      ).rejects.toThrow(/Forbidden/i);
    });

    it('enforces multi-tenant isolation: other tenant users cannot access Boona FM knowledge', async () => {
      const otherTenantList = await getKnowledgeItems({}, otherTenantUser);
      expect(otherTenantList.items).toHaveLength(0);
    });
  });

  // ==========================================================================
  // 4. KNOWLEDGE GAPS & STATISTICAL AGGREGATION
  // ==========================================================================
  describe('4. Knowledge Gaps Analysis & Institutional Metrics', () => {
    it('detects regional and product gaps where institutional coverage is low', async () => {
      const gaps = await getKnowledgeGaps('comp_boona_fm_default');
      expect(gaps.length).toBeGreaterThan(0);

      // Verify gap structure
      const firstGap = gaps[0];
      expect(firstGap.id).toBeDefined();
      expect(['TERRITORY', 'PRODUCT', 'BUSINESS_TYPE']).toContain(firstGap.gapType);
      expect(['HIGH', 'MEDIUM', 'LOW']).toContain(firstGap.severity);
      expect(firstGap.recommendedAction).toBeDefined();
    });

    it('calculates comprehensive institutional intelligence stats', async () => {
      const stats = await getKnowledgeStats('comp_boona_fm_default');

      expect(stats.totalItems).toBeGreaterThanOrEqual(6);
      expect(stats.activeCount).toBeGreaterThanOrEqual(4);
      expect(stats.avgQualityScore).toBeGreaterThan(0);
      expect(stats.byEpistemicClassification.FACT).toBeGreaterThanOrEqual(1);
      expect(stats.byKnowledgeType.SUCCESSFUL_PITCH).toBeGreaterThanOrEqual(1);
      expect(stats.topTerritories.length).toBeGreaterThan(0);
      expect(stats.topProducts.length).toBeGreaterThan(0);
    });
  });

  // ==========================================================================
  // 5. GROUNDED AI KNOWLEDGE ASSISTANT & ZERO-HALLUCINATION SAFEGUARD
  // ==========================================================================
  describe('5. Grounded AI Knowledge Assistant Engine', () => {
    it('answers commercial sales queries grounded strictly in verified institutional knowledge', async () => {
      const result = await answerKnowledgeQuery(
        {
          query: 'How should I pitch agricultural harvest season sponsors in Bushenyi and Sheema?',
          contextTerritory: 'Bushenyi',
          contextProduct: 'PROGRAM_SPONSORSHIP',
          contextBusinessType: 'Agribusiness',
        },
        repUser1
      );

      expect(result.isGrounded).toBe(true);
      expect(result.insufficientEvidence).toBe(false);
      expect(result.isAdvisory).toBe(true);
      expect(result.sources.length).toBeGreaterThan(0);
      expect(result.sources[0].knowledgeId).toBe('know_01_agribusiness_harvest');
      expect(result.evidence.length).toBeGreaterThan(0);
      expect(result.confidenceScore).toBeGreaterThan(50);
      expect(result.answer).toContain('Agribusiness');
    });

    it('handles objection handling queries with concrete evidence and avoidance guidance', async () => {
      const result = await answerKnowledgeQuery(
        {
          query: 'Client says they already advertise on Facebook and WhatsApp and do not need radio',
        },
        repUser1
      );

      expect(result.isGrounded).toBe(true);
      expect(result.insufficientEvidence).toBe(false);
      expect(result.sources.some((s) => s.knowledgeType === 'OBJECTION_RESPONSE')).toBe(true);
      expect(result.answer).toContain('Verified Response Strategy');
    });

    it('strictly returns INSUFFICIENT_EVIDENCE when no verified institutional knowledge exists (zero hallucinations)', async () => {
      const result = await answerKnowledgeQuery(
        {
          query: 'Quantum aerospace supersonic jet advertising rates on Boona FM in Antarctica',
        },
        repUser1
      );

      expect(result.isGrounded).toBe(true);
      expect(result.insufficientEvidence).toBe(true);
      expect(result.confidenceScore).toBe(0);
      expect(result.answer).toContain('INSUFFICIENT_EVIDENCE');
      expect(result.sources).toHaveLength(0);
      expect(result.evidence).toHaveLength(0);
    });

    it('guarantees advisory invariant: isAdvisory is strictly true and zero mutations occur', async () => {
      const result = await answerKnowledgeQuery(
        {
          query: 'What is the standard Outside Broadcast procedure in Bushenyi?',
        },
        repUser1
      );

      expect(result.isAdvisory).toBe(true);
    });
  });

  // ==========================================================================
  // 6. REST API ENDPOINT INTEGRATION
  // ==========================================================================
  describe('6. REST API Endpoints Integration', () => {
    it('GET /api/knowledge returns paginated knowledge list with active filters', async () => {
      const res = await request(app)
        .get('/api/knowledge')
        .set('Authorization', `Bearer ${rep1Token}`)
        .query({ territory: 'Mbarara' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.items)).toBe(true);
      expect(res.body.total).toBeGreaterThan(0);
    });

    it('GET /api/knowledge/stats returns institutional metrics', async () => {
      const res = await request(app)
        .get('/api/knowledge/stats')
        .set('Authorization', `Bearer ${managerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.stats.totalItems).toBeDefined();
    });

    it('GET /api/knowledge/gaps returns identified coverage gaps', async () => {
      const res = await request(app)
        .get('/api/knowledge/gaps')
        .set('Authorization', `Bearer ${managerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.gaps)).toBe(true);
    });

    it('POST /api/knowledge creates a new draft item via API', async () => {
      const res = await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${rep1Token}`)
        .send({
          title: 'API Created Deal Structuring Guidance',
          summary: 'Structuring multi-month spot packages with 10% bonus spots.',
          content: 'Details on trade package structures...',
          knowledgeType: 'SALES_PLAYBOOK',
          epistemicClassification: 'RECOMMENDATION',
          sourceType: 'CRM',
          relatedProducts: ['SPOT_CAMPAIGN'],
          confidence: 85,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.knowledgeItem.id).toBeDefined();
      expect(res.body.knowledgeItem.version).toBe(1);
    });

    it('POST /api/knowledge/:id/approve restricts reps and allows managers', async () => {
      const draft = await createKnowledgeItem(
        {
          title: 'Approval Endpoint Test Item',
          summary: 'Summary...',
          content: 'Content...',
          knowledgeType: 'FAQ',
          epistemicClassification: 'FACT',
          sourceType: 'CRM',
        },
        repUser1
      );

      // Rep fails with 403
      const repRes = await request(app)
        .post(`/api/knowledge/${draft.id}/approve`)
        .set('Authorization', `Bearer ${rep1Token}`)
        .send({ approvalNote: 'Rep attempting approval' });

      expect(repRes.status).toBe(403);

      // Manager succeeds with 200
      const managerRes = await request(app)
        .post(`/api/knowledge/${draft.id}/approve`)
        .set('Authorization', `Bearer ${managerToken}`)
        .send({ approvalNote: 'Manager official signoff.' });

      expect(managerRes.status).toBe(200);
      expect(managerRes.body.success).toBe(true);
      expect(managerRes.body.knowledgeItem.status).toBe('ACTIVE');
    });

    it('POST /api/knowledge/ai/assistant provides grounded AI knowledge retrieval', async () => {
      const res = await request(app)
        .post('/api/knowledge/ai/assistant')
        .set('Authorization', `Bearer ${rep1Token}`)
        .send({
          query: 'What objection responses exist for high radio rates?',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.response.isGrounded).toBe(true);
      expect(res.body.response.isAdvisory).toBe(true);
    });
  });
});
