import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../src/server/app';
import { generateToken } from '../src/server/auth/authService';
import { UserRole } from '../src/types';
import {
  resetInMemoryRevenueOpsStore,
  calculateFollowUpPriorityScore,
  sortFollowUpsDeterministically,
  transitionFollowUpStatus,
  calculateSmartNextAction,
  generateMultichannelDraft,
  requestAutomationApproval,
  decideAutomationApproval,
  executeAutomatedAction,
  evaluateEscalations,
  getRevenueOperationsQueue,
  calculateSalespersonExecutionMetrics,
  getManagerAutomationDashboard,
  inMemoryFollowUps,
  inMemoryApprovals,
  inMemoryExecutions,
  inMemoryAuditLogs,
} from '../src/server/services/revenueOperationsService';
import { inMemoryLeads } from '../src/server/services/leadService';
import { inMemoryOpportunities } from '../src/server/services/opportunityService';

const app = createExpressApp();

function authHeader(role: UserRole = 'SALES_REP', userId: string = 'demo_user_rep_1', companyId: string = 'comp_boona_fm_default') {
  const token = generateToken({
    id: userId,
    email: `${userId}@boonafm.ug`,
    name: 'Test Sales Rep',
    role,
    companyId,
  });
  return { Authorization: `Bearer ${token}` };
}

