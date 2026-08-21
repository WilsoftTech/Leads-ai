import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../src/server/app';
import { generateToken } from '../src/server/auth/authService';
import { UserRole, IntelligentFollowUp, Opportunity, Lead } from '../src/types';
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
  getManagerAutomationDashboard,
  inMemoryFollowUps,
  inMemoryExecutions,
  inMemoryApprovals,
  inMemoryAuditLogs,
} from '../src/server/services/revenueOperationsService';
import { inMemoryLeads } from '../src/server/services/leadService';
import { inMemoryOpportunities } from '../src/server/services/opportunityService';
import { assertDatabaseConnectionInProduction, DatabaseUnavailableError } from '../src/server/db/client';

const app = createExpressApp();

function authHeader(role: UserRole = 'SALES_REP', userId: string = 'demo_user_rep_1', companyId: string = 'comp_boona_fm_default') {
  const token = generateToken({
    id: userId,
    email: `${userId}@boonafm.ug`,
    name: 'Test Rep',
    role,
    companyId,
  });
  return { Authorization: `Bearer ${token}` };
}

describe('Phase 11.5: Revenue Operations Automation Production-Readiness Audit', () => {
  beforeEach(() => {
    resetInMemoryRevenueOpsStore();
    inMemoryLeads.length = 0;
    inMemoryOpportunities.length = 0;

    // Seed test leads
    inMemoryLeads.push(
      {
        id: 'lead_audit_1',
        companyId: 'comp_boona_fm_default',
        companyName: 'Rukungiri Highland Tea Factory',
        contactName: 'Apollo Mugisha',
        phone: '+256772111222',
        email: 'apollo@highlandtea.ug',
        district: 'Rukungiri',
        industry: 'AGRICULTURE',
        temperature: 'HOT',
        salesPriority: 'P0_IMMEDIATE' as any,
        estimatedOpportunityUGX: 25_000_000,
        assignedUserId: 'demo_user_rep_1',
        assignedSalesperson: 'Willis K.',
        lastContactedAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString(),
        nextFollowUpAt: new Date(Date.now() - 50 * 60 * 60 * 1000).toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as any as Lead,
      {
        id: 'lead_audit_2',
        companyId: 'comp_boona_fm_default',
        companyName: 'Ntungamo Quality Feeds',
        contactName: 'Grace Tumusiime',
        phone: '0782333444',
        email: 'grace@qualityfeeds.ug',
        district: 'Ntungamo',
        industry: 'AGRICULTURE',
        temperature: 'WARM',
        salesPriority: 'P1_HIGH' as any,
        estimatedOpportunityUGX: 12_000_000,
        assignedUserId: 'demo_user_rep_2',
        assignedSalesperson: 'Grace A.',
        lastContactedAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString(),
        nextFollowUpAt: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as any as Lead,
      {
        id: 'lead_audit_tenant_b',
        companyId: 'comp_tenant_beta_isolated',
        companyName: 'Isolated Beta Corp',
        contactName: 'Jane Beta',
        phone: '0700112233',
        email: 'jane@betacorp.ug',
        district: 'Mbarara',
        industry: 'COMMERCIAL',
        temperature: 'COLD',
        salesPriority: 'P2_MEDIUM' as any,
        estimatedOpportunityUGX: 5_000_000,
        assignedUserId: 'user_tenant_beta_rep',
        assignedSalesperson: 'Beta Rep',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as any as Lead
    );

    // Seed test opportunities
    inMemoryOpportunities.push(
      {
        id: 'opp_audit_1',
        leadId: 'lead_audit_1',
        companyId: 'comp_boona_fm_default',
        companyName: 'Rukungiri Highland Tea Factory',
        title: 'Q3 Prime Broadcast Tea Sponsorship',
        amountUGX: 25_000_000,
        stage: 'NEGOTIATION',
        probability: 80,
        assignedSalesperson: 'Willis K.',
        createdAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000).toISOString(),
      } as any as Opportunity,
      {
        id: 'opp_audit_2',
        leadId: 'lead_audit_2',
        companyId: 'comp_boona_fm_default',
        companyName: 'Ntungamo Quality Feeds',
        title: 'Feeds Radio Jingle Package',
        amountUGX: 12_000_000,
        stage: 'PROPOSAL',
        probability: 60,
        assignedSalesperson: 'Grace A.',
        createdAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 9 * 24 * 60 * 60 * 1000).toISOString(),
      } as any as Opportunity
    );
  });

  // =========================================================
  // 1. Follow-Up Priority Engine Audit
  // =========================================================
  describe('A. Follow-Up Priority Engine Robustness & Determinism', () => {
    it('calculates deterministic scores bounded between [5, 100]', () => {
      const result = calculateFollowUpPriorityScore({
        stage: 'NEGOTIATION',
        temperature: 'HOT',
        salesPriority: 'P0_IMMEDIATE',
        dealValueUGX: 25_000_000,
        forecastCategory: 'COMMITTED',
        dueAt: new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString(), // 72h overdue (+20)
        lastContactedAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString(), // 20d inactive (+15)
        isRenewal: true, // (+15)
        previousOutcome: 'CONNECTED_OBJECTION', // (+5)
      });

      expect(result.totalScore).toBeLessThanOrEqual(100);
      expect(result.totalScore).toBeGreaterThanOrEqual(5);
      expect(result.totalScore).toBe(100); // capped at maximum
      expect(Number.isInteger(result.totalScore)).toBe(true);
    });

    it('safely handles NaN, Infinity, and corrupted numeric inputs without throwing or drifting', () => {
      const nanScore = calculateFollowUpPriorityScore({
        dealValueUGX: NaN,
        dueAt: 'invalid-date-string',
        lastContactedAt: 'another-corrupted-date',
      });
      expect(Number.isInteger(nanScore.totalScore)).toBe(true);
      expect(nanScore.totalScore).toBeGreaterThanOrEqual(5);
      expect(nanScore.totalScore).toBeLessThanOrEqual(100);

      const infinityScore = calculateFollowUpPriorityScore({
        dealValueUGX: Infinity,
        dueAt: new Date().toISOString(),
      });
      expect(Number.isInteger(infinityScore.totalScore)).toBe(true);
      expect(infinityScore.totalScore).toBeGreaterThanOrEqual(5);
      expect(infinityScore.totalScore).toBeLessThanOrEqual(100);
    });

    it('guarantees identical deterministic ordering across repeated sort executions', () => {
      const items: IntelligentFollowUp[] = [
        {
          id: 'fu_3',
          companyId: 'comp_boona_fm_default',
          leadId: 'lead_3',
          companyName: 'Gamma Shop',
          title: 'Gamma Call',
          actionType: 'CALL',
          dueAt: '2026-08-25T10:00:00.000Z',
          scheduledAt: '2026-08-20T10:00:00.000Z',
          status: 'SCHEDULED',
          priority: 'NORMAL',
          priorityScore: 75,
          priorityBreakdown: {} as any,
          assignedUserId: 'demo_user_rep_1',
          assignedUserName: 'Willis K.',
          isEscalated: false,
          requiresApproval: false,
          metadata: { dealValueUGX: 10_000_000 },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          id: 'fu_1',
          companyId: 'comp_boona_fm_default',
          leadId: 'lead_1',
          companyName: 'Alpha Corp',
          title: 'Alpha Call',
          actionType: 'CALL',
          dueAt: '2026-08-22T10:00:00.000Z',
          scheduledAt: '2026-08-20T10:00:00.000Z',
          status: 'SCHEDULED',
          priority: 'URGENT',
          priorityScore: 90,
          priorityBreakdown: {} as any,
          assignedUserId: 'demo_user_rep_1',
          assignedUserName: 'Willis K.',
          isEscalated: false,
          requiresApproval: false,
          metadata: { dealValueUGX: 20_000_000 },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          id: 'fu_2',
          companyId: 'comp_boona_fm_default',
          leadId: 'lead_2',
          companyName: 'Beta Enterprises',
          title: 'Beta Call',
          actionType: 'CALL',
          dueAt: '2026-08-23T10:00:00.000Z',
          scheduledAt: '2026-08-20T10:00:00.000Z',
          status: 'SCHEDULED',
          priority: 'HIGH',
          priorityScore: 75,
          priorityBreakdown: {} as any,
          assignedUserId: 'demo_user_rep_1',
          assignedUserName: 'Willis K.',
          isEscalated: false,
          requiresApproval: false,
          metadata: { dealValueUGX: 15_000_000 },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ];

      const sorted1 = sortFollowUpsDeterministically(items);
      const sorted2 = sortFollowUpsDeterministically(items);

      expect(sorted1.map((s) => s.id)).toEqual(['fu_1', 'fu_2', 'fu_3']);
      expect(sorted2.map((s) => s.id)).toEqual(sorted1.map((s) => s.id));
    });
  });

  // =========================================================
  // 2. Follow-Up State Machine & RBAC Audit
  // =========================================================
  describe('B. Governed State Machine, Terminal States & Ownership Enforcement', () => {
    it('allows valid sequential transitions from SCHEDULED to COMPLETED', async () => {
      inMemoryFollowUps.push({
        id: 'fu_test_valid',
        companyId: 'comp_boona_fm_default',
        leadId: 'lead_audit_1',
        companyName: 'Rukungiri Tea',
        title: 'Contract Signing Call',
        actionType: 'CALL',
        dueAt: new Date().toISOString(),
        scheduledAt: new Date().toISOString(),
        status: 'SCHEDULED',
        priority: 'HIGH',
        priorityScore: 80,
        priorityBreakdown: {} as any,
        assignedUserId: 'demo_user_rep_1',
        assignedUserName: 'Willis K.',
        isEscalated: false,
        requiresApproval: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      const inProgress = await transitionFollowUpStatus({
        followUpId: 'fu_test_valid',
        companyId: 'comp_boona_fm_default',
        userId: 'demo_user_rep_1',
        userRole: 'SALES_REP',
        newStatus: 'IN_PROGRESS',
      });
      expect(inProgress.status).toBe('IN_PROGRESS');

      const completed = await transitionFollowUpStatus({
        followUpId: 'fu_test_valid',
        companyId: 'comp_boona_fm_default',
        userId: 'demo_user_rep_1',
        userRole: 'SALES_REP',
        newStatus: 'COMPLETED',
        completedOutcome: 'CLIENT_SIGNED_CONTRACT',
        outcomeNotes: 'Apollo agreed to 6-month prime slot schedule',
      });
      expect(completed.status).toBe('COMPLETED');
      expect(completed.completedByUserId).toBe('demo_user_rep_1');
      expect(completed.completedOutcome).toBe('CLIENT_SIGNED_CONTRACT');
    });

    it('rejects illegal transitions from terminal state (COMPLETED -> IN_PROGRESS)', async () => {
      inMemoryFollowUps.push({
        id: 'fu_completed_terminal',
        companyId: 'comp_boona_fm_default',
        leadId: 'lead_audit_1',
        companyName: 'Rukungiri Tea',
        title: 'Completed Action',
        actionType: 'CALL',
        dueAt: new Date().toISOString(),
        scheduledAt: new Date().toISOString(),
        status: 'COMPLETED',
        priority: 'HIGH',
        priorityScore: 80,
        priorityBreakdown: {} as any,
        assignedUserId: 'demo_user_rep_1',
        assignedUserName: 'Willis K.',
        isEscalated: false,
        requiresApproval: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      await expect(
        transitionFollowUpStatus({
          followUpId: 'fu_completed_terminal',
          companyId: 'comp_boona_fm_default',
          userId: 'demo_user_rep_1',
          userRole: 'SALES_REP',
          newStatus: 'IN_PROGRESS',
        })
      ).rejects.toThrow(/Invalid state transition/);
    });

    it('blocks a sales rep from modifying another sales rep follow-up (IDOR protection)', async () => {
      inMemoryFollowUps.push({
        id: 'fu_rep_2_only',
        companyId: 'comp_boona_fm_default',
        leadId: 'lead_audit_2',
        companyName: 'Ntungamo Feeds',
        title: 'Grace Assigned Task',
        actionType: 'WHATSAPP',
        dueAt: new Date().toISOString(),
        scheduledAt: new Date().toISOString(),
        status: 'SCHEDULED',
        priority: 'NORMAL',
        priorityScore: 60,
        priorityBreakdown: {} as any,
        assignedUserId: 'demo_user_rep_2', // Assigned to Grace
        assignedUserName: 'Grace A.',
        isEscalated: false,
        requiresApproval: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      // Willis (rep_1) attempts to modify Grace's task
      await expect(
        transitionFollowUpStatus({
          followUpId: 'fu_rep_2_only',
          companyId: 'comp_boona_fm_default',
          userId: 'demo_user_rep_1',
          userRole: 'SALES_REP',
          newStatus: 'COMPLETED',
        })
      ).rejects.toThrow(/Unauthorized: Sales reps cannot modify follow-ups assigned to other representatives/);

      // Verify via REST API returns 403 Forbidden
      const res = await request(app)
        .patch('/api/automation/follow-ups/fu_rep_2_only/status')
        .set(authHeader('SALES_REP', 'demo_user_rep_1'))
        .send({ status: 'COMPLETED' });

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('Forbidden');
    });

    it('blocks cross-tenant access to follow-ups', async () => {
      inMemoryFollowUps.push({
        id: 'fu_tenant_beta',
        companyId: 'comp_tenant_beta_isolated',
        leadId: 'lead_audit_tenant_b',
        companyName: 'Isolated Beta Corp',
        title: 'Beta Company Action',
        actionType: 'CALL',
        dueAt: new Date().toISOString(),
        scheduledAt: new Date().toISOString(),
        status: 'SCHEDULED',
        priority: 'NORMAL',
        priorityScore: 50,
        priorityBreakdown: {} as any,
        assignedUserId: 'user_tenant_beta_rep',
        assignedUserName: 'Beta Rep',
        isEscalated: false,
        requiresApproval: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      // Tenant A user requests Tenant B follow-up
      const res = await request(app)
        .patch('/api/automation/follow-ups/fu_tenant_beta/status')
        .set(authHeader('ADMIN', 'admin_tenant_a', 'comp_boona_fm_default'))
        .send({ status: 'COMPLETED' });

      expect(res.status).toBe(404);
    });
  });

  // =========================================================
  // 3. Next-Best-Action & Safety Classification Audit
  // =========================================================
  describe('C. Next-Best-Action Engine & Safety Boundary Classification', () => {
    it('classifies manager escalation as APPROVAL_REQUIRED and late stage closing as SAFE_AUTOMATION', () => {
      const closingAction = calculateSmartNextAction({
        leadId: 'lead_audit_1',
        opportunityId: 'opp_audit_1',
        companyName: 'Rukungiri Tea',
        stage: 'NEGOTIATION',
        dealValueUGX: 25_000_000,
        daysInactive: 3,
        assignedUserId: 'demo_user_rep_1',
        assignedUserName: 'Willis K.',
      });
      expect(closingAction.classification).toBe('SAFE_AUTOMATION');
      expect(closingAction.recommendedChannel).toBe('CALL');
      expect(closingAction.urgency).toBe('URGENT');

      const highValueStalledAction = calculateSmartNextAction({
        leadId: 'lead_audit_1',
        opportunityId: 'opp_audit_1',
        companyName: 'Rukungiri Tea',
        stage: 'NEGOTIATION',
        dealValueUGX: 25_000_000,
        daysInactive: 16, // >14 days inactive high value
        assignedUserId: 'demo_user_rep_1',
        assignedUserName: 'Willis K.',
      });
      expect(highValueStalledAction.classification).toBe('APPROVAL_REQUIRED');
      expect(highValueStalledAction.recommendedAction).toBe('MANAGER_ESCALATION');
    });

    it('attaches advisory epistemic classification to AI generated artifacts', () => {
      const action = calculateSmartNextAction({
        leadId: 'lead_audit_1',
        companyName: 'Rukungiri Tea',
        assignedUserId: 'demo_user_rep_1',
        assignedUserName: 'Willis K.',
      });

      expect(action.isAdvisory).toBe(true);
      expect(action.epistemicClassification).toBe('RECOMMENDATION');
      expect(action.safetyCheckPassed).toBe(true);
    });
  });

  // =========================================================
  // 4. Idempotency & Concurrency Hardening Audit
  // =========================================================
  describe('D. Idempotency, Duplicate Rejection & Conflict Detection', () => {
    it('returns existing execution record on duplicate idempotent request', async () => {
      const key = 'idem_key_unique_1001';
      const exec1 = await executeAutomatedAction({
        actionId: 'act_1001',
        companyId: 'comp_boona_fm_default',
        userId: 'demo_user_rep_1',
        actorName: 'Willis K.',
        actorRole: 'SALES_REP',
        leadId: 'lead_audit_1',
        actionType: 'CALL',
        channel: 'PHONE_CALL',
        recommendationSource: 'SMART_NEXT_ACTION_ENGINE',
        idempotencyKey: key,
        payload: { notes: 'First execution attempt' },
      });

      const exec2 = await executeAutomatedAction({
        actionId: 'act_1001',
        companyId: 'comp_boona_fm_default',
        userId: 'demo_user_rep_1',
        actorName: 'Willis K.',
        actorRole: 'SALES_REP',
        leadId: 'lead_audit_1',
        actionType: 'CALL',
        channel: 'PHONE_CALL',
        recommendationSource: 'SMART_NEXT_ACTION_ENGINE',
        idempotencyKey: key,
        payload: { notes: 'First execution attempt' },
      });

      expect(exec1.id).toBe(exec2.id);
      expect(inMemoryExecutions.length).toBe(1);
    });

    it('rejects reuse of the same idempotency key with conflicting execution payload', async () => {
      const key = 'idem_key_conflict_test';
      await executeAutomatedAction({
        actionId: 'act_2001',
        companyId: 'comp_boona_fm_default',
        userId: 'demo_user_rep_1',
        actorName: 'Willis K.',
        actorRole: 'SALES_REP',
        leadId: 'lead_audit_1',
        actionType: 'CALL',
        channel: 'PHONE_CALL',
        recommendationSource: 'SMART_NEXT_ACTION_ENGINE',
        idempotencyKey: key,
      });

      // Attempt second execution with same key but DIFFERENT actionType (WHATSAPP instead of CALL)
      await expect(
        executeAutomatedAction({
          actionId: 'act_2002',
          companyId: 'comp_boona_fm_default',
          userId: 'demo_user_rep_1',
          actorName: 'Willis K.',
          actorRole: 'SALES_REP',
          leadId: 'lead_audit_1',
          actionType: 'WHATSAPP', // Changed parameter
          channel: 'WHATSAPP',
          recommendationSource: 'SMART_NEXT_ACTION_ENGINE',
          idempotencyKey: key,
        })
      ).rejects.toThrow(/Idempotency Conflict/);
    });

    it('handles concurrent identical executions cleanly without race duplicates', async () => {
      const key = 'idem_concurrent_burst_key';
      const results = await Promise.allSettled([
        executeAutomatedAction({
          actionId: 'act_burst_1',
          companyId: 'comp_boona_fm_default',
          userId: 'demo_user_rep_1',
          actorName: 'Willis K.',
          actorRole: 'SALES_REP',
          leadId: 'lead_audit_1',
          actionType: 'CALL',
          channel: 'PHONE_CALL',
          recommendationSource: 'SMART_NEXT_ACTION_ENGINE',
          idempotencyKey: key,
        }),
        executeAutomatedAction({
          actionId: 'act_burst_2',
          companyId: 'comp_boona_fm_default',
          userId: 'demo_user_rep_1',
          actorName: 'Willis K.',
          actorRole: 'SALES_REP',
          leadId: 'lead_audit_1',
          actionType: 'CALL',
          channel: 'PHONE_CALL',
          recommendationSource: 'SMART_NEXT_ACTION_ENGINE',
          idempotencyKey: key,
        }),
      ]);

      const fulfilled = results.filter((r) => r.status === 'fulfilled');
      expect(fulfilled.length).toBeGreaterThanOrEqual(1);
      expect(inMemoryExecutions.filter((e) => e.idempotencyKey === key).length).toBe(1);
    });
  });

  // =========================================================
  // 5. Manager Approval & Governance Audit
  // =========================================================
  describe('E. Manager Approval Workflow & Role-Based Governance', () => {
    it('blocks sales reps from making approval decisions (403 Forbidden)', async () => {
      const approval = await requestAutomationApproval({
        companyId: 'comp_boona_fm_default',
        actionType: 'MANAGER_ESCALATION',
        entityType: 'OPPORTUNITY',
        entityId: 'opp_audit_1',
        title: 'Request Discount Approval',
        description: 'Client requests 15% concession for 6-month upfront booking',
        commercialImpactUGX: 25_000_000,
        requestedByUserId: 'demo_user_rep_1',
        requestedByName: 'Willis K.',
      });

      // Sales rep tries to approve own request
      const res = await request(app)
        .post(`/api/automation/approvals/${approval.id}/decision`)
        .set(authHeader('SALES_REP', 'demo_user_rep_1'))
        .send({ decision: 'APPROVED' });

      expect(res.status).toBe(403);
    });

    it('allows Sales Manager to approve, and prevents re-deciding on resolved approvals', async () => {
      const approval = await requestAutomationApproval({
        companyId: 'comp_boona_fm_default',
        actionType: 'MANAGER_ESCALATION',
        entityType: 'OPPORTUNITY',
        entityId: 'opp_audit_1',
        title: 'Campaign Stage Advancement',
        description: 'Advance deal to Closing',
        commercialImpactUGX: 25_000_000,
        requestedByUserId: 'demo_user_rep_1',
        requestedByName: 'Willis K.',
      });

      const res = await request(app)
        .post(`/api/automation/approvals/${approval.id}/decision`)
        .set(authHeader('SALES_MANAGER', 'manager_user_1'))
        .send({ decision: 'APPROVED', decisionReason: 'Discount is within approved limits' });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('APPROVED');

      // Attempt to decide again
      const res2 = await request(app)
        .post(`/api/automation/approvals/${approval.id}/decision`)
        .set(authHeader('SALES_MANAGER', 'manager_user_1'))
        .send({ decision: 'REJECTED' });

      expect(res2.status).toBe(400);
      expect(res2.body.error).toBe('ApprovalError');
    });
  });

  // =========================================================
  // 6. Multichannel Outreach & Deep Link Safety Audit
  // =========================================================
  describe('F. Multichannel Outreach Drafting & Sanitization', () => {
    it('generates valid WhatsApp deep link for valid Ugandan phone number', async () => {
      const draft = await generateMultichannelDraft({
        leadId: 'lead_audit_1',
        companyId: 'comp_boona_fm_default',
        language: 'English',
      });

      expect(draft.deepLinks.whatsappUrl).toBeDefined();
      expect(draft.deepLinks.whatsappUrl).toContain('https://wa.me/256772111222');
      expect(draft.deepLinks.whatsappUrl).toContain('text=Hello%20Apollo%20Mugisha');
      expect(draft.deepLinks.mailtoUrl).toContain('mailto:apollo%40highlandtea.ug');
    });

    it('safely handles missing or invalid phone number without generating corrupted WhatsApp URLs', async () => {
      inMemoryLeads.push({
        id: 'lead_no_phone',
        companyId: 'comp_boona_fm_default',
        companyName: 'No Phone Enterprise',
        contactName: 'Silent Contact',
        phone: '123', // Invalid short phone number
        district: 'Rukungiri',
        industry: 'COMMERCIAL',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as any as Lead);

      const draft = await generateMultichannelDraft({
        leadId: 'lead_no_phone',
        companyId: 'comp_boona_fm_default',
      });

      expect(draft.deepLinks.whatsappUrl).toBeUndefined();
    });

    it('generates authentic Runyankore/Rukiga outreach copy when requested', async () => {
      const draft = await generateMultichannelDraft({
        leadId: 'lead_audit_1',
        companyId: 'comp_boona_fm_default',
        language: 'Runyankore',
      });

      expect(draft.language).toBe('Runyankore');
      expect(draft.whatsappDraft).toContain('Oraire ota');
      expect(draft.emailSubject).toContain('Okukoragana na Boona FM');
      expect(draft.callOpening).toContain('Oraire ota');
    });
  });

  // =========================================================
  // 7. Financial Integrity & Zero Mutation Audit
  // =========================================================
  describe('G. Financial Invariants & Zero CRM Mutation Audit', () => {
    it('guarantees zero mutation of opportunity amounts, pipeline stages, or quotas during queue generation & action execution', async () => {
      const oppBefore = JSON.parse(JSON.stringify(inMemoryOpportunities));
      const leadsBefore = JSON.parse(JSON.stringify(inMemoryLeads));

      // Run full queue generation
      await getRevenueOperationsQueue('comp_boona_fm_default', 'demo_user_rep_1', 'SALES_REP');

      // Run dashboard generation
      await getManagerAutomationDashboard('comp_boona_fm_default', 'SALES_MANAGER');

      // Run automated action execution
      await executeAutomatedAction({
        actionId: 'act_audit_financial',
        companyId: 'comp_boona_fm_default',
        userId: 'demo_user_rep_1',
        actorName: 'Willis K.',
        actorRole: 'SALES_REP',
        leadId: 'lead_audit_1',
        opportunityId: 'opp_audit_1',
        actionType: 'CALL',
        channel: 'PHONE_CALL',
        recommendationSource: 'SMART_NEXT_ACTION_ENGINE',
        idempotencyKey: 'idem_financial_integrity_check',
      });

      // Verify Opportunities are 100% unmutated
      expect(inMemoryOpportunities.length).toBe(oppBefore.length);
      for (let i = 0; i < inMemoryOpportunities.length; i++) {
        expect(inMemoryOpportunities[i].amountUGX).toBe(oppBefore[i].amountUGX);
        expect(inMemoryOpportunities[i].stage).toBe(oppBefore[i].stage);
        expect(inMemoryOpportunities[i].probability).toBe(oppBefore[i].probability);
      }

      // Verify Leads are 100% unmutated
      expect(inMemoryLeads.length).toBe(leadsBefore.length);
      for (let i = 0; i < inMemoryLeads.length; i++) {
        expect(inMemoryLeads[i].estimatedOpportunityUGX).toBe(leadsBefore[i].estimatedOpportunityUGX);
        expect(inMemoryLeads[i].temperature).toBe(leadsBefore[i].temperature);
        expect(inMemoryLeads[i].salesPriority).toBe(leadsBefore[i].salesPriority);
      }
    });
  });

  // =========================================================
  // 8. Audit Trail Atomicity & Persistence
  // =========================================================
  describe('H. Audit Trail Atomicity & Provenance', () => {
    it('records immutable audit events with actor, role, and rationale for all transitions', async () => {
      inMemoryFollowUps.push({
        id: 'fu_audit_trail_test',
        companyId: 'comp_boona_fm_default',
        leadId: 'lead_audit_1',
        companyName: 'Rukungiri Tea',
        title: 'Audit Logging Verification',
        actionType: 'CALL',
        dueAt: new Date().toISOString(),
        scheduledAt: new Date().toISOString(),
        status: 'SCHEDULED',
        priority: 'NORMAL',
        priorityScore: 70,
        priorityBreakdown: {} as any,
        assignedUserId: 'demo_user_rep_1',
        assignedUserName: 'Willis K.',
        isEscalated: false,
        requiresApproval: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      await transitionFollowUpStatus({
        followUpId: 'fu_audit_trail_test',
        companyId: 'comp_boona_fm_default',
        userId: 'demo_user_rep_1',
        userRole: 'SALES_REP',
        newStatus: 'COMPLETED',
        outcomeNotes: 'Client confirmed verbal commitment',
      });

      const audit = inMemoryAuditLogs.find((a) => a.entityId === 'fu_audit_trail_test');
      expect(audit).toBeDefined();
      expect(audit?.actor).toBe('demo_user_rep_1');
      expect(audit?.role).toBe('SALES_REP');
      expect(audit?.action).toBe('FOLLOW_UP_STATE_TRANSITION');
      expect(audit?.previousState?.status).toBe('SCHEDULED');
      expect(audit?.newState?.status).toBe('COMPLETED');
      expect(audit?.rationale).toBe('Client confirmed verbal commitment');
    });
  });

  // =========================================================
  // 9. Production Database Fail-Clearly Preservation
  // =========================================================
  describe('I. Production Database Fail-Clearly Preservation', () => {
    it('preserves fail-clearly behavior when NODE_ENV=production and DATABASE_URL is missing', async () => {
      const originalEnv = process.env.NODE_ENV;
      const originalDbUrl = process.env.DATABASE_URL;

      try {
        process.env.NODE_ENV = 'production';
        delete process.env.DATABASE_URL;

        await expect(assertDatabaseConnectionInProduction()).rejects.toThrow(DatabaseUnavailableError);
      } finally {
        process.env.NODE_ENV = originalEnv;
        if (originalDbUrl !== undefined) {
          process.env.DATABASE_URL = originalDbUrl;
        }
      }
    });
  });
});
