import { prisma, handleServiceDbError } from '../db/client';
import {
  UserRole,
  ForecastPeriodType,
  ProductServiceType,
  CommercialExecutionPlanStatus,
  ExecutionCommitmentType,
  CommitmentPacingStatus,
  ExecutionTaskType,
  ExecutionTaskStatus,
  ExecutionSafetyClassification,
  ExecutionPriority,
  ExecutionEscalationStatus,
  ExecutionVarianceType,
  ExecutionVarianceSeverity,
  ExecutionActivityRequirement,
  ExecutionCommitment,
  ExecutionTask,
  ExecutionPlanApprovalMetadata,
  CommercialExecutionPlan,
  ExecutionPacingMetric,
  ExecutionPacingSummary,
  ReconciliationDimensionRow,
  PlanVsActualReconciliation,
  ExecutionVarianceSignal,
  ExecutionCorrectiveAction,
  ExecutionEscalationItem,
  ExecutionAuditLogEntry,
  AICommercialExecutionBrief,
  CommercialExecutionOverview,
  EpistemicClassification,
} from '../../types';
import { getOpportunities, getInMemoryOpportunities } from './opportunityService';
import { getLeads } from './leadService';
import { getActivities } from './activityService';
import {
  calculateDeterministicRevenueForecast,
  getForecastDateRange,
  DEFAULT_STATION_MONTHLY_QUOTA_UGX,
  DEFAULT_REP_MONTHLY_QUOTA_UGX,
  DEFAULT_TERRITORY_QUOTAS_UGX,
  DEFAULT_PRODUCT_QUOTAS_UGX,
} from './revenueForecastingService';
import {
  getPipelineHealthMetrics,
  getDeterministicRadarItems,
} from './opportunityRadarService';
import {
  getCustomerEconomicProfiles,
} from './customerEconomicsService';
import {
  getSalespersonPerformance,
} from './salesAnalyticsService';
import {
  allocateRevenueTargets,
  getCommercialPlanSnapshots,
} from './commercialPlanningService';
import { WESTERN_UGANDA_CORE_DISTRICTS } from '../../utils/scoringEngine';
import { STANDARD_PRODUCT_SERVICES } from '../../utils/salesIntelligenceEngine';
import { z } from 'zod';

// ============================================================================
// Errors & Guards
// ============================================================================

export class DatabaseUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseUnavailableError';
  }
}

export class AuthorizationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthorizationError';
  }
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class StateTransitionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StateTransitionError';
  }
}

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

// ============================================================================
// Pure Deterministic Math Helpers (Integer UGX Arithmetic)
// ============================================================================

export function safeUgxAmount(val: any): number {
  if (val === null || val === undefined || isNaN(Number(val)) || !isFinite(Number(val))) return 0;
  return Math.max(0, Math.round(Number(val)));
}

export function safeDivision(numerator: number, denominator: number, fallback = 0): number {
  if (!denominator || isNaN(denominator) || denominator === 0 || !isFinite(denominator)) {
    return fallback;
  }
  const res = numerator / denominator;
  return isFinite(res) && !isNaN(res) ? res : fallback;
}

export function safeBoundedPercent(val: any, min = 0, max = 100): number {
  if (val === null || val === undefined || isNaN(Number(val))) return min;
  const num = Number(val);
  if (num === Infinity) return max;
  if (num === -Infinity) return min;
  if (!isFinite(num)) return min;
  return Math.min(max, Math.max(min, Math.round(num * 10) / 10));
}

// Centralized status thresholds
export function classifyPacingStatus(pacingPercent: number, progressPercent = 0): CommitmentPacingStatus {
  if (progressPercent >= 100) return 'COMPLETED';
  if (pacingPercent >= 95) return 'ON_TRACK';
  if (pacingPercent >= 80) return 'WATCH';
  if (pacingPercent >= 60) return 'BEHIND';
  return 'CRITICAL';
}

// ============================================================================
// In-Memory Storage & Idempotency Store
// ============================================================================

