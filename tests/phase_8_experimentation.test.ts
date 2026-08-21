import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../src/server/app';
import {
  createExperiment,
  updateExperiment,
  submitForApproval,
  approveExperiment,
  activateExperiment,
  pauseExperiment,
  cancelExperiment,
  completeExperiment,
  recordExperimentDecision,
  calculateExperimentResults,
  getOrCreateAssignment,
  getDeterministicAssignmentGroup,
  getExperiments,
  getExperimentById,
  generateAIExperimentDesign,
  inMemoryExperiments,
  inMemoryAssignments,
  DEFAULT_COMPANY_ID,
} from '../src/server/services/experimentService';
import { generateToken, UserPayload } from '../src/server/auth/authService';
import { UserRole } from '../src/types';

describe('Phase 8: Controlled Sales Optimization & Experimentation Test Suite', () => {
  const app = createExpressApp();

  const managerUser = {
    id: 'user_mgr_allen',
    name: 'Allen Kemigisha',
    role: 'SALES_MANAGER' as UserRole,
    companyId: DEFAULT_COMPANY_ID,
  };

  const repUser1 = {
    id: 'user_rep_willis',
    name: 'Willis Karugaba',
    role: 'SALES_REP' as UserRole,
    companyId: DEFAULT_COMPANY_ID,
  };

  const repUser2 = {
    id: 'user_rep_doreen',
    name: 'Doreen Asiimwe',
    role: 'SALES_REP' as UserRole,
    companyId: DEFAULT_COMPANY_ID,
  };

  const managerToken = generateToken({
    id: managerUser.id,
    email: 'allen.kemigisha@boonafm.ug',
    name: managerUser.name,
    role: managerUser.role,
  });
  const rep1Token = generateToken({
    id: repUser1.id,
    email: 'willis.karugaba@boonafm.ug',
    name: repUser1.name,
    role: repUser1.role,
  });
  const rep2Token = generateToken({
    id: repUser2.id,
    email: 'doreen.asiimwe@boonafm.ug',
    name: repUser2.name,
    role: repUser2.role,
  });

  beforeEach(() => {
    // Keep inMemory state clean for custom test assertions while retaining seed definitions
  });

  // =========================================================================
  // 1. Experiment Model & Lifecycle State Machine
  // =========================================================================
  describe('1. Experiment Lifecycle & State Machine', () => {
    it('creates a new experiment in DRAFT status with audit log', async () => {
      const exp = await createExperiment(
        {
          name: '72-Hour Proposal Follow-Up Test',
          hypothesis: 'WhatsApp reminder within 72 hours of sending proposal increases proposal-to-won conversion.',
          objective: 'Shorten proposal evaluation stall time in Mbarara.',
          experimentType: 'PROPOSAL_TIMING',
          primaryMetric: 'PROPOSAL_TO_WON_CONVERSION',
          primaryMetricLabel: 'Proposal to Won Conversion Rate (%)',
          primaryMetricNumerator: 'Proposals converted to Won',
          primaryMetricDenominator: 'Total proposals submitted',
          populationDefinition: 'Commercial accounts with proposals >= UGX 2,000,000 in Mbarara district.',
          treatmentDefinition: 'Dedicated Runyankore voice note and rate sheet recap sent after 72 hours.',
          controlDefinition: 'Standard organic follow-up (median 7 days).',
          baselineValue: 35,
          targetValue: 50,
          minimumSampleSize: 6,
        },
        repUser1
      );

      expect(exp.id).toBeDefined();
      expect(exp.status).toBe('DRAFT');
      expect(exp.ownerId).toBe(repUser1.id);
      expect(exp.auditTrail).toHaveLength(1);
      expect(exp.auditTrail[0].action).toBe('CREATE');
      expect(exp.auditTrail[0].newState).toBe('DRAFT');
    });

    it('executes full sequential lifecycle: DRAFT -> PENDING_APPROVAL -> APPROVED -> ACTIVE -> PAUSED -> ACTIVE -> COMPLETED -> DECISION', async () => {
      // 1. Create Draft
      const exp = await createExperiment(
        {
          name: 'Sequential Lifecycle Test',
          hypothesis: 'Testing full state machine progression.',
          objective: 'Verify deterministic state machine transitions.',
          experimentType: 'RESPONSE_TIME',
          primaryMetric: 'CONTACT_TO_MEETING_CONVERSION',
          primaryMetricLabel: 'Contact-to-Meeting Conversion Rate (%)',
          primaryMetricNumerator: 'Leads with conducted meeting',
          primaryMetricDenominator: 'Total contacted leads',
          populationDefinition: 'All qualified SME leads.',
          treatmentDefinition: 'Call within 24 hours.',
          controlDefinition: 'Call within 5 days.',
          baselineValue: 25,
          targetValue: 40,
        },
        repUser1
      );
      expect(exp.status).toBe('DRAFT');

      // 2. Submit for Approval
      const submitted = await submitForApproval(exp.id, repUser1, 'Ready for manager review.');
      expect(submitted.status).toBe('PENDING_APPROVAL');

      // 3. Manager Approval
      const approved = await approveExperiment(exp.id, managerUser, 'Approved for live sales testing.');
      expect(approved.status).toBe('APPROVED');
      expect(approved.approvedByUserId).toBe(managerUser.id);

      // 4. Activate Trial
      const activated = await activateExperiment(exp.id, managerUser, 'Activated for live cohort.');
      expect(activated.status).toBe('ACTIVE');
      expect(activated.startDate).toBeDefined();

      // 5. Pause Trial
      const paused = await pauseExperiment(exp.id, managerUser, 'Temporarily pausing for rate-card audit.');
      expect(paused.status).toBe('PAUSED');

      // 6. Resume Trial
      const resumed = await activateExperiment(exp.id, managerUser, 'Resuming active trial.');
      expect(resumed.status).toBe('ACTIVE');

      // 7. Complete Trial
      const completed = await completeExperiment(exp.id, managerUser, 'Cohort evaluation period completed.');
      expect(completed.status).toBe('COMPLETED');
      expect(completed.completedAt).toBeDefined();

      // 8. Record Final Management Decision
      const decided = await recordExperimentDecision(
        exp.id,
        'ADOPT',
        'Demonstrated +60% relative conversion lift over control. Standardizing into station playbook.',
        managerUser
      );
      expect(decided.decision).toBe('ADOPT');
      expect(decided.decisionRationale).toContain('Standardizing');
      expect(decided.auditTrail.length).toBeGreaterThanOrEqual(7);
    });

    it('rejects invalid state machine transitions', async () => {
      const exp = await createExperiment(
        {
          name: 'Invalid Transition Guard Test',
          hypothesis: 'Guards against illegal skipping of approval.',
          objective: 'Safety enforcement.',
          experimentType: 'RESPONSE_TIME',
          primaryMetric: 'CONTACT_TO_MEETING_CONVERSION',
          primaryMetricLabel: 'Rate (%)',
          primaryMetricNumerator: 'Wins',
          primaryMetricDenominator: 'Total',
          populationDefinition: 'All',
          treatmentDefinition: 'Direct',
          controlDefinition: 'Standard',
          baselineValue: 30,
          targetValue: 45,
        },
        repUser1
      );

      // Cannot activate directly from DRAFT without approval
      await expect(activateExperiment(exp.id, managerUser)).rejects.toThrow('INVALID_TRANSITION');

      // Cannot complete directly from DRAFT
      await expect(completeExperiment(exp.id, managerUser)).rejects.toThrow('INVALID_TRANSITION');
    });

    it('allows emergency cancellation with audit trail', async () => {
      const exp = await createExperiment(
        {
          name: 'Cancellation Test Experiment',
          hypothesis: 'Test emergency cancellation.',
          objective: 'Safety verification.',
          experimentType: 'PITCH_VARIANT',
          primaryMetric: 'OVERALL_WIN_RATE',
          primaryMetricLabel: 'Win Rate (%)',
          primaryMetricNumerator: 'Won',
          primaryMetricDenominator: 'Total Closed',
          populationDefinition: 'All',
          treatmentDefinition: 'Special',
          controlDefinition: 'Standard',
          baselineValue: 20,
          targetValue: 35,
        },
        repUser1
      );

      await submitForApproval(exp.id, repUser1);
      await approveExperiment(exp.id, managerUser);
      await activateExperiment(exp.id, managerUser);

      const cancelled = await cancelExperiment(exp.id, managerUser, 'Emergent advertiser conflict in target category.');
      expect(cancelled.status).toBe('CANCELLED');
      expect(cancelled.endDate).toBeDefined();

      const lastAudit = cancelled.auditTrail[cancelled.auditTrail.length - 1];
      expect(lastAudit.action).toBe('CANCEL');
      expect(lastAudit.rationale).toContain('Emergent advertiser conflict');
    });
  });

  // =========================================================================
  // 2. Deterministic & Reproducible Subject Assignment
  // =========================================================================
  describe('2. Deterministic & Reproducible Subject Assignment', () => {
    it('always assigns the exact same group (CONTROL or TREATMENT) for the same entity and experiment', () => {
      const expId = 'exp_hash_reproducibility_test';
      const entityId1 = 'opp_mbarara_coffee_millers_101';
      const entityId2 = 'opp_bushenyi_tea_estate_202';

      const group1_run1 = getDeterministicAssignmentGroup(expId, entityId1);
      const group1_run2 = getDeterministicAssignmentGroup(expId, entityId1);
      const group1_run3 = getDeterministicAssignmentGroup(expId, entityId1);

      expect(group1_run1).toBe(group1_run2);
      expect(group1_run2).toBe(group1_run3);
      expect(['CONTROL', 'TREATMENT']).toContain(group1_run1);

      const group2_run1 = getDeterministicAssignmentGroup(expId, entityId2);
      const group2_run2 = getDeterministicAssignmentGroup(expId, entityId2);

      expect(group2_run1).toBe(group2_run2);
    });

    it('persists assignment record idempotently without duplicate entries', () => {
      const expId = 'exp_assignment_persistence_test';
      const entityId = 'lead_sheema_grain_dealers_303';

      const asgn1 = getOrCreateAssignment({
        experimentId: expId,
        companyId: DEFAULT_COMPANY_ID,
        entityType: 'LEAD',
        entityId,
      });

      const asgn2 = getOrCreateAssignment({
        experimentId: expId,
        companyId: DEFAULT_COMPANY_ID,
        entityType: 'LEAD',
        entityId,
      });

      expect(asgn1.id).toBe(asgn2.id);
      expect(asgn1.group).toBe(asgn2.group);
      expect(asgn1.experimentId).toBe(expId);
    });
  });

  // =========================================================================
  // 3. Result Engine, Sample Guardrails, & Recommendations
  // =========================================================================
  describe('3. Deterministic Result Engine & Recommendation Logic', () => {
    it('calculates control vs treatment metrics and computes relative & absolute lift', async () => {
      const results = await calculateExperimentResults('exp_agribusiness_harvest_bundle');

      expect(results.experimentId).toBe('exp_agribusiness_harvest_bundle');
      expect(results.control).toBeDefined();
      expect(results.treatment).toBeDefined();
      expect(results.comparison).toBeDefined();

      expect(results.control.sampleSize).toBeGreaterThanOrEqual(1);
      expect(results.treatment.sampleSize).toBeGreaterThanOrEqual(1);
      expect(results.control.conversionRatePercent).toBeGreaterThanOrEqual(0);
      expect(results.treatment.conversionRatePercent).toBeGreaterThanOrEqual(0);

      // Financial Integrity Verification
      expect(results.financialIntegrity.isAttributionValid).toBe(true);
      expect(results.financialIntegrity.noDoubleCounting).toBe(true);
      expect(results.financialIntegrity.totalExperimentRevenueUGX).toBe(
        results.control.totalRevenueUGX + results.treatment.totalRevenueUGX
      );
    });

    it('enforces statistical sufficiency sample-size guardrails', async () => {
      const results = await calculateExperimentResults('exp_sla_first_contact_48h');

      expect(['INSUFFICIENT_DATA', 'DIRECTIONAL_ONLY', 'SUFFICIENT']).toContain(
        results.statisticalClassification
      );
      expect(['ADOPT', 'REJECT', 'CONTINUE', 'INCONCLUSIVE']).toContain(
        results.deterministicRecommendation
      );
      expect(results.recommendationRationale.length).toBeGreaterThan(10);
    });
  });

  // =========================================================================
  // 4. Financial Integrity & Zero Duplicate Attribution
  // =========================================================================
  describe('4. Financial Integrity & Reconciliation', () => {
    it('guarantees control + treatment revenue does not double-count any won opportunity', async () => {
      const expList = await getExperiments({
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });

      for (const exp of expList) {
        const results = await calculateExperimentResults(exp.id);
        expect(results.financialIntegrity.noDoubleCounting).toBe(true);
        expect(results.financialIntegrity.totalExperimentRevenueUGX).toBe(
          results.financialIntegrity.controlRevenueUGX + results.financialIntegrity.treatmentRevenueUGX
        );
      }
    });
  });

  // =========================================================================
  // 5. Security, RBAC, & Tenant Isolation
  // =========================================================================
  describe('5. Security & Role-Based Access Control', () => {
    it('returns 401 Unauthorized for unauthenticated requests', async () => {
      const res = await request(app).get('/api/experiments');
      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Unauthorized');
    });

    it('prevents SALES_REP from approving experiments (403 Forbidden)', async () => {
      const exp = await createExperiment(
        {
          name: 'Rep Approval Test',
          hypothesis: 'Reps cannot approve.',
          objective: 'RBAC verification.',
          experimentType: 'RESPONSE_TIME',
          primaryMetric: 'CONTACT_TO_MEETING_CONVERSION',
          primaryMetricLabel: 'Rate (%)',
          primaryMetricNumerator: 'Meetings',
          primaryMetricDenominator: 'Total',
          populationDefinition: 'All',
          treatmentDefinition: 'Direct',
          controlDefinition: 'Standard',
          baselineValue: 30,
          targetValue: 45,
        },
        repUser1
      );

      await submitForApproval(exp.id, repUser1);

      const res = await request(app)
        .post(`/api/experiments/${exp.id}/approve`)
        .set('Authorization', `Bearer ${rep1Token}`)
        .send({ rationale: 'Attempted unauthorized approval' });

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('Forbidden');
    });

    it('prevents SALES_REP from activating or cancelling experiments (403 Forbidden)', async () => {
      const resActivate = await request(app)
        .post('/api/experiments/exp_sla_first_contact_48h/activate')
        .set('Authorization', `Bearer ${rep1Token}`)
        .send({ rationale: 'Rep activation attempt' });
      expect(resActivate.status).toBe(403);

      const resCancel = await request(app)
        .post('/api/experiments/exp_sla_first_contact_48h/cancel')
        .set('Authorization', `Bearer ${rep1Token}`)
        .send({ rationale: 'Rep cancel attempt' });
      expect(resCancel.status).toBe(403);
    });

    it('prevents SALES_REP from recording final management decision (403 Forbidden)', async () => {
      const res = await request(app)
        .post('/api/experiments/exp_agribusiness_harvest_bundle/decision')
        .set('Authorization', `Bearer ${rep1Token}`)
        .send({ decision: 'ADOPT', rationale: 'Rep decision attempt' });

      expect(res.status).toBe(403);
    });

    it('allows SALES_MANAGER and ADMIN to approve, activate, pause, and record decisions', async () => {
      const exp = await createExperiment(
        {
          name: 'Manager Authority Verification',
          hypothesis: 'Managers have full operational permissions.',
          objective: 'RBAC verification.',
          experimentType: 'TERRITORY_STRATEGY',
          primaryMetric: 'OVERALL_WIN_RATE',
          primaryMetricLabel: 'Win Rate (%)',
          primaryMetricNumerator: 'Won Deals',
          primaryMetricDenominator: 'Closed Deals',
          populationDefinition: 'All territories.',
          treatmentDefinition: 'Field roadshow blitz.',
          controlDefinition: 'In-studio pitch only.',
          baselineValue: 30,
          targetValue: 50,
        },
        repUser1
      );

      await submitForApproval(exp.id, repUser1);

      // Manager Approve
      const approveRes = await request(app)
        .post(`/api/experiments/${exp.id}/approve`)
        .set('Authorization', `Bearer ${managerToken}`)
        .send({ rationale: 'Manager approved' });
      expect(approveRes.status).toBe(200);
      expect(approveRes.body.experiment.status).toBe('APPROVED');

      // Manager Activate
      const activateRes = await request(app)
        .post(`/api/experiments/${exp.id}/activate`)
        .set('Authorization', `Bearer ${managerToken}`)
        .send({ rationale: 'Manager activated' });
      expect(activateRes.status).toBe(200);
      expect(activateRes.body.experiment.status).toBe('ACTIVE');
    });

    it('enforces multi-tenant data isolation', async () => {
      const expCompanyB = await createExperiment(
        {
          name: 'Company B Isolated Experiment',
          hypothesis: 'Tenant isolation verification.',
          objective: 'Security verification.',
          experimentType: 'RESPONSE_TIME',
          primaryMetric: 'CONTACT_TO_MEETING_CONVERSION',
          primaryMetricLabel: 'Rate (%)',
          primaryMetricNumerator: 'Wins',
          primaryMetricDenominator: 'Total',
          populationDefinition: 'All',
          treatmentDefinition: 'Direct',
          controlDefinition: 'Standard',
          baselineValue: 20,
          targetValue: 40,
        },
        { ...managerUser, companyId: 'tenant_enterprise_broadcasting_xyz' }
      );

      // Attempt to access Company B experiment from Default Tenant
      const fetched = await getExperimentById(expCompanyB.id, DEFAULT_COMPANY_ID);
      expect(fetched).toBeNull();
    });
  });

  // =========================================================================
  // 6. AI Experiment Designer & Non-Mutation Invariant
  // =========================================================================
  describe('6. AI Experiment Designer & Advisory Guardrails', () => {
    it('generates structured testable experiment proposal conforming to Zod schema', async () => {
      const proposal = await generateAIExperimentDesign({
        focusArea: 'Response Time & Outreach Velocity',
        observedPatternTitle: 'First-Contact Latency Lag',
        historicalEvidence: 'Leads contacted in < 48 hours converted at 42% vs 18% when delayed > 5 days.',
        sampleSize: 22,
        userRole: 'SALES_MANAGER',
        currentUserId: managerUser.id,
      });

      expect(proposal.name).toBeDefined();
      expect(proposal.hypothesis).toBeDefined();
      expect(proposal.primaryMetric).toBeDefined();
      expect(proposal.primaryMetricDenominator).toBeDefined();
      expect(proposal.treatmentDefinition).toBeDefined();
      expect(proposal.controlDefinition).toBeDefined();
      expect(proposal.isAdvisory).toBe(true);
      expect(proposal.risks.length).toBeGreaterThan(0);
    });

    it('AI experiment formulation does not mutate any CRM record or active configuration', async () => {
      const beforeExps = await getExperiments({ userRole: 'SALES_MANAGER', currentUserId: managerUser.id });
      const beforeCount = beforeExps.length;

      // Call AI design generator via API
      const res = await request(app)
        .post('/api/experiments/ai-design')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({ focusArea: 'Harvest Season Packaging' });

      expect(res.status).toBe(200);
      expect(res.body.proposal.isAdvisory).toBe(true);

      const afterExps = await getExperiments({ userRole: 'SALES_MANAGER', currentUserId: managerUser.id });
      expect(afterExps.length).toBe(beforeCount); // Purely advisory, 0 mutation
    });
  });

  // =========================================================================
  // 7. REST API Endpoints Contract
  // =========================================================================
  describe('7. REST API Endpoints Contract', () => {
    it('GET /api/experiments returns active and pending experiment list', async () => {
      const res = await request(app)
        .get('/api/experiments')
        .set('Authorization', `Bearer ${managerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.experiments)).toBe(true);
      expect(res.body.count).toBeGreaterThanOrEqual(3);
    });

    it('GET /api/experiments/:id/results returns calculated cohort metrics and reconciliation', async () => {
      const res = await request(app)
        .get('/api/experiments/exp_agribusiness_harvest_bundle/results')
        .set('Authorization', `Bearer ${managerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.results.experimentId).toBe('exp_agribusiness_harvest_bundle');
      expect(res.body.results.financialIntegrity.isAttributionValid).toBe(true);
    });

    it('POST /api/experiments/:id/assignments assigns subject deterministically', async () => {
      const res = await request(app)
        .post('/api/experiments/exp_sla_first_contact_48h/assignments')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({ entityId: 'lead_test_subject_888', entityType: 'LEAD' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(['CONTROL', 'TREATMENT']).toContain(res.body.assignment.group);
    });
  });
});
