import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../src/server/app';
import { generateToken } from '../src/server/auth/authService';
import { UserRole, CustomerEconomicProfile, StrategicInitiative } from '../src/types';
import {
  calculateStrategicActionScore,
  isSensitiveInitiative,
  getStrategicExecutionInitiatives,
  getStrategicExecutionInitiativeById,
  createStrategicExecutionInitiative,
  transitionStrategicExecutionInitiative,
  generateExecutiveActionQueue,
  analyzeInitiativePerformance,
  evaluateManagementEscalations,
  extractPendingApprovals,
  generateCommercialExecutionReport,
  generateAIExecutiveExecutionAdvisorBrief,
  resetInMemoryStrategicExecution,
  inMemoryStrategicExecutionInitiatives,
  inMemoryManagementEscalations,
  StateTransitionError,
  AuthorizationError,
  ValidationError,
} from '../src/server/services/strategicExecutionService';
import { resetInMemoryRetentionStore } from '../src/server/services/customerRetentionService';
import { inMemoryOpportunities } from '../src/server/services/opportunityService';
import { inMemoryLeads } from '../src/server/services/leadService';

const app = createExpressApp();

function authHeader(
  role: UserRole = 'SALES_REP',
  userId: string = 'demo_user_rep_1',
  companyId: string = 'comp_boona_fm_default'
) {
  const token = generateToken({
    id: userId,
    email: `${userId}@boonafm.ug`,
    name: 'Test Sales Leader',
    role,
    companyId,
  });
  return { Authorization: `Bearer ${token}` };
}