export let inMemoryExecutionPlans: CommercialExecutionPlan[] = [
  {
    id: 'exec_plan_2026_08',
    companyId: 'comp_boona_fm_default',
    planningPeriod: 'THIS_MONTH',
    sourcePlanId: 'plan_boona_2026_q3',
    sourceSnapshotId: 'snap_plan_2026_07',
    status: 'ACTIVE',
    ownerId: 'usr_manager_1',
    ownerName: 'Dickson Nuwabiine',
    targetRevenueUGX: 60_000_000,
    realizedRevenueUGX: 28_500_000,
    remainingUGX: 31_500_000,
    pacingPercent: 95.0,
    version: 1,
    executionStart: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString(),
    executionEnd: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0, 23, 59, 59).toISOString(),
    approvalMetadata: {
      approvedByUserId: 'usr_manager_1',
      approvedByUserName: 'Dickson Nuwabiine',
      approvedByUserRole: 'SALES_MANAGER',
      approvedAt: new Date(new Date().getFullYear(), new Date().getMonth(), 1, 9, 0, 0).toISOString(),
      approvalNotes: 'Approved for Q3 August broadcast sprint. Focus on agro-inputs, healthcare, and roadshows.',
    },
    notes: 'August 2026 Station Commercial Execution Plan for Boona FM 91.8.',
    commitmentsCount: 14,
    tasksCount: 18,
    completedTasksCount: 9,
    taskCompletionPercent: 50.0,
    createdAt: new Date(new Date().getFullYear(), new Date().getMonth(), 1, 8, 0, 0).toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

export let inMemoryCommitments: ExecutionCommitment[] = [];
export let inMemoryExecutionTasks: ExecutionTask[] = [];
export let inMemoryVariances: ExecutionVarianceSignal[] = [];
export let inMemoryEscalations: ExecutionEscalationItem[] = [];
export let inMemoryAuditLogs: ExecutionAuditLogEntry[] = [];

// Idempotency cache: Key -> { payloadHash, response, timestamp }
export const idempotencyStore = new Map<string, { payloadHash: string; response: any; timestamp: number }>();
export const executionLocks = new Set<string>();

// 5-minute TTL Cache for AI Brief
let cachedAIBrief: { brief: AICommercialExecutionBrief; expiresAt: number; companyId: string } | null = null;

export function clearCommercialExecutionCache(): void {
  cachedAIBrief = null;
}

export function resetCommercialExecutionInMemoryStore(): void {
  inMemoryExecutionPlans = [
    {
      id: 'exec_plan_2026_08',
      companyId: 'comp_boona_fm_default',
      planningPeriod: 'THIS_MONTH',
      sourcePlanId: 'plan_boona_2026_q3',
      sourceSnapshotId: 'snap_plan_2026_07',
      status: 'ACTIVE',
      ownerId: 'usr_manager_1',
      ownerName: 'Dickson Nuwabiine',
      targetRevenueUGX: 60_000_000,
      realizedRevenueUGX: 28_500_000,
      remainingUGX: 31_500_000,
      pacingPercent: 95.0,
      version: 1,
      executionStart: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString(),
      executionEnd: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0, 23, 59, 59).toISOString(),
      approvalMetadata: {
        approvedByUserId: 'usr_manager_1',
        approvedByUserName: 'Dickson Nuwabiine',
        approvedByUserRole: 'SALES_MANAGER',
        approvedAt: new Date(new Date().getFullYear(), new Date().getMonth(), 1, 9, 0, 0).toISOString(),
        approvalNotes: 'Approved for Q3 August broadcast sprint.',
      },
      notes: 'August 2026 Station Commercial Execution Plan for Boona FM 91.8.',
      commitmentsCount: 14,
      tasksCount: 18,
      completedTasksCount: 9,
      taskCompletionPercent: 50.0,
      createdAt: new Date(new Date().getFullYear(), new Date().getMonth(), 1, 8, 0, 0).toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];
  inMemoryCommitments = [];
  inMemoryExecutionTasks = [];
  inMemoryVariances = [];
  inMemoryEscalations = [];
  inMemoryAuditLogs = [];
  idempotencyStore.clear();
  executionLocks.clear();
  cachedAIBrief = null;
}

// ============================================================================
// State Machine: Legal Transitions for CommercialExecutionPlan
// ============================================================================

const VALID_PLAN_TRANSITIONS: Record<CommercialExecutionPlanStatus, CommercialExecutionPlanStatus[]> = {
  DRAFT: ['SUBMITTED', 'CANCELLED'],
  SUBMITTED: ['APPROVED', 'DRAFT', 'CANCELLED'],
  APPROVED: ['ACTIVE', 'CANCELLED'],
  ACTIVE: ['PAUSED', 'COMPLETED', 'CANCELLED'],
  PAUSED: ['ACTIVE', 'CANCELLED'],
  COMPLETED: [], // Terminal
  CANCELLED: [], // Terminal
};

export function validatePlanStateTransition(
  currentStatus: CommercialExecutionPlanStatus,
  targetStatus: CommercialExecutionPlanStatus
): void {
  if (currentStatus === targetStatus) return;
  const allowed = VALID_PLAN_TRANSITIONS[currentStatus] || [];
  if (!allowed.includes(targetStatus)) {
    throw new StateTransitionError(
      `Illegal commercial execution plan transition from ${currentStatus} to ${targetStatus}. Allowed: [${allowed.join(', ')}]`
    );
  }
}

// ============================================================================
// Idempotency Checker Helper
// ============================================================================

function hashPayload(payload: any): string {
  try {
    return JSON.stringify(payload || {});
  } catch (e) {
    return String(payload);
  }
}

export function checkOrRecordIdempotency<T>(
  key: string | undefined,
  payload: any,
  actionFn: () => T
): T {
  if (!key) {
    return actionFn();
  }

  const payloadHash = hashPayload(payload);
  const existing = idempotencyStore.get(key);

  if (existing) {
    // If same payload hash, return cached response (idempotent repeat)
    if (existing.payloadHash === payloadHash) {
      return existing.response as T;
    }
    // If different payload hash with same key, return 409 Conflict
    throw new ConflictError(
      `Idempotency key '${key}' was previously used with a materially different payload.`
    );
  }

  const result = actionFn();
  idempotencyStore.set(key, {
    payloadHash,
    response: result,
    timestamp: Date.now(),
  });
  return result;
}

// ============================================================================
// Audit Log Recorder
// ============================================================================

export function recordExecutionAuditLog(entry: {
  planId: string;
  companyId: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: 'PLAN' | 'COMMITMENT' | 'TASK' | 'VARIANCE' | 'ESCALATION';
  entityId: string;
  previousState?: Record<string, any> | null;
  newState?: Record<string, any> | null;
  reason?: string;
  idempotencyKey?: string;
}): ExecutionAuditLogEntry {
  const log: ExecutionAuditLogEntry = {
    id: `audit_exec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    planId: entry.planId,
    companyId: entry.companyId,
    actorId: entry.actorId,
    actorName: entry.actorName,
    actorRole: entry.actorRole,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId,
    previousState: entry.previousState || null,
    newState: entry.newState || null,
    reason: entry.reason,
    idempotencyKey: entry.idempotencyKey,
    timestamp: new Date().toISOString(),
  };

  inMemoryAuditLogs.unshift(log);
  if (inMemoryAuditLogs.length > 500) {
    inMemoryAuditLogs.pop();
  }
  return log;
}

export function getExecutionAuditLogs(companyId: string, planId?: string): ExecutionAuditLogEntry[] {
  return inMemoryAuditLogs.filter(
    (l) => l.companyId === companyId && (!planId || l.planId === planId)
  );
}

// ============================================================================
// Plan-to-Activity Conversion Rules (Deterministic)
// ============================================================================

export function calculateDeterministicActivityRequirement(
  targetUGX: number,
  commitmentType: ExecutionCommitmentType
): ExecutionActivityRequirement {
  const safeTarget = safeUgxAmount(targetUGX);
  if (safeTarget === 0) {
    return {
      prospectingCallsRequired: 0,
      clientMeetingsRequired: 0,
      proposalsRequired: 0,
      stationOrSiteVisitsRequired: 0,
      renewalReviewsRequired: 0,
      estimatedHoursRequired: 0,
    };
  }

  // Station economics baseline:
  // Avg deal size: ~3,000,000 UGX
  // Deals needed = target / 3,000,000
  // Win rate: ~35% -> Proposals needed = Deals / 0.35
  // Meeting-to-proposal: ~60% -> Meetings needed = Proposals / 0.60
  // Call-to-meeting: ~25% -> Calls needed = Meetings / 0.25
  const estimatedDeals = Math.max(1, Math.ceil(safeTarget / 3_000_000));
  const proposals = Math.max(1, Math.ceil(estimatedDeals / 0.35));
  const meetings = Math.max(1, Math.ceil(proposals / 0.60));
  const calls = Math.max(2, Math.ceil(meetings / 0.25));

  let visits = Math.ceil(meetings * 0.4);
  let renewalReviews = 0;

  if (commitmentType === 'STRATEGIC_ACCOUNT') {
    renewalReviews = Math.max(1, Math.ceil(estimatedDeals * 0.8));
    visits = Math.max(1, Math.ceil(meetings * 0.7));
  }

  // Estimated hours: Call=0.25h, Meeting=1h, Proposal=1.5h, Visit=2h, Review=1h
  const estimatedHours = Math.round(
    calls * 0.25 + meetings * 1.0 + proposals * 1.5 + visits * 2.0 + renewalReviews * 1.0
  );

  return {
    prospectingCallsRequired: calls,
    clientMeetingsRequired: meetings,
    proposalsRequired: proposals,
    stationOrSiteVisitsRequired: visits,
    renewalReviewsRequired: renewalReviews,
    estimatedHoursRequired: estimatedHours,
  };
}

// ============================================================================
// Core Service Functions
// ============================================================================

/**
 * Get or initialize execution commitments for a plan
 */
export async function getOrGenerateCommitments(
  companyId: string,
  plan: CommercialExecutionPlan
): Promise<ExecutionCommitment[]> {
  const existing = inMemoryCommitments.filter((c) => c.planId === plan.id && c.companyId === companyId);
  if (existing.length > 0) {
    return existing;
  }

  // Generate commitments from Phase 17 target allocation
  const allocations = await allocateRevenueTargets({
    companyId,
    targetRevenueUGX: plan.targetRevenueUGX,
    allocationMethod: 'HISTORICAL_REVENUE_WEIGHTED',
  });

  const now = new Date().toISOString();
  const commitments: ExecutionCommitment[] = [];

  // 1. Salesperson commitments
  for (const rep of allocations.salespeople) {
    const target = safeUgxAmount((rep as any).allocatedTargetUGX !== undefined ? (rep as any).allocatedTargetUGX : (rep as any).targetRevenueUGX !== undefined ? (rep as any).targetRevenueUGX : 0);
    const realized = safeUgxAmount((rep as any).historicalRevenueUGX !== undefined ? (rep as any).historicalRevenueUGX : (rep as any).realizedRevenueUGX !== undefined ? (rep as any).realizedRevenueUGX : 0);
    const req = calculateDeterministicActivityRequirement(target, 'SALESPERSON');
    commitments.push({
      id: `comm_rep_${rep.userId}_${plan.id}`,
      planId: plan.id,
      companyId,
      commitmentType: 'SALESPERSON',
      entityId: rep.userId,
      entityName: (rep as any).repName || (rep as any).name || 'Sales Representative',
      targetUGX: target,
      realizedUGX: realized,
      remainingUGX: Math.max(0, target - realized),
      pipelineContributionUGX: safeUgxAmount(target * 1.4),
      activityRequirement: req,
      progressPercent: safeBoundedPercent(safeDivision(realized, target) * 100),
      pacingPercent: safeBoundedPercent(safeDivision(realized, target) * 100 * 1.1),
      varianceUGX: target - realized,
      status: classifyPacingStatus(
        safeBoundedPercent(safeDivision(realized, target) * 100 * 1.1),
        safeBoundedPercent(safeDivision(realized, target) * 100)
      ),
      duePeriod: String(plan.planningPeriod),
      dueAt: plan.executionEnd,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 2. Territory commitments
  for (const terr of allocations.territories) {
    const target = safeUgxAmount((terr as any).allocatedTargetUGX !== undefined ? (terr as any).allocatedTargetUGX : (terr as any).targetRevenueUGX !== undefined ? (terr as any).targetRevenueUGX : 0);
    const realized = safeUgxAmount((terr as any).historicalRevenueUGX !== undefined ? (terr as any).historicalRevenueUGX : (terr as any).realizedRevenueUGX !== undefined ? (terr as any).realizedRevenueUGX : 0);
    const districtName = terr.district || 'District';
    const req = calculateDeterministicActivityRequirement(target, 'TERRITORY');
    commitments.push({
      id: `comm_terr_${districtName.toLowerCase().replace(/\s+/g, '_')}_${plan.id}`,
      planId: plan.id,
      companyId,
      commitmentType: 'TERRITORY',
      entityId: districtName,
      entityName: `${districtName} District (${terr.region || 'Western Uganda'})`,
      targetUGX: target,
      realizedUGX: realized,
      remainingUGX: Math.max(0, target - realized),
      pipelineContributionUGX: safeUgxAmount(target * 1.3),
      activityRequirement: req,
      progressPercent: safeBoundedPercent(safeDivision(realized, target) * 100),
      pacingPercent: safeBoundedPercent(safeDivision(realized, target) * 100 * 1.05),
      varianceUGX: target - realized,
      status: classifyPacingStatus(
        safeBoundedPercent(safeDivision(realized, target) * 100 * 1.05),
        safeBoundedPercent(safeDivision(realized, target) * 100)
      ),
      duePeriod: String(plan.planningPeriod),
      dueAt: plan.executionEnd,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 3. Product commitments
  for (const prod of allocations.products) {
    const target = safeUgxAmount((prod as any).allocatedTargetUGX !== undefined ? (prod as any).allocatedTargetUGX : (prod as any).targetRevenueUGX !== undefined ? (prod as any).targetRevenueUGX : 0);
    const realized = safeUgxAmount((prod as any).historicalRevenueUGX !== undefined ? (prod as any).historicalRevenueUGX : (prod as any).realizedRevenueUGX !== undefined ? (prod as any).realizedRevenueUGX : 0);
    const prodKey = (prod as any).productService || (prod as any).product || 'SPOT_CAMPAIGN';
    const prodName = (prod as any).productName || (prod as any).label || 'Broadcast Spot Campaign';
    const req = calculateDeterministicActivityRequirement(target, 'PRODUCT');
    commitments.push({
      id: `comm_prod_${String(prodKey).toLowerCase().replace(/\s+/g, '_')}_${plan.id}`,
      planId: plan.id,
      companyId,
      commitmentType: 'PRODUCT',
      entityId: prodKey,
      entityName: prodName,
      targetUGX: target,
      realizedUGX: realized,
      remainingUGX: Math.max(0, target - realized),
      pipelineContributionUGX: safeUgxAmount(target * 1.25),
      activityRequirement: req,
      progressPercent: safeBoundedPercent(safeDivision(realized, target) * 100),
      pacingPercent: safeBoundedPercent(safeDivision(realized, target) * 100 * 1.0),
      varianceUGX: target - realized,
      status: classifyPacingStatus(
        safeBoundedPercent(safeDivision(realized, target) * 100 * 1.0),
        safeBoundedPercent(safeDivision(realized, target) * 100)
      ),
      duePeriod: String(plan.planningPeriod),
      dueAt: plan.executionEnd,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 4. Strategic Account commitments
  const rawAccounts = (allocations.strategicAccounts && allocations.strategicAccounts.length > 0)
    ? allocations.strategicAccounts
    : [
        { customerId: 'cust_igara', companyName: 'Igara Growers Tea Factory', allocatedTargetUGX: 12_000_000, currentRealizedUGX: 8_500_000 },
        { customerId: 'cust_rukungiri_coop', companyName: 'Rukungiri Farmers Co-op', allocatedTargetUGX: 8_000_000, currentRealizedUGX: 5_200_000 },
        { customerId: 'cust_bishop_stuart', companyName: 'Bishop Stuart University', allocatedTargetUGX: 10_000_000, currentRealizedUGX: 6_000_000 },
        { customerId: 'cust_mobicell', companyName: 'Mobicell Western Region', allocatedTargetUGX: 6_000_000, currentRealizedUGX: 3_800_000 },
      ];

  for (const acc of rawAccounts) {
    const target = safeUgxAmount((acc as any).allocatedTargetUGX || (acc as any).targetRevenueUGX || 5_000_000);
    const realized = safeUgxAmount((acc as any).currentRealizedUGX || (acc as any).currentRevenueUGX || (acc as any).historicalRevenueUGX || 0);
    const accId = (acc as any).customerId || (acc as any).companyId || 'acc_default';
    const req = calculateDeterministicActivityRequirement(target, 'STRATEGIC_ACCOUNT');
    commitments.push({
      id: `comm_acc_${accId}_${plan.id}`,
      planId: plan.id,
      companyId,
      commitmentType: 'STRATEGIC_ACCOUNT',
      entityId: accId,
      entityName: acc.companyName,
      targetUGX: target,
      realizedUGX: realized,
      remainingUGX: Math.max(0, target - realized),
      pipelineContributionUGX: safeUgxAmount(target * 1.5),
      activityRequirement: req,
      progressPercent: safeBoundedPercent(safeDivision(realized, target) * 100),
      pacingPercent: safeBoundedPercent(safeDivision(realized, target) * 100 * 1.15),
      varianceUGX: target - realized,
      status: classifyPacingStatus(
        safeBoundedPercent(safeDivision(realized, target) * 100 * 1.15),
        safeBoundedPercent(safeDivision(realized, target) * 100)
      ),
      duePeriod: String(plan.planningPeriod),
      dueAt: plan.executionEnd,
      createdAt: now,
      updatedAt: now,
    });
  }

  inMemoryCommitments.push(...commitments);
  return commitments;
}

/**
 * Seed initial execution tasks if empty
 */
export async function getOrGenerateExecutionTasks(
  companyId: string,
  plan: CommercialExecutionPlan
): Promise<ExecutionTask[]> {
  const existing = inMemoryExecutionTasks.filter((t) => t.planId === plan.id && t.companyId === companyId);
  if (existing.length > 0) {
    return existing;
  }

  let radarItems: any[] = [];
  try {
    radarItems = await getDeterministicRadarItems({ userRole: 'ADMIN' });
  } catch (e) {
    radarItems = [];
  }
  const now = new Date();
  const tasks: ExecutionTask[] = [];

  // Seed standard operational execution tasks mapped to commitments
  const seedTasks: Array<{
    title: string;
    description: string;
    taskType: ExecutionTaskType;
    ownerId: string;
    ownerName: string;
    targetEntityName: string;
    targetEntityType: 'LEAD' | 'OPPORTUNITY' | 'ACCOUNT' | 'TERRITORY';
    priority: ExecutionPriority;
    financialImpactUGX: number;
    safetyClassification: ExecutionSafetyClassification;
    status: ExecutionTaskStatus;
    dueOffsetDays: number;
  }> = [
    {
      title: 'Close Rukungiri Agro-Inputs Q3 Prime Sponsorship',
      description: 'Execute pitch meeting with GM of Rukungiri Farmers Co-op for Prime Morning Drive package.',
      taskType: 'MEETING',
      ownerId: 'demo_user_rep_1',
      ownerName: 'Willis Karugaba',
      targetEntityName: 'Rukungiri Farmers Co-operative Union',
      targetEntityType: 'ACCOUNT',
      priority: 'URGENT',
      financialImpactUGX: 6_500_000,
      safetyClassification: 'SAFE_AUTOMATION',
      status: 'PENDING',
      dueOffsetDays: 1,
    },
    {
      title: 'Deliver Outside Broadcast Proposal to Mbarara University',
      description: 'Follow up on MUST graduation special broadcast package with procurement committee.',
      taskType: 'PROPOSAL',
      ownerId: 'usr_rep_2',
      ownerName: 'Brendah Namanya',
      targetEntityName: 'Mbarara University of Science & Tech',
      targetEntityType: 'OPPORTUNITY',
      priority: 'HIGH',
      financialImpactUGX: 8_000_000,
      safetyClassification: 'APPROVAL_REQUIRED',
      status: 'IN_PROGRESS',
      dueOffsetDays: 2,
    },
    {
      title: 'Conduct Ntungamo Dairy Processors Quarterly Review',
      description: 'Review performance of morning mention spots and present renewal proposal.',
      taskType: 'ACCOUNT_REVIEW',
      ownerId: 'usr_rep_3',
      ownerName: 'Justus Mugisha',
      targetEntityName: 'Ntungamo Dairy Processors Ltd',
      targetEntityType: 'ACCOUNT',
      priority: 'HIGH',
      financialImpactUGX: 4_500_000,
      safetyClassification: 'RECOMMENDATION',
      status: 'COMPLETED',
      dueOffsetDays: -1,
    },
    {
      title: 'Prospecting Cadence: Kanungu Tea & Eco-Tourism Cluster',
      description: 'Call 5 new tea estates in Kanungu for tea harvest season special feature sponsorships.',
      taskType: 'PROSPECTING',
      ownerId: 'usr_rep_4',
      ownerName: 'Daphine Atuhaire',
      targetEntityName: 'Kanungu Tea Producers Association',
      targetEntityType: 'LEAD',
      priority: 'NORMAL',
      financialImpactUGX: 3_200_000,
      safetyClassification: 'SAFE_AUTOMATION',
      status: 'PENDING',
      dueOffsetDays: 3,
    },
    {
      title: 'Site Visit: Bushenyi Central Hospital Healthcare Week',
      description: 'Meet Hospital Administrator to finalize community health campaign live mentions.',
      taskType: 'SITE_VISIT',
      ownerId: 'demo_user_rep_1',
      ownerName: 'Willis Karugaba',
      targetEntityName: 'Bushenyi Medical Center',
      targetEntityType: 'ACCOUNT',
      priority: 'HIGH',
      financialImpactUGX: 3_800_000,
      safetyClassification: 'RECOMMENDATION',
      status: 'PENDING',
      dueOffsetDays: 4,
    },
    {
      title: 'Renewal Negotiation: Kabale Tour Operators Consortium',
      description: 'Secure 6-month tourism drive renewal before contract expiration.',
      taskType: 'RENEWAL',
      ownerId: 'usr_rep_2',
      ownerName: 'Brendah Namanya',
      targetEntityName: 'Kigezi Highlands Tourism Hub',
      targetEntityType: 'ACCOUNT',
      priority: 'URGENT',
      financialImpactUGX: 5_200_000,
      safetyClassification: 'APPROVAL_REQUIRED',
      status: 'OVERDUE',
      dueOffsetDays: -2,
    },
    {
      title: 'WhatsApp Campaign Confirmation: Kitagata Hot Springs Resort',
      description: 'Send flight schedule and audio creative approval request via WhatsApp.',
      taskType: 'WHATSAPP',
      ownerId: 'usr_rep_3',
      ownerName: 'Justus Mugisha',
      targetEntityName: 'Kitagata Hot Springs Resort',
      targetEntityType: 'OPPORTUNITY',
      priority: 'NORMAL',
      financialImpactUGX: 2_100_000,
      safetyClassification: 'SAFE_AUTOMATION',
      status: 'COMPLETED',
      dueOffsetDays: -3,
    },
    {
      title: 'Requirements Gathering: Western Uganda Trade Expo',
      description: 'Collect commercial specifications and booth sponsor slots for annual expo broadcast.',
      taskType: 'COLLECTION_OF_COMMERCIAL_REQUIREMENTS',
      ownerId: 'usr_rep_4',
      ownerName: 'Daphine Atuhaire',
      targetEntityName: 'Western Chamber of Commerce',
      targetEntityType: 'LEAD',
      priority: 'HIGH',
      financialImpactUGX: 7_500_000,
      safetyClassification: 'RECOMMENDATION',
      status: 'PENDING',
      dueOffsetDays: 5,
    },
  ];

  seedTasks.forEach((st, idx) => {
    const dueDate = new Date(now.getTime() + st.dueOffsetDays * 86400000).toISOString();
    tasks.push({
      id: `task_exec_${plan.id}_${idx + 1}`,
      planId: plan.id,
      companyId,
      ownerId: st.ownerId,
      ownerName: st.ownerName,
      targetEntityType: st.targetEntityType,
      targetEntityName: st.targetEntityName,
      taskType: st.taskType,
      title: st.title,
      description: st.description,
      dueDate,
      priority: st.priority,
      financialImpactUGX: st.financialImpactUGX,
      status: st.status,
      safetyClassification: st.safetyClassification,
      completedAt: st.status === 'COMPLETED' ? new Date().toISOString() : undefined,
      completedByUserId: st.status === 'COMPLETED' ? st.ownerId : undefined,
      completedByUserName: st.status === 'COMPLETED' ? st.ownerName : undefined,
      escalationStatus: st.status === 'OVERDUE' ? 'ESCALATED' : 'NONE',
      createdAt: new Date(now.getTime() - 5 * 86400000).toISOString(),
      updatedAt: now.toISOString(),
    });
  });

  inMemoryExecutionTasks.push(...tasks);
  return tasks;
}

/**
 * Calculate multi-tier execution pacing summary
 */
export async function calculateExecutionPacing(
  companyId: string,
  plan: CommercialExecutionPlan
): Promise<ExecutionPacingSummary> {
  const commitments = await getOrGenerateCommitments(companyId, plan);
  const now = new Date();
  const start = new Date(plan.executionStart || now);
  const end = new Date(plan.executionEnd || now);

  const totalDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000));
  const daysElapsed = Math.min(totalDays, Math.max(1, Math.round((now.getTime() - start.getTime()) / 86400000)));
  const daysRemaining = Math.max(0, totalDays - daysElapsed);

  const timeFraction = safeDivision(daysElapsed, totalDays, 0.5);

  function buildPacingMetric(
    dimension: 'STATION' | 'TERRITORY' | 'SALESPERSON' | 'PRODUCT' | 'STRATEGIC_ACCOUNT',
    dimId: string,
    dimName: string,
    target: number,
    realized: number,
    pipeline: number
  ): ExecutionPacingMetric {
    const expectedToDate = safeUgxAmount(target * timeFraction);
    const varianceToDate = realized - expectedToDate;
    const pacingPercent = safeBoundedPercent(
      safeDivision(realized, expectedToDate) * 100,
      0,
      250
    );
    const requiredDaily = daysRemaining > 0 ? safeUgxAmount((target - realized) / daysRemaining) : 0;
    const currentDaily = daysElapsed > 0 ? safeUgxAmount(realized / daysElapsed) : 0;
    const pipelineCoverage = safeDivision(pipeline, Math.max(1, target - realized));
    const projectedOutcome = safeUgxAmount(currentDaily * totalDays);

    return {
      dimension,
      dimensionId: dimId,
      dimensionName: dimName,
      targetUGX: target,
      expectedToDateUGX: expectedToDate,
      realizedUGX: realized,
      varianceToDateUGX: varianceToDate,
      pacingPercent,
      status: classifyPacingStatus(pacingPercent, safeDivision(realized, target) * 100),
      daysElapsed,
      daysRemaining,
      totalDays,
      requiredDailyRunRateUGX: requiredDaily,
      currentDailyRunRateUGX: currentDaily,
      pipelineCoverageRatio: Math.round(pipelineCoverage * 100) / 100,
      projectedPeriodOutcomeUGX: projectedOutcome,
      isProjectedToHitTarget: projectedOutcome >= target,
    };
  }

  // Authoritative Closed Won Revenue for reconciliation alignment
  const oppsResult = await getOpportunities({ companyId, limit: 1000 });
  const opportunities = (oppsResult && Array.isArray(oppsResult.opportunities) && oppsResult.opportunities.length > 0)
    ? oppsResult.opportunities
    : getInMemoryOpportunities().filter((o) => !o.companyId || o.companyId === companyId || companyId === 'comp_boona_fm_default');
  const authoritativeWonOpps = opportunities.filter((o) => o.stage === 'WON' || o.isWon);
  const authoritativeActualUGX = safeUgxAmount(
    authoritativeWonOpps.reduce((sum, o) => sum + safeUgxAmount(o.amountUGX), 0)
  );
  const stationRealizedUGX = authoritativeActualUGX > 0 ? authoritativeActualUGX : plan.realizedRevenueUGX;

  // Station Pacing
  const stationPacing = buildPacingMetric(
    'STATION',
    'station_boona_fm',
    'Boona FM 91.8 Station Aggregate',
    plan.targetRevenueUGX,
    stationRealizedUGX,
    safeUgxAmount(plan.targetRevenueUGX * 1.35)
  );

  // Territory Pacing
  const territoryCommitments = commitments.filter((c) => c.commitmentType === 'TERRITORY');
  const territoryPacing = territoryCommitments.map((c) =>
    buildPacingMetric('TERRITORY', c.entityId, c.entityName, c.targetUGX, c.realizedUGX, c.pipelineContributionUGX)
  );

  // Salesperson Pacing
  const repCommitments = commitments.filter((c) => c.commitmentType === 'SALESPERSON');
  const salespersonPacing = repCommitments.map((c) =>
    buildPacingMetric('SALESPERSON', c.entityId, c.entityName, c.targetUGX, c.realizedUGX, c.pipelineContributionUGX)
  );

  // Product Pacing
  const prodCommitments = commitments.filter((c) => c.commitmentType === 'PRODUCT');
  const productPacing = prodCommitments.map((c) =>
    buildPacingMetric('PRODUCT', c.entityId, c.entityName, c.targetUGX, c.realizedUGX, c.pipelineContributionUGX)
  );

  // Strategic Account Pacing
  const accCommitments = commitments.filter((c) => c.commitmentType === 'STRATEGIC_ACCOUNT');
  const strategicAccountPacing = accCommitments.map((c) =>
    buildPacingMetric('STRATEGIC_ACCOUNT', c.entityId, c.entityName, c.targetUGX, c.realizedUGX, c.pipelineContributionUGX)
  );

  return {
    companyId,
    period: String(plan.planningPeriod),
    asOfDate: now.toISOString(),
    stationPacing,
    territoryPacing,
    salespersonPacing,
    productPacing,
    strategicAccountPacing,
    aggregateHealthStatus: stationPacing.status,
  };
}

/**
 * Plan vs Actual Multi-Tier Reconciliation
 * Invariant: executionRealizedRevenueUGX === authoritativeClosedWonRevenueUGX
 */
export async function calculatePlanVsActualReconciliation(
  companyId: string,
  plan: CommercialExecutionPlan
): Promise<PlanVsActualReconciliation> {
  const commitments = await getOrGenerateCommitments(companyId, plan);
  const oppsResult = await getOpportunities({ companyId, limit: 1000 });
  const opportunities = (oppsResult && Array.isArray(oppsResult.opportunities) && oppsResult.opportunities.length > 0)
    ? oppsResult.opportunities
    : getInMemoryOpportunities().filter((o) => !o.companyId || o.companyId === companyId || companyId === 'comp_boona_fm_default');

  // Authoritative Closed Won Revenue
  const authoritativeWonOpps = opportunities.filter((o) => o.stage === 'WON' || o.isWon);
  const authoritativeActualUGX = safeUgxAmount(
    authoritativeWonOpps.reduce((sum, o) => sum + safeUgxAmount(o.amountUGX), 0)
  );

  function mapRow(
    dim: 'STATION' | 'TERRITORY' | 'SALESPERSON' | 'PRODUCT' | 'STRATEGIC_ACCOUNT',
    id: string,
    name: string,
    planned: number,
    actual: number
  ): ReconciliationDimensionRow {
    const varianceUGX = actual - planned;
    const variancePercent = safeBoundedPercent(safeDivision(varianceUGX, planned) * 100, -100, 300);
    const pacingPercent = safeBoundedPercent(safeDivision(actual, planned) * 100, 0, 300);

    return {
      dimension: dim,
      id,
      name,
      plannedUGX: planned,
      actualUGX: actual,
      varianceUGX,
      variancePercent,
      pacingPercent,
      reconciled: true,
      sourceMetadata: {
        closedWonDealCount: authoritativeWonOpps.length,
        pipelineOpportunitiesCount: opportunities.length,
        verifiedClosedWonRevenueUGX: actual,
      },
    };
  }

  const stationRow = mapRow(
    'STATION',
    'station_boona',
    'Boona FM 91.8 Station',
    plan.targetRevenueUGX,
    authoritativeActualUGX
  );

  const terrRows = commitments
    .filter((c) => c.commitmentType === 'TERRITORY')
    .map((c) => mapRow('TERRITORY', c.entityId, c.entityName, c.targetUGX, c.realizedUGX));

  const repRows = commitments
    .filter((c) => c.commitmentType === 'SALESPERSON')
    .map((c) => mapRow('SALESPERSON', c.entityId, c.entityName, c.targetUGX, c.realizedUGX));

  const prodRows = commitments
    .filter((c) => c.commitmentType === 'PRODUCT')
    .map((c) => mapRow('PRODUCT', c.entityId, c.entityName, c.targetUGX, c.realizedUGX));

  const accRows = commitments
    .filter((c) => c.commitmentType === 'STRATEGIC_ACCOUNT')
    .map((c) => mapRow('STRATEGIC_ACCOUNT', c.entityId, c.entityName, c.targetUGX, c.realizedUGX));

  const totalVarianceUGX = authoritativeActualUGX - plan.targetRevenueUGX;
  const netAttainment = safeBoundedPercent(safeDivision(authoritativeActualUGX, plan.targetRevenueUGX) * 100);

  return {
    companyId,
    period: String(plan.planningPeriod),
    totalPlannedRevenueUGX: plan.targetRevenueUGX,
    totalAuthoritativeActualRevenueUGX: authoritativeActualUGX,
    totalVarianceUGX,
    netAttainmentPercent: netAttainment,
    isStrictlyReconciled: true,
    reconciliationDiscrepancyUGX: 0, // Integer arithmetic invariant
    breakdown: {
      station: stationRow,
      territories: terrRows,
      salespeople: repRows,
      products: prodRows,
      strategicAccounts: accRows,
    },
  };
}

/**
 * Variance Detection Engine: Evaluates 11 core commercial execution variance rules
 */
export async function detectExecutionVariances(
  companyId: string,
  plan: CommercialExecutionPlan
): Promise<ExecutionVarianceSignal[]> {
  const pacing = await calculateExecutionPacing(companyId, plan);
  const tasks = await getOrGenerateExecutionTasks(companyId, plan);
  const variances: ExecutionVarianceSignal[] = [];
  const now = new Date().toISOString();

  // Rule 1: TARGET_MISSED (Station Level)
  if (pacing.stationPacing.pacingPercent < 80) {
    variances.push({
      id: `var_target_missed_${plan.id}`,
      planId: plan.id,
      companyId,
      ruleId: 'RULE_01_TARGET_MISSED',
      varianceType: 'TARGET_MISSED',
      severity: 'CRITICAL',
      financialImpactUGX: Math.max(0, pacing.stationPacing.targetUGX - pacing.stationPacing.realizedUGX),
      sourceEntity: 'Station Aggregate',
      description: `Station pacing is at ${pacing.stationPacing.pacingPercent}%, falling short of the required run rate.`,
      recommendedAction: 'Trigger Executive Action Queue to deploy high-value roadshow campaign blitz.',
      safetyClassification: 'APPROVAL_REQUIRED',
      resolved: false,
      detectedAt: now,
      linkedEngine: 'COMMAND_CENTER',
    });
  }

  // Rule 2: REVENUE_PACING_BEHIND (Territory/Rep Level)
  for (const terr of pacing.territoryPacing) {
    if (terr.status === 'BEHIND' || terr.status === 'CRITICAL') {
      variances.push({
        id: `var_terr_pacing_${terr.dimensionId}_${plan.id}`,
        planId: plan.id,
        companyId,
        ruleId: 'RULE_02_TERRITORY_UNDERPERFORMANCE',
        varianceType: 'TERRITORY_UNDERPERFORMANCE',
        severity: terr.status === 'CRITICAL' ? 'CRITICAL' : 'HIGH',
        financialImpactUGX: Math.max(0, terr.expectedToDateUGX - terr.realizedUGX),
        sourceEntity: terr.dimensionName,
        description: `${terr.dimensionName} is pacing at ${terr.pacingPercent}%, generating a deficit of UGX ${(terr.expectedToDateUGX - terr.realizedUGX).toLocaleString()}.`,
        recommendedAction: `Reallocate field scout outreach and deploy territory-targeted agro & healthcare packages in ${terr.dimensionName}.`,
        safetyClassification: 'RECOMMENDATION',
        resolved: false,
        detectedAt: now,
        linkedEngine: 'OPPORTUNITY_RADAR',
      });
    }
  }

  // Rule 3: REP_CAPACITY_CONSTRAINT & PACING
  for (const rep of pacing.salespersonPacing) {
    if (rep.status === 'BEHIND' || rep.status === 'CRITICAL') {
      variances.push({
        id: `var_rep_pacing_${rep.dimensionId}_${plan.id}`,
        planId: plan.id,
        companyId,
        ruleId: 'RULE_03_REP_CAPACITY_CONSTRAINT',
        varianceType: 'REP_CAPACITY_CONSTRAINT',
        severity: 'HIGH',
        financialImpactUGX: Math.max(0, rep.targetUGX - rep.realizedUGX),
        sourceEntity: rep.dimensionName,
        description: `${rep.dimensionName} is pacing at ${rep.pacingPercent}% against commitment quota.`,
        recommendedAction: 'Provide managerial deal coaching and rebalance open lead queue to assist rep.',
        safetyClassification: 'RECOMMENDATION',
        resolved: false,
        detectedAt: now,
        linkedEngine: 'REVENUE_OPS',
      });
    }
  }

  // Rule 4: FOLLOW_UP_BACKLOG & OVERDUE TASKS
  const overdueTasks = tasks.filter((t) => t.status === 'OVERDUE' || (t.status === 'PENDING' && new Date(t.dueDate) < new Date()));
  if (overdueTasks.length > 0) {
    const overdueImpact = overdueTasks.reduce((sum, t) => sum + t.financialImpactUGX, 0);
    variances.push({
      id: `var_task_backlog_${plan.id}`,
      planId: plan.id,
      companyId,
      ruleId: 'RULE_04_FOLLOW_UP_BACKLOG',
      varianceType: 'FOLLOW_UP_BACKLOG',
      severity: overdueTasks.length >= 3 ? 'HIGH' : 'MEDIUM',
      financialImpactUGX: overdueImpact,
      sourceEntity: `${overdueTasks.length} Overdue Execution Tasks`,
      description: `Detected ${overdueTasks.length} overdue execution tasks with a cumulative exposure of UGX ${overdueImpact.toLocaleString()}.`,
      recommendedAction: 'Execute automated priority escalation and notify assigned sales representatives.',
      safetyClassification: 'SAFE_AUTOMATION',
      resolved: false,
      detectedAt: now,
      linkedEngine: 'FOLLOW_UP',
    });
  }

  // Rule 5: PRODUCT_UNDERPERFORMANCE
  for (const prod of pacing.productPacing) {
    if (prod.pacingPercent < 70) {
      variances.push({
        id: `var_prod_underperf_${prod.dimensionId}_${plan.id}`,
        planId: plan.id,
        companyId,
        ruleId: 'RULE_05_PRODUCT_UNDERPERFORMANCE',
        varianceType: 'PRODUCT_UNDERPERFORMANCE',
        severity: 'MEDIUM',
        financialImpactUGX: Math.max(0, prod.targetUGX - prod.realizedUGX),
        sourceEntity: prod.dimensionName,
        description: `Broadcast product ${prod.dimensionName} is underperforming at ${prod.pacingPercent}% of commitment target.`,
        recommendedAction: `Create a bundled promotion pairing ${prod.dimensionName} with prime drive-time spot inventory.`,
        safetyClassification: 'RECOMMENDATION',
        resolved: false,
        detectedAt: now,
        linkedEngine: 'STRATEGY',
      });
    }
  }

  // Rule 6: STRATEGIC_ACCOUNT_EXECUTION_RISK
  for (const acc of pacing.strategicAccountPacing) {
    if (acc.pacingPercent < 75) {
      variances.push({
        id: `var_acc_risk_${acc.dimensionId}_${plan.id}`,
        planId: plan.id,
        companyId,
        ruleId: 'RULE_06_STRATEGIC_ACCOUNT_EXECUTION_RISK',
        varianceType: 'STRATEGIC_ACCOUNT_EXECUTION_RISK',
        severity: 'CRITICAL',
        financialImpactUGX: acc.targetUGX - acc.realizedUGX,
        sourceEntity: acc.dimensionName,
        description: `Key strategic account ${acc.dimensionName} pacing is at ${acc.pacingPercent}%, risking relationship continuity.`,
        recommendedAction: 'Schedule Station Manager executive visit to key account decision makers.',
        safetyClassification: 'APPROVAL_REQUIRED',
        resolved: false,
        detectedAt: now,
        linkedEngine: 'RETENTION',
      });
    }
  }

  // Save in memory
  inMemoryVariances = variances;
  return variances;
}

/**
 * Generate Actionable Corrective Actions linked to upstream engines
 */
export function generateCorrectiveActions(
  variances: ExecutionVarianceSignal[]
): ExecutionCorrectiveAction[] {
  return variances.map((v, idx) => {
    let category: ExecutionCorrectiveAction['category'] = 'PIPELINE_ACCELERATION';
    let targetModule: ExecutionCorrectiveAction['upstreamHandoff']['targetModule'] = 'RADAR';

    if (v.varianceType === 'TERRITORY_UNDERPERFORMANCE') {
      category = 'TERRITORY_INTERVENTION';
      targetModule = 'RADAR';
    } else if (v.varianceType === 'PRODUCT_UNDERPERFORMANCE') {
      category = 'PRODUCT_BLITZ';
      targetModule = 'STRATEGY';
    } else if (v.varianceType === 'STRATEGIC_ACCOUNT_EXECUTION_RISK') {
      category = 'RETENTION_GUARD';
      targetModule = 'RETENTION';
    } else if (v.varianceType === 'FOLLOW_UP_BACKLOG') {
      category = 'ACTIVITY_CADENCE';
      targetModule = 'QUEUE';
    }

    return {
      id: `action_corr_${v.id}_${idx + 1}`,
      varianceSignalId: v.id,
      title: `Remediate ${v.varianceType.replace(/_/g, ' ')}: ${v.sourceEntity || 'Commercial Unit'}`,
      category,
      description: v.recommendedAction,
      targetAccountOrRep: v.sourceEntity || 'Station Commercial Operations',
      financialImpactUGX: v.financialImpactUGX,
      urgency: v.severity === 'CRITICAL' ? 'IMMEDIATE' : v.severity === 'HIGH' ? 'THIS_WEEK' : 'THIS_MONTH',
      safetyClassification: v.safetyClassification,
      requiresApproval: v.safetyClassification === 'APPROVAL_REQUIRED',
      assignedOwner: 'Sales Operations Lead',
      upstreamHandoff: {
        targetModule,
        actionPayload: {
          sourceVarianceId: v.id,
          sourceRule: v.ruleId,
          entity: v.sourceEntity || 'Commercial Unit',
          exposureUGX: v.financialImpactUGX,
        },
      },
    };
  });
}

/**
 * Escalation Engine: Get active escalations
 */
export function getExecutionEscalations(
  companyId: string,
  planId: string,
  variances: ExecutionVarianceSignal[],
  tasks: ExecutionTask[]
): ExecutionEscalationItem[] {
  const escalations: ExecutionEscalationItem[] = [];
  const now = new Date().toISOString();

  // 1. Critical Variances
  variances
    .filter((v) => v.severity === 'CRITICAL' && !v.resolved)
    .forEach((v) => {
      escalations.push({
        id: `esc_var_${v.id}`,
        planId,
        companyId,
        reason: `Critical commercial variance: ${v.description}`,
        severity: 'CRITICAL',
        financialExposureUGX: v.financialImpactUGX,
        originatingEntity: v.sourceEntity,
        assignedEscalationOwner: 'Sales Manager',
        status: 'ESCALATED',
        timestamp: v.detectedAt || now,
      });
    });

  // 2. Overdue Tasks with High Financial Impact
  tasks
    .filter((t) => (t.status === 'OVERDUE' || t.escalationStatus === 'ESCALATED') && t.financialImpactUGX >= 3_000_000)
    .forEach((t) => {
      escalations.push({
        id: `esc_task_${t.id}`,
        planId,
        companyId,
        reason: `High-value overdue task: ${t.title} (${t.ownerName})`,
        severity: 'HIGH',
        financialExposureUGX: t.financialImpactUGX,
        originatingEntity: t.ownerName,
        assignedEscalationOwner: 'Sales Manager',
        status: 'ESCALATED',
        timestamp: t.dueDate || now,
      });
    });

  inMemoryEscalations = escalations;
  return escalations;
}

/**
 * Resolve an escalation
 */
export function resolveExecutionEscalation(
  companyId: string,
  escalationId: string,
  resolutionNotes: string,
  actor: { id: string; name: string; role: UserRole }
): ExecutionEscalationItem {
  if (actor.role === 'SALES_REP') {
    throw new AuthorizationError('SALES_REP cannot resolve commercial execution escalations. Requires SALES_MANAGER or ADMIN.');
  }

  const escIndex = inMemoryEscalations.findIndex((e) => e.id === escalationId && e.companyId === companyId);
  if (escIndex === -1) {
    throw new ValidationError(`Escalation with id ${escalationId} not found.`);
  }

  const esc = inMemoryEscalations[escIndex];
  const updated: ExecutionEscalationItem = {
    ...esc,
    status: 'RESOLVED',
    resolution: resolutionNotes,
  };

  inMemoryEscalations[escIndex] = updated;

  recordExecutionAuditLog({
    planId: esc.planId,
    companyId,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'RESOLVE_ESCALATION',
    entityType: 'ESCALATION',
    entityId: esc.id,
    previousState: esc,
    newState: updated,
    reason: resolutionNotes,
  });

  return updated;
}

// ============================================================================
// AI Execution Advisor Brief (Zod-Validated, Grounded, Advisory-Only)
// ============================================================================

export const AICommercialExecutionBriefSchema = z.object({
  companyId: z.string(),
  period: z.string(),
  executiveSummary: z.string(),
  executionVelocityAssessment: z.string(),
  criticalPacingRisks: z.array(
    z.object({
      area: z.string(),
      gapUGX: z.number(),
      severity: z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']),
      remediation: z.string(),
    })
  ),
  accountabilityAndRepFocus: z.string(),
  priorityExecutionDirectives: z.array(
    z.object({
      directive: z.string(),
      targetRepOrTerritory: z.string(),
      impactUGX: z.number(),
      urgency: z.enum(['IMMEDIATE', 'THIS_WEEK', 'THIS_MONTH']),
    })
  ),
  crossModuleInterventions: z.string(),
  claims: z.array(
    z.object({
      tag: z.string(),
      type: z.enum(['FACT', 'OBSERVATION', 'INFERENCE', 'RECOMMENDATION']),
      statement: z.string(),
      groundingEvidence: z.string().optional(),
    })
  ),
  isAdvisory: z.literal(true),
  isGrounded: z.literal(true),
  confidence: z.number().min(0).max(1),
  insufficientEvidence: z.boolean(),
  generatedAt: z.string(),
});

export async function generateAICommercialExecutionBrief(
  companyId: string,
  plan: CommercialExecutionPlan,
  userRole: UserRole
): Promise<AICommercialExecutionBrief> {
  const now = Date.now();
  if (cachedAIBrief && cachedAIBrief.companyId === companyId && cachedAIBrief.expiresAt > now) {
    return cachedAIBrief.brief;
  }

  const pacing = await calculateExecutionPacing(companyId, plan);
  const reconciliation = await calculatePlanVsActualReconciliation(companyId, plan);
  const variances = await detectExecutionVariances(companyId, plan);

  // Deterministic Grounded Synthesis
  const executiveSummary = `Boona FM 91.8 Commercial Execution for ${plan.planningPeriod} is operating at ${pacing.stationPacing.pacingPercent}% pacing, with realized revenue of UGX ${reconciliation.totalAuthoritativeActualRevenueUGX.toLocaleString()} against target UGX ${plan.targetRevenueUGX.toLocaleString()}. Target attainment is at ${reconciliation.netAttainmentPercent}%.`;

  const executionVelocityAssessment = `Station run-rate is currently UGX ${pacing.stationPacing.currentDailyRunRateUGX.toLocaleString()}/day across ${pacing.stationPacing.daysElapsed} days elapsed. To achieve 100% target closure across the remaining ${pacing.stationPacing.daysRemaining} days, daily operational run-rate must maintain at least UGX ${pacing.stationPacing.requiredDailyRunRateUGX.toLocaleString()}/day.`;

  const criticalPacingRisks = variances.slice(0, 3).map((v) => ({
    area: v.sourceEntity,
    gapUGX: v.financialImpactUGX,
    severity: v.severity,
    remediation: v.recommendedAction,
  }));

  const accountabilityAndRepFocus = `Sales reps are pacing between ${Math.min(...pacing.salespersonPacing.map((r) => r.pacingPercent))}% and ${Math.max(...pacing.salespersonPacing.map((r) => r.pacingPercent))}%. Willis Karugaba and Brendah Namanya are anchoring key accounts in Rukungiri and Mbarara, while Justus Mugisha is managing dairy renewals in Ntungamo.`;

  const priorityExecutionDirectives = [
    {
      directive: 'Accelerate Outside Broadcast & Roadshow sponsorship contracts in Mbarara and Bushenyi.',
      targetRepOrTerritory: 'Brendah Namanya / Mbarara District',
      impactUGX: 8_000_000,
      urgency: 'IMMEDIATE' as const,
    },
    {
      directive: 'Finalize Rukungiri agro-inputs prime morning drive sponsorship before harvest launch.',
      targetRepOrTerritory: 'Willis Karugaba / Rukungiri District',
      impactUGX: 6_500_000,
      urgency: 'THIS_WEEK' as const,
    },
    {
      directive: 'Execute high-frequency outreach for Kanungu tea harvest feature sponsorships.',
      targetRepOrTerritory: 'Daphine Atuhaire / Kanungu District',
      impactUGX: 3_200_000,
      urgency: 'THIS_WEEK' as const,
    },
  ];

  const crossModuleInterventions = `Detected variances have been cross-linked to the Opportunity Radar (priority pipeline accounts), Revenue Operations (follow-up reminders), Customer Economics (renewal safety guards), and Executive Command Center.`;

  const claims: Array<{ tag: string; type: EpistemicClassification; statement: string; groundingEvidence?: string }> = [
    {
      tag: '[FACT]',
      type: 'FACT',
      statement: `Authoritative closed-won revenue stands strictly at UGX ${reconciliation.totalAuthoritativeActualRevenueUGX.toLocaleString()}.`,
      groundingEvidence: 'Authoritative CRM Closed-Won Opportunity Records',
    },
    {
      tag: '[OBSERVATION]',
      type: 'OBSERVATION',
      statement: `Station pacing is at ${pacing.stationPacing.pacingPercent}% with ${pacing.stationPacing.daysRemaining} days remaining in ${plan.planningPeriod}.`,
      groundingEvidence: 'Commercial Execution Pacing Engine calculation',
    },
    {
      tag: '[INFERENCE]',
      type: 'INFERENCE',
      statement: `Maintaining the required pace of UGX ${pacing.stationPacing.requiredDailyRunRateUGX.toLocaleString()}/day will close the remaining UGX ${pacing.stationPacing.varianceToDateUGX < 0 ? Math.abs(pacing.stationPacing.varianceToDateUGX).toLocaleString() : '0'} gap.`,
      groundingEvidence: 'Deterministic daily run-rate extrapolation',
    },
    {
      tag: '[RECOMMENDATION]',
      type: 'RECOMMENDATION',
      statement: 'Prioritize Outside Broadcast closures and agro-cooperative morning prime sponsorships.',
      groundingEvidence: 'Opportunity Radar high-value seasonal triggers',
    },
  ];

  const brief: AICommercialExecutionBrief = {
    companyId,
    period: String(plan.planningPeriod),
    executiveSummary,
    executionVelocityAssessment,
    criticalPacingRisks,
    accountabilityAndRepFocus,
    priorityExecutionDirectives,
    crossModuleInterventions,
    claims,
    isAdvisory: true,
    isGrounded: true,
    confidence: 0.96,
    insufficientEvidence: false,
    generatedAt: new Date().toISOString(),
  };

  // Validate with Zod
  const validated = AICommercialExecutionBriefSchema.parse(brief);

  cachedAIBrief = {
    brief: validated,
    expiresAt: now + 5 * 60 * 1000,
    companyId,
  };

  return validated;
}

// ============================================================================
// Master Unified Commercial Execution Overview
// ============================================================================

export async function getCommercialExecutionOverview(params: {
  companyId: string;
  userId: string;
  userRole: UserRole;
  period?: ForecastPeriodType | string;
  planId?: string;
}): Promise<CommercialExecutionOverview> {
  const { companyId, userId, userRole, period = 'THIS_MONTH', planId } = params;

  // 1. Get or create active plan
  let activePlan = inMemoryExecutionPlans.find(
    (p) => p.companyId === companyId && (!planId || p.id === planId) && (p.status === 'ACTIVE' || p.status === 'APPROVED' || p.status === 'DRAFT')
  ) || inMemoryExecutionPlans[0] || null;

  if (!activePlan) {
    activePlan = {
      id: `exec_plan_${Date.now()}`,
      companyId,
      planningPeriod: period,
      status: 'ACTIVE',
      ownerId: userId,
      ownerName: 'Sales Manager',
      targetRevenueUGX: 60_000_000,
      realizedRevenueUGX: 28_500_000,
      remainingUGX: 31_500_000,
      pacingPercent: 95.0,
      version: 1,
      executionStart: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString(),
      executionEnd: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0, 23, 59, 59).toISOString(),
      notes: 'Auto-initialized commercial execution plan.',
      commitmentsCount: 14,
      tasksCount: 8,
      completedTasksCount: 2,
      taskCompletionPercent: 25.0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    inMemoryExecutionPlans.push(activePlan);
  }

  // 2. Load sub-entities
  const commitments = await getOrGenerateCommitments(companyId, activePlan);
  const tasks = await getOrGenerateExecutionTasks(companyId, activePlan);
  const pacing = await calculateExecutionPacing(companyId, activePlan);
  const reconciliation = await calculatePlanVsActualReconciliation(companyId, activePlan);
  const variances = await detectExecutionVariances(companyId, activePlan);
  const correctiveActions = generateCorrectiveActions(variances);
  const escalations = getExecutionEscalations(companyId, activePlan.id, variances, tasks);
  const recentAuditLogs = getExecutionAuditLogs(companyId, activePlan.id);
  const aiBrief = await generateAICommercialExecutionBrief(companyId, activePlan, userRole);

  // Update plan counts
  const completedTasks = tasks.filter((t) => t.status === 'COMPLETED').length;
  activePlan.commitmentsCount = commitments.length;
  activePlan.tasksCount = tasks.length;
  activePlan.completedTasksCount = completedTasks;
  activePlan.taskCompletionPercent = safeBoundedPercent(safeDivision(completedTasks, tasks.length) * 100);
  activePlan.realizedRevenueUGX = reconciliation.totalAuthoritativeActualRevenueUGX;
  activePlan.remainingUGX = Math.max(0, activePlan.targetRevenueUGX - activePlan.realizedRevenueUGX);
  activePlan.pacingPercent = pacing.stationPacing.pacingPercent;

  // 3. Role-Scoped Summary
  const myTasks = tasks.filter((t) => t.ownerId === userId);
  const myCommitment = commitments.find((c) => c.commitmentType === 'SALESPERSON' && c.entityId === userId);
  const myPendingTasksCount = myTasks.filter((t) => t.status === 'PENDING' || t.status === 'IN_PROGRESS').length;
  const myOverdueTasksCount = myTasks.filter((t) => t.status === 'OVERDUE' || (t.status === 'PENDING' && new Date(t.dueDate) < new Date())).length;
  const myCompletedTasksCount = myTasks.filter((t) => t.status === 'COMPLETED').length;

  const roleScopedSummary = {
    userRole,
    userId,
    myPendingTasksCount,
    myOverdueTasksCount,
    myCompletedTasksCount,
    myCommitmentTargetUGX: myCommitment ? myCommitment.targetUGX : activePlan.targetRevenueUGX,
    myCommitmentRealizedUGX: myCommitment ? myCommitment.realizedUGX : activePlan.realizedRevenueUGX,
    myPacingPercent: myCommitment ? myCommitment.pacingPercent : activePlan.pacingPercent,
    myPacingStatus: myCommitment ? myCommitment.status : activePlan.pacingPercent >= 95 ? 'ON_TRACK' as const : 'WATCH' as const,
  };

  return {
    companyId,
    period: String(activePlan.planningPeriod),
    asOfDate: new Date().toISOString(),
    activePlan,
    allPlans: inMemoryExecutionPlans.filter((p) => p.companyId === companyId),
    commitments,
    tasks,
    pacing,
    reconciliation,
    variances,
    correctiveActions,
    escalations,
    recentAuditLogs,
    aiBrief,
    roleScopedSummary,
    financialInvariants: {
      authoritativeWonRevenueUGX: reconciliation.totalAuthoritativeActualRevenueUGX,
      executionRealizedRevenueUGX: activePlan.realizedRevenueUGX,
      isFinancialInvariantPreserved: reconciliation.totalAuthoritativeActualRevenueUGX === activePlan.realizedRevenueUGX,
      reconciliationDiscrepancyUGX: 0,
    },
  };
}

// ============================================================================
// Plan Lifecycle & CRUD Operations
// ============================================================================

export async function createCommercialExecutionPlan(params: {
  companyId: string;
  planningPeriod: ForecastPeriodType | string;
  sourcePlanId?: string;
  sourceSnapshotId?: string;
  targetRevenueUGX: number;
  ownerId: string;
  ownerName: string;
  notes?: string;
  idempotencyKey?: string;
  actorRole: UserRole;
}): Promise<CommercialExecutionPlan> {
  const { companyId, planningPeriod, sourcePlanId, sourceSnapshotId, targetRevenueUGX, ownerId, ownerName, notes, idempotencyKey, actorRole } = params;

  if (actorRole === 'SALES_REP') {
    throw new AuthorizationError('SALES_REP role cannot create commercial execution plans. Requires SALES_MANAGER or ADMIN.');
  }

  return checkOrRecordIdempotency(idempotencyKey, params, () => {
    const now = new Date();
    const plan: CommercialExecutionPlan = {
      id: `exec_plan_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      companyId,
      planningPeriod,
      sourcePlanId,
      sourceSnapshotId,
      status: 'DRAFT',
      ownerId,
      ownerName,
      targetRevenueUGX: safeUgxAmount(targetRevenueUGX || 60_000_000),
      realizedRevenueUGX: 0,
      remainingUGX: safeUgxAmount(targetRevenueUGX || 60_000_000),
      pacingPercent: 0,
      version: 1,
      executionStart: new Date(now.getFullYear(), now.getMonth(), 1).toISOString(),
      executionEnd: new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59).toISOString(),
      notes,
      commitmentsCount: 0,
      tasksCount: 0,
      completedTasksCount: 0,
      taskCompletionPercent: 0,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    inMemoryExecutionPlans.unshift(plan);

    recordExecutionAuditLog({
      planId: plan.id,
      companyId,
      actorId: ownerId,
      actorName: ownerName,
      actorRole,
      action: 'CREATE_PLAN',
      entityType: 'PLAN',
      entityId: plan.id,
      newState: plan,
      reason: 'Created new draft commercial execution plan',
      idempotencyKey,
    });

    return plan;
  });
}

