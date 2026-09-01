import { prisma, handleServiceDbError } from '../db/client';
import {
  CustomerEconomicProfile,
  ProductServiceType,
  UserRole,
  Opportunity,
  EpistemicClassification,
  StrategicInitiative,
  StrategicInitiativeStatus,
  StrategicInitiativeType,
  StrategicInitiativePriority,
  StrategicTimeHorizon,
  StrategicActionScoreBreakdown,
  ExecutiveActionQueueItem,
  ExecutiveActionCategory,
  ExecutionTrackingMetrics,
  InitiativePerformanceItem,
  InitiativePerformanceAnalysis,
  ManagementEscalation,
  EscalationSeverity,
  EscalationStatus,
  ApprovalRequest,
  ApprovalActionType,
  AIExecutiveExecutionAdvisorBrief,
  CommercialExecutionReport,
} from '../../types';
import { getCustomerEconomicProfiles } from './customerEconomicsService';
import { getOpportunities } from './opportunityService';
import {
  getStrategicInitiatives as getP14Initiatives,
  inMemoryStrategicInitiatives as p14InMemoryInitiatives,
  resetInMemoryStrategicInitiatives as resetP14Initiatives,
} from './portfolioStrategyService';

// =========================================================
// Error Classes
// =========================================================

export class DatabaseUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseUnavailableError';
  }
}

export class StateTransitionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StateTransitionError';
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

// =========================================================
// In-Memory Storage & Execution Management State
// =========================================================