describe('Phase 11: Revenue Operations Automation & Intelligent Follow-Up Test Suite', () => {
  beforeEach(() => {
    resetInMemoryRevenueOpsStore();
  });

  // 1. Intelligent Follow-Up Engine & Deterministic Priority
  describe('1. Intelligent Follow-Up Prioritization Engine', () => {
    it('calculates deterministic priority score with reproducible mathematical bounds [5..100]', () => {
      const scoreHot = calculateFollowUpPriorityScore({
        stage: 'NEGOTIATION',
        temperature: 'HOT',
        salesPriority: 'P0_IMMEDIATE',
        dealValueUGX: 25_000_000,
        forecastCategory: 'COMMITTED',
        dueAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
        lastContactedAt: new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString(),
        isRenewal: true,
      });

      expect(scoreHot.totalScore).toBeGreaterThanOrEqual(5);
      expect(scoreHot.totalScore).toBeLessThanOrEqual(100);
      expect(scoreHot.totalScore).toBe(100); // Max ceiling capped
      expect(scoreHot.breakdown.stagePoints).toBe(35);
      expect(scoreHot.breakdown.dealValuePoints).toBe(20);
      expect(scoreHot.rationale.length).toBeGreaterThan(3);

      const scoreCold = calculateFollowUpPriorityScore({
        stage: 'DISCOVERY',
        temperature: 'COLD',
        salesPriority: 'P3_LOW',
        dealValueUGX: 1_000_000,
        forecastCategory: 'UPSIDE',
        dueAt: new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
        lastContactedAt: new Date().toISOString(),
      });

      expect(scoreCold.totalScore).toBeLessThan(40);
      expect(scoreCold.totalScore).toBeGreaterThanOrEqual(5);
    });

    it('enforces deterministic tie-breakers: score DESC -> dealValue DESC -> dueAt ASC -> id ASC', () => {
      const items: any[] = [
        { id: 'fu_3', priorityScore: 80, metadata: { dealValueUGX: 10_000_000 }, dueAt: '2026-08-22T10:00:00Z' },
        { id: 'fu_1', priorityScore: 90, metadata: { dealValueUGX: 5_000_000 }, dueAt: '2026-08-22T10:00:00Z' },
        { id: 'fu_2', priorityScore: 80, metadata: { dealValueUGX: 20_000_000 }, dueAt: '2026-08-22T10:00:00Z' },
        { id: 'fu_4', priorityScore: 80, metadata: { dealValueUGX: 10_000_000 }, dueAt: '2026-08-21T10:00:00Z' },
        { id: 'fu_5', priorityScore: 80, metadata: { dealValueUGX: 10_000_000 }, dueAt: '2026-08-22T10:00:00Z' },
      ];

      const sorted = sortFollowUpsDeterministically(items);
      expect(sorted[0].id).toBe('fu_1'); // Highest priority score (90)
      expect(sorted[1].id).toBe('fu_2'); // Highest deal value among score 80 (20M)
      expect(sorted[2].id).toBe('fu_4'); // Earlier dueAt among 10M (2026-08-21)
      expect(sorted[3].id).toBe('fu_3'); // Tie-breaker by id (fu_3 vs fu_5)
      expect(sorted[4].id).toBe('fu_5');
    });
  });

  // 2. Follow-Up Governed State Machine & Authorization
  describe('2. Governed Follow-Up State Machine', () => {
    it('enforces valid transitions and prevents illegal status jumps', async () => {
      inMemoryFollowUps.push({
        id: 'fu_test_1',
        companyId: 'comp_boona_fm_default',
        leadId: 'lead_1',
        companyName: 'Test Company',
        title: 'Call GM for radio spot approval',
        actionType: 'CALL',
        dueAt: new Date().toISOString(),
        scheduledAt: new Date().toISOString(),
        status: 'SCHEDULED',
        priority: 'HIGH',
        priorityScore: 75,
        priorityBreakdown: {} as any,
        assignedUserId: 'demo_user_rep_1',
        assignedUserName: 'Willis K.',
        isEscalated: false,
        requiresApproval: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      // Valid: SCHEDULED -> IN_PROGRESS
      const inProgress = await transitionFollowUpStatus({
        followUpId: 'fu_test_1',
        companyId: 'comp_boona_fm_default',
        userId: 'demo_user_rep_1',
        userRole: 'SALES_REP',
        newStatus: 'IN_PROGRESS',
      });
      expect(inProgress.status).toBe('IN_PROGRESS');

      // Valid: IN_PROGRESS -> COMPLETED
      const completed = await transitionFollowUpStatus({
        followUpId: 'fu_test_1',
        companyId: 'comp_boona_fm_default',
        userId: 'demo_user_rep_1',
        userRole: 'SALES_REP',
        newStatus: 'COMPLETED',
        completedOutcome: 'CONNECTED_INTERESTED',
      });
      expect(completed.status).toBe('COMPLETED');
      expect(completed.completedAt).toBeDefined();

      // Illegal: COMPLETED -> IN_PROGRESS for Sales Rep
      await expect(
        transitionFollowUpStatus({
          followUpId: 'fu_test_1',
          companyId: 'comp_boona_fm_default',
          userId: 'demo_user_rep_1',
          userRole: 'SALES_REP',
          newStatus: 'IN_PROGRESS',
        })
      ).rejects.toThrow(/Invalid state transition/);
    });

    it('prevents cross-user modification by another sales rep', async () => {
      inMemoryFollowUps.push({
        id: 'fu_rep_1',
        companyId: 'comp_boona_fm_default',
        leadId: 'lead_1',
        companyName: 'Test Company',
        title: 'Confidential follow up',
        actionType: 'CALL',
        dueAt: new Date().toISOString(),
        scheduledAt: new Date().toISOString(),
        status: 'SCHEDULED',
        priority: 'HIGH',
        priorityScore: 75,
        priorityBreakdown: {} as any,
        assignedUserId: 'demo_user_rep_1',
        assignedUserName: 'Willis K.',
        isEscalated: false,
        requiresApproval: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      // Sales rep 2 attempts to modify Sales rep 1's follow up
      await expect(
        transitionFollowUpStatus({
          followUpId: 'fu_rep_1',
          companyId: 'comp_boona_fm_default',
          userId: 'demo_user_rep_2',
          userRole: 'SALES_REP',
          newStatus: 'IN_PROGRESS',
        })
      ).rejects.toThrow(/Unauthorized/);
    });
  });

  // 3. Smart Next-Action Engine
  describe('3. Deterministic Smart Next-Action Engine', () => {
    it('calculates deterministic action and channel based on deal stage & inactivity', () => {
      const negotiationAction = calculateSmartNextAction({
        leadId: 'lead_10',
        opportunityId: 'opp_10',
        companyName: 'Highland Tea Estate',
        stage: 'NEGOTIATION',
        dealValueUGX: 15_000_000,
        daysInactive: 2,
        assignedUserId: 'demo_user_rep_1',
        assignedUserName: 'Willis K.',
      });

      expect(negotiationAction.recommendedAction).toBe('CALL');
      expect(negotiationAction.urgency).toBe('URGENT');
      expect(negotiationAction.isAdvisory).toBe(true);
      expect(negotiationAction.epistemicClassification).toBe('[RECOMMENDATION]');
      expect(negotiationAction.expectedCommercialObjective).toContain('Confirm contract terms');
    });

    it('escalates high value inactive opportunities to manager approval', () => {
      const escalationAction = calculateSmartNextAction({
        leadId: 'lead_silent',
        opportunityId: 'opp_silent',
        companyName: 'Silent Gold Ltd',
        stage: 'PROPOSAL',
        dealValueUGX: 20_000_000,
        daysInactive: 15,
        assignedUserId: 'demo_user_rep_1',
        assignedUserName: 'Willis K.',
      });

      expect(escalationAction.recommendedAction).toBe('MANAGER_ESCALATION');
      expect(escalationAction.classification).toBe('APPROVAL_REQUIRED');
      expect(escalationAction.urgency).toBe('URGENT');
    });
  });

  // 4. Multichannel Drafting & Zero-Capital Support (Runyankore/Rukiga + English)
  describe('4. Automated Multichannel Drafting & Deep Links', () => {
    it('generates localized drafts with WhatsApp deep links and zero-capital fallbacks', async () => {
      const draft = await generateMultichannelDraft({
        leadId: inMemoryLeads[0]?.id || 'lead_demo_1',
        companyId: 'comp_boona_fm_default',
        language: 'Runyankore',
      });

      expect(draft.language).toBe('Runyankore');
      expect(draft.whatsappDraft).toContain('Boona FM');
      expect(draft.deepLinks.whatsappUrl).toBeDefined();
      expect(draft.provenance.isAdvisory).toBe(true);
      expect(draft.provenance.isGrounded).toBe(true);
    });
  });

  // 5. Automation Approval Governance
  describe('5. Automation Approval Governance & Roles', () => {
    it('allows managers to approve/reject automation requests and denies sales reps', async () => {
      const approval = await requestAutomationApproval({
        companyId: 'comp_boona_fm_default',
        actionType: 'MANAGER_ESCALATION',
        entityType: 'OPPORTUNITY',
        entityId: 'opp_99',
        title: 'Escalation to Station GM',
        description: 'Need commercial discount approval',
        commercialImpactUGX: 18_000_000,
        requestedByUserId: 'demo_user_rep_1',
        requestedByName: 'Willis K.',
      });

      expect(approval.status).toBe('PENDING');

      // Deny Sales Rep from deciding
      await expect(
        decideAutomationApproval({
          approvalId: approval.id,
          companyId: 'comp_boona_fm_default',
          decision: 'APPROVED',
          decidedByUserId: 'demo_user_rep_1',
          decidedByName: 'Willis K.',
          userRole: 'SALES_REP',
        })
      ).rejects.toThrow(/Unauthorized/);

      // Allow Sales Manager to decide
      const decided = await decideAutomationApproval({
        approvalId: approval.id,
        companyId: 'comp_boona_fm_default',
        decision: 'APPROVED',
        decisionReason: 'Discount verified with Station General Manager',
        decidedByUserId: 'demo_user_manager_1',
        decidedByName: 'Manager Grace',
        userRole: 'SALES_MANAGER',
      });

      expect(decided.status).toBe('APPROVED');
      expect(decided.reviewedByUserId).toBe('demo_user_manager_1');
    });
  });

  // 6. Outreach Execution Log & Atomic Idempotency
  describe('6. Idempotency & Duplicate Execution Defense', () => {
    it('guarantees exact-once execution and returns identical record on repeated idempotencyKey', async () => {
      const idempotencyKey = 'comp_boona_lead_10_WHATSAPP_20260821';

      const firstExec = await executeAutomatedAction({
        actionId: 'act_101',
        companyId: 'comp_boona_fm_default',
        userId: 'demo_user_rep_1',
        actorName: 'Willis K.',
        actorRole: 'SALES_REP',
        leadId: 'lead_1',
        actionType: 'WHATSAPP',
        channel: 'WHATSAPP',
        recommendationSource: 'SMART_NEXT_ACTION',
        idempotencyKey,
        payload: { message: 'Hello partner', isConfirmed: true },
      });

      expect(firstExec.executionStatus).toBe('EXECUTED');

      // Duplicate retry request
      const duplicateExec = await executeAutomatedAction({
        actionId: 'act_101',
        companyId: 'comp_boona_fm_default',
        userId: 'demo_user_rep_1',
        actorName: 'Willis K.',
        actorRole: 'SALES_REP',
        leadId: 'lead_1',
        actionType: 'WHATSAPP',
        channel: 'WHATSAPP',
        recommendationSource: 'SMART_NEXT_ACTION',
        idempotencyKey,
        payload: { message: 'Hello partner', isConfirmed: true },
      });

      expect(duplicateExec.id).toBe(firstExec.id);
      expect(inMemoryExecutions.filter((e) => e.idempotencyKey === idempotencyKey).length).toBe(1);
    });
  });

  // 7. Overdue & Stall Escalations
  describe('7. Overdue & Stall Escalation Rules', () => {
    it('detects severely overdue follow ups and stalled negotiations', () => {
      inMemoryFollowUps.push({
        id: 'fu_overdue_48h',
        companyId: 'comp_boona_fm_default',
        leadId: 'lead_1',
        companyName: 'Ankole Dairy Producers',
        title: 'Final spot schedule signoff',
        actionType: 'CALL',
        dueAt: new Date(Date.now() - 50 * 3600 * 1000).toISOString(),
        scheduledAt: new Date(Date.now() - 60 * 3600 * 1000).toISOString(),
        status: 'DUE',
        priority: 'URGENT',
        priorityScore: 85,
        priorityBreakdown: {} as any,
        assignedUserId: 'demo_user_rep_1',
        assignedUserName: 'Willis K.',
        isEscalated: false,
        requiresApproval: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      const escalations = evaluateEscalations('comp_boona_fm_default');
      expect(escalations.length).toBeGreaterThan(0);
      const fuEscalation = escalations.find((e) => e.ruleType === 'FOLLOW_UP_OVERDUE');
      expect(fuEscalation).toBeDefined();
      expect(fuEscalation?.severity).toBe('HIGH');
    });
  });

  // 8. Daily Revenue Operations Queue & Manager Dashboard
  describe('8. Revenue Operations Queue & Manager Automation Dashboard', () => {
    it('constructs structured queue with sections and summary metrics', async () => {
      const queue = await getRevenueOperationsQueue('comp_boona_fm_default', 'demo_user_rep_1', 'SALES_REP');

      expect(queue.sections).toBeDefined();
      expect(queue.sections.today).toBeDefined();
      expect(queue.sections.overdue).toBeDefined();
      expect(queue.sections.highPriority).toBeDefined();
      expect(queue.summary.totalPipelineValueUGX).toBeGreaterThanOrEqual(0);
    });

    it('generates comprehensive manager dashboard with rep & territory KPIs', async () => {
      const dashboard = await getManagerAutomationDashboard('comp_boona_fm_default', 'SALES_MANAGER');

      expect(dashboard.kpis.automationSuccessRate).toBeGreaterThanOrEqual(0);
      expect(dashboard.repPerformance.length).toBe(3);
      expect(dashboard.territoryPerformance.length).toBe(3);
      expect(dashboard.stalledOpportunities).toBeDefined();
      expect(dashboard.renewalRisks).toBeDefined();
    });
  });

  // 9. API Security & Tenant Isolation
  describe('9. API Security, RBAC & Tenant Isolation', () => {
    it('enforces authentication on /api/automation/queue', async () => {
      const res = await request(app).get('/api/automation/queue');
      expect(res.status).toBe(401);
    });

    it('enforces RBAC on manager dashboard: denies SALES_REP, permits SALES_MANAGER', async () => {
      const repRes = await request(app)
        .get('/api/automation/manager-dashboard')
        .set(authHeader('SALES_REP', 'rep_1', 'comp_boona_fm_default'));
      expect(repRes.status).toBe(403);

      const managerRes = await request(app)
        .get('/api/automation/manager-dashboard')
        .set(authHeader('SALES_MANAGER', 'manager_1', 'comp_boona_fm_default'));
      expect(managerRes.status).toBe(200);
      expect(managerRes.body.success).toBe(true);
    });

    it('enforces strict tenant isolation: Company A cannot view Company B queue or dashboard', async () => {
      const resCompanyB = await request(app)
        .get('/api/automation/queue')
        .set(authHeader('SALES_REP', 'rep_b', 'comp_other_station'));

      expect(resCompanyB.status).toBe(200);
      expect(resCompanyB.body.data.companyId).toBe('comp_other_station');
      expect(resCompanyB.body.data.sections.today.length).toBe(0);
    });
  });

  // 10. Financial Zero-Mutation & AI Safety Guarantees
  describe('10. Financial Zero-Mutation & AI Safety Guarantees', () => {
    it('guarantees that automation and follow up executions never mutate core CRM financial fields', async () => {
      const initialDealAmounts = inMemoryOpportunities.map((o) => ({ id: o.id, amountUGX: o.amountUGX, stage: o.stage }));

      // Run several automation cycles
      await calculateFollowUpPriorityScore({
        stage: 'NEGOTIATION',
        dueAt: new Date().toISOString(),
        dealValueUGX: 30_000_000,
      });

      await generateMultichannelDraft({
        leadId: inMemoryLeads[0]?.id || 'lead_1',
        companyId: 'comp_boona_fm_default',
      });

      await executeAutomatedAction({
        actionId: 'act_safety_check',
        companyId: 'comp_boona_fm_default',
        userId: 'demo_user_rep_1',
        actorName: 'Willis K.',
        actorRole: 'SALES_REP',
        leadId: inMemoryLeads[0]?.id || 'lead_1',
        actionType: 'WHATSAPP',
        channel: 'WHATSAPP',
        recommendationSource: 'SAFETY_CHECK',
        idempotencyKey: 'safety_key_1',
        payload: { isConfirmed: true },
      });

      // Verify zero mutation across all opportunities
      inMemoryOpportunities.forEach((opp) => {
        const initial = initialDealAmounts.find((i) => i.id === opp.id);
        if (initial) {
          expect(opp.amountUGX).toBe(initial.amountUGX);
          expect(opp.stage).toBe(initial.stage);
        }
      });
    });
  });
});