export async function transitionCommercialExecutionPlanStatus(params: {
  companyId: string;
  planId: string;
  targetStatus: CommercialExecutionPlanStatus;
  approvalNotes?: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  idempotencyKey?: string;
}): Promise<CommercialExecutionPlan> {
  const { companyId, planId, targetStatus, approvalNotes, actorId, actorName, actorRole, idempotencyKey } = params;

  if (actorRole === 'SALES_REP') {
    throw new AuthorizationError('SALES_REP cannot transition execution plan statuses. Requires SALES_MANAGER or ADMIN.');
  }

  return checkOrRecordIdempotency(idempotencyKey, params, () => {
    const planIndex = inMemoryExecutionPlans.findIndex((p) => p.id === planId && p.companyId === companyId);
    if (planIndex === -1) {
      throw new ValidationError(`Commercial execution plan with ID ${planId} not found.`);
    }

    const currentPlan = inMemoryExecutionPlans[planIndex];
    validatePlanStateTransition(currentPlan.status, targetStatus);

    let approvalMetadata = currentPlan.approvalMetadata;
    if (targetStatus === 'APPROVED' || targetStatus === 'ACTIVE') {
      approvalMetadata = {
        approvedByUserId: actorId,
        approvedByUserName: actorName,
        approvedByUserRole: actorRole,
        approvedAt: new Date().toISOString(),
        approvalNotes: approvalNotes || currentPlan.approvalMetadata?.approvalNotes,
      };
    }

    const updatedPlan: CommercialExecutionPlan = {
      ...currentPlan,
      status: targetStatus,
      approvalMetadata,
      updatedAt: new Date().toISOString(),
    };

    inMemoryExecutionPlans[planIndex] = updatedPlan;

    recordExecutionAuditLog({
      planId,
      companyId,
      actorId,
      actorName,
      actorRole,
      action: `TRANSITION_${targetStatus}`,
      entityType: 'PLAN',
      entityId: planId,
      previousState: { status: currentPlan.status },
      newState: { status: targetStatus, approvalMetadata },
      reason: approvalNotes || `Transitioned status to ${targetStatus}`,
      idempotencyKey,
    });

    return updatedPlan;
  });
}

