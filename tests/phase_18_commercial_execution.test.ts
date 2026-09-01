import { describe, it, expect, beforeEach } from 'vitest';
import {
  safeUgxAmount,
  safeDivision,
  safeBoundedPercent,
  classifyPacingStatus,
  calculateDeterministicActivityRequirement,
  validatePlanStateTransition,
  createCommercialExecutionPlan,
  transitionCommercialExecutionPlanStatus,
  getOrGenerateCommitments,
  getOrGenerateExecutionTasks,
  calculateExecutionPacing,
  calculatePlanVsActualReconciliation,
  detectExecutionVariances,
  generateCorrectiveActions,
  getExecutionEscalations,
  resolveExecutionEscalation,
  generateAICommercialExecutionBrief,
  getCommercialExecutionOverview,
  createExecutionTask,
  updateExecutionTaskStatus,
  recordExecutionAuditLog,
  getExecutionAuditLogs,
  checkOrRecordIdempotency,
  resetCommercialExecutionInMemoryStore,
  clearCommercialExecutionCache,
  StateTransitionError,
  AuthorizationError,
  ConflictError,
  ValidationError,
  inMemoryExecutionPlans,
} from '../src/server/services/commercialExecutionService';

describe('Phase 18: Commercial Execution & Plan-to-Revenue Automation', () => {
  const companyId = 'comp_boona_fm_default';
  const managerUser = {
    id: 'usr_manager_1',
    name: 'Dickson Nuwabiine',
    role: 'SALES_MANAGER' as const,
  };
  const repUser = {
    id: 'demo_user_rep_1',
    name: 'Willis Karugaba',
    role: 'SALES_REP' as const,
  };
  const otherRepUser = {
    id: 'usr_rep_2',
    name: 'Brendah Namanya',
    role: 'SALES_REP' as const,
  };

  beforeEach(() => {
    resetCommercialExecutionInMemoryStore();
    clearCommercialExecutionCache();
  });

  describe('1. Pure Deterministic Math & Activity Conversion', () => {
    it('handles safe UGX rounding and non-negative clamping', () => {
      expect(safeUgxAmount(-5000)).toBe(0);
      expect(safeUgxAmount(1234.56)).toBe(1235);
      expect(safeUgxAmount(null)).toBe(0);
      expect(safeUgxAmount(undefined)).toBe(0);
      expect(safeUgxAmount('invalid')).toBe(0);
    });

    it('prevents division by zero in safeDivision', () => {
      expect(safeDivision(100, 0, 0)).toBe(0);
      expect(safeDivision(100, 0, 42)).toBe(42);
      expect(safeDivision(100, 2)).toBe(50);
      expect(safeDivision(0, 50)).toBe(0);
    });

    it('bounds percentages properly in safeBoundedPercent', () => {
      expect(safeBoundedPercent(150, 0, 100)).toBe(100);
      expect(safeBoundedPercent(-20, 0, 100)).toBe(0);
      expect(safeBoundedPercent(85.46)).toBe(85.5);
    });

    it('correctly classifies pacing status against operational thresholds', () => {
      expect(classifyPacingStatus(100, 100)).toBe('COMPLETED');
      expect(classifyPacingStatus(96, 50)).toBe('ON_TRACK');
      expect(classifyPacingStatus(88, 40)).toBe('WATCH');
      expect(classifyPacingStatus(65, 30)).toBe('BEHIND');
      expect(classifyPacingStatus(45, 20)).toBe('CRITICAL');
    });

    it('calculates deterministic activity requirements from revenue targets', () => {
      const req = calculateDeterministicActivityRequirement(30_000_000, 'SALESPERSON');
      expect(req.prospectingCallsRequired).toBeGreaterThan(0);
      expect(req.clientMeetingsRequired).toBeGreaterThan(0);
      expect(req.proposalsRequired).toBeGreaterThan(0);
      expect(req.stationOrSiteVisitsRequired).toBeGreaterThan(0);
      expect(req.estimatedHoursRequired).toBeGreaterThan(0);
    });
  });

  describe('2. Plan Lifecycle State Machine & RBAC', () => {
    it('creates a draft commercial execution plan with manager privileges', async () => {
      const plan = await createCommercialExecutionPlan({
        companyId,
        planningPeriod: 'THIS_MONTH',
        targetRevenueUGX: 60_000_000,
        ownerId: managerUser.id,
        ownerName: managerUser.name,
        notes: 'September sprint plan',
        actorRole: managerUser.role,
      });

      expect(plan.id).toBeDefined();
      expect(plan.status).toBe('DRAFT');
      expect(plan.targetRevenueUGX).toBe(60_000_000);
      expect(plan.version).toBe(1);
    });

    it('blocks SALES_REP role from creating plans', async () => {
      await expect(
        createCommercialExecutionPlan({
          companyId,
          planningPeriod: 'THIS_MONTH',
          targetRevenueUGX: 60_000_000,
          ownerId: repUser.id,
          ownerName: repUser.name,
          actorRole: repUser.role,
        })
      ).rejects.toThrow(AuthorizationError);
    });

    it('enforces legal sequential state transitions: DRAFT -> SUBMITTED -> APPROVED -> ACTIVE', async () => {
      const plan = await createCommercialExecutionPlan({
        companyId,
        planningPeriod: 'THIS_MONTH',
        targetRevenueUGX: 50_000_000,
        ownerId: managerUser.id,
        ownerName: managerUser.name,
        actorRole: managerUser.role,
      });

      // 1. DRAFT -> SUBMITTED
      const submitted = await transitionCommercialExecutionPlanStatus({
        companyId,
        planId: plan.id,
        targetStatus: 'SUBMITTED',
        actorId: managerUser.id,
        actorName: managerUser.name,
        actorRole: managerUser.role,
      });
      expect(submitted.status).toBe('SUBMITTED');

      // 2. SUBMITTED -> APPROVED
      const approved = await transitionCommercialExecutionPlanStatus({
        companyId,
        planId: plan.id,
        targetStatus: 'APPROVED',
        approvalNotes: 'Executive board approved',
        actorId: managerUser.id,
        actorName: managerUser.name,
        actorRole: managerUser.role,
      });
      expect(approved.status).toBe('APPROVED');
      expect(approved.approvalMetadata?.approvedByUserId).toBe(managerUser.id);
      expect(approved.approvalMetadata?.approvalNotes).toBe('Executive board approved');

      // 3. APPROVED -> ACTIVE
      const active = await transitionCommercialExecutionPlanStatus({
        companyId,
        planId: plan.id,
        targetStatus: 'ACTIVE',
        actorId: managerUser.id,
        actorName: managerUser.name,
        actorRole: managerUser.role,
      });
      expect(active.status).toBe('ACTIVE');
    });

    it('rejects illegal state transitions with StateTransitionError', async () => {
      const plan = await createCommercialExecutionPlan({
        companyId,
        planningPeriod: 'THIS_MONTH',
        targetRevenueUGX: 50_000_000,
        ownerId: managerUser.id,
        ownerName: managerUser.name,
        actorRole: managerUser.role,
      });

      // Illegal: DRAFT directly to ACTIVE (skipping SUBMITTED and APPROVED)
      await expect(
        transitionCommercialExecutionPlanStatus({
          companyId,
          planId: plan.id,
          targetStatus: 'ACTIVE',
          actorId: managerUser.id,
          actorName: managerUser.name,
          actorRole: managerUser.role,
        })
      ).rejects.toThrow(StateTransitionError);
    });

    it('blocks SALES_REP from transitioning plan statuses', async () => {
      const plan = inMemoryExecutionPlans[0];
      await expect(
        transitionCommercialExecutionPlanStatus({
          companyId,
          planId: plan.id,
          targetStatus: 'COMPLETED',
          actorId: repUser.id,
          actorName: repUser.name,
          actorRole: repUser.role,
        })
      ).rejects.toThrow(AuthorizationError);
    });
  });

  describe('3. Target Commitment Engine & Plan-to-Activity Conversion', () => {
    it('generates commitments across all 4 dimensions (Salespeople, Territories, Products, Accounts)', async () => {
      const plan = inMemoryExecutionPlans[0];
      const commitments = await getOrGenerateCommitments(companyId, plan);

      expect(commitments.length).toBeGreaterThanOrEqual(10);
      const repCommitments = commitments.filter((c) => c.commitmentType === 'SALESPERSON');
      const terrCommitments = commitments.filter((c) => c.commitmentType === 'TERRITORY');
      const prodCommitments = commitments.filter((c) => c.commitmentType === 'PRODUCT');
      const accCommitments = commitments.filter((c) => c.commitmentType === 'STRATEGIC_ACCOUNT');

      expect(repCommitments.length).toBeGreaterThan(0);
      expect(terrCommitments.length).toBeGreaterThan(0);
      expect(prodCommitments.length).toBeGreaterThan(0);
      expect(accCommitments.length).toBeGreaterThan(0);

      // Verify positive integer UGX arithmetic
      commitments.forEach((c) => {
        expect(c.targetUGX).toBeGreaterThan(0);
        expect(c.realizedUGX).toBeGreaterThanOrEqual(0);
        expect(c.activityRequirement.prospectingCallsRequired).toBeGreaterThanOrEqual(0);
      });
    });
  });

  describe('4. Execution Pacing & Run-Rate Engine', () => {
    it('calculates station and multi-tier execution pacing metrics', async () => {
      const plan = inMemoryExecutionPlans[0];
      const pacing = await calculateExecutionPacing(companyId, plan);

      expect(pacing.stationPacing).toBeDefined();
      expect(pacing.stationPacing.dimension).toBe('STATION');
      expect(pacing.stationPacing.pacingPercent).toBeGreaterThanOrEqual(0);
      expect(pacing.stationPacing.requiredDailyRunRateUGX).toBeGreaterThanOrEqual(0);
      expect(pacing.stationPacing.currentDailyRunRateUGX).toBeGreaterThanOrEqual(0);
      expect(pacing.territoryPacing.length).toBeGreaterThan(0);
      expect(pacing.salespersonPacing.length).toBeGreaterThan(0);
      expect(pacing.productPacing.length).toBeGreaterThan(0);
    });
  });

  describe('5. Plan vs Actual Multi-Tier Reconciliation & Financial Invariants', () => {
    it('preserves strict financial invariant between Authoritative Closed-Won and Execution Realized Revenue', async () => {
      const plan = inMemoryExecutionPlans[0];
      const reconciliation = await calculatePlanVsActualReconciliation(companyId, plan);

      expect(reconciliation.isStrictlyReconciled).toBe(true);
      expect(reconciliation.reconciliationDiscrepancyUGX).toBe(0);
      expect(reconciliation.totalAuthoritativeActualRevenueUGX).toBeGreaterThanOrEqual(0);
      expect(reconciliation.breakdown.station).toBeDefined();
      expect(reconciliation.breakdown.territories.length).toBeGreaterThan(0);
      expect(reconciliation.breakdown.salespeople.length).toBeGreaterThan(0);
    });
  });

  describe('6. Variance Detection Engine & Corrective Action Generation', () => {
    it('detects operational variances across rules and maps them to upstream engines', async () => {
      const plan = inMemoryExecutionPlans[0];
      const variances = await detectExecutionVariances(companyId, plan);

      expect(Array.isArray(variances)).toBe(true);
      variances.forEach((v) => {
        expect(v.ruleId).toBeDefined();
        expect(v.severity).toMatch(/CRITICAL|HIGH|MEDIUM|LOW/);
        expect(v.financialImpactUGX).toBeGreaterThanOrEqual(0);
        expect(v.linkedEngine).toBeDefined();
      });

      const actions = generateCorrectiveActions(variances);
      expect(actions.length).toBe(variances.length);
      actions.forEach((a) => {
        expect(a.upstreamHandoff.targetModule).toBeDefined();
        expect(a.targetAccountOrRep).toBeDefined();
      });
    });
  });

  describe('7. Task Operations & Rep Scoping Security', () => {
    it('allows a sales rep to create and update their own execution tasks', async () => {
      const plan = inMemoryExecutionPlans[0];
      const task = await createExecutionTask({
        planId: plan.id,
        companyId,
        ownerId: repUser.id,
        ownerName: repUser.name,
        taskType: 'CALL',
        title: 'Call Kanungu Tea Estate Manager',
        description: 'Pitch sponsorship package',
        dueDate: new Date().toISOString(),
        financialImpactUGX: 2_500_000,
        actorId: repUser.id,
        actorName: repUser.name,
        actorRole: repUser.role,
      });

      expect(task.id).toBeDefined();
      expect(task.ownerId).toBe(repUser.id);
      expect(task.status).toBe('PENDING');

      // Update status to COMPLETED
      const completed = await updateExecutionTaskStatus({
        taskId: task.id,
        companyId,
        status: 'COMPLETED',
        notes: 'Call finished, proposal requested',
        actorId: repUser.id,
        actorName: repUser.name,
        actorRole: repUser.role,
      });

      expect(completed.status).toBe('COMPLETED');
      expect(completed.completedByUserId).toBe(repUser.id);
    });

    it('blocks a sales rep from updating another sales rep tasks', async () => {
      const plan = inMemoryExecutionPlans[0];
      const task = await createExecutionTask({
        planId: plan.id,
        companyId,
        ownerId: repUser.id,
        ownerName: repUser.name,
        taskType: 'MEETING',
        title: 'Pitch Meeting in Rukungiri',
        description: 'Pitch meeting',
        dueDate: new Date().toISOString(),
        financialImpactUGX: 4_000_000,
        actorId: repUser.id,
        actorName: repUser.name,
        actorRole: repUser.role,
      });

      // Other rep tries to modify Willis's task -> must throw AuthorizationError
      await expect(
        updateExecutionTaskStatus({
          taskId: task.id,
          companyId,
          status: 'COMPLETED',
          actorId: otherRepUser.id,
          actorName: otherRepUser.name,
          actorRole: otherRepUser.role,
        })
      ).rejects.toThrow(AuthorizationError);
    });
  });

  describe('8. AI Commercial Execution Advisor & Grounding', () => {
    it('generates a Zod-validated, grounded, advisory-only execution brief', async () => {
      const plan = inMemoryExecutionPlans[0];
      const brief = await generateAICommercialExecutionBrief(companyId, plan, managerUser.role);

      expect(brief.isAdvisory).toBe(true);
      expect(brief.isGrounded).toBe(true);
      expect(brief.executiveSummary).toBeDefined();
      expect(brief.executionVelocityAssessment).toBeDefined();
      expect(brief.priorityExecutionDirectives.length).toBeGreaterThan(0);
      expect(brief.claims.length).toBeGreaterThan(0);

      // Verify epistemic claims
      brief.claims.forEach((claim) => {
        expect(['FACT', 'OBSERVATION', 'INFERENCE', 'RECOMMENDATION']).toContain(claim.type);
        expect(claim.statement).toBeDefined();
      });
    });
  });

  describe('9. Idempotency & Concurrency Safeguards', () => {
    it('returns cached identical result on repeated idempotent execution with same key and payload', () => {
      const key = 'idem_key_test_1';
      let callCount = 0;

      const action = () => {
        callCount++;
        return { planId: 'plan_1', status: 'SUCCESS' };
      };

      const res1 = checkOrRecordIdempotency(key, { amount: 5000 }, action);
      const res2 = checkOrRecordIdempotency(key, { amount: 5000 }, action);

      expect(res1).toEqual(res2);
      expect(callCount).toBe(1); // Executed only once
    });

    it('throws ConflictError on idempotency key reuse with different payload', () => {
      const key = 'idem_key_test_conflict';
      const action = () => ({ status: 'OK' });

      checkOrRecordIdempotency(key, { amount: 5000 }, action);

      expect(() => {
        checkOrRecordIdempotency(key, { amount: 9000 }, action);
      }).toThrow(ConflictError);
    });
  });

  describe('10. Immutable Audit Logging', () => {
    it('records and retrieves execution audit log entries', () => {
      const log = recordExecutionAuditLog({
        planId: 'exec_plan_2026_08',
        companyId,
        actorId: managerUser.id,
        actorName: managerUser.name,
        actorRole: managerUser.role,
        action: 'TEST_AUDIT_ACTION',
        entityType: 'PLAN',
        entityId: 'exec_plan_2026_08',
        reason: 'Automated test verification',
      });

      expect(log.id).toBeDefined();
      expect(log.timestamp).toBeDefined();

      const logs = getExecutionAuditLogs(companyId, 'exec_plan_2026_08');
      expect(logs.some((l) => l.action === 'TEST_AUDIT_ACTION')).toBe(true);
    });
  });

  describe('11. Master Unified Commercial Execution Overview', () => {
    it('returns complete, integrated overview preserving all invariants', async () => {
      const overview = await getCommercialExecutionOverview({
        companyId,
        userId: repUser.id,
        userRole: repUser.role,
        period: 'THIS_MONTH',
      });

      expect(overview.companyId).toBe(companyId);
      expect(overview.activePlan).toBeDefined();
      expect(overview.commitments.length).toBeGreaterThan(0);
      expect(overview.tasks.length).toBeGreaterThan(0);
      expect(overview.pacing).toBeDefined();
      expect(overview.reconciliation).toBeDefined();
      expect(overview.financialInvariants.isFinancialInvariantPreserved).toBe(true);
      expect(overview.roleScopedSummary.userId).toBe(repUser.id);
      expect(overview.aiBrief.isAdvisory).toBe(true);
    });
  });
});