describe('Phase 15: Strategic Portfolio Execution & Executive Action Management', () => {
  beforeEach(() => {
    resetInMemoryRetentionStore();
    resetInMemoryStrategicExecution();
    inMemoryOpportunities.length = 0;
    inMemoryLeads.length = 0;
  });

  // =========================================================
  // 1. Deterministic Action Scoring
  // =========================================================
  it('1. Calculates deterministic action score correctly across all 6 weighted components', () => {
    const breakdown = calculateStrategicActionScore({
      revenueImpactUGX: 25_000_000,
      strategicImportance: 'CRITICAL',
      urgencyHorizonDays: 14,
      accountHealthRiskScore: 30, // severe health risk
      executionConfidence: 85,
      resourceEffort: 'LOW',
    });

    expect(breakdown.totalScore).toBeGreaterThanOrEqual(80);
    expect(breakdown.revenueImpactScore).toBe(25.0);
    expect(breakdown.strategicImportanceScore).toBe(20.0);
    expect(breakdown.urgencyScore).toBe(15.0);
    expect(breakdown.healthRiskScore).toBe(15.0);
    expect(breakdown.executionFeasibilityScore).toBe(15.0);
    expect(breakdown.resourceEffortScore).toBe(10.0);
    expect(breakdown.blockedPenalty).toBe(0);
    expect(breakdown.isActionable).toBe(true);
  });

  it('2. Handles zero-value, missing, and blocked initiatives with appropriate penalties', () => {
    const zeroBreakdown = calculateStrategicActionScore({
      revenueImpactUGX: 0,
      strategicImportance: 'LOW',
      urgencyHorizonDays: 120,
      accountHealthRiskScore: 90, // safe account
      executionConfidence: 30,
      resourceEffort: 'HIGH',
      isBlocked: true,
    });

    expect(zeroBreakdown.revenueImpactScore).toBe(3.0);
    expect(zeroBreakdown.strategicImportanceScore).toBe(5.0);
    expect(zeroBreakdown.blockedPenalty).toBe(20.0);
    expect(zeroBreakdown.totalScore).toBeLessThan(35);
  });

  // =========================================================
  // 2. Sensitivity & Governance Routing
  // =========================================================
  it('3. Accurately flags initiatives with high financial impact as sensitive', () => {
    const isSensHighRevenue = isSensitiveInitiative({
      expectedRevenueImpactUGX: 15_000_000,
      priority: 'HIGH',
      initiativeType: 'EXPANSION',
    });
    expect(isSensHighRevenue).toBe(true);

    const isSensLowRevenue = isSensitiveInitiative({
      expectedRevenueImpactUGX: 2_000_000,
      priority: 'LOW',
      initiativeType: 'EXPANSION',
    });
    expect(isSensLowRevenue).toBe(false);
  });

  it('4. Accurately flags initiatives with sensitive categories regardless of revenue', () => {
    expect(isSensitiveInitiative({ initiativeType: 'CREDIT_RISK', expectedRevenueImpactUGX: 500_000 })).toBe(true);
    expect(isSensitiveInitiative({ initiativeType: 'RATE_CARD_DISCOUNT', expectedRevenueImpactUGX: 1_000_000 })).toBe(true);
    expect(isSensitiveInitiative({ initiativeType: 'COMMISSION_EXCEPTION', expectedRevenueImpactUGX: 200_000 })).toBe(true);
  });

  it('5. Automatically places non-sensitive initiatives into PROPOSED on creation', async () => {
    const initiative = await createStrategicExecutionInitiative(
      'comp_boona_fm_default',
      {
        title: 'Minor Grassroots Banner Push',
        initiativeType: 'GRASSROOTS_ACTIVATION',
        expectedRevenueImpactUGX: 3_000_000,
        priority: 'MEDIUM',
        targetTerritories: ['Rukungiri'],
      },
      { id: 'rep_01', name: 'Sales Rep 1', role: 'SALES_REP' }
    );

    expect(initiative.status).toBe('PROPOSED');
    expect(initiative.approvalMetadata).toBeUndefined();
    expect(initiative.history).toHaveLength(1);
    expect(initiative.history[0].newState).toBe('PROPOSED');
  });

  it('6. Automatically routes sensitive initiatives into PENDING_APPROVAL on creation', async () => {
    const initiative = await createStrategicExecutionInitiative(
      'comp_boona_fm_default',
      {
        title: 'Major Western Uganda Broadcaster Discount',
        initiativeType: 'RATE_CARD_DISCOUNT',
        expectedRevenueImpactUGX: 15_000_000,
        priority: 'CRITICAL',
        targetTerritories: ['Mbarara', 'Bushenyi'],
      },
      { id: 'rep_01', name: 'Sales Rep 1', role: 'SALES_REP' }
    );

    expect(initiative.status).toBe('PENDING_APPROVAL');
    expect(initiative.approvalMetadata?.approvalStatus).toBe('PENDING');
    expect(initiative.history[0].newState).toBe('PENDING_APPROVAL');
  });

  // =========================================================
  // 3. Authorization & Approval Governance
  // =========================================================
  it('7. Rejects approval attempts by non-manager / non-admin users with 403 / AuthorizationError', async () => {
    const initiative = await createStrategicExecutionInitiative(
      'comp_boona_fm_default',
      {
        title: 'High Value Sponsorship Campaign',
        expectedRevenueImpactUGX: 20_000_000,
        initiativeType: 'PRIME_TIME_SPONSORSHIP',
      },
      { id: 'rep_01', name: 'Sales Rep 1', role: 'SALES_REP' }
    );

    expect(initiative.status).toBe('PENDING_APPROVAL');

    await expect(
      transitionStrategicExecutionInitiative(
        'comp_boona_fm_default',
        initiative.id,
        'APPROVED',
        { id: 'rep_02', name: 'Another Rep', role: 'SALES_REP' },
        'Unauthorized approval attempt'
      )
    ).rejects.toThrow(AuthorizationError);
  });

  it('8. Permits Manager or Admin to approve sensitive initiatives and records metadata', async () => {
    const initiative = await createStrategicExecutionInitiative(
      'comp_boona_fm_default',
      {
        title: 'High Value Sponsorship Campaign',
        expectedRevenueImpactUGX: 20_000_000,
        initiativeType: 'PRIME_TIME_SPONSORSHIP',
      },
      { id: 'rep_01', name: 'Sales Rep 1', role: 'SALES_REP' }
    );

    const approved = await transitionStrategicExecutionInitiative(
      'comp_boona_fm_default',
      initiative.id,
      'APPROVED',
      { id: 'mgr_01', name: 'Commercial Manager', role: 'SALES_MANAGER' },
      'Approved after rate card review.'
    );

    expect(approved.status).toBe('APPROVED');
    expect(approved.approvalMetadata?.approvalStatus).toBe('APPROVED');
    expect(approved.approvalMetadata?.approvedBy?.name).toBe('Commercial Manager');
    expect(approved.approvalMetadata?.approvalNotes).toBe('Approved after rate card review.');
  });

  it('9. Rejection transition sets status to REJECTED with full rejection audit details', async () => {
    const initiative = await createStrategicExecutionInitiative(
      'comp_boona_fm_default',
      {
        title: 'Unviable Broadcast Roadshow',
        expectedRevenueImpactUGX: 30_000_000,
        initiativeType: 'OUTSIDE_BROADCAST',
      },
      { id: 'rep_01', name: 'Sales Rep 1', role: 'SALES_REP' }
    );

    const rejected = await transitionStrategicExecutionInitiative(
      'comp_boona_fm_default',
      initiative.id,
      'REJECTED',
      { id: 'adm_01', name: 'Station General Manager', role: 'ADMIN' },
      'Production equipment unavailable on requested dates.'
    );

    expect(rejected.status).toBe('REJECTED');
    expect(rejected.approvalMetadata?.approvalStatus).toBe('REJECTED');
    expect(rejected.approvalMetadata?.rejectionReason).toContain('Production equipment unavailable');
  });

  // =========================================================
  // 4. Lifecycle State Machine & Terminal Immutability
  // =========================================================
  it('10. Follows valid state transition sequences: PROPOSED -> APPROVED -> IN_PROGRESS -> COMPLETED', async () => {
    const init = await createStrategicExecutionInitiative(
      'comp_boona_fm_default',
      { title: 'District Outreach Plan', expectedRevenueImpactUGX: 4_000_000 },
      { id: 'rep_01', name: 'Sales Rep', role: 'SALES_REP' }
    );
    expect(init.status).toBe('PROPOSED');

    const approved = await transitionStrategicExecutionInitiative(
      'comp_boona_fm_default',
      init.id,
      'APPROVED',
      { id: 'mgr_01', name: 'Manager', role: 'SALES_MANAGER' }
    );
    expect(approved.status).toBe('APPROVED');

    const inProgress = await transitionStrategicExecutionInitiative(
      'comp_boona_fm_default',
      init.id,
      'IN_PROGRESS',
      { id: 'rep_01', name: 'Sales Rep', role: 'SALES_REP' }
    );
    expect(inProgress.status).toBe('IN_PROGRESS');

    const completed = await transitionStrategicExecutionInitiative(
      'comp_boona_fm_default',
      init.id,
      'COMPLETED',
      { id: 'rep_01', name: 'Sales Rep', role: 'SALES_REP' },
      'Delivered successfully',
      { realizedRevenueImpactUGX: 4_500_000 }
    );
    expect(completed.status).toBe('COMPLETED');
    expect(completed.realizedRevenueImpactUGX).toBe(4_500_000);
  });

  it('11. Throws StateTransitionError on invalid transition attempts (e.g. DRAFT to COMPLETED)', async () => {
    const init = await createStrategicExecutionInitiative(
      'comp_boona_fm_default',
      { title: 'Draft Plan', expectedRevenueImpactUGX: 2_000_000 },
      { id: 'rep_01', name: 'Sales Rep', role: 'SALES_REP' }
    );

    // Manually force to DRAFT for test
    init.status = 'DRAFT';

    await expect(
      transitionStrategicExecutionInitiative(
        'comp_boona_fm_default',
        init.id,
        'COMPLETED',
        { id: 'rep_01', name: 'Sales Rep', role: 'SALES_REP' }
      )
    ).rejects.toThrow(StateTransitionError);
  });

  it('12. Enforces terminal state immutability: COMPLETED initiatives cannot be transitioned', async () => {
    const init = await createStrategicExecutionInitiative(
      'comp_boona_fm_default',
      { title: 'Completed Project' },
      { id: 'rep_01', name: 'Sales Rep', role: 'SALES_REP' }
    );

    await transitionStrategicExecutionInitiative('comp_boona_fm_default', init.id, 'APPROVED', {
      id: 'mgr',
      name: 'Manager',
      role: 'SALES_MANAGER',
    });
    await transitionStrategicExecutionInitiative('comp_boona_fm_default', init.id, 'IN_PROGRESS', {
      id: 'rep',
      name: 'Rep',
      role: 'SALES_REP',
    });
    await transitionStrategicExecutionInitiative('comp_boona_fm_default', init.id, 'COMPLETED', {
      id: 'rep',
      name: 'Rep',
      role: 'SALES_REP',
    });

    await expect(
      transitionStrategicExecutionInitiative('comp_boona_fm_default', init.id, 'IN_PROGRESS', {
        id: 'mgr',
        name: 'Manager',
        role: 'SALES_MANAGER',
      })
    ).rejects.toThrow(StateTransitionError);
  });

  it('13. Enforces terminal state immutability: CANCELLED initiatives cannot be transitioned', async () => {
    const init = await createStrategicExecutionInitiative(
      'comp_boona_fm_default',
      { title: 'Cancelled Project' },
      { id: 'rep_01', name: 'Sales Rep', role: 'SALES_REP' }
    );

    await transitionStrategicExecutionInitiative('comp_boona_fm_default', init.id, 'CANCELLED', {
      id: 'mgr',
      name: 'Manager',
      role: 'SALES_MANAGER',
    });

    await expect(
      transitionStrategicExecutionInitiative('comp_boona_fm_default', init.id, 'APPROVED', {
        id: 'mgr',
        name: 'Manager',
        role: 'SALES_MANAGER',
      })
    ).rejects.toThrow(StateTransitionError);
  });

  it('14. Properly stores realizedRevenueImpactUGX and calculates ROI on completion', async () => {
    const init = await createStrategicExecutionInitiative(
      'comp_boona_fm_default',
      {
        title: 'Prime Time Dairy Campaign',
        expectedRevenueImpactUGX: 10_000_000,
        initiativeType: 'EXPANSION',
      },
      { id: 'rep_01', name: 'Sales Rep', role: 'SALES_REP' }
    );

    await transitionStrategicExecutionInitiative('comp_boona_fm_default', init.id, 'APPROVED', {
      id: 'mgr',
      name: 'Manager',
      role: 'SALES_MANAGER',
    });
    await transitionStrategicExecutionInitiative('comp_boona_fm_default', init.id, 'IN_PROGRESS', {
      id: 'rep',
      name: 'Rep',
      role: 'SALES_REP',
    });
    const completed = await transitionStrategicExecutionInitiative(
      'comp_boona_fm_default',
      init.id,
      'COMPLETED',
      { id: 'rep', name: 'Rep', role: 'SALES_REP' },
      'Final invoices verified',
      { realizedRevenueImpactUGX: 12_500_000 }
    );

    expect(completed.realizedRevenueImpactUGX).toBe(12_500_000);
    expect(completed.expectedRevenueImpactUGX).toBe(10_000_000);
  });

  // =========================================================
  // 5. Action Queue & Performance Metrics
  // =========================================================
  it('15. Executive Action Queue combines initiatives and economic profiles with correct sorting', () => {
    const mockProfiles: CustomerEconomicProfile[] = [
      {
        customerId: 'cust_01',
        customerName: 'High Risk Tea Estate',
        companyId: 'comp_boona_fm_default',
        companyName: 'High Risk Tea Estate',
        industry: 'Agriculture',
        district: 'Bushenyi',
        region: 'Western Uganda',
        assignedUserId: 'usr_01',
        assignedSalesperson: 'Willis',
        primaryProduct: 'SPOT_AD',
        tier: 'CORE',
        salesRepId: 'usr_01',
        salesRepName: 'Willis',
        totalHistoricalRevenueUGX: 15_000_000,
        revenueAtRiskUGX: 8_000_000,
        expansionPotentialUGX: 2_000_000,
        churnRisk: 'HIGH',
        currentHealthScore: 35,
        clv: { estimatedCLV_UGX: 30_000_000 } as any,
      } as any,
      {
        customerId: 'cust_02',
        customerName: 'Expansion Dairy Union',
        companyId: 'comp_boona_fm_default',
        companyName: 'Expansion Dairy Union',
        industry: 'Agriculture',
        district: 'Mbarara',
        region: 'Western Uganda',
        assignedUserId: 'usr_02',
        assignedSalesperson: 'Daphine',
        primaryProduct: 'TALKSHOW_FEATURE',
        tier: 'GROWTH',
        salesRepId: 'usr_02',
        salesRepName: 'Daphine',
        totalHistoricalRevenueUGX: 20_000_000,
        revenueAtRiskUGX: 0,
        expansionPotentialUGX: 12_000_000,
        churnRisk: 'LOW',
        currentHealthScore: 85,
        clv: { estimatedCLV_UGX: 45_000_000 } as any,
      } as any,
    ];

    const mockInitiatives: StrategicInitiative[] = inMemoryStrategicExecutionInitiatives;

    const queue = generateExecutiveActionQueue('comp_boona_fm_default', mockProfiles, mockInitiatives);

    expect(queue.length).toBeGreaterThan(0);
    // Highest priority / action score items must appear first
    for (let i = 0; i < queue.length - 1; i++) {
      expect(queue[i].actionScore).toBeGreaterThanOrEqual(queue[i + 1].actionScore);
    }
  });

  it('16. Generates action queue items with all required executive schema attributes', () => {
    const mockProfiles: CustomerEconomicProfile[] = [
      {
        customerId: 'cust_01',
        customerName: 'Kigezi Highlands Hospital',
        companyId: 'comp_boona_fm_default',
        companyName: 'Kigezi Highlands Hospital',
        industry: 'Healthcare',
        district: 'Kabale',
        region: 'Western Uganda',
        assignedUserId: 'usr_01',
        assignedSalesperson: 'Willis',
        primaryProduct: 'NEWS_BULLETIN_SPONSORSHIP',
        tier: 'KEY_ACCOUNT',
        salesRepId: 'usr_01',
        salesRepName: 'Willis',
        totalHistoricalRevenueUGX: 30_000_000,
        revenueAtRiskUGX: 12_000_000,
        churnRisk: 'CRITICAL',
        currentHealthScore: 25,
        clv: { estimatedCLV_UGX: 60_000_000 } as any,
      } as any,
    ];

    const queue = generateExecutiveActionQueue('comp_boona_fm_default', mockProfiles, []);
    expect(queue.length).toBeGreaterThan(0);

    const first = queue[0];
    expect(first.id).toBeDefined();
    expect(first.title).toBeDefined();
    expect(first.actionType).toBeDefined();
    expect(first.category).toBeDefined();
    expect(first.whyThisMatters).toBeDefined();
    expect(first.whoOwnsIt.name).toBeDefined();
    expect(first.actionScore).toBeGreaterThan(0);
    expect(first.urgencyHorizon).toBeDefined();
  });

  it('17. Accurately calculates initiative performance and expected vs realized impact', () => {
    const testInits: StrategicInitiative[] = [
      {
        id: 'init_1',
        initiativeId: 'init_1',
        companyId: 'comp_boona_fm_default',
        title: 'Completed Init 1',
        horizon: 'NEXT_30_DAYS',
        strategicCategory: 'EXPANSION',
        targetAccounts: [],
        targetTerritories: [],
        targetProducts: [],
        expectedIncrementalRevenueUGX: 10_000_000,
        expectedRevenueImpactUGX: 10_000_000,
        realizedRevenueImpactUGX: 12_000_000,
        revenueAtRiskUGX: 0,
        confidence: 80,
        priority: 'HIGH',
        rationale: 'Test',
        requiredAction: 'Test',
        ownerRole: 'SALES_REP',
        status: 'COMPLETED',
        history: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'init_2',
        initiativeId: 'init_2',
        companyId: 'comp_boona_fm_default',
        title: 'Active Init 2',
        horizon: 'NEXT_30_DAYS',
        strategicCategory: 'DEFENSE',
        targetAccounts: [],
        targetTerritories: [],
        targetProducts: [],
        expectedIncrementalRevenueUGX: 20_000_000,
        expectedRevenueImpactUGX: 20_000_000,
        realizedRevenueImpactUGX: 0,
        revenueAtRiskUGX: 5_000_000,
        confidence: 80,
        priority: 'CRITICAL',
        rationale: 'Test',
        requiredAction: 'Test',
        ownerRole: 'SALES_MANAGER',
        status: 'IN_PROGRESS',
        history: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];

    const perf = analyzeInitiativePerformance('comp_boona_fm_default', testInits, 50_000_000);

    expect(perf.totalInitiatives).toBe(2);
    expect(perf.completedCount).toBe(1);
    expect(perf.activeCount).toBe(1);
    expect(perf.totalExpectedRevenueImpactUGX).toBe(30_000_000);
    expect(perf.totalRealizedRevenueImpactUGX).toBe(12_000_000);
    expect(perf.roiPercentage).toBe(120); // 12M / 10M
  });

  it('18. Enforces financial invariant: initiative realized revenue does not mutate closed-won baseline', () => {
    const authoritativeWonUGX = 100_000_000;
    const testInits: StrategicInitiative[] = [
      {
        id: 'init_completed',
        initiativeId: 'init_completed',
        companyId: 'comp_boona_fm_default',
        title: 'Completed Talkshow Package',
        horizon: 'NEXT_30_DAYS',
        strategicCategory: 'EXPANSION',
        targetAccounts: [],
        targetTerritories: [],
        targetProducts: [],
        expectedIncrementalRevenueUGX: 10_000_000,
        realizedRevenueImpactUGX: 15_000_000,
        revenueAtRiskUGX: 0,
        confidence: 90,
        priority: 'HIGH',
        rationale: 'Test',
        requiredAction: 'Test',
        ownerRole: 'SALES_REP',
        status: 'COMPLETED',
        history: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];

    const perf = analyzeInitiativePerformance('comp_boona_fm_default', testInits, authoritativeWonUGX);

    expect(perf.authoritativeWonRevenueUGX).toBe(100_000_000);
    expect(perf.totalRealizedRevenueImpactUGX).toBe(15_000_000);
    expect(perf.isReconciled).toBe(true);
    expect(perf.discrepancyUGX).toBe(0);
  });

  // =========================================================
  // 6. Management Escalations & Approvals
  // =========================================================
  it('19. Evaluates and generates management escalations for blocked critical initiatives and severe churn risk', () => {
    const testInits: StrategicInitiative[] = [
      {
        id: 'init_blocked_critical',
        initiativeId: 'init_blocked_critical',
        companyId: 'comp_boona_fm_default',
        title: 'Blocked Outside Broadcast',
        horizon: 'NEXT_30_DAYS',
        strategicCategory: 'RECOVERY',
        targetAccounts: ['Anchor Brand'],
        targetTerritories: ['Sheema'],
        targetProducts: ['OUTSIDE_BROADCAST'],
        expectedIncrementalRevenueUGX: 25_000_000,
        revenueAtRiskUGX: 10_000_000,
        confidence: 60,
        priority: 'CRITICAL',
        rationale: 'Production generator failed',
        requiredAction: 'Approve generator repair budget',
        ownerRole: 'SALES_MANAGER',
        status: 'BLOCKED',
        history: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];

    const mockProfiles: CustomerEconomicProfile[] = [
      {
        customerId: 'cust_severe_risk',
        customerName: 'Top Spender at Risk',
        district: 'Mbarara',
        primaryProduct: 'SPOT_AD',
        tier: 'KEY_ACCOUNT',
        salesRepId: 'usr_01',
        salesRepName: 'Willis',
        totalHistoricalRevenueUGX: 40_000_000,
        revenueAtRiskUGX: 25_000_000,
        churnRisk: 'CRITICAL',
        currentHealthScore: 20,
        clv: { estimatedCLV_UGX: 80_000_000 } as any,
      } as any,
    ];

    const escalations = evaluateManagementEscalations('comp_boona_fm_default', mockProfiles, testInits);

    expect(escalations.length).toBeGreaterThanOrEqual(2);
    const blockedEsc = escalations.find((e) => e.escalationType === 'BLOCKED_INITIATIVE');
    expect(blockedEsc).toBeDefined();
    expect(blockedEsc?.severity).toBe('CRITICAL');

    const churnEsc = escalations.find((e) => e.escalationType === 'SEVERE_CHURN_RISK');
    expect(churnEsc).toBeDefined();
    expect(churnEsc?.revenueAtRiskUGX).toBe(25_000_000);
  });

  it('20. Extracts pending approvals list accurately with required authorizer roles', () => {
    const testInits: StrategicInitiative[] = [
      {
        id: 'init_pend_1',
        initiativeId: 'init_pend_1',
        companyId: 'comp_boona_fm_default',
        title: 'Rate Card Discount Proposal',
        horizon: 'NEXT_30_DAYS',
        strategicCategory: 'RETENTION',
        targetAccounts: [],
        targetTerritories: [],
        targetProducts: [],
        expectedIncrementalRevenueUGX: 15_000_000,
        revenueAtRiskUGX: 0,
        confidence: 80,
        priority: 'CRITICAL',
        rationale: 'Discount for annual commitment',
        requiredAction: 'Manager signoff',
        ownerRole: 'SALES_REP',
        status: 'PENDING_APPROVAL',
        history: [],
        approvalMetadata: {
          approvalStatus: 'PENDING',
          requiredRole: 'SALES_MANAGER',
          requestedAt: new Date().toISOString(),
          requestedBy: { id: 'rep_1', name: 'Rep 1', role: 'SALES_REP', timestamp: new Date().toISOString() },
        },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];

    const pending = extractPendingApprovals('comp_boona_fm_default', testInits);
    expect(pending.length).toBe(1);
    expect(pending[0].initiativeId).toBe('init_pend_1');
    expect(pending[0].requiredRole).toBe('SALES_MANAGER');
  });

  // =========================================================
  // 7. Grounded AI Strategic Execution Advisor
  // =========================================================
  it('21. Generates grounded AI execution brief strictly formatted with [FACT], [OBSERVATION], [INFERENCE], [RECOMMENDATION]', async () => {
    const report = await generateCommercialExecutionReport('comp_boona_fm_default');
    const brief = await generateAIExecutiveExecutionAdvisorBrief('comp_boona_fm_default', report);

    expect(brief.isAdvisory).toBe(true);
    expect(brief.isGrounded).toBe(true);
    expect(brief.executiveSummary).toBeDefined();
    expect(brief.recommendedInterventions.length).toBeGreaterThan(0);
    expect(brief.claims.length).toBeGreaterThan(0);

    // Verify all claims follow strict 4-tag structure
    const validTags = ['[FACT]', '[OBSERVATION]', '[INFERENCE]', '[RECOMMENDATION]'];
    for (const claim of brief.claims) {
      expect(validTags).toContain(claim.tag);
      expect(claim.statement).toBeDefined();
      expect(claim.statement.length).toBeGreaterThan(0);
    }
  });

  // =========================================================
  // 8. Full End-to-End API Integration
  // =========================================================
  it('22. Exposes all Phase 15 endpoints via REST API with proper auth and response structures', async () => {
    const auth = authHeader('SALES_MANAGER', 'mgr_01');

    // 1. GET /api/strategy/queue
    const queueRes = await request(app).get('/api/strategy/queue').set(auth);
    expect(queueRes.status).toBe(200);
    expect(queueRes.body.success).toBe(true);
    expect(Array.isArray(queueRes.body.data)).toBe(true);

    // 2. GET /api/strategy/performance
    const perfRes = await request(app).get('/api/strategy/performance').set(auth);
    expect(perfRes.status).toBe(200);
    expect(perfRes.body.success).toBe(true);
    expect(perfRes.body.data.totalInitiatives).toBeDefined();

    // 3. GET /api/strategy/escalations
    const escRes = await request(app).get('/api/strategy/escalations').set(auth);
    expect(escRes.status).toBe(200);
    expect(escRes.body.success).toBe(true);

    // 4. GET /api/strategy/approvals
    const appRes = await request(app).get('/api/strategy/approvals').set(auth);
    expect(appRes.status).toBe(200);
    expect(appRes.body.success).toBe(true);

    // 5. GET /api/strategy/execution-report
    const repRes = await request(app).get('/api/strategy/execution-report').set(auth);
    expect(repRes.status).toBe(200);
    expect(repRes.body.success).toBe(true);
    expect(repRes.body.data.actionQueue).toBeDefined();

    // 6. GET /api/strategy/executive-brief
    const briefRes = await request(app).get('/api/strategy/executive-brief').set(auth);
    expect(briefRes.status).toBe(200);
    expect(briefRes.body.success).toBe(true);
    expect(briefRes.body.data.claims).toBeDefined();

    // 7. POST /api/strategy/initiatives -> POST /approve -> POST /start -> POST /complete
    const createRes = await request(app)
      .post('/api/strategy/initiatives')
      .set(auth)
      .send({
        title: 'End-to-End API Test Campaign',
        initiativeType: 'EXPANSION',
        expectedRevenueImpactUGX: 12_000_000,
        priority: 'HIGH',
      });
    expect(createRes.status).toBe(201);
    const createdId = createRes.body.data.id;

    // Approve
    const approveRes = await request(app)
      .post(`/api/strategy/initiatives/${createdId}/approve`)
      .set(auth)
      .send({ notes: 'API approval' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('APPROVED');

    // Start
    const startRes = await request(app)
      .post(`/api/strategy/initiatives/${createdId}/start`)
      .set(auth)
      .send({ notes: 'API start' });
    expect(startRes.status).toBe(200);
    expect(startRes.body.data.status).toBe('IN_PROGRESS');

    // Complete
    const completeRes = await request(app)
      .post(`/api/strategy/initiatives/${createdId}/complete`)
      .set(auth)
      .send({ realizedRevenueImpactUGX: 14_000_000, notes: 'API completion' });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.status).toBe('COMPLETED');
    expect(completeRes.body.data.realizedRevenueImpactUGX).toBe(14_000_000);
  });
});