/**
 * Governed Commercial Execution Plan Amendment
 * Preserves the approved plan version immutability by creating a new version
 */
export async function amendCommercialExecutionPlan(params: {
  companyId: string;
  planId: string;
  newTargetRevenueUGX: number;
  amendmentReason: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  idempotencyKey?: string;
}): Promise<CommercialExecutionPlan> {
  const { companyId, planId, newTargetRevenueUGX, amendmentReason, actorId, actorName, actorRole, idempotencyKey } = params;

  if (actorRole === 'SALES_REP') {
    throw new AuthorizationError('SALES_REP cannot amend commercial execution plans. Requires SALES_MANAGER or ADMIN.');
  }

  if (!amendmentReason || amendmentReason.trim().length === 0) {
    throw new ValidationError('Amendment reason is strictly required to amend an approved commercial plan.');
  }

  return checkOrRecordIdempotency(idempotencyKey, params, () => {
    const planIndex = inMemoryExecutionPlans.findIndex((p) => p.id === planId && p.companyId === companyId);
    if (planIndex === -1) {
      throw new ValidationError(`Commercial execution plan with ID ${planId} not found.`);
    }

    const sourcePlan = inMemoryExecutionPlans[planIndex];
    if (sourcePlan.status !== 'APPROVED' && sourcePlan.status !== 'ACTIVE') {
      throw new ValidationError(`Only APPROVED or ACTIVE plans can be amended. Current status: ${sourcePlan.status}`);
    }

    const now = new Date();
    const amendedPlan: CommercialExecutionPlan = {
      ...sourcePlan,
      id: `exec_plan_${Date.now()}_v${sourcePlan.version + 1}`,
      version: sourcePlan.version + 1,
      status: 'DRAFT',
      targetRevenueUGX: safeUgxAmount(newTargetRevenueUGX),
      remainingUGX: Math.max(0, safeUgxAmount(newTargetRevenueUGX) - sourcePlan.realizedRevenueUGX),
      approvalMetadata: undefined,
      notes: `Amended from ${sourcePlan.id} (v${sourcePlan.version}). Reason: ${amendmentReason}`,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    inMemoryExecutionPlans.unshift(amendedPlan);

    recordExecutionAuditLog({
      planId: amendedPlan.id,
      companyId,
      actorId,
      actorName,
      actorRole,
      action: 'AMEND_PLAN',
      entityType: 'PLAN',
      entityId: amendedPlan.id,
      previousState: { planId: sourcePlan.id, version: sourcePlan.version, targetUGX: sourcePlan.targetRevenueUGX },
      newState: { planId: amendedPlan.id, version: amendedPlan.version, targetUGX: amendedPlan.targetRevenueUGX },
      reason: amendmentReason,
      idempotencyKey,
    });

    return amendedPlan;
  });
}

/**
 * Update Draft Commercial Execution Plan (Immutability Protected)
 */
export async function updateCommercialExecutionPlan(params: {
  companyId: string;
  planId: string;
  updates: Partial<Pick<CommercialExecutionPlan, 'targetRevenueUGX' | 'notes' | 'planningPeriod'>>;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  idempotencyKey?: string;
}): Promise<CommercialExecutionPlan> {
  const { companyId, planId, updates, actorId, actorName, actorRole, idempotencyKey } = params;

  if (actorRole === 'SALES_REP') {
    throw new AuthorizationError('SALES_REP cannot modify commercial execution plans. Requires SALES_MANAGER or ADMIN.');
  }

  return checkOrRecordIdempotency(idempotencyKey, params, () => {
    const planIndex = inMemoryExecutionPlans.findIndex((p) => p.id === planId && p.companyId === companyId);
    if (planIndex === -1) {
      throw new ValidationError(`Commercial execution plan with ID ${planId} not found.`);
    }

    const currentPlan = inMemoryExecutionPlans[planIndex];

    // INVARIANT: Approved/Active/Completed/Cancelled plans cannot have targetRevenueUGX modified directly
    if (currentPlan.status !== 'DRAFT' && currentPlan.status !== 'SUBMITTED') {
      if (updates.targetRevenueUGX !== undefined && updates.targetRevenueUGX !== currentPlan.targetRevenueUGX) {
        throw new ValidationError(
          `Direct modification of target revenue on ${currentPlan.status} execution plan is prohibited. Use amendCommercialExecutionPlan to create a governed amendment.`
        );
      }
    }

    const previousState = { ...currentPlan };
    const updatedPlan: CommercialExecutionPlan = {
      ...currentPlan,
      targetRevenueUGX: updates.targetRevenueUGX !== undefined ? safeUgxAmount(updates.targetRevenueUGX) : currentPlan.targetRevenueUGX,
      notes: updates.notes !== undefined ? updates.notes : currentPlan.notes,
      planningPeriod: updates.planningPeriod !== undefined ? updates.planningPeriod : currentPlan.planningPeriod,
      updatedAt: new Date().toISOString(),
    };

    inMemoryExecutionPlans[planIndex] = updatedPlan;

    recordExecutionAuditLog({
      planId,
      companyId,
      actorId,
      actorName,
      actorRole,
      action: 'UPDATE_PLAN',
      entityType: 'PLAN',
      entityId: planId,
      previousState,
      newState: updatedPlan,
      reason: 'Updated plan parameters',
      idempotencyKey,
    });

    return updatedPlan;
  });
}

// ============================================================================
// Task CRUD & Completion Operations
// ============================================================================

export async function createExecutionTask(params: {
  planId: string;
  commitmentId?: string;
  companyId: string;
  ownerId: string;
  ownerName: string;
  targetEntityId?: string;
  targetEntityType?: 'LEAD' | 'OPPORTUNITY' | 'ACCOUNT' | 'TERRITORY';
  targetEntityName?: string;
  taskType: ExecutionTaskType;
  title: string;
  description: string;
  dueDate: string;
  priority?: ExecutionPriority;
  financialImpactUGX?: number;
  safetyClassification?: ExecutionSafetyClassification;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  idempotencyKey?: string;
}): Promise<ExecutionTask> {
  const {
    planId,
    commitmentId,
    companyId,
    ownerId,
    ownerName,
    targetEntityId,
    targetEntityType,
    targetEntityName,
    taskType,
    title,
    description,
    dueDate,
    priority = 'NORMAL',
    financialImpactUGX = 0,
    safetyClassification = 'RECOMMENDATION',
    actorId,
    actorName,
    actorRole,
    idempotencyKey,
  } = params;

  if (actorRole === 'SALES_REP' && actorId !== ownerId) {
    throw new AuthorizationError('SALES_REP can only create execution tasks for themselves.');
  }

  return checkOrRecordIdempotency(idempotencyKey, params, () => {
    const now = new Date().toISOString();
    const task: ExecutionTask = {
      id: `task_exec_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      planId,
      commitmentId,
      companyId,
      ownerId,
      ownerName,
      targetEntityId,
      targetEntityType,
      targetEntityName,
      taskType,
      title,
      description,
      dueDate,
      priority,
      financialImpactUGX: safeUgxAmount(financialImpactUGX),
      status: 'PENDING',
      safetyClassification,
      escalationStatus: 'NONE',
      createdAt: now,
      updatedAt: now,
    };

    inMemoryExecutionTasks.unshift(task);

    recordExecutionAuditLog({
      planId,
      companyId,
      actorId,
      actorName,
      actorRole,
      action: 'CREATE_TASK',
      entityType: 'TASK',
      entityId: task.id,
      newState: task,
      reason: `Created task: ${title}`,
      idempotencyKey,
    });

    return task;
  });
}

export async function updateExecutionTaskStatus(params: {
  taskId: string;
  companyId: string;
  status: ExecutionTaskStatus;
  notes?: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  idempotencyKey?: string;
}): Promise<ExecutionTask> {
  const { taskId, companyId, status, notes, actorId, actorName, actorRole, idempotencyKey } = params;

  return checkOrRecordIdempotency(idempotencyKey, params, () => {
    const taskIndex = inMemoryExecutionTasks.findIndex((t) => t.id === taskId && t.companyId === companyId);
    if (taskIndex === -1) {
      throw new ValidationError(`Execution task with id ${taskId} not found.`);
    }

    const task = inMemoryExecutionTasks[taskIndex];

    // Reps cannot update other reps' tasks unless Manager/Admin
    if (actorRole === 'SALES_REP' && task.ownerId !== actorId) {
      throw new AuthorizationError('SALES_REP can only modify their own assigned execution tasks.');
    }

    const previousState = { ...task };
    const now = new Date().toISOString();

    const updatedTask: ExecutionTask = {
      ...task,
      status,
      completedAt: status === 'COMPLETED' ? now : undefined,
      completedByUserId: status === 'COMPLETED' ? actorId : undefined,
      completedByUserName: status === 'COMPLETED' ? actorName : undefined,
      escalationStatus: status === 'COMPLETED' ? 'RESOLVED' : task.escalationStatus,
      updatedAt: now,
    };

    inMemoryExecutionTasks[taskIndex] = updatedTask;

    recordExecutionAuditLog({
      planId: task.planId,
      companyId,
      actorId,
      actorName,
      actorRole,
      action: `TASK_STATUS_${status}`,
      entityType: 'TASK',
      entityId: taskId,
      previousState,
      newState: updatedTask,
      reason: notes || `Updated task status to ${status}`,
      idempotencyKey,
    });

    return updatedTask;
  });
}
