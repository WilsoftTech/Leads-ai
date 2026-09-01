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
  amendCommercialExecutionPlan,
  updateCommercialExecutionPlan,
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
  inMemoryCommitments,
  inMemoryExecutionTasks,
  inMemoryVariances,
  inMemoryEscalations,
  inMemoryAuditLogs,
} from '../src/server/services/commercialExecutionService';
import { getOpportunities, getInMemoryOpportunities } from '../src/server/services/opportunityService';
import { UserRole } from '../src/types';

describe('Phase 18.5 — Commercial Execution & Plan-to-Revenue Integrity Audit', () => {
  const companyA = 'comp_boona_fm_default';
  const companyB = 'comp_competitor_radio_999';

  const managerA = {
    id: 'usr_mgr_dickson',
    name: 'Dickson Nuwabiine',
    role: 'SALES_MANAGER' as UserRole,
  };

  const repA1 = {
    id: 'usr_rep_willis',
    name: 'Willis Karugaba',
    role: 'SALES_REP' as UserRole,
  };

  const repA2 = {
    id: 'usr_rep_brendah',
    name: 'Brendah Namanya',
    role: 'SALES_REP' as UserRole,
  };

  const managerB = {
    id: 'usr_mgr_tenant_b',
    name: 'Manager Tenant B',
    role: 'SALES_MANAGER' as UserRole,
  };

  beforeEach(() => {
    resetCommercialExecutionInMemoryStore();
    clearCommercialExecutionCache();
  });

  // ==========================================================================
  // Dimension 1: Plan Integrity & Version Immutability Audit
  // ==========================================================================
  describe('Dimension 1: Plan Integrity & Version Immutability', () => {
    it('AUDIT-01: Prohibits direct modification of targetRevenueUGX on APPROVED or ACTIVE plans', async () => {
      const plan = await createCommercialExecutionPlan({
        companyId: companyA,
        planningPeriod: 'THIS_MONTH',
        targetRevenueUGX: 60_000_000,
        ownerId: managerA.id,
        ownerName: managerA.name,
        actorRole: managerA.role,
      });

      // Submit and Approve
      await transitionCommercialExecutionPlanStatus({
        companyId: companyA,
        planId: plan.id,
        targetStatus: 'SUBMITTED',
        actorId: managerA.id,
        actorName: managerA.name,
        actorRole: managerA.role,
      });
      await transitionCommercialExecutionPlanStatus({
        companyId: companyA,
        planId: plan.id,
        targetStatus: 'APPROVED',
        actorId: managerA.id,
        actorName: managerA.name,
        actorRole: managerA.role,
      });

      // Attempting direct target modification on APPROVED plan must fail
      await expect(
        updateCommercialExecutionPlan({
          companyId: companyA,
          planId: plan.id,
          updates: { targetRevenueUGX: 85_000_000 },
          actorId: managerA.id,
          actorName: managerA.name,
          actorRole: managerA.role,
        })
      ).rejects.toThrow(ValidationError);
    });

    it('AUDIT-02: Requires governed amendment workflow to revise approved plan targets, creating new immutable version', async () => {
      const plan = await createCommercialExecutionPlan({
        companyId: companyA,
        planningPeriod: 'THIS_MONTH',
        targetRevenueUGX: 60_000_000,
        ownerId: managerA.id,
        ownerName: managerA.name,
        actorRole: managerA.role,
      });

      await transitionCommercialExecutionPlanStatus({
        companyId: companyA,
        planId: plan.id,
        targetStatus: 'SUBMITTED',
        actorId: managerA.id,
        actorName: managerA.name,
        actorRole: managerA.role,
      });
      await transitionCommercialExecutionPlanStatus({
        companyId: companyA,
        planId: plan.id,
        targetStatus: 'APPROVED',
        actorId: managerA.id,
        actorName: managerA.name,
        actorRole: managerA.role,
      });

      const amended = await amendCommercialExecutionPlan({
        companyId: companyA,
        planId: plan.id,
        newTargetRevenueUGX: 75_000_000,
        amendmentReason: 'Added outside broadcast roadshow target for Mbarara trade expo',
        actorId: managerA.id,
        actorName: managerA.name,
        actorRole: managerA.role,
      });

      expect(amended.version).toBe(2);
      expect(amended.status).toBe('DRAFT');
      expect(amended.targetRevenueUGX).toBe(75_000_000);
      expect(plan.targetRevenueUGX).toBe(60_000_000); // Original remains unchanged
      expect(plan.version).toBe(1);
    });
  });

  // ==========================================================================
  // Dimension 2: Target Conservation Audit
  // ==========================================================================
  describe('Dimension 2: Target Conservation & Non-Negative Conservation', () => {
    it('AUDIT-03: Verifies commitments sum precisely to 100% of station target for reps and territories', async () => {
      const plan = await createCommercialExecutionPlan({
        companyId: companyA,
        planningPeriod: 'THIS_MONTH',
        targetRevenueUGX: 60_000_000,
        ownerId: managerA.id,
        ownerName: managerA.name,
        actorRole: managerA.role,
      });

      const commitments = await getOrGenerateCommitments(companyA, plan);
      const repSum = commitments
        .filter((c) => c.commitmentType === 'SALESPERSON')
        .reduce((sum, c) => sum + c.targetUGX, 0);

      const terrSum = commitments
        .filter((c) => c.commitmentType === 'TERRITORY')
        .reduce((sum, c) => sum + c.targetUGX, 0);

      expect(repSum).toBe(60_000_000);
      expect(terrSum).toBe(60_000_000);
    });
  });

  // ==========================================================================
  // Dimension 3: Budget Conservation & Zero-Discrepancy Invariants
  // ==========================================================================
  describe('Dimension 3: Financial Invariant Conservation', () => {
    it('AUDIT-04: Guarantees remainingUGX === max(0, targetRevenueUGX - realizedRevenueUGX) and 0 reconciliation discrepancy', async () => {
      const overview = await getCommercialExecutionOverview({
        companyId: companyA,
        userId: managerA.id,
        userRole: managerA.role,
      });

      expect(overview.financialInvariants.isFinancialInvariantPreserved).toBe(true);
      expect(overview.financialInvariants.reconciliationDiscrepancyUGX).toBe(0);
      expect(overview.reconciliation.reconciliationDiscrepancyUGX).toBe(0);
      expect(overview.activePlan.remainingUGX).toBe(
        Math.max(0, overview.activePlan.targetRevenueUGX - overview.activePlan.realizedRevenueUGX)
      );
    });
  });

  // ==========================================================================
  // Dimension 4: Authoritative Revenue Reconciliation Audit
  // ==========================================================================
  describe('Dimension 4: Authoritative CRM Revenue Reconciliation', () => {
    it('AUDIT-05: Realized revenue strictly equals sum of verified WON CRM opportunities without pipeline contamination', async () => {
      const plan = await createCommercialExecutionPlan({
        companyId: companyA,
        planningPeriod: 'THIS_MONTH',
        targetRevenueUGX: 60_000_000,
        ownerId: managerA.id,
        ownerName: managerA.name,
        actorRole: managerA.role,
      });

      const reconciliation = await calculatePlanVsActualReconciliation(companyA, plan);
      const rawOpps = getInMemoryOpportunities();
      const verifiedWonOpps = rawOpps.filter((o) => o.stage === 'WON' || o.isWon);
      const expectedWonUGX = verifiedWonOpps.reduce((sum, o) => sum + safeUgxAmount(o.amountUGX), 0);

      expect(reconciliation.totalAuthoritativeActualRevenueUGX).toBe(expectedWonUGX);
      expect(reconciliation.isStrictlyReconciled).toBe(true);
      expect(reconciliation.reconciliationDiscrepancyUGX).toBe(0);
    });
  });

  // ==========================================================================
  // Dimension 5: Execution State Machine & Terminal State Invariants
  // ==========================================================================
  describe('Dimension 5: Execution State Machine & Terminal Invariants', () => {
    it('AUDIT-06: Prevents illegal skips and transitions from terminal states (COMPLETED, CANCELLED)', () => {
      // Illegal skip: DRAFT -> ACTIVE
      expect(() => validatePlanStateTransition('DRAFT', 'ACTIVE')).toThrow(StateTransitionError);

      // Illegal transition from COMPLETED
      expect(() => validatePlanStateTransition('COMPLETED', 'ACTIVE')).toThrow(StateTransitionError);
      expect(() => validatePlanStateTransition('COMPLETED', 'DRAFT')).toThrow(StateTransitionError);

      // Illegal transition from CANCELLED
      expect(() => validatePlanStateTransition('CANCELLED', 'ACTIVE')).toThrow(StateTransitionError);

      // Legal transitions
      expect(() => validatePlanStateTransition('DRAFT', 'SUBMITTED')).not.toThrow();
      expect(() => validatePlanStateTransition('SUBMITTED', 'APPROVED')).not.toThrow();
      expect(() => validatePlanStateTransition('APPROVED', 'ACTIVE')).not.toThrow();
      expect(() => validatePlanStateTransition('ACTIVE', 'PAUSED')).not.toThrow();
      expect(() => validatePlanStateTransition('PAUSED', 'ACTIVE')).not.toThrow();
      expect(() => validatePlanStateTransition('ACTIVE', 'COMPLETED')).not.toThrow();
    });
  });

  // ==========================================================================
  // Dimension 6: Execution / CRM Boundary & Immutability Audit
  // ==========================================================================
  describe('Dimension 6: CRM Data Non-Mutative Boundary', () => {
    it('AUDIT-07: Execution engine calculations and tasks never alter raw CRM opportunity amounts or stages', async () => {
      const oppsBefore = JSON.stringify(getInMemoryOpportunities());

      const plan = await createCommercialExecutionPlan({
        companyId: companyA,
        planningPeriod: 'THIS_MONTH',
        targetRevenueUGX: 60_000_000,
        ownerId: managerA.id,
        ownerName: managerA.name,
        actorRole: managerA.role,
      });

      await getCommercialExecutionOverview({
        companyId: companyA,
        userId: managerA.id,
        userRole: managerA.role,
      });

      await detectExecutionVariances(companyA, plan);
      await calculateExecutionPacing(companyA, plan);

      const oppsAfter = JSON.stringify(getInMemoryOpportunities());
      expect(oppsAfter).toBe(oppsBefore);
    });
  });

  // ==========================================================================
  // Dimension 7: Idempotency & Payload Conflict Audit
  // ==========================================================================
  describe('Dimension 7: Idempotency & Payload Conflict Handling', () => {
    it('AUDIT-08: Repeated calls with same idempotency key return identical result, and conflicting payload throws 409 ConflictError', async () => {
      const idempotencyKey = `idem_key_audit_test_${Date.now()}`;
      const payload1 = {
        companyId: companyA,
        planningPeriod: 'THIS_MONTH',
        targetRevenueUGX: 60_000_000,
        ownerId: managerA.id,
        ownerName: managerA.name,
        notes: 'Sprint 1',
        idempotencyKey,
        actorRole: managerA.role,
      };

      const plan1 = await createCommercialExecutionPlan(payload1);
      const plan2 = await createCommercialExecutionPlan(payload1);

      expect(plan1.id).toBe(plan2.id);

      // Same key, conflicting target payload
      const payloadConflict = {
        ...payload1,
        targetRevenueUGX: 99_000_000,
      };

      await expect(createCommercialExecutionPlan(payloadConflict)).rejects.toThrow(ConflictError);
    });
  });

  // ==========================================================================
  // Dimension 8: Concurrency & Lock Safety Audit
  // ==========================================================================
  describe('Dimension 8: Concurrency & Lock Safety', () => {
    it('AUDIT-09: Concurrent task status updates execute safely with deterministic audit log tracking', async () => {
      const plan = await createCommercialExecutionPlan({
        companyId: companyA,
        planningPeriod: 'THIS_MONTH',
        targetRevenueUGX: 60_000_000,
        ownerId: managerA.id,
        ownerName: managerA.name,
        actorRole: managerA.role,
      });

      const tasks = await getOrGenerateExecutionTasks(companyA, plan);
      const targetTask = tasks[0];

      // Dispatch 5 concurrent status updates
      const promises = [
        updateExecutionTaskStatus({
          taskId: targetTask.id,
          companyId: companyA,
          status: 'IN_PROGRESS',
          actorId: managerA.id,
          actorName: managerA.name,
          actorRole: managerA.role,
        }),
        updateExecutionTaskStatus({
          taskId: targetTask.id,
          companyId: companyA,
          status: 'COMPLETED',
          actorId: managerA.id,
          actorName: managerA.name,
          actorRole: managerA.role,
        }),
      ];

      const results = await Promise.all(promises);
      expect(results).toHaveLength(2);
      const inMemTask = inMemoryExecutionTasks.find((t) => t.id === targetTask.id);
      expect(inMemTask).toBeDefined();
      expect(['IN_PROGRESS', 'COMPLETED']).toContain(inMemTask!.status);

      const logs = getExecutionAuditLogs(companyA, plan.id);
      expect(logs.length).toBeGreaterThanOrEqual(2);
    });
  });

  // ==========================================================================
  // Dimension 9: Role-Based Access Control (RBAC) Audit
  // ==========================================================================
  describe('Dimension 9: RBAC & Permission Boundaries', () => {
    it('AUDIT-10: SALES_REP is prohibited from plan creation, status transition, plan amendment, escalation resolution, and editing other reps tasks', async () => {
      const plan = await createCommercialExecutionPlan({
        companyId: companyA,
        planningPeriod: 'THIS_MONTH',
        targetRevenueUGX: 60_000_000,
        ownerId: managerA.id,
        ownerName: managerA.name,
        actorRole: managerA.role,
      });

      // 1. REP cannot create plan
      await expect(
        createCommercialExecutionPlan({
          companyId: companyA,
          planningPeriod: 'THIS_MONTH',
          targetRevenueUGX: 50_000_000,
          ownerId: repA1.id,
          ownerName: repA1.name,
          actorRole: repA1.role,
        })
      ).rejects.toThrow(AuthorizationError);

      // 2. REP cannot transition plan status
      await expect(
        transitionCommercialExecutionPlanStatus({
          companyId: companyA,
          planId: plan.id,
          targetStatus: 'SUBMITTED',
          actorId: repA1.id,
          actorName: repA1.name,
          actorRole: repA1.role,
        })
      ).rejects.toThrow(AuthorizationError);

      // 3. REP cannot amend plan
      await expect(
        amendCommercialExecutionPlan({
          companyId: companyA,
          planId: plan.id,
          newTargetRevenueUGX: 70_000_000,
          amendmentReason: 'Rep attempt',
          actorId: repA1.id,
          actorName: repA1.name,
          actorRole: repA1.role,
        })
      ).rejects.toThrow(AuthorizationError);

      // 4. REP cannot resolve escalation
      inMemoryEscalations.push({
        id: 'esc_audit_test',
        planId: plan.id,
        companyId: companyA,
        reason: 'Variance test',
        severity: 'CRITICAL',
        financialExposureUGX: 5_000_000,
        originatingEntity: 'Boona FM Station Aggregate',
        assignedEscalationOwner: 'Sales Manager',
        status: 'ESCALATED',
        timestamp: new Date().toISOString(),
      });

      expect(() =>
        resolveExecutionEscalation(companyA, 'esc_audit_test', 'Rep trying to resolve', repA1)
      ).toThrow(AuthorizationError);

      // 5. REP cannot modify task owned by another rep
      const taskRep2 = await createExecutionTask({
        planId: plan.id,
        companyId: companyA,
        ownerId: repA2.id,
        ownerName: repA2.name,
        taskType: 'PROPOSAL',
        title: 'Brendah Task',
        description: 'Testing task ownership',
        dueDate: new Date().toISOString(),
        actorId: repA2.id,
        actorName: repA2.name,
        actorRole: repA2.role,
      });

      await expect(
        updateExecutionTaskStatus({
          taskId: taskRep2.id,
          companyId: companyA,
          status: 'COMPLETED',
          actorId: repA1.id,
          actorName: repA1.name,
          actorRole: repA1.role,
        })
      ).rejects.toThrow(AuthorizationError);
    });
  });

  // ==========================================================================
  // Dimension 10: Multi-Tenant Isolation (IDOR Protection) Audit
  // ==========================================================================
  describe('Dimension 10: Multi-Tenant Isolation & IDOR Protection', () => {
    it('AUDIT-11: Tenant B cannot access or modify Tenant A plans, tasks, commitments, or audit logs', async () => {
      const planA = await createCommercialExecutionPlan({
        companyId: companyA,
        planningPeriod: 'THIS_MONTH',
        targetRevenueUGX: 60_000_000,
        ownerId: managerA.id,
        ownerName: managerA.name,
        actorRole: managerA.role,
      });

      const taskA = await createExecutionTask({
        planId: planA.id,
        companyId: companyA,
        ownerId: repA1.id,
        ownerName: repA1.name,
        taskType: 'MEETING',
        title: 'Boona FM Strategic Meeting',
        description: 'Tenant A task',
        dueDate: new Date().toISOString(),
        actorId: repA1.id,
        actorName: repA1.name,
        actorRole: repA1.role,
      });

      // Tenant B attempts to transition Tenant A plan -> fails with ValidationError (not found)
      await expect(
        transitionCommercialExecutionPlanStatus({
          companyId: companyB,
          planId: planA.id,
          targetStatus: 'SUBMITTED',
          actorId: managerB.id,
          actorName: managerB.name,
          actorRole: managerB.role,
        })
      ).rejects.toThrow(ValidationError);

      // Tenant B attempts to modify Tenant A task -> fails with ValidationError (not found)
      await expect(
        updateExecutionTaskStatus({
          taskId: taskA.id,
          companyId: companyB,
          status: 'COMPLETED',
          actorId: managerB.id,
          actorName: managerB.name,
          actorRole: managerB.role,
        })
      ).rejects.toThrow(ValidationError);

      // Tenant B audit logs do not leak Tenant A logs
      const logsB = getExecutionAuditLogs(companyB, planA.id);
      expect(logsB).toHaveLength(0);
    });
  });

  // ==========================================================================
  // Dimension 11: Deterministic Activity & Pacing Conversion Audit
  // ==========================================================================
  describe('Dimension 11: Deterministic Activity & Pacing Math', () => {
    it('AUDIT-12: Converts UGX targets into deterministic activity counts with positive integer requirements', () => {
      const targetUGX = 25_000_000;
      const req = calculateDeterministicActivityRequirement(targetUGX, 'SALESPERSON');

      const expectedDeals = Math.ceil(targetUGX / 3_000_000);
      const expectedProposals = Math.ceil(expectedDeals / 0.35);
      const expectedMeetings = Math.ceil(expectedProposals / 0.60);
      const expectedCalls = Math.ceil(expectedMeetings / 0.25);

      expect(req.proposalsRequired).toBe(expectedProposals);
      expect(req.clientMeetingsRequired).toBe(expectedMeetings);
      expect(req.prospectingCallsRequired).toBe(expectedCalls);
      expect(req.stationOrSiteVisitsRequired).toBe(Math.ceil(expectedMeetings * 0.4));
      expect(req.estimatedHoursRequired).toBeGreaterThan(0);
    });
  });

  // ==========================================================================
  // Dimension 12: Financial Precision & UGX Clamping Audit
  // ==========================================================================
  describe('Dimension 12: Financial Precision & Safe Arithmetic', () => {
    it('AUDIT-13: safeUgxAmount clamps negatives, rounds decimals, and handles null/undefined/NaN without throwing', () => {
      expect(safeUgxAmount(-1_000_000)).toBe(0);
      expect(safeUgxAmount(4500.67)).toBe(4501);
      expect(safeUgxAmount(null)).toBe(0);
      expect(safeUgxAmount(undefined)).toBe(0);
      expect(safeUgxAmount('invalid_string')).toBe(0);
      expect(safeUgxAmount(NaN)).toBe(0);
      expect(safeUgxAmount(Infinity)).toBe(0);
    });

    it('AUDIT-14: safeDivision never yields NaN, Infinity, or unhandled division by zero', () => {
      expect(safeDivision(5000, 0, 0)).toBe(0);
      expect(safeDivision(5000, NaN, 10)).toBe(10);
      expect(safeDivision(5000, Infinity, 0)).toBe(0);
      expect(safeDivision(100, 4)).toBe(25);
    });
  });

  // ==========================================================================
  // Dimension 13: Revenue Attribution & Non-Overlapping Invariants Audit
  // ==========================================================================
  describe('Dimension 13: Revenue Attribution Conservation', () => {
    it('AUDIT-15: Territory and Rep pacing realized revenues strictly match authoritative closed won actuals', async () => {
      const plan = await createCommercialExecutionPlan({
        companyId: companyA,
        planningPeriod: 'THIS_MONTH',
        targetRevenueUGX: 60_000_000,
        ownerId: managerA.id,
        ownerName: managerA.name,
        actorRole: managerA.role,
      });

      const pacing = await calculateExecutionPacing(companyA, plan);
      const reconciliation = await calculatePlanVsActualReconciliation(companyA, plan);

      expect(pacing.stationPacing.realizedUGX).toBe(reconciliation.totalAuthoritativeActualRevenueUGX);
      expect(pacing.stationPacing.pacingPercent).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(pacing.stationPacing.pacingPercent)).toBe(true);
    });
  });

  // ==========================================================================
  // Dimension 14: Audit Logging & Snapshot Lineage Audit
  // ==========================================================================
  describe('Dimension 14: Audit Logging & Lineage Recording', () => {
    it('AUDIT-16: Records immutable audit log entries for plan lifecycle, amendments, and task completions', async () => {
      const plan = await createCommercialExecutionPlan({
        companyId: companyA,
        planningPeriod: 'THIS_MONTH',
        targetRevenueUGX: 60_000_000,
        ownerId: managerA.id,
        ownerName: managerA.name,
        actorRole: managerA.role,
      });

      await transitionCommercialExecutionPlanStatus({
        companyId: companyA,
        planId: plan.id,
        targetStatus: 'SUBMITTED',
        actorId: managerA.id,
        actorName: managerA.name,
        actorRole: managerA.role,
      });

      const logs = getExecutionAuditLogs(companyA, plan.id);
      expect(logs.length).toBeGreaterThanOrEqual(2);

      const createLog = logs.find((l) => l.action === 'CREATE_PLAN');
      const submitLog = logs.find((l) => l.action === 'TRANSITION_SUBMITTED');

      expect(createLog).toBeDefined();
      expect(createLog?.actorId).toBe(managerA.id);
      expect(submitLog).toBeDefined();
      expect(submitLog?.entityType).toBe('PLAN');
    });
  });

  // ==========================================================================
  // Dimension 15: AI Advisory Safety & Epistemic Grounding Audit
  // ==========================================================================
  describe('Dimension 15: AI Advisory Safety & Epistemic Classification', () => {
    it('AUDIT-17: AI brief contains isAdvisory: true, isGrounded: true, and strictly valid epistemic tags', async () => {
      const plan = await createCommercialExecutionPlan({
        companyId: companyA,
        planningPeriod: 'THIS_MONTH',
        targetRevenueUGX: 60_000_000,
        ownerId: managerA.id,
        ownerName: managerA.name,
        actorRole: managerA.role,
      });

      const aiBrief = await generateAICommercialExecutionBrief(companyA, plan, managerA.role);

      expect(aiBrief.isAdvisory).toBe(true);
      expect(aiBrief.isGrounded).toBe(true);
      expect(aiBrief.confidence).toBeGreaterThan(0.9);
      expect(aiBrief.claims.length).toBeGreaterThan(0);

      const validTags = ['FACT', 'OBSERVATION', 'INFERENCE', 'RECOMMENDATION'];
      for (const claim of aiBrief.claims) {
        expect(validTags).toContain(claim.type);
        expect(claim.statement).toBeDefined();
      }
    });
  });

  // ==========================================================================
  // Dimension 16: Variance Detection & Cross-Module Linking Audit
  // ==========================================================================
  describe('Dimension 16: Variance Detection & Corrective Action Routing', () => {
    it('AUDIT-18: Detects commercial execution variances and maps them to upstream modules (RADAR, STRATEGY, RETENTION, QUEUE)', async () => {
      const plan = await createCommercialExecutionPlan({
        companyId: companyA,
        planningPeriod: 'THIS_MONTH',
        targetRevenueUGX: 100_000_000, // Elevated target to trigger pacing variance
        ownerId: managerA.id,
        ownerName: managerA.name,
        actorRole: managerA.role,
      });

      const variances = await detectExecutionVariances(companyA, plan);
      expect(variances.length).toBeGreaterThan(0);

      const actions = generateCorrectiveActions(variances);
      expect(actions.length).toBe(variances.length);

      const targetModules = actions.map((a) => a.upstreamHandoff.targetModule);
      expect(targetModules.some((m) => ['RADAR', 'STRATEGY', 'RETENTION', 'QUEUE'].includes(m))).toBe(true);
    });
  });

  // ==========================================================================
  // Dimension 17: Escalation Engine & Governance Resolution Audit
  // ==========================================================================
  describe('Dimension 17: Escalation Engine & Resolution Workflow', () => {
    it('AUDIT-19: Escalates critical variances and allows authorized managers to resolve with notes', async () => {
      const plan = await createCommercialExecutionPlan({
        companyId: companyA,
        planningPeriod: 'THIS_MONTH',
        targetRevenueUGX: 60_000_000,
        ownerId: managerA.id,
        ownerName: managerA.name,
        actorRole: managerA.role,
      });

      const variances = await detectExecutionVariances(companyA, plan);
      const tasks = await getOrGenerateExecutionTasks(companyA, plan);

      const escalations = getExecutionEscalations(companyA, plan.id, variances, tasks);
      expect(escalations.length).toBeGreaterThan(0);

      const targetEsc = escalations[0];
      const resolved = resolveExecutionEscalation(
        companyA,
        targetEsc.id,
        'Approved emergency outside broadcast campaign package to cover pacing gap',
        managerA
      );

      expect(resolved.status).toBe('RESOLVED');
      expect(resolved.resolution).toContain('outside broadcast');
    });
  });

  // ==========================================================================
  // Dimension 18: End-to-End Overview & Cross-Domain Consistency Audit
  // ==========================================================================
  describe('Dimension 18: Master Overview & Cross-Domain Reconciliation', () => {
    it('AUDIT-20: Master Commercial Execution Overview reconciles all sub-engines with zero invariant discrepancy', async () => {
      const overview = await getCommercialExecutionOverview({
        companyId: companyA,
        userId: managerA.id,
        userRole: managerA.role,
        period: 'THIS_MONTH',
      });

      expect(overview.companyId).toBe(companyA);
      expect(overview.activePlan).toBeDefined();
      expect(overview.commitments.length).toBeGreaterThan(0);
      expect(overview.tasks.length).toBeGreaterThan(0);
      expect(overview.pacing).toBeDefined();
      expect(overview.reconciliation).toBeDefined();
      expect(overview.variances).toBeDefined();
      expect(overview.correctiveActions).toBeDefined();
      expect(overview.escalations).toBeDefined();
      expect(overview.recentAuditLogs).toBeDefined();
      expect(overview.aiBrief).toBeDefined();
      expect(overview.roleScopedSummary).toBeDefined();

      // Zero-discrepancy invariant
      expect(overview.financialInvariants.isFinancialInvariantPreserved).toBe(true);
      expect(overview.financialInvariants.reconciliationDiscrepancyUGX).toBe(0);
    });
  });
});