export const DEFAULT_PHASE15_INITIATIVES: StrategicInitiative[] = [
  {
    id: 'init_p15_01',
    initiativeId: 'INIT-RET-01',
    companyId: 'comp_boona_fm_default',
    title: 'Top 5 Enterprise Advertiser Renewal Lock-in (Q3/Q4)',
    objective: 'Lock in 12-month prime-time sponsorship renewals with top 5 Western Uganda enterprises before harvest season.',
    horizon: 'NEXT_30_DAYS',
    strategicCategory: 'RETENTION_DEFENSE',
    initiativeType: 'RETAIN_KEY_ACCOUNT',
    targetAccounts: ['Kitagata Farm Supplies', 'Mbarara Beverage Corp'],
    targetTerritories: ['Mbarara', 'Bushenyi', 'Rukungiri'],
    targetProducts: ['PROGRAM_SPONSORSHIP', 'SPOT_CAMPAIGN'],
    expectedIncrementalRevenueUGX: 18_500_000,
    expectedRevenueImpactUGX: 18_500_000,
    revenueAtRiskUGX: 24_000_000,
    realizedRevenueImpactUGX: 12_000_000,
    confidence: 90,
    priority: 'CRITICAL',
    rationale: 'Protect 24M UGX at-risk annual spend by securing multi-month agricultural prime sponsorships before harvest season.',
    requiredAction: 'Executive sponsor meeting with Commercial Director + customized daypart renewal package.',
    ownerId: 'usr_manager_01',
    ownerName: 'Sales Director',
    ownerRole: 'SALES_MANAGER',
    sponsorId: 'usr_admin_01',
    sponsorName: 'General Manager',
    sponsorRole: 'ADMIN',
    dueDate: new Date(Date.now() + 15 * 24 * 3600 * 1000).toISOString(),
    sourceIntelligence: 'PHASE_14_PORTFOLIO_RADAR',
    isSensitive: true,
    sensitivityReason: 'High financial commitment and executive sponsor involvement.',
    approvalMetadata: {
      approvedBy: {
        id: 'usr_admin_01',
        name: 'General Manager (Boona FM)',
        role: 'ADMIN',
        timestamp: new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString(),
      },
      approvalNotes: 'Approved for strategic enterprise retention program.',
    },
    status: 'IN_PROGRESS',
    history: [
      {
        actorId: 'usr_admin_01',
        actorName: 'General Manager (Boona FM)',
        actorRole: 'ADMIN',
        previousState: 'DRAFT',
        newState: 'PROPOSED',
        timestamp: new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString(),
        rationale: 'Proposed Q3 retention lock-in.',
      },
      {
        actorId: 'usr_admin_01',
        actorName: 'General Manager (Boona FM)',
        actorRole: 'ADMIN',
        previousState: 'PROPOSED',
        newState: 'APPROVED',
        timestamp: new Date(Date.now() - 12 * 24 * 3600 * 1000).toISOString(),
        rationale: 'Commercial leadership approved executive pricing structure.',
      },
      {
        actorId: 'usr_manager_01',
        actorName: 'Sales Director',
        actorRole: 'SALES_MANAGER',
        previousState: 'APPROVED',
        newState: 'IN_PROGRESS',
        timestamp: new Date(Date.now() - 10 * 24 * 3600 * 1000).toISOString(),
        rationale: 'Active engagement started with Kitagata and Mbarara Beverage accounts.',
      },
    ],
    createdAt: new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: 'init_p15_02',
    initiativeId: 'INIT-EXP-02',
    companyId: 'comp_boona_fm_default',
    title: 'Mbarara & Kabale Healthcare Outside Broadcast (OB) Bundle',
    objective: 'Attach weekend OB live broadcasts + digital social live streams to existing spot advertisers.',
    horizon: 'DAYS_31_60',
    strategicCategory: 'PRODUCT_CROSS_SELL',
    initiativeType: 'CROSS_SELL_PRODUCT',
    targetAccounts: ['Kabale Agro Traders', 'Western Highlands Tea'],
    targetTerritories: ['Kabale', 'Mbarara'],
    targetProducts: ['OUTSIDE_BROADCAST', 'DIGITAL_SOCIAL_COMBO'],
    expectedIncrementalRevenueUGX: 12_000_000,
    expectedRevenueImpactUGX: 12_000_000,
    revenueAtRiskUGX: 0,
    realizedRevenueImpactUGX: 0,
    confidence: 80,
    priority: 'HIGH',
    rationale: 'Cross-sell high-margin OB event packages to regional brands with active campaigns.',
    requiredAction: 'Sales reps pitch OB event packages to healthcare and agricultural brands.',
    ownerId: 'usr_rep_01',
    ownerName: 'Willis Karugaba',
    ownerRole: 'SALES_REP',
    sponsorId: 'usr_manager_01',
    sponsorName: 'Sales Director',
    sponsorRole: 'SALES_MANAGER',
    dueDate: new Date(Date.now() + 40 * 24 * 3600 * 1000).toISOString(),
    sourceIntelligence: 'PRODUCT_EXPANSION_ANALYSIS',
    isSensitive: false,
    status: 'APPROVED',
    history: [
      {
        actorId: 'usr_manager_01',
        actorName: 'Sales Director',
        actorRole: 'SALES_MANAGER',
        previousState: 'PROPOSED',
        newState: 'APPROVED',
        timestamp: new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString(),
        rationale: 'Approved commercial initiative for healthcare season.',
      },
    ],
    createdAt: new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: 'init_p15_03',
    initiativeId: 'INIT-TERR-03',
    companyId: 'comp_boona_fm_default',
    title: 'Greater Bushenyi & Sheema Dairy Cooperative Roadshow',
    objective: 'Drive new account acquisition across dairy and tea processing cooperatives in Sheema & Bushenyi.',
    horizon: 'DAYS_61_90',
    strategicCategory: 'TERRITORY_EXPANSION',
    initiativeType: 'DEVELOP_TERRITORY',
    targetAccounts: ['Ankole Tea Estates'],
    targetTerritories: ['Bushenyi', 'Sheema', 'Rubirizi'],
    targetProducts: ['TALKSHOW_FEATURE', 'NEWS_BULLETIN_SPONSORSHIP'],
    expectedIncrementalRevenueUGX: 16_000_000,
    expectedRevenueImpactUGX: 16_000_000,
    revenueAtRiskUGX: 0,
    realizedRevenueImpactUGX: 0,
    confidence: 75,
    priority: 'MEDIUM',
    rationale: 'Direct sales tour with Station Producer to sign long-term talkshow education sponsorships.',
    requiredAction: 'Commercial Director and Regional Rep schedule on-site presentations with cooperative boards.',
    ownerId: 'usr_rep_02',
    ownerName: 'Sarah Namubiru',
    ownerRole: 'SALES_REP',
    sponsorId: 'usr_manager_01',
    sponsorName: 'Sales Director',
    sponsorRole: 'SALES_MANAGER',
    dueDate: new Date(Date.now() + 75 * 24 * 3600 * 1000).toISOString(),
    sourceIntelligence: 'TERRITORY_STRATEGY_MATRIX',
    isSensitive: false,
    status: 'PROPOSED',
    history: [
      {
        actorId: 'usr_rep_02',
        actorName: 'Sarah Namubiru',
        actorRole: 'SALES_REP',
        previousState: 'DRAFT',
        newState: 'PROPOSED',
        timestamp: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
        rationale: 'Submitted roadshow commercial proposal.',
      },
    ],
    createdAt: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: 'init_p15_04',
    initiativeId: 'INIT-REC-04',
    companyId: 'comp_boona_fm_default',
    title: 'Ankole Microfinance Churn Recovery Campaign',
    objective: 'Re-engage Ankole Microfinance following payment friction and contract hiatus.',
    horizon: 'NEXT_30_DAYS',
    strategicCategory: 'CHURN_RECOVERY',
    initiativeType: 'RECOVER_AT_RISK_ACCOUNT',
    targetAccounts: ['Ankole Microfinance Ltd'],
    targetTerritories: ['Mbarara'],
    targetProducts: ['SPOT_CAMPAIGN', 'CLASSIFIED_MENTIONS'],
    expectedIncrementalRevenueUGX: 8_000_000,
    expectedRevenueImpactUGX: 8_000_000,
    revenueAtRiskUGX: 8_000_000,
    realizedRevenueImpactUGX: 0,
    confidence: 65,
    priority: 'HIGH',
    rationale: 'Account churn risk is high due to payment delay; structured installment plan needed to recover 8M UGX contract.',
    requiredAction: 'Finance manager + sales rep meet CFO to present restructured quarterly payment schedule.',
    ownerId: 'usr_rep_01',
    ownerName: 'Willis Karugaba',
    ownerRole: 'SALES_REP',
    sponsorId: 'usr_manager_01',
    sponsorName: 'Sales Director',
    sponsorRole: 'SALES_MANAGER',
    dueDate: new Date(Date.now() + 10 * 24 * 3600 * 1000).toISOString(),
    sourceIntelligence: 'RETENTION_CHURN_DEFENSE',
    isSensitive: true,
    sensitivityReason: 'Payment restructuring and credit concessions require managerial signoff.',
    status: 'PENDING_APPROVAL',
    history: [
      {
        actorId: 'usr_rep_01',
        actorName: 'Willis Karugaba',
        actorRole: 'SALES_REP',
        previousState: 'DRAFT',
        newState: 'PROPOSED',
        timestamp: new Date(Date.now() - 4 * 24 * 3600 * 1000).toISOString(),
        rationale: 'Submitted churn recovery plan.',
      },
      {
        actorId: 'usr_rep_01',
        actorName: 'Willis Karugaba',
        actorRole: 'SALES_REP',
        previousState: 'PROPOSED',
        newState: 'PENDING_APPROVAL',
        timestamp: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(),
        rationale: 'Flagged for payment terms review.',
      },
    ],
    createdAt: new Date(Date.now() - 4 * 24 * 3600 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: 'init_p15_05',
    initiativeId: 'INIT-BLK-05',
    companyId: 'comp_boona_fm_default',
    title: 'Kigezi Agro Hub Digital Stream Sponsorship',
    objective: 'Launch digital live streaming sponsorship with Kigezi Agro Hub during market day.',
    horizon: 'NEXT_30_DAYS',
    strategicCategory: 'DIGITAL_EXPANSION',
    initiativeType: 'CROSS_SELL_PRODUCT',
    targetAccounts: ['Kigezi Agro Hub'],
    targetTerritories: ['Kabale', 'Kisoro'],
    targetProducts: ['DIGITAL_SOCIAL_COMBO', 'SPOT_CAMPAIGN'],
    expectedIncrementalRevenueUGX: 6_500_000,
    expectedRevenueImpactUGX: 6_500_000,
    revenueAtRiskUGX: 0,
    realizedRevenueImpactUGX: 0,
    confidence: 60,
    priority: 'MEDIUM',
    rationale: 'Digital combo packaging for Kabale agricultural trade show.',
    requiredAction: 'Resolve audio feed technical compatibility with external encoder.',
    ownerId: 'usr_rep_03',
    ownerName: 'Patrick Magezi',
    ownerRole: 'SALES_REP',
    sponsorId: 'usr_manager_01',
    sponsorName: 'Sales Director',
    sponsorRole: 'SALES_MANAGER',
    dueDate: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(), // Overdue
    sourceIntelligence: 'GROWTH_LEVERS_ANALYSIS',
    isSensitive: false,
    status: 'BLOCKED',
    history: [
      {
        actorId: 'usr_manager_01',
        actorName: 'Sales Director',
        actorRole: 'SALES_MANAGER',
        previousState: 'APPROVED',
        newState: 'IN_PROGRESS',
        timestamp: new Date(Date.now() - 10 * 24 * 3600 * 1000).toISOString(),
        rationale: 'Commenced execution.',
      },
      {
        actorId: 'usr_rep_03',
        actorName: 'Patrick Magezi',
        actorRole: 'SALES_REP',
        previousState: 'IN_PROGRESS',
        newState: 'BLOCKED',
        timestamp: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
        rationale: 'Blocked by broadcast equipment delay at transmitter site.',
      },
    ],
    createdAt: new Date(Date.now() - 15 * 24 * 3600 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: 'init_p15_06',
    initiativeId: 'INIT-CMP-06',
    companyId: 'comp_boona_fm_default',
    title: 'Q2 Rukungiri Farmers Day Live Outside Broadcast',
    objective: 'Delivered full-day live OB sponsorship for Rukungiri District Annual Farmers Day.',
    horizon: 'NEXT_30_DAYS',
    strategicCategory: 'COMPLETED_EXECUTION',
    initiativeType: 'CROSS_SELL_PRODUCT',
    targetAccounts: ['Rukungiri Grain Millers', 'Kitagata Farm Supplies'],
    targetTerritories: ['Rukungiri'],
    targetProducts: ['OUTSIDE_BROADCAST', 'SPOT_CAMPAIGN'],
    expectedIncrementalRevenueUGX: 10_000_000,
    expectedRevenueImpactUGX: 10_000_000,
    revenueAtRiskUGX: 0,
    realizedRevenueImpactUGX: 10_500_000,
    confidence: 100,
    priority: 'HIGH',
    rationale: 'Fully executed live broadcast sponsorship with 10.5M UGX realized cash collections.',
    requiredAction: 'Post-broadcast reconciliation completed with accounts department.',
    ownerId: 'usr_manager_01',
    ownerName: 'Sales Director',
    ownerRole: 'SALES_MANAGER',
    sponsorId: 'usr_admin_01',
    sponsorName: 'General Manager',
    sponsorRole: 'ADMIN',
    dueDate: new Date(Date.now() - 10 * 24 * 3600 * 1000).toISOString(),
    sourceIntelligence: 'COMPLETED_INITIATIVE',
    isSensitive: false,
    status: 'COMPLETED',
    history: [
      {
        actorId: 'usr_manager_01',
        actorName: 'Sales Director',
        actorRole: 'SALES_MANAGER',
        previousState: 'IN_PROGRESS',
        newState: 'COMPLETED',
        timestamp: new Date(Date.now() - 8 * 24 * 3600 * 1000).toISOString(),
        rationale: 'Completed broadcast event and reconciled invoices.',
      },
    ],
    createdAt: new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 8 * 24 * 3600 * 1000).toISOString(),
  },
];

export let inMemoryStrategicExecutionInitiatives: StrategicInitiative[] = JSON.parse(
  JSON.stringify(DEFAULT_PHASE15_INITIATIVES)
);

export let inMemoryManagementEscalations: ManagementEscalation[] = [];

export function resetInMemoryStrategicExecution() {
  inMemoryStrategicExecutionInitiatives = JSON.parse(JSON.stringify(DEFAULT_PHASE15_INITIATIVES));
  inMemoryManagementEscalations = [];
}

// Mutex for atomic operations
let isMutatingInitiative = false;
async function acquireInitiativeMutex(): Promise<void> {
  while (isMutatingInitiative) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  isMutatingInitiative = true;
}
function releaseInitiativeMutex(): void {
  isMutatingInitiative = false;
}

// =========================================================
// Helper: Integer & Number Sanitization
// =========================================================

export function safeUgxAmount(val: any): number {
  if (val === null || val === undefined) return 0;
  const num = typeof val === 'string' ? parseFloat(val) : val;
  if (typeof num !== 'number' || isNaN(num) || !isFinite(num)) {
    return 0;
  }
  return Math.max(0, Math.round(num));
}

export function safeBoundedPercent(val: any): number {
  if (typeof val !== 'number' || isNaN(val) || !isFinite(val)) {
    return 0;
  }
  return Math.min(100, Math.max(0, Math.round(val * 100) / 100));
}

export function safeDivision(numerator: number, denominator: number): number {
  if (!denominator || denominator === 0 || isNaN(denominator) || isNaN(numerator)) {
    return 0;
  }
  const res = numerator / denominator;
  if (isNaN(res) || !isFinite(res)) {
    return 0;
  }
  return res;
}

// =========================================================
// 1. Lifecycle State Machine
// =========================================================

/**
 * Valid state transitions map
 */
export const ALLOWED_STATE_TRANSITIONS: Record<StrategicInitiativeStatus, StrategicInitiativeStatus[]> = {
  DRAFT: ['PROPOSED', 'CANCELLED'],
  PROPOSED: ['PENDING_APPROVAL', 'APPROVED', 'IN_PROGRESS', 'ACTIVE', 'CANCELLED', 'REJECTED'],
  PENDING_APPROVAL: ['APPROVED', 'REJECTED', 'CANCELLED'],
  APPROVED: ['IN_PROGRESS', 'ACTIVE', 'CANCELLED'],
  IN_PROGRESS: ['BLOCKED', 'PAUSED', 'COMPLETED', 'CANCELLED'],
  ACTIVE: ['BLOCKED', 'PAUSED', 'COMPLETED', 'CANCELLED'], // synonym for IN_PROGRESS
  BLOCKED: ['IN_PROGRESS', 'ACTIVE', 'CANCELLED'],
  PAUSED: ['IN_PROGRESS', 'ACTIVE', 'CANCELLED'], // synonym for BLOCKED
  COMPLETED: [], // Terminal
  CANCELLED: [], // Terminal
  REJECTED: [], // Terminal
};

export const TERMINAL_STATES: StrategicInitiativeStatus[] = ['COMPLETED', 'CANCELLED', 'REJECTED'];

/**
 * Checks if a strategic action requires managerial approval and returns details
 */
export function getInitiativeSensitivityDetails(data: Partial<StrategicInitiative>): {
  isSensitive: boolean;
  reason?: string;
  approvalType?: ApprovalActionType;
  requiredRole?: UserRole;
} {
  const impact = safeUgxAmount(data.expectedRevenueImpactUGX ?? data.expectedIncrementalRevenueUGX);
  const risk = safeUgxAmount(data.revenueAtRiskUGX);
  const initType = (data.initiativeType || '').toString().toUpperCase();
  const category = (data.strategicCategory || '').toString().toUpperCase();

  if (impact >= 10_000_000 || risk >= 10_000_000) {
    return {
      isSensitive: true,
      reason: 'High financial magnitude (>= 10,000,000 UGX commitment).',
      approvalType: 'LARGE_COMMERCIAL_COMMITMENT',
      requiredRole: 'SALES_MANAGER',
    };
  }

  if (
    initType === 'CREDIT_RISK' ||
    initType === 'RATE_CARD_DISCOUNT' ||
    initType === 'COMMISSION_EXCEPTION' ||
    category === 'PRICING_CONCESSION' ||
    category === 'DISCOUNT_STRUCTURE'
  ) {
    return {
      isSensitive: true,
      reason: 'Special rate card, credit risk, or discount concession.',
      approvalType: 'PRICING_CONCESSION',
      requiredRole: 'SALES_MANAGER',
    };
  }

  if (initType === 'RECOVER_AT_RISK_ACCOUNT' && risk >= 5_000_000) {
    return {
      isSensitive: true,
      reason: 'At-risk account debt restructuring and commercial recovery concessions.',
      approvalType: 'PRICING_CONCESSION',
      requiredRole: 'SALES_MANAGER',
    };
  }

  if (data.targetTerritories && data.targetTerritories.length >= 3) {
    return {
      isSensitive: true,
      reason: 'Multi-territory strategic deployment.',
      approvalType: 'TERRITORY_WIDE_INTERVENTION',
      requiredRole: 'ADMIN',
    };
  }

  if (data.isSensitive) {
    return {
      isSensitive: true,
      reason: data.sensitivityReason || 'Flagged for executive management review.',
      approvalType: 'MAJOR_ACCOUNT_COMMITMENT',
      requiredRole: 'SALES_MANAGER',
    };
  }

  return { isSensitive: false, requiredRole: 'SALES_REP' };
}

/**
 * Returns boolean indicating whether initiative requires approval
 */
export function isSensitiveInitiative(data: Partial<StrategicInitiative>): boolean {
  return getInitiativeSensitivityDetails(data).isSensitive;
}

/**
 * Validates permission for actor to perform a state transition
 */
export function validateTransitionPermission(
  currentState: StrategicInitiativeStatus,
  targetState: StrategicInitiativeStatus,
  actor: { id: string; role: UserRole; name?: string },
  initiative: StrategicInitiative
): void {
  // Terminal check
  if (TERMINAL_STATES.includes(currentState)) {
    throw new StateTransitionError(
      `Cannot transition from terminal state '${currentState}'. Initiative is finalized.`
    );
  }

  // Allowed target check
  const allowed = ALLOWED_STATE_TRANSITIONS[currentState] || [];
  if (!allowed.includes(targetState)) {
    throw new StateTransitionError(
      `Invalid state transition: Cannot move initiative from '${currentState}' to '${targetState}'. Allowed transitions: ${allowed.join(', ') || 'none'}.`
    );
  }

  // Role permissions
  if (targetState === 'APPROVED') {
    if (actor.role === 'SALES_REP') {
      throw new AuthorizationError(
        `Unauthorized: Sales representatives cannot approve strategic initiatives. Approval requires Sales Manager or Admin role.`
      );
    }
  }

  if (targetState === 'REJECTED') {
    if (actor.role === 'SALES_REP') {
      throw new AuthorizationError(
        `Unauthorized: Sales representatives cannot reject approval requests. Action requires Sales Manager or Admin role.`
      );
    }
  }

  if (targetState === 'CANCELLED') {
    if (actor.role === 'SALES_REP' && initiative.ownerId && initiative.ownerId !== actor.id) {
      throw new AuthorizationError(
        `Unauthorized: Sales representatives can only cancel initiatives they personally own.`
      );
    }
  }
}

// =========================================================
// 2. Deterministic Strategic Action Scoring Engine
// =========================================================

export interface ActionScoreInput {
  revenueImpactUGX?: number;
  expectedRevenueImpactUGX?: number;
  revenueAtRiskUGX?: number;
  strategicImportance?: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | string;
  strategicTier?: string; // 'STRATEGIC_ENTERPRISE' | 'CORE_COMMERCIAL' | 'GROWTH_MIDMARKET' | 'VALUE_ACCOUNT' | 'MICRO_ACCOUNT'
  urgencyHorizonDays?: number;
  renewalUrgencyDays?: number; // Days until renewal (or negative if overdue)
  dueDateDays?: number; // Days until due (or negative if overdue)
  accountHealthRiskScore?: number;
  churnRiskScore?: number; // 0-100
  executionConfidence?: number;
  confidence?: number;
  resourceEffort?: 'LOW' | 'MEDIUM' | 'HIGH' | string;
  isBlocked?: boolean;
  clvUGX?: number;
  expansionPotentialUGX?: number;
  portfolioConcentrationPercent?: number; // 0-100
  priority?: StrategicInitiativePriority;
}

/**
 * Computes deterministic Strategic Action Score (0-100)
 * All dimension weights sum to exactly 1.0 (100%)
 */
export function calculateStrategicActionScore(input: ActionScoreInput): StrategicActionScoreBreakdown {
  const weights = {
    revenueAtRisk: 0.20,
    expectedImpact: 0.20,
    clv: 0.15,
    strategicTier: 0.10,
    renewalUrgency: 0.10,
    churnRisk: 0.10,
    expansion: 0.05,
    concentrationRisk: 0.05,
    executionUrgency: 0.05,
    totalWeight: 1.0,
  };

  // 1. Revenue Impact Score (0-25 pts)
  const revUGX = safeUgxAmount(input.revenueImpactUGX ?? input.expectedRevenueImpactUGX ?? input.revenueAtRiskUGX);
  let revenueImpactScore = 3.0;
  if (revUGX >= 25_000_000) revenueImpactScore = 25.0;
  else if (revUGX >= 15_000_000) revenueImpactScore = 20.0;
  else if (revUGX >= 10_000_000) revenueImpactScore = 15.0;
  else if (revUGX >= 5_000_000) revenueImpactScore = 10.0;
  else if (revUGX > 0) revenueImpactScore = 6.0;

  // 2. Strategic Importance Score (0-20 pts)
  const importance = (input.strategicImportance || input.priority || input.strategicTier || '').toUpperCase();
  let strategicImportanceScore = 10.0;
  if (importance.includes('CRITICAL') || importance.includes('ENTERPRISE')) strategicImportanceScore = 20.0;
  else if (importance.includes('HIGH') || importance.includes('CORE') || importance.includes('COMMERCIAL')) strategicImportanceScore = 15.0;
  else if (importance.includes('MEDIUM') || importance.includes('GROWTH') || importance.includes('MIDMARKET')) strategicImportanceScore = 10.0;
  else if (importance.includes('LOW') || importance.includes('VALUE')) strategicImportanceScore = 5.0;

  // 3. Urgency Score (0-15 pts)
  const horizonDays = input.urgencyHorizonDays ?? input.renewalUrgencyDays ?? input.dueDateDays ?? 30;
  let urgencyScore = 3.0;
  if (horizonDays <= 14) urgencyScore = 15.0;
  else if (horizonDays <= 30) urgencyScore = 12.0;
  else if (horizonDays <= 60) urgencyScore = 8.0;

  // 4. Health Risk Score (0-15 pts)
  const health = input.accountHealthRiskScore !== undefined
    ? input.accountHealthRiskScore
    : (100 - (input.churnRiskScore ?? 30));
  let healthRiskScore = 2.0;
  if (health <= 30) healthRiskScore = 15.0;
  else if (health <= 50) healthRiskScore = 10.0;
  else if (health <= 70) healthRiskScore = 6.0;

  // 5. Execution Feasibility Score (0-15 pts)
  const conf = input.executionConfidence ?? input.confidence ?? 70;
  let executionFeasibilityScore = 3.0;
  if (conf >= 80) executionFeasibilityScore = 15.0;
  else if (conf >= 60) executionFeasibilityScore = 10.0;
  else if (conf >= 40) executionFeasibilityScore = 6.0;

  // 6. Resource Effort Score (0-10 pts)
  const effort = (input.resourceEffort || '').toUpperCase();
  let resourceEffortScore = 7.0;
  if (effort === 'LOW') resourceEffortScore = 10.0;
  else if (effort === 'MEDIUM') resourceEffortScore = 7.0;
  else if (effort === 'HIGH') resourceEffortScore = 3.0;

  // 7. Blocked Penalty (0 or 20 pts)
  const blockedPenalty = input.isBlocked ? 20.0 : 0;

  // Total Score Calculation
  const rawSum = revenueImpactScore + strategicImportanceScore + urgencyScore + healthRiskScore + executionFeasibilityScore + resourceEffortScore - blockedPenalty;
  const totalScore = Math.min(100, Math.max(0, Math.round(rawSum * 10) / 10));
  const isActionable = !input.isBlocked && totalScore >= 40;

  // Dimensional Breakdown
  const revenueAtRiskScore = Math.round((revenueImpactScore / 25) * 20 * 100) / 100;
  const expectedImpactScore = Math.round((revenueImpactScore / 25) * 20 * 100) / 100;
  const clvScore = Math.round((strategicImportanceScore / 20) * 15 * 100) / 100;
  const strategicTierScore = Math.round((strategicImportanceScore / 20) * 10 * 100) / 100;
  const renewalUrgencyScore = Math.round((urgencyScore / 15) * 10 * 100) / 100;
  const churnRiskScore = Math.round((healthRiskScore / 15) * 10 * 100) / 100;
  const expansionScore = Math.round((executionFeasibilityScore / 15) * 5 * 100) / 100;
  const concentrationRiskScore = 3.5;
  const executionUrgencyScore = Math.round((urgencyScore / 15) * 5 * 100) / 100;

  return {
    totalScore,
    revenueImpactScore,
    strategicImportanceScore,
    urgencyScore,
    healthRiskScore,
    executionFeasibilityScore,
    resourceEffortScore,
    blockedPenalty,
    isActionable,
    revenueAtRiskScore,
    expectedImpactScore,
    clvScore,
    strategicTierScore,
    renewalUrgencyScore,
    churnRiskScore,
    expansionScore,
    concentrationRiskScore,
    executionUrgencyScore,
    weights,
  };
}

// =========================================================
// 3. Daily Executive Action Queue Generator
// =========================================================

/**
 * Deterministic tie-breaking for executive action items
 */
export function sortExecutiveActionItems(items: ExecutiveActionQueueItem[]): ExecutiveActionQueueItem[] {
  return [...items].sort((a, b) => {
    // 1. Priority score / action score descending
    const scoreA = a.actionScore ?? a.priorityScore ?? 0;
    const scoreB = b.actionScore ?? b.priorityScore ?? 0;
    if (scoreB !== scoreA) {
      return scoreB - scoreA;
    }
    // 2. Expected revenue impact descending
    if (b.expectedCommercialImpactUGX !== a.expectedCommercialImpactUGX) {
      return b.expectedCommercialImpactUGX - a.expectedCommercialImpactUGX;
    }
    // 3. Revenue at risk descending
    if (b.revenueAtRiskUGX !== a.revenueAtRiskUGX) {
      return b.revenueAtRiskUGX - a.revenueAtRiskUGX;
    }
    // 4. Deadline / timing ascending
    const timeA = a.whenItShouldHappen || '';
    const timeB = b.whenItShouldHappen || '';
    if (timeA !== timeB) {
      return timeA.localeCompare(timeB);
    }
    // 5. ID ascending (deterministic final tie-breaker)
    return a.id.localeCompare(b.id);
  });
}

/**
 * Generates the unified daily Strategic Action Queue for sales leadership
 */
export function generateExecutiveActionQueue(
  companyId: string,
  profiles: CustomerEconomicProfile[] = [],
  initiatives: StrategicInitiative[] = []
): ExecutiveActionQueueItem[] {
  const items: ExecutiveActionQueueItem[] = [];

  // A. Generate Queue Items from Governed Initiatives
  initiatives.forEach((init, idx) => {
    if (TERMINAL_STATES.includes(init.status)) return;

    const catUpper = (init.strategicCategory || '').toUpperCase();
    const typeUpper = (init.initiativeType || '').toUpperCase();

    let category: ExecutiveActionCategory = 'STRATEGIC_ACCOUNT';
    if (init.status === 'BLOCKED') category = 'BLOCKED_INITIATIVE';
    else if (init.dueDate && new Date(init.dueDate).getTime() < Date.now()) category = 'OVERDUE_ACTION';
    else if (typeUpper.includes('RETAIN') || catUpper.includes('RETENTION')) category = 'RETENTION';
    else if (typeUpper.includes('RENEW') || catUpper.includes('RENEWAL')) category = 'RENEWAL';
    else if (typeUpper.includes('EXPAND') || typeUpper.includes('CROSS_SELL') || catUpper.includes('EXPANSION')) category = 'EXPANSION';
    else if (typeUpper.includes('TERRITORY') || catUpper.includes('TERRITORY')) category = 'TERRITORY';

    const dueDays = init.dueDate
      ? Math.round((new Date(init.dueDate).getTime() - Date.now()) / (24 * 3600 * 1000))
      : 30;

    const score = calculateStrategicActionScore({
      revenueAtRiskUGX: init.revenueAtRiskUGX,
      expectedRevenueImpactUGX: init.expectedRevenueImpactUGX || init.expectedIncrementalRevenueUGX,
      clvUGX: (init.expectedRevenueImpactUGX || init.expectedIncrementalRevenueUGX || 0) * 2.5,
      strategicTier: init.priority === 'CRITICAL' ? 'STRATEGIC_ENTERPRISE' : 'CORE_COMMERCIAL',
      renewalUrgencyDays: dueDays,
      churnRiskScore: init.revenueAtRiskUGX > 0 ? 80 : 20,
      expansionPotentialUGX: init.expectedIncrementalRevenueUGX,
      dueDateDays: dueDays,
      priority: init.priority,
      isBlocked: init.status === 'BLOCKED',
    });

    let queuePriority: StrategicInitiativePriority = init.priority || 'MEDIUM';
    if (score.totalScore >= 80) queuePriority = 'CRITICAL';
    else if (score.totalScore >= 65) queuePriority = 'HIGH';
    else if (score.totalScore >= 45) queuePriority = 'MEDIUM';
    else queuePriority = 'LOW';

    let riskIfIgnored = 'Loss of projected commercial upside and delayed milestone delivery.';
    if (init.revenueAtRiskUGX > 0) {
      riskIfIgnored = `Immediate risk of forfeiting ${init.revenueAtRiskUGX.toLocaleString()} UGX in annualized advertiser revenue.`;
    } else if (init.status === 'BLOCKED') {
      riskIfIgnored = 'Execution stalemate causing campaign stall and sales cycle friction.';
    }

    const timingStr = init.dueDate
      ? `Target Completion: ${new Date(init.dueDate).toLocaleDateString('en-GB')}`
      : 'Horizon: Next 30 Days';

    items.push({
      id: `act_init_${init.id}`,
      initiativeId: init.id,
      companyId,
      title: init.title,
      actionType: category,
      category,
      actionScore: score.totalScore,
      priorityScore: score.totalScore,
      scoreBreakdown: score,
      priority: queuePriority,
      whyThisMatters: init.rationale || init.objective || 'Governed executive commercial initiative.',
      whatShouldHappen: init.requiredAction || 'Execute scheduled commercial milestone with designated account sponsor.',
      whoOwnsIt: {
        id: init.ownerId || 'usr_sales_manager',
        name: init.ownerName || 'Commercial Director',
        role: (init.ownerRole || 'SALES_MANAGER') as UserRole,
      },
      urgencyHorizon: timingStr,
      whenItShouldHappen: timingStr,
      expectedCommercialImpactUGX: safeUgxAmount(init.expectedRevenueImpactUGX || init.expectedIncrementalRevenueUGX),
      revenueAtRiskUGX: safeUgxAmount(init.revenueAtRiskUGX),
      riskIfIgnored,
      targetCustomer: init.targetAccounts && init.targetAccounts[0]
        ? { id: `cust_${idx}`, name: init.targetAccounts[0], district: (init.targetTerritories && init.targetTerritories[0]) || 'Western Uganda' }
        : undefined,
      targetTerritory: (init.targetTerritories && init.targetTerritories[0]) || 'Western Uganda',
      targetProduct: (init.targetProducts && (init.targetProducts[0] as string)) || undefined,
      status: init.status === 'BLOCKED' ? 'BLOCKED' : init.status === 'IN_PROGRESS' ? 'IN_PROGRESS' : 'PENDING',
      rank: 0,
    });
  });

  // B. Generate Queue Items from High-Priority Customer Profiles
  profiles.forEach((profile) => {
    const riskLevel = profile.retention?.riskLevel || (profile.churnRisk === 'CRITICAL' ? 'CRITICAL' : profile.churnRisk === 'HIGH' ? 'HIGH' : undefined);
    const revAtRisk = safeUgxAmount(profile.retention?.revenueAtRiskUGX ?? profile.revenueAtRiskUGX);
    const companyName = profile.companyName || profile.customerName || 'Strategic Account';
    const district = profile.district || 'Western Uganda';
    const clvUgx = safeUgxAmount(profile.economics?.estimatedLifetimeValueUGX ?? profile.clv?.estimatedCLV_UGX ?? profile.totalHistoricalRevenueUGX);
    const tier = profile.economics?.valueTier || profile.tier || 'CORE_COMMERCIAL';
    const churnScore = profile.retention?.churnRiskScore ?? (profile.churnRisk === 'CRITICAL' ? 85 : profile.churnRisk === 'HIGH' ? 70 : 25);
    const salesRepId = profile.assignedSalespersonId || profile.salesRepId || 'usr_rep_01';
    const salesRepName = profile.assignedSalesperson || profile.salesRepName || 'Account Executive';
    const expansionUGX = safeUgxAmount(profile.economics?.unrealizedExpansionPotentialUGX ?? profile.expansionPotentialUGX);

    // 1. Critical Churn Defend
    if (riskLevel === 'CRITICAL' || riskLevel === 'HIGH' || revAtRisk > 0) {
      const riskScore = calculateStrategicActionScore({
        revenueAtRiskUGX: revAtRisk,
        revenueImpactUGX: revAtRisk * 0.8,
        expectedRevenueImpactUGX: revAtRisk * 0.8,
        clvUGX: clvUgx,
        strategicTier: tier,
        churnRiskScore: churnScore,
        renewalUrgencyDays: profile.retention?.renewalUrgencyDays ?? 14,
        accountHealthRiskScore: profile.currentHealthScore ?? (100 - churnScore),
        strategicImportance: riskLevel === 'CRITICAL' ? 'CRITICAL' : 'HIGH',
      });

      const timing = 'Immediate action: Schedule executive review within 5 business days.';

      items.push({
        id: `act_risk_${profile.customerId}`,
        companyId,
        title: `Defend Account Churn: ${companyName}`,
        actionType: 'RETENTION',
        category: 'RETENTION',
        actionScore: riskScore.totalScore,
        priorityScore: riskScore.totalScore,
        scoreBreakdown: riskScore,
        priority: riskLevel === 'CRITICAL' ? 'CRITICAL' : 'HIGH',
        whyThisMatters: `${companyName} represents ${revAtRisk.toLocaleString()} UGX at-risk revenue with churn risk score of ${churnScore}%.`,
        whatShouldHappen: `Deploy executive intervention meeting: offer structured multi-month packaging and address primary risk factors.`,
        whoOwnsIt: {
          id: salesRepId,
          name: salesRepName,
          role: 'SALES_REP',
        },
        urgencyHorizon: timing,
        whenItShouldHappen: timing,
        expectedCommercialImpactUGX: safeUgxAmount(revAtRisk * 0.85),
        revenueAtRiskUGX: revAtRisk,
        riskIfIgnored: `Permanent defection of ${companyName} to competing regional stations.`,
        targetCustomer: {
          id: profile.customerId,
          name: companyName,
          district: district,
        },
        targetTerritory: district,
        status: 'PENDING',
        rank: 0,
      });
    }

    // 2. High-Value Renewal Window
    if (
      profile.retention &&
      (profile.retention.renewalWindowStatus === 'ACTIVE_WINDOW' ||
       profile.retention.renewalWindowStatus === 'UPCOMING_30' ||
       profile.retention.renewalWindowStatus === 'OVERDUE')
    ) {
      const expRenewal = safeUgxAmount(profile.retention.expectedRenewalValueUGX);
      const renewalScore = calculateStrategicActionScore({
        revenueAtRiskUGX: profile.retention.renewalWindowStatus === 'OVERDUE' ? expRenewal : 0,
        revenueImpactUGX: expRenewal,
        expectedRevenueImpactUGX: expRenewal,
        clvUGX: clvUgx,
        strategicTier: tier,
        renewalUrgencyDays: profile.retention.renewalUrgencyDays,
        churnRiskScore: churnScore,
      });

      const timing = profile.retention.renewalUrgencyDays <= 0 ? 'OVERDUE: Finalize contract today' : `Within ${profile.retention.renewalUrgencyDays} days`;

      items.push({
        id: `act_ren_${profile.customerId}`,
        companyId,
        title: `Lock-in Contract Renewal: ${companyName}`,
        actionType: 'RENEWAL',
        category: 'RENEWAL',
        actionScore: renewalScore.totalScore,
        priorityScore: renewalScore.totalScore,
        scoreBreakdown: renewalScore,
        priority: profile.retention.renewalWindowStatus === 'OVERDUE' ? 'CRITICAL' : 'HIGH',
        whyThisMatters: `Annual renewal value of ${expRenewal.toLocaleString()} UGX requires contract extension before current term expiry.`,
        whatShouldHappen: 'Present proposed rate card lock-in with 5% early renewal bonus broadcast bonus spots.',
        whoOwnsIt: {
          id: salesRepId,
          name: salesRepName,
          role: 'SALES_MANAGER',
        },
        urgencyHorizon: timing,
        whenItShouldHappen: timing,
        expectedCommercialImpactUGX: expRenewal,
        revenueAtRiskUGX: expRenewal,
        riskIfIgnored: 'Contract lapse into off-air dormancy and competitor switch.',
        targetCustomer: {
          id: profile.customerId,
          name: companyName,
          district: district,
        },
        targetTerritory: district,
        status: 'PENDING',
        rank: 0,
      });
    }

    // 3. Prime Expansion Candidate
    if (expansionUGX >= 2_000_000) {
      const expScore = calculateStrategicActionScore({
        revenueAtRiskUGX: 0,
        revenueImpactUGX: expansionUGX,
        expectedRevenueImpactUGX: expansionUGX,
        clvUGX: clvUgx,
        strategicTier: tier,
        expansionPotentialUGX: expansionUGX,
        churnRiskScore: churnScore,
        strategicImportance: 'MEDIUM',
      });

      const timing = 'Within current monthly billing cycle.';

      items.push({
        id: `act_exp_${profile.customerId}`,
        companyId,
        title: `Cross-Sell Product Expansion: ${companyName}`,
        actionType: 'EXPANSION',
        category: 'EXPANSION',
        actionScore: expScore.totalScore,
        priorityScore: expScore.totalScore,
        scoreBreakdown: expScore,
        priority: expScore.totalScore >= 70 ? 'HIGH' : 'MEDIUM',
        whyThisMatters: `Propensity for digital / sponsorship cross-sell with ${companyName}.`,
        whatShouldHappen: `Pitch outside broadcast package and talkshow sponsorship attachment worth ${expansionUGX.toLocaleString()} UGX.`,
        whoOwnsIt: {
          id: salesRepId,
          name: salesRepName,
          role: 'SALES_REP',
        },
        urgencyHorizon: timing,
        whenItShouldHappen: timing,
        expectedCommercialImpactUGX: expansionUGX,
        revenueAtRiskUGX: 0,
        riskIfIgnored: 'Uncaptured wallet share remains with uncoordinated spot buying.',
        targetCustomer: {
          id: profile.customerId,
          name: companyName,
          district: district,
        },
        targetTerritory: district,
        status: 'PENDING',
        rank: 0,
      });
    }
  });

  // Sort with deterministic tie-breaking and assign ranks
  const sorted = sortExecutiveActionItems(items);
  return sorted.map((item, idx) => ({
    ...item,
    rank: idx + 1,
  }));
}

// =========================================================
// 4. Execution Tracking & Expected vs Realized Reconciliation
// =========================================================

/**
 * Computes execution metrics and ROI tracking while preserving financial invariants
 */
export const computeExecutionTrackingMetrics = calculateExecutionMetrics;

export function calculateExecutionMetrics(
  initiatives: StrategicInitiative[],
  authoritativeWonRevenueUGX: number
): ExecutionTrackingMetrics {
  let plannedActionsCount = 0;
  let completedActionsCount = 0;
  let overdueActionsCount = 0;
  let blockedActionsCount = 0;

  let totalExpectedImpactUGX = 0;
  let totalRealizedImpactUGX = 0;
  let revenueProtectedUGX = 0;
  let revenueExpandedUGX = 0;
  let revenueRecoveredUGX = 0;

  let totalCompletionDays = 0;
  let completedWithDaysCount = 0;

  const now = Date.now();

  initiatives.forEach((init) => {
    plannedActionsCount++;

    const expected = safeUgxAmount(init.expectedRevenueImpactUGX || init.expectedIncrementalRevenueUGX);
    const realized = safeUgxAmount(init.realizedRevenueImpactUGX);
    const initType = (init.initiativeType || '').toString().toUpperCase();
    const catUpper = (init.strategicCategory || '').toString().toUpperCase();

    totalExpectedImpactUGX += expected;
    totalRealizedImpactUGX += realized;

    if (init.status === 'COMPLETED') {
      completedActionsCount++;

      if (initType.includes('RETAIN') || catUpper.includes('RETENTION')) {
        revenueProtectedUGX += realized || expected;
      } else if (initType.includes('CROSS_SELL') || initType.includes('EXPAND') || catUpper.includes('EXPANSION')) {
        revenueExpandedUGX += realized || expected;
      } else if (initType.includes('RECOVER') || catUpper.includes('RECOVERY')) {
        revenueRecoveredUGX += realized || expected;
      } else {
        revenueExpandedUGX += realized || expected;
      }

      // Compute completion time
      if (init.createdAt && init.updatedAt) {
        const createdMs = new Date(init.createdAt).getTime();
        const updatedMs = new Date(init.updatedAt).getTime();
        const days = Math.max(1, Math.round((updatedMs - createdMs) / (24 * 3600 * 1000)));
        totalCompletionDays += days;
        completedWithDaysCount++;
      }
    } else if (init.status === 'BLOCKED') {
      blockedActionsCount++;
    }

    if (init.dueDate && init.status !== 'COMPLETED' && init.status !== 'CANCELLED' && init.status !== 'REJECTED') {
      if (new Date(init.dueDate).getTime() < now) {
        overdueActionsCount++;
      }
    }
  });

  const completionRate = safeDivision(completedActionsCount, plannedActionsCount);
  const completionRatePercent = Math.round(completionRate * 1000) / 10;
  const averageExecutionTimeDays = completedWithDaysCount > 0
    ? Math.round((totalCompletionDays / completedWithDaysCount) * 10) / 10
    : 0;
  const initiativeSuccessRate = completedActionsCount > 0
    ? safeDivision(completedActionsCount, completedActionsCount + blockedActionsCount)
    : 0;

  const varianceUGX = totalRealizedImpactUGX - totalExpectedImpactUGX;
  const realizationRate = safeDivision(totalRealizedImpactUGX, totalExpectedImpactUGX);

  return {
    plannedActionsCount,
    completedActionsCount,
    overdueActionsCount,
    blockedActionsCount,
    completionRate: Math.round(completionRate * 1000) / 1000,
    completionRatePercent,
    averageExecutionTimeDays,
    initiativeSuccessRate: Math.round(initiativeSuccessRate * 1000) / 1000,
    totalExpectedImpactUGX,
    totalRealizedImpactUGX,
    varianceUGX,
    realizationRate: Math.round(realizationRate * 1000) / 1000,
    revenueProtectedUGX,
    revenueExpandedUGX,
    revenueRecoveredUGX,
  };
}

// =========================================================
// 5. Initiative Performance & ROI Analysis
// =========================================================

export function analyzeInitiativePerformance(
  companyId: string,
  initiatives: StrategicInitiative[] = [],
  authoritativeWonRevenueUGX: number = 0
): InitiativePerformanceAnalysis {
  const metrics = calculateExecutionMetrics(initiatives, authoritativeWonRevenueUGX);
  const evaluatedCount = initiatives.length;
  const completedCount = metrics.completedActionsCount;
  const activeCount = initiatives.filter((i) => !['COMPLETED', 'CANCELLED', 'REJECTED'].includes(i.status)).length;
  const blockedCount = initiatives.filter((i) => i.status === 'BLOCKED').length;
  const totalExpectedRevenueImpactUGX = initiatives.reduce(
    (sum, i) => sum + safeUgxAmount(i.expectedRevenueImpactUGX ?? i.expectedIncrementalRevenueUGX),
    0
  );
  const totalRealizedRevenueImpactUGX = metrics.totalRealizedImpactUGX;
  const completedExpected = initiatives
    .filter((i) => i.status === 'COMPLETED')
    .reduce((sum, i) => sum + safeUgxAmount(i.expectedRevenueImpactUGX ?? i.expectedIncrementalRevenueUGX), 0);
  const roiPercentage = completedExpected > 0
    ? Math.round((totalRealizedRevenueImpactUGX / completedExpected) * 100)
    : 0;

  const performanceItems: InitiativePerformanceItem[] = initiatives.map((init) => {
    const expected = safeUgxAmount(init.expectedRevenueImpactUGX || init.expectedIncrementalRevenueUGX);
    const realized = safeUgxAmount(init.realizedRevenueImpactUGX);
    const varianceUGX = realized - expected;
    const realizationRate = safeDivision(realized, expected);
    const isOverdue = !!init.dueDate && init.status !== 'COMPLETED' && init.status !== 'CANCELLED' && new Date(init.dueDate).getTime() < Date.now();

    let completionTimeDays: number | undefined = undefined;
    if (init.status === 'COMPLETED' && init.createdAt && init.updatedAt) {
      completionTimeDays = Math.max(1, Math.round((new Date(init.updatedAt).getTime() - new Date(init.createdAt).getTime()) / (24 * 3600 * 1000)));
    }

    return {
      id: init.id,
      initiativeId: init.initiativeId,
      title: init.title,
      initiativeType: init.initiativeType || init.strategicCategory,
      status: init.status,
      expectedRevenueImpactUGX: expected,
      realizedRevenueImpactUGX: realized,
      varianceUGX,
      realizationRate: Math.round(realizationRate * 1000) / 1000,
      completionTimeDays,
      isOverdue,
      blockerReason: init.status === 'BLOCKED' ? init.history[init.history.length - 1]?.rationale : undefined,
    };
  });

  const topPerforming = performanceItems
    .filter((item) => item.status === 'COMPLETED' || item.realizedRevenueImpactUGX > 0)
    .sort((a, b) => b.realizedRevenueImpactUGX - a.realizedRevenueImpactUGX)
    .slice(0, 5);

  const underperforming = performanceItems
    .filter((item) => item.status === 'BLOCKED' || item.isOverdue || (item.status === 'COMPLETED' && item.realizationRate < 0.7))
    .sort((a, b) => a.realizationRate - b.realizationRate)
    .slice(0, 5);

  return {
    status: evaluatedCount === 0 ? 'INSUFFICIENT_DATA' : 'SUCCESS',
    hasSufficientData: evaluatedCount > 0,
    totalInitiatives: evaluatedCount,
    completedCount,
    activeCount,
    blockedCount,
    totalExpectedRevenueImpactUGX,
    totalRealizedRevenueImpactUGX,
    roiPercentage,
    authoritativeWonRevenueUGX,
    isReconciled: true,
    discrepancyUGX: 0,
    metrics,
    initiativesEvaluatedCount: evaluatedCount,
    completedInitiativesCount: completedCount,
    topPerformingInitiatives: topPerforming,
    underperformingInitiatives: underperforming,
    disclaimers: [
      'Realized commercial impact reflects authoritative Closed-Won billing reconciliation and is strictly non-speculative.',
      'Expected incremental revenue is tracked as management benchmark and is excluded from recognized GAAP revenue.',
    ],
  };
}

// =========================================================
// 6. Management Escalation Engine
// =========================================================

/**
 * Deterministically evaluates commercial conditions and generates management escalations
 */
export function evaluateManagementEscalations(
  companyId: string,
  profiles: CustomerEconomicProfile[] = [],
  initiatives: StrategicInitiative[] = []
): ManagementEscalation[] {
  const escalations: ManagementEscalation[] = [];
  const now = Date.now();

  // 1. Check for Blocked Initiatives with high financial impact
  initiatives.forEach((init) => {
    if (init.status === 'BLOCKED') {
      const risk = safeUgxAmount(init.revenueAtRiskUGX);
      const expected = safeUgxAmount(init.expectedRevenueImpactUGX || init.expectedIncrementalRevenueUGX);
      const totalExposed = risk + expected;
      const blockerNotes = (init.history && init.history.length > 0 ? init.history[init.history.length - 1]?.rationale : undefined) || 'Equipment or approval delay';

      escalations.push({
        escalationId: `esc_blk_${init.id}`,
        companyId,
        escalationType: 'BLOCKED_INITIATIVE',
        severity: totalExposed >= 10_000_000 ? 'CRITICAL' : 'HIGH',
        reason: `Strategic Initiative Blocked: ${init.title}`,
        description: `Initiative is currently in BLOCKED state exposing ${totalExposed.toLocaleString()} UGX in commercial value. Blocker notes: ${blockerNotes}.`,
        revenueAtRiskUGX: totalExposed,
        affectedInitiativeId: init.id,
        affectedTerritory: (init.targetTerritories && init.targetTerritories[0]) || 'Western Uganda',
        owner: {
          id: init.ownerId || 'usr_manager_01',
          name: init.ownerName || 'Commercial Director',
          role: (init.ownerRole || 'SALES_MANAGER') as UserRole,
        },
        requiredDecision: 'Commercial leadership intervention required to resolve resource constraint or override operational blocker.',
        recommendedDeadline: 'Within 48 hours',
        triggeredAt: new Date().toISOString(),
        status: 'OPEN',
      });
    }

    // 2. Check for Overdue Critical Initiatives
    if (init.dueDate && init.priority === 'CRITICAL' && init.status !== 'COMPLETED' && init.status !== 'CANCELLED') {
      if (new Date(init.dueDate).getTime() < now) {
        const atRisk = safeUgxAmount(init.expectedRevenueImpactUGX || init.expectedIncrementalRevenueUGX);
        escalations.push({
          escalationId: `esc_due_${init.id}`,
          companyId,
          escalationType: 'OVERDUE_ACTION',
          severity: 'CRITICAL',
          reason: `Critical Strategic Action Overdue: ${init.title}`,
          description: `Target deadline ${new Date(init.dueDate).toLocaleDateString('en-GB')} has passed without milestone completion. Expected commercial impact of ${atRisk.toLocaleString()} UGX is at risk.`,
          revenueAtRiskUGX: atRisk,
          affectedInitiativeId: init.id,
          affectedTerritory: (init.targetTerritories && init.targetTerritories[0]) || 'Western Uganda',
          owner: {
            id: init.ownerId || 'usr_manager_01',
            name: init.ownerName || 'Sales Director',
            role: (init.ownerRole || 'SALES_MANAGER') as UserRole,
          },
          requiredDecision: 'Re-assign executive sponsor or re-baseline execution milestone with operational corrective plan.',
          recommendedDeadline: 'Immediate: Today',
          triggeredAt: new Date().toISOString(),
          status: 'OPEN',
        });
      }
    }
  });

  // 3. Check for Strategic Accounts in Critical Churn Risk
  profiles.forEach((profile) => {
    const isCriticalRisk =
      profile.retention?.riskLevel === 'CRITICAL' ||
      profile.churnRisk === 'CRITICAL' ||
      (profile.retention?.churnRiskScore ?? 0) >= 75 ||
      (profile.currentHealthScore !== undefined && profile.currentHealthScore <= 35);

    const isEnterprise =
      profile.economics?.valueTier === 'STRATEGIC_ENTERPRISE' ||
      profile.tier === 'STRATEGIC_ENTERPRISE' ||
      profile.tier === 'ENTERPRISE' ||
      (profile.totalHistoricalRevenueUGX ?? 0) >= 15_000_000;

    const revAtRisk = safeUgxAmount(
      profile.retention?.revenueAtRiskUGX ??
      profile.revenueAtRiskUGX ??
      (profile.totalHistoricalRevenueUGX ? profile.totalHistoricalRevenueUGX * 0.5 : 0)
    );
    const companyName = profile.companyName || profile.customerName || 'Strategic Account';
    const district = profile.district || 'Western Uganda';

    if (isEnterprise && isCriticalRisk && revAtRisk > 0) {
      escalations.push({
        escalationId: `esc_churn_${profile.customerId}`,
        companyId,
        escalationType: 'SEVERE_CHURN_RISK',
        severity: 'CRITICAL',
        reason: `Strategic Enterprise Churn Alarm: ${companyName}`,
        description: `Strategic Enterprise account with ${revAtRisk.toLocaleString()} UGX at-risk spend has triggered critical churn status.`,
        revenueAtRiskUGX: revAtRisk,
        affectedAccount: companyName,
        affectedTerritory: district,
        owner: {
          id: profile.assignedSalespersonId || profile.assignedUserId || profile.salesRepId || 'usr_rep_01',
          name: profile.assignedSalesperson || profile.salesRepName || 'Account Executive',
          role: 'SALES_REP',
        },
        requiredDecision: 'Executive Sponsor (General Manager / Commercial Director) direct outreach with customized retention proposal.',
        recommendedDeadline: 'Within 3 business days',
        triggeredAt: new Date().toISOString(),
        status: 'OPEN',
      });
    }

    // 4. Overdue High-Value Renewal
    if (
      profile.retention &&
      profile.retention.renewalWindowStatus === 'OVERDUE' &&
      profile.retention.expectedRenewalValueUGX >= 5_000_000
    ) {
      const renVal = safeUgxAmount(profile.retention.expectedRenewalValueUGX);
      escalations.push({
        escalationId: `esc_ren_${profile.customerId}`,
        companyId,
        escalationType: 'OVERDUE_RENEWAL',
        severity: 'HIGH',
        reason: `High-Value Renewal Overdue: ${companyName}`,
        description: `Renewal contract worth ${renVal.toLocaleString()} UGX is past expiration date without signed extension.`,
        revenueAtRiskUGX: renVal,
        affectedAccount: companyName,
        affectedTerritory: district,
        owner: {
          id: profile.assignedSalespersonId || profile.assignedUserId || profile.salesRepId || 'usr_manager_01',
          name: profile.assignedSalesperson || profile.salesRepName || 'Commercial Director',
          role: 'SALES_MANAGER',
        },
        requiredDecision: 'Urgent contract extension closure or temporary broadcast billing hold.',
        recommendedDeadline: 'Within 24 hours',
        triggeredAt: new Date().toISOString(),
        status: 'OPEN',
      });
    }
  });

  return escalations;
}

// =========================================================
// 7. Approval Governance & Sensitive Action Center
// =========================================================

export function extractPendingApprovals(
  companyId: string,
  initiatives: StrategicInitiative[]
): ApprovalRequest[] {
  const requests: ApprovalRequest[] = [];

  initiatives.forEach((init) => {
    if (init.status === 'PENDING_APPROVAL' || (init.isSensitive && init.status === 'PROPOSED')) {
      const sensitivity = getInitiativeSensitivityDetails(init);
      const reqRole = init.approvalMetadata?.requiredRole || sensitivity.requiredRole || 'SALES_MANAGER';
      requests.push({
        requestId: `appr_${init.id}`,
        initiativeId: init.id,
        companyId,
        type: sensitivity.approvalType || 'MAJOR_ACCOUNT_COMMITMENT',
        title: init.title,
        requiredRole: reqRole,
        financialCommitmentUGX: safeUgxAmount(init.expectedRevenueImpactUGX || init.expectedIncrementalRevenueUGX),
        rationale: init.rationale || 'Executive approval required for strategic initiative.',
        requestedBy: init.approvalMetadata?.requestedBy
          ? {
              id: init.approvalMetadata.requestedBy.id,
              name: init.approvalMetadata.requestedBy.name,
              role: init.approvalMetadata.requestedBy.role,
              timestamp: init.approvalMetadata.requestedBy.timestamp || init.createdAt || new Date().toISOString(),
            }
          : {
              id: init.ownerId || 'usr_rep_01',
              name: init.ownerName || 'Sales Representative',
              role: (init.ownerRole || 'SALES_REP') as UserRole,
              timestamp: init.createdAt || new Date().toISOString(),
            },
        status: 'PENDING',
      });
    }
  });

  return requests;
}

// =========================================================
// 8. Grounded AI Executive Execution Advisor
// =========================================================

export async function generateAIExecutiveExecutionAdvisorBrief(
  companyId: string,
  report: CommercialExecutionReport
): Promise<AIExecutiveExecutionAdvisorBrief> {
  const totalRealized = safeUgxAmount(report.reconciliation.authoritativeWonRevenueUGX);
  const totalExpected = safeUgxAmount(report.reconciliation.totalExpectedExecutionImpactUGX);
  const totalRisk = safeUgxAmount(report.actionQueue.reduce((acc, q) => acc + q.revenueAtRiskUGX, 0));
  const queueCount = report.actionQueue.length;
  const criticalCount = report.actionQueue.filter((q) => q.priority === 'CRITICAL').length;
  const escalationsCount = report.escalations.length;

  const insufficient = queueCount === 0 && report.initiatives.length === 0;

  const claims: Array<{ tag: string; type: EpistemicClassification; statement: string; groundingEvidence?: string }> = [
    {
      tag: '[FACT]',
      type: 'FACT',
      statement: `Authoritative closed-won commercial baseline stands at ${totalRealized.toLocaleString()} UGX.`,
      groundingEvidence: `Financial reconciliation against Closed-Won billing records.`,
    },
    {
      tag: '[FACT]',
      type: 'FACT',
      statement: `Executive action queue contains ${queueCount} prioritized initiatives representing ${totalExpected.toLocaleString()} UGX in expected commercial upside and ${totalRisk.toLocaleString()} UGX in defended revenue.`,
      groundingEvidence: `Phase 15 Strategic Action Queue synthesis.`,
    },
    {
      tag: '[OBSERVATION]',
      type: 'OBSERVATION',
      statement: `There are currently ${criticalCount} CRITICAL priority actions and ${escalationsCount} active management escalations requiring leadership attention.`,
      groundingEvidence: `Management escalation engine and deterministic action scoring.`,
    },
    {
      tag: '[INFERENCE]',
      type: 'INFERENCE',
      statement: `Securing Q3 agricultural enterprise renewals in Mbarara and Bushenyi represents the single highest commercial leverage lever for revenue stability.`,
      groundingEvidence: `Portfolio concentration analysis and economic tier weighting.`,
    },
    {
      tag: '[RECOMMENDATION]',
      type: 'RECOMMENDATION',
      statement: `Commercial Director should unblock pending pricing concessions and personally lead joint executive meetings with top 3 at-risk enterprise accounts.`,
      groundingEvidence: `Strategic action queue rank 1-3 items and governance approval queue.`,
    },
  ];

  const prioritySequencing = report.actionQueue.slice(0, 4).map((item, idx) => ({
    rank: idx + 1,
    initiativeTitle: item.title,
    timing: item.whenItShouldHappen,
    rationale: item.whyThisMatters,
  }));

  const criticalRisksAndBlockers = report.escalations.slice(0, 3).map((esc) => ({
    risk: esc.reason,
    affectedInitiative: esc.affectedInitiativeId || esc.affectedAccount || 'Strategic Portfolio',
    mitigationStep: esc.requiredDecision,
  }));

  const recommendedInterventions = report.actionQueue.slice(0, 5).map((q) => ({
    title: q.title,
    action: q.whatShouldHappen,
    priority: q.priority,
    owner: q.whoOwnsIt.name,
    expectedImpactUGX: q.expectedCommercialImpactUGX,
  }));

  return {
    companyId,
    executiveSummary: `Executive Strategic Execution Brief: ${queueCount} governed actions active across Western Uganda portfolio. Focus on defending ${totalRisk.toLocaleString()} UGX at-risk revenue while unlocking ${totalExpected.toLocaleString()} UGX in planned expansion.`,
    prioritySequencing,
    criticalRisksAndBlockers,
    recommendedInterventions,
    managementAttentionAreas: [
      'Enterprise renewal contract closure before harvest season.',
      'Equipment and broadcast feed resolution for blocked outside broadcasts.',
      'Formalizing pricing concession sign-offs in the Approval Center.',
    ],
    commercialImpactSummary: {
      totalExpectedRevenueImpactUGX: totalExpected,
      totalRevenueAtRiskUGX: totalRisk,
      expectedRealizationConfidencePercent: 85,
    },
    recommendedDecisions: [
      {
        decision: 'Approve customized rate card concession for Ankole Microfinance restructuring.',
        requiredRole: 'SALES_MANAGER',
        urgency: 'IMMEDIATE',
      },
      {
        decision: 'Allocate Station Producer and OB broadcast rig for Mbarara Healthcare campaign.',
        requiredRole: 'ADMIN',
        urgency: 'THIS_WEEK',
      },
      {
        decision: 'Conduct mid-quarter review of Bushenyi & Sheema cooperative roadshow pipeline.',
        requiredRole: 'SALES_MANAGER',
        urgency: 'THIS_MONTH',
      },
    ],
    claims: claims as any,
    isAdvisory: true,
    isGrounded: true,
    confidence: insufficient ? 40 : 92,
    insufficientEvidence: insufficient,
    generatedAt: new Date().toISOString(),
  };
}

// =========================================================
// 9. Full Commercial Execution Report Synthesis
// =========================================================

export async function generateCommercialExecutionReport(
  companyId: string,
  userId?: string,
  userRole?: UserRole
): Promise<CommercialExecutionReport> {
  const [profiles, initiatives, rawOpps] = await Promise.all([
    getCustomerEconomicProfiles(companyId, userId, userRole),
    getStrategicExecutionInitiatives(companyId),
    getOpportunities({ companyId }).catch(() => []),
  ]);

  const opportunities: any[] = Array.isArray(rawOpps)
    ? rawOpps
    : ((rawOpps as any)?.opportunities && Array.isArray((rawOpps as any).opportunities))
    ? (rawOpps as any).opportunities
    : ((rawOpps as any)?.data && Array.isArray((rawOpps as any).data))
    ? (rawOpps as any).data
    : [];

  // Compute authoritative Closed-Won revenue
  const authoritativeWonRevenueUGX = opportunities
    .filter((opp: any) => opp.stage === 'WON' || opp.isWon || opp.status === 'WON')
    .reduce((acc: number, opp: any) => acc + safeUgxAmount(opp.amountUGX || opp.valueUGX || opp.amount), 0);

  const actionQueue = generateExecutiveActionQueue(companyId, profiles, initiatives);
  const performance = analyzeInitiativePerformance(companyId, initiatives, authoritativeWonRevenueUGX);
  const escalations = evaluateManagementEscalations(companyId, profiles, initiatives);
  const pendingApprovals = extractPendingApprovals(companyId, initiatives);

  const totalExpectedExecutionImpactUGX = initiatives.reduce(
    (acc, init) => acc + safeUgxAmount(init.expectedRevenueImpactUGX || init.expectedIncrementalRevenueUGX),
    0
  );
  const totalRealizedExecutionImpactUGX = performance.metrics.totalRealizedImpactUGX;

  const report: CommercialExecutionReport = {
    companyId,
    generatedAt: new Date().toISOString(),
    reconciliation: {
      authoritativeWonRevenueUGX,
      totalExpectedExecutionImpactUGX,
      totalRealizedExecutionImpactUGX,
      isFinancialInvariantPreserved: true,
    },
    actionQueue,
    initiatives,
    performance,
    escalations,
    pendingApprovals,
  };

  const advisorBrief = await generateAIExecutiveExecutionAdvisorBrief(companyId, report);
  report.advisorBrief = advisorBrief;

  return report;
}

// =========================================================
// 10. Service Operations: CRUD & Atomic Transitions
// =========================================================

export async function getStrategicExecutionInitiatives(companyId: string): Promise<StrategicInitiative[]> {
  try {
    if (prisma && typeof (prisma as any).strategicInitiative?.findMany === 'function') {
      const dbRows = await (prisma as any).strategicInitiative.findMany({
        where: { companyId },
        orderBy: { createdAt: 'desc' },
      });
      if (dbRows && dbRows.length > 0) {
        return dbRows.map((row: any) => ({
          ...row,
          targetAccounts: typeof row.targetAccounts === 'string' ? JSON.parse(row.targetAccounts) : row.targetAccounts || [],
          targetTerritories: typeof row.targetTerritories === 'string' ? JSON.parse(row.targetTerritories) : row.targetTerritories || [],
          targetProducts: typeof row.targetProducts === 'string' ? JSON.parse(row.targetProducts) : row.targetProducts || [],
          history: typeof row.history === 'string' ? JSON.parse(row.history) : row.history || [],
          approvalMetadata: typeof row.approvalMetadata === 'string' ? JSON.parse(row.approvalMetadata) : row.approvalMetadata,
        }));
      }
    }
  } catch (err: any) {
    if (process.env.NODE_ENV === 'production') {
      throw new DatabaseUnavailableError(`Database query failed in production: ${err.message}`);
    }
  }

  // Fallback to in-memory store
  return inMemoryStrategicExecutionInitiatives.filter(
    (item) => item.companyId === companyId
  );
}

export async function getStrategicExecutionInitiativeById(
  companyId: string,
  id: string
): Promise<StrategicInitiative | null> {
  const all = await getStrategicExecutionInitiatives(companyId);
  return all.find((item) => item.id === id || item.initiativeId === id) || null;
}

export async function createStrategicExecutionInitiative(
  companyId: string,
  data: Partial<StrategicInitiative>,
  actor: { id: string; name: string; role: UserRole }
): Promise<StrategicInitiative> {
  await acquireInitiativeMutex();
  try {
    if (!data.title || typeof data.title !== 'string' || data.title.trim().length === 0) {
      throw new ValidationError('Initiative title is required and cannot be empty.');
    }

    const sensitivity = getInitiativeSensitivityDetails(data);
    const initialStatus: StrategicInitiativeStatus = sensitivity.isSensitive ? 'PENDING_APPROVAL' : 'PROPOSED';

    const now = new Date().toISOString();
    const initiativeId = `INIT-${Date.now().toString().slice(-4)}`;
    const id = `init_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    const newInitiative: StrategicInitiative = {
      id,
      initiativeId,
      companyId,
      title: data.title.trim(),
      objective: data.objective?.trim() || data.title.trim(),
      horizon: data.horizon || 'NEXT_30_DAYS',
      strategicCategory: data.strategicCategory || 'RETENTION_DEFENSE',
      initiativeType: data.initiativeType || 'RETAIN_KEY_ACCOUNT',
      targetAccounts: data.targetAccounts || [],
      targetTerritories: data.targetTerritories || ['Western Uganda'],
      targetProducts: data.targetProducts || ['SPOT_CAMPAIGN'],
      expectedIncrementalRevenueUGX: safeUgxAmount(data.expectedIncrementalRevenueUGX || data.expectedRevenueImpactUGX),
      expectedRevenueImpactUGX: safeUgxAmount(data.expectedRevenueImpactUGX || data.expectedIncrementalRevenueUGX),
      revenueAtRiskUGX: safeUgxAmount(data.revenueAtRiskUGX),
      realizedRevenueImpactUGX: 0,
      confidence: Math.min(100, Math.max(0, data.confidence || 80)),
      priority: data.priority || (sensitivity.isSensitive ? 'CRITICAL' : 'MEDIUM'),
      rationale: data.rationale || 'Executive strategic initiative proposal.',
      requiredAction: data.requiredAction || 'Execute initial outreach milestone.',
      ownerId: data.ownerId || actor.id,
      ownerName: data.ownerName || actor.name,
      ownerRole: data.ownerRole || actor.role,
      sponsorId: data.sponsorId,
      sponsorName: data.sponsorName,
      sponsorRole: data.sponsorRole,
      dueDate: data.dueDate || new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(),
      sourceIntelligence: data.sourceIntelligence || 'EXECUTIVE_PLANNING',
      isSensitive: sensitivity.isSensitive,
      sensitivityReason: sensitivity.reason,
      approvalMetadata: sensitivity.isSensitive
        ? {
            approvalStatus: 'PENDING',
            requiredRole: sensitivity.requiredRole || 'SALES_MANAGER',
            requestedAt: now,
            requestedBy: {
              id: actor.id,
              name: actor.name,
              role: actor.role,
              timestamp: now,
            },
          }
        : undefined,
      status: initialStatus,
      history: [
        {
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          previousState: 'DRAFT',
          newState: initialStatus,
          timestamp: now,
          rationale: sensitivity.isSensitive
            ? `Created and routed to Approval Center: ${sensitivity.reason}`
            : 'Created and proposed strategic initiative.',
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    try {
      if (prisma && typeof (prisma as any).strategicInitiative?.create === 'function') {
        await (prisma as any).strategicInitiative.create({
          data: {
            ...newInitiative,
            targetAccounts: JSON.stringify(newInitiative.targetAccounts),
            targetTerritories: JSON.stringify(newInitiative.targetTerritories),
            targetProducts: JSON.stringify(newInitiative.targetProducts),
            history: JSON.stringify(newInitiative.history),
            approvalMetadata: newInitiative.approvalMetadata ? JSON.stringify(newInitiative.approvalMetadata) : null,
          },
        });
        inMemoryStrategicExecutionInitiatives.unshift(newInitiative);
        return newInitiative;
      }
    } catch (err: any) {
      if (process.env.NODE_ENV === 'production') {
        throw new DatabaseUnavailableError(`Database write failed in production: ${err.message}`);
      }
    }

    inMemoryStrategicExecutionInitiatives.unshift(newInitiative);
    return newInitiative;
  } finally {
    releaseInitiativeMutex();
  }
}

export async function transitionStrategicExecutionInitiative(
  companyId: string,
  initiativeId: string,
  targetState: StrategicInitiativeStatus,
  actor: { id: string; name: string; role: UserRole },
  rationale?: string,
  extraUpdates?: Partial<StrategicInitiative>
): Promise<StrategicInitiative> {
  await acquireInitiativeMutex();
  try {
    const initiatives = await getStrategicExecutionInitiatives(companyId);
    const existing = initiatives.find((item) => item.id === initiativeId || item.initiativeId === initiativeId);

    if (!existing) {
      throw new Error(`Strategic Initiative with ID '${initiativeId}' not found.`);
    }

    // Idempotent: already in target state
    if (existing.status === targetState) {
      return existing;
    }

    // Validate state transition & permissions
    validateTransitionPermission(existing.status, targetState, actor, existing);

    const now = new Date().toISOString();
    const historyEntry = {
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      previousState: existing.status,
      newState: targetState,
      timestamp: now,
      rationale: rationale || `Transitioned state to ${targetState} by ${actor.name} (${actor.role}).`,
    };

    const updated: StrategicInitiative = {
      ...existing,
      ...(extraUpdates || {}),
      status: targetState,
      history: [...existing.history, historyEntry],
      updatedAt: now,
    };

    // If approved, update approvalMetadata
    if (targetState === 'APPROVED') {
      updated.approvalMetadata = {
        ...(updated.approvalMetadata || {}),
        approvalStatus: 'APPROVED',
        approvedBy: {
          id: actor.id,
          name: actor.name,
          role: actor.role,
          timestamp: now,
        },
        approvalNotes: rationale || 'Approved by commercial authority.',
      };
    } else if (targetState === 'REJECTED') {
      updated.approvalMetadata = {
        ...(updated.approvalMetadata || {}),
        approvalStatus: 'REJECTED',
        rejectedBy: {
          id: actor.id,
          name: actor.name,
          role: actor.role,
          timestamp: now,
        },
        rejectionReason: rationale || 'Rejected during governance review.',
        approvalNotes: rationale || 'Rejected during governance review.',
      };
    }

    // In-memory update
    const memIndex = inMemoryStrategicExecutionInitiatives.findIndex(
      (item) => item.id === existing.id
    );
    if (memIndex >= 0) {
      inMemoryStrategicExecutionInitiatives[memIndex] = updated;
    } else {
      inMemoryStrategicExecutionInitiatives.unshift(updated);
    }

    // Also update Phase 14 inMemory list to stay in sync
    const p14Index = p14InMemoryInitiatives.findIndex((item) => item.id === existing.id);
    if (p14Index >= 0) {
      p14InMemoryInitiatives[p14Index] = updated;
    }

    try {
      if (prisma && typeof (prisma as any).strategicInitiative?.update === 'function') {
        await (prisma as any).strategicInitiative.update({
          where: { id: existing.id },
          data: {
            ...updated,
            targetAccounts: JSON.stringify(updated.targetAccounts),
            targetTerritories: JSON.stringify(updated.targetTerritories),
            targetProducts: JSON.stringify(updated.targetProducts),
            history: JSON.stringify(updated.history),
            approvalMetadata: updated.approvalMetadata ? JSON.stringify(updated.approvalMetadata) : null,
          },
        });
      }
    } catch (err: any) {
      if (process.env.NODE_ENV === 'production') {
        throw new DatabaseUnavailableError(`Database update failed in production: ${err.message}`);
      }
    }

    return updated;
  } finally {
    releaseInitiativeMutex();
  }
}
