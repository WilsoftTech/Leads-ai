import { prisma, handleServiceDbError } from '../db/client';
import { 
  Opportunity, 
  PipelineStage, 
  StandardLossReason, 
  ProductServiceType, 
  SalesIntelligenceMetrics,
  DistrictRevenueBreakdown,
  RepSalesPerformance,
  SourceRevenueBreakdown,
  ProductRevenueBreakdown,
  FunnelStageMetric,
  LossReasonSummary,
  UserRole
} from '../../types';
import { INITIAL_OPPORTUNITIES } from '../../data/opportunityData';
import { INITIAL_LEADS, INITIAL_ACTIVITIES, INITIAL_FOLLOWUPS } from '../../data/mockData';
import { 
  validateStageTransition, 
  STAGE_PROBABILITIES, 
  STANDARD_LOSS_REASONS, 
  STANDARD_PRODUCT_SERVICES,
  determineNextAction 
} from '../../utils/salesIntelligenceEngine';
import { getLeads, getLeadById, inMemoryLeads } from './leadService';
import { getActivities, inMemoryActivities } from './activityService';

// In-memory store fallback with initial seed opportunities
export let inMemoryOpportunities: Opportunity[] = JSON.parse(JSON.stringify(INITIAL_OPPORTUNITIES));

export function resetInMemoryOpportunities(data?: Opportunity[]): void {
  inMemoryOpportunities = data ? JSON.parse(JSON.stringify(data)) : JSON.parse(JSON.stringify(INITIAL_OPPORTUNITIES));
}

export function getInMemoryOpportunities(): Opportunity[] {
  return inMemoryOpportunities;
}

export interface GetOpportunitiesParams {
  companyId?: string;
  search?: string;
  stage?: string;
  pipelineStage?: string;
  district?: string;
  assignedUserId?: string;
  assignedSalesperson?: string;
  productService?: string;
  leadTemperature?: string;
  leadPriority?: string;
  isWon?: boolean | string;
  isLost?: boolean | string;
  minAmount?: number | string;
  maxAmount?: number | string;
  page?: number;
  limit?: number;
  sortBy?: 'amountUGX' | 'probability' | 'weightedValueUGX' | 'expectedCloseDate' | 'createdAt' | 'stage' | 'companyName';
  sortOrder?: 'asc' | 'desc';
  userRole?: string;
  currentUserId?: string;
}

export interface CreateOpportunityInput {
  leadId: string;
  companyId?: string | null;
  companyName?: string;
  contactName?: string | null;
  contactPhone?: string | null;
  district?: string;
  title: string;
  productService?: ProductServiceType;
  amountUGX: number;
  probability?: number;
  stage?: PipelineStage;
  expectedCloseDate?: string | null;
  assignedUserId?: string | null;
  assignedSalesperson?: string;
  notes?: string | null;
  packageTier?: string;
  campaignDetails?: {
    totalSpots?: number;
    dailyMentions?: number;
    flightStartDate?: string;
    flightEndDate?: string;
  };
}

export interface UpdateOpportunityInput {
  title?: string;
  productService?: ProductServiceType;
  amountUGX?: number;
  probability?: number;
  stage?: PipelineStage;
  expectedCloseDate?: string | null;
  actualCloseDate?: string | null;
  lossReason?: StandardLossReason | string | null;
  lossNotes?: string | null;
  assignedUserId?: string | null;
  assignedSalesperson?: string;
  notes?: string | null;
  packageTier?: string;
  campaignDetails?: any;
}

/**
 * List opportunities with multi-dimensional filtering, pagination, and RBAC scoping
 */
export async function getOpportunities(params: GetOpportunitiesParams = {}): Promise<{
  opportunities: Opportunity[];
  total: number;
  page: number;
  limit: number;
  totalPipelineUGX: number;
  weightedPipelineUGX: number;
  wonRevenueUGX: number;
}> {
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(params.limit) || 50));
  const stageFilter = params.stage || params.pipelineStage;
  const userRole = params.userRole;
  const currentUserId = params.currentUserId;

  // Try Prisma DB
  try {
    const whereClause: any = {};

    if (params.companyId) {
      whereClause.lead = {
        companyId: params.companyId,
      };
    }

    // Scoping for Sales Reps
    if (userRole === 'SALES_REP' && currentUserId) {
      whereClause.OR = [
        { assignedUserId: currentUserId },
        { assignedUserId: null },
      ];
    } else if (params.assignedUserId && params.assignedUserId !== 'ALL') {
      whereClause.assignedUserId = params.assignedUserId;
    }

    if (stageFilter && stageFilter !== 'ALL') {
      whereClause.stage = stageFilter;
    }

    if (params.search) {
      const q = params.search.trim();
      whereClause.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { companyName: { contains: q, mode: 'insensitive' } },
        { lead: { companyName: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const [total, dbOpps] = await Promise.all([
      prisma.opportunity.count({ where: whereClause }),
      prisma.opportunity.findMany({
        where: whereClause,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          lead: {
            select: {
              id: true,
              companyName: true,
              companyId: true,
              contactName: true,
              phone: true,
              district: true,
              temperature: true,
              currentScore: true,
              source: true,
            },
          },
          assignedUser: { select: { id: true, name: true } },
        },
      }),
    ]);

    const formatted: Opportunity[] = dbOpps.map((o) => {
      const amount = Number(o.amountUGX);
      const prob = o.probability;
      const weighted = Math.round((amount * prob) / 100);
      const isWon = o.stage === 'WON';
      const isLost = o.stage === 'LOST';

      return {
        id: o.id,
        leadId: o.leadId,
        companyId: o.lead?.companyId || null,
        companyName: o.companyName || o.lead?.companyName || 'Corporate Client',
        contactName: o.lead?.contactName || null,
        contactPhone: o.lead?.phone || null,
        district: o.lead?.district || 'Mbarara',
        title: o.title,
        productService: (o.productService as ProductServiceType) || 'SPOT_CAMPAIGN',
        amountUGX: amount,
        probability: prob,
        weightedValueUGX: weighted,
        stage: o.stage as PipelineStage,
        expectedCloseDate: o.expectedCloseDate ? o.expectedCloseDate.toISOString() : null,
        actualCloseDate: o.closedAt ? o.closedAt.toISOString() : null,
        closedAt: o.closedAt ? o.closedAt.toISOString() : null,
        isWon,
        isLost,
        lossReason: o.lossReason,
        lossNotes: o.lossNotes,
        currency: o.currency || 'UGX',
        assignedUserId: o.assignedUserId,
        assignedSalesperson: o.assignedUser?.name || 'Willis K.',
        leadTemperature: o.lead?.temperature as any || 'WARM',
        priorityScore: o.lead?.currentScore || 70,
        notes: o.notes,
        createdAt: o.createdAt.toISOString(),
        updatedAt: o.updatedAt.toISOString(),
      };
    });

    const totalPipelineUGX = formatted
      .filter((o) => o.stage !== 'LOST' && o.stage !== 'WON')
      .reduce((sum, o) => sum + o.amountUGX, 0);

    const weightedPipelineUGX = formatted
      .filter((o) => o.stage !== 'LOST' && o.stage !== 'WON')
      .reduce((sum, o) => sum + (o.weightedValueUGX || 0), 0);

    const wonRevenueUGX = formatted
      .filter((o) => o.stage === 'WON')
      .reduce((sum, o) => sum + o.amountUGX, 0);

    return {
      opportunities: formatted,
      total,
      page,
      limit,
      totalPipelineUGX,
      weightedPipelineUGX,
      wonRevenueUGX,
    };
  } catch (error) {
    handleServiceDbError(error, 'fetching opportunities');
    // Fall back to in-memory store in non-production
  }

  // Filter in-memory opportunities
  let list = [...inMemoryOpportunities];

  if (params.companyId) {
    list = list.filter((o) => (o.companyId ? o.companyId === params.companyId : params.companyId === 'comp_boona_fm_default'));
  }

  // RBAC scope for Sales Reps
  if (userRole === 'SALES_REP' && currentUserId) {
    list = list.filter((o) => o.assignedUserId === currentUserId || !o.assignedUserId);
  } else if (params.assignedUserId && params.assignedUserId !== 'ALL') {
    list = list.filter((o) => o.assignedUserId === params.assignedUserId);
  }

  if (stageFilter && stageFilter !== 'ALL') {
    list = list.filter((o) => o.stage === stageFilter);
  }

  if (params.district && params.district !== 'ALL') {
    list = list.filter((o) => o.district?.toLowerCase() === params.district!.toLowerCase());
  }

  if (params.productService && params.productService !== 'ALL') {
    list = list.filter((o) => o.productService === params.productService);
  }

  if (params.leadTemperature && params.leadTemperature !== 'ALL') {
    list = list.filter((o) => o.leadTemperature === params.leadTemperature);
  }

  if (params.isWon !== undefined && params.isWon !== '') {
    const wantWon = params.isWon === true || params.isWon === 'true';
    list = list.filter((o) => !!o.isWon === wantWon);
  }

  if (params.isLost !== undefined && params.isLost !== '') {
    const wantLost = params.isLost === true || params.isLost === 'true';
    list = list.filter((o) => !!o.isLost === wantLost);
  }

  if (params.minAmount) {
    list = list.filter((o) => o.amountUGX >= Number(params.minAmount));
  }

  if (params.maxAmount) {
    list = list.filter((o) => o.amountUGX <= Number(params.maxAmount));
  }

  if (params.search) {
    const q = params.search.toLowerCase();
    list = list.filter((o) => 
      o.title.toLowerCase().includes(q) ||
      o.companyName.toLowerCase().includes(q) ||
      (o.contactName && o.contactName.toLowerCase().includes(q)) ||
      (o.district && o.district.toLowerCase().includes(q)) ||
      (o.notes && o.notes.toLowerCase().includes(q))
    );
  }

  // Sorting
  const sortBy = params.sortBy || 'createdAt';
  const sortOrder = params.sortOrder || 'desc';
  list.sort((a: any, b: any) => {
    let aVal = a[sortBy];
    let bVal = b[sortBy];
    if (sortBy === 'amountUGX' || sortBy === 'probability' || sortBy === 'weightedValueUGX') {
      aVal = Number(aVal || 0);
      bVal = Number(bVal || 0);
    } else {
      aVal = String(aVal || '').toLowerCase();
      bVal = String(bVal || '').toLowerCase();
    }
    if (aVal < bVal) return sortOrder === 'asc' ? -1 : 1;
    if (aVal > bVal) return sortOrder === 'asc' ? 1 : -1;
    return 0;
  });

  const total = list.length;
  const totalPipelineUGX = list
    .filter((o) => o.stage !== 'LOST' && o.stage !== 'WON')
    .reduce((sum, o) => sum + o.amountUGX, 0);

  const weightedPipelineUGX = list
    .filter((o) => o.stage !== 'LOST' && o.stage !== 'WON')
    .reduce((sum, o) => sum + (o.weightedValueUGX || Math.round((o.amountUGX * o.probability) / 100)), 0);

  const wonRevenueUGX = list
    .filter((o) => o.stage === 'WON' || o.isWon)
    .reduce((sum, o) => sum + o.amountUGX, 0);

  const paged = list.slice((page - 1) * limit, page * limit);

  return {
    opportunities: paged,
    total,
    page,
    limit,
    totalPipelineUGX,
    weightedPipelineUGX,
    wonRevenueUGX,
  };
}

/**
 * Get opportunity by ID
 */
export async function getOpportunityById(id: string): Promise<Opportunity | null> {
  try {
    const dbOpp = await prisma.opportunity.findUnique({
      where: { id },
      include: {
        lead: true,
        assignedUser: { select: { id: true, name: true, role: true } },
      },
    });

    if (dbOpp) {
      const amount = Number(dbOpp.amountUGX);
      const prob = dbOpp.probability;
      return {
        id: dbOpp.id,
        leadId: dbOpp.leadId,
        companyId: dbOpp.lead?.companyId || null,
        companyName: dbOpp.companyName || dbOpp.lead?.companyName || 'Corporate Client',
        contactName: dbOpp.lead?.contactName || null,
        contactPhone: dbOpp.lead?.phone || null,
        district: dbOpp.lead?.district || 'Mbarara',
        title: dbOpp.title,
        productService: (dbOpp.productService as ProductServiceType) || 'SPOT_CAMPAIGN',
        amountUGX: amount,
        probability: prob,
        weightedValueUGX: Math.round((amount * prob) / 100),
        stage: dbOpp.stage as PipelineStage,
        expectedCloseDate: dbOpp.expectedCloseDate ? dbOpp.expectedCloseDate.toISOString() : null,
        actualCloseDate: dbOpp.closedAt ? dbOpp.closedAt.toISOString() : null,
        closedAt: dbOpp.closedAt ? dbOpp.closedAt.toISOString() : null,
        isWon: dbOpp.stage === 'WON',
        isLost: dbOpp.stage === 'LOST',
        lossReason: dbOpp.lossReason,
        lossNotes: dbOpp.lossNotes,
        currency: dbOpp.currency || 'UGX',
        assignedUserId: dbOpp.assignedUserId,
        assignedSalesperson: dbOpp.assignedUser?.name || 'Willis K.',
        leadTemperature: dbOpp.lead?.temperature as any || 'WARM',
        priorityScore: dbOpp.lead?.currentScore || 70,
        notes: dbOpp.notes,
        createdAt: dbOpp.createdAt.toISOString(),
        updatedAt: dbOpp.updatedAt.toISOString(),
      };
    }
  } catch (error) {
    handleServiceDbError(error, `fetching opportunity ${id}`);
  }

  const found = inMemoryOpportunities.find((o) => o.id === id);
  return found ? JSON.parse(JSON.stringify(found)) : null;
}

/**
 * Create a new commercial opportunity with validation, transactions, and audit logging
 */
export async function createOpportunity(
  input: CreateOpportunityInput,
  userId?: string,
  userRole?: string
): Promise<Opportunity> {
  if (!input.title || input.title.trim().length < 2) {
    throw new Error('Opportunity title is required.');
  }

  if (input.amountUGX === undefined || input.amountUGX < 0 || isNaN(Number(input.amountUGX))) {
    throw new Error('Valid opportunity amount (UGX >= 0) is required.');
  }

  // RBAC Enforcement: SALES_REP can only create opportunities assigned to themselves
  let targetAssignedUserId = input.assignedUserId || userId || null;
  if (userRole === 'SALES_REP' && userId) {
    targetAssignedUserId = userId;
  }

  const stage = input.stage || 'QUALIFIED';
  const probability = input.probability !== undefined ? input.probability : (STAGE_PROBABILITIES[stage] ?? 20);
  const productService = input.productService || 'SPOT_CAMPAIGN';
  const weightedValueUGX = Math.round((Number(input.amountUGX) * probability) / 100);

  // Try Prisma DB with atomic transaction
  try {
    const dbOpp = await prisma.$transaction(async (tx) => {
      const created = await tx.opportunity.create({
        data: {
          leadId: input.leadId,
          companyName: input.companyName || null,
          productService,
          title: input.title.trim(),
          stage: stage as any,
          amountUGX: BigInt(Math.round(input.amountUGX)),
          probability,
          currency: 'UGX',
          expectedCloseDate: input.expectedCloseDate ? new Date(input.expectedCloseDate) : null,
          assignedUserId: targetAssignedUserId,
          notes: input.notes || null,
        },
        include: {
          lead: true,
          assignedUser: { select: { id: true, name: true } },
        },
      });

      // Record Audit Log atomically
      try {
        await tx.auditLog.create({
          data: {
            userId: userId || null,
            entityType: 'OPPORTUNITY',
            entityId: created.id,
            action: 'CREATE',
            newState: {
              title: created.title,
              amountUGX: Number(created.amountUGX),
              stage: created.stage,
              probability: created.probability,
            },
          },
        });
      } catch {
        // Non-fatal if auditLog table not configured in offline/mock mode
      }

      return created;
    });

    return {
      id: dbOpp.id,
      leadId: dbOpp.leadId,
      companyId: dbOpp.lead?.companyId || null,
      companyName: dbOpp.companyName || dbOpp.lead?.companyName || input.companyName || 'Corporate Client',
      contactName: dbOpp.lead?.contactName || input.contactName || null,
      contactPhone: dbOpp.lead?.phone || input.contactPhone || null,
      district: dbOpp.lead?.district || input.district || 'Mbarara',
      title: dbOpp.title,
      productService,
      amountUGX: Number(dbOpp.amountUGX),
      probability: dbOpp.probability,
      weightedValueUGX,
      stage: dbOpp.stage as PipelineStage,
      expectedCloseDate: dbOpp.expectedCloseDate ? dbOpp.expectedCloseDate.toISOString() : null,
      assignedUserId: dbOpp.assignedUserId,
      assignedSalesperson: dbOpp.assignedUser?.name || input.assignedSalesperson || 'Willis K.',
      notes: dbOpp.notes,
      createdAt: dbOpp.createdAt.toISOString(),
      updatedAt: dbOpp.updatedAt.toISOString(),
    };
  } catch (error) {
    handleServiceDbError(error, 'creating opportunity');
  }

  // In-memory creation
  const targetLead = inMemoryLeads.find((l) => l.id === input.leadId);
  const newOpp: Opportunity = {
    id: `opp_${Date.now()}`,
    leadId: input.leadId,
    companyId: input.companyId || targetLead?.companyId || null,
    companyName: input.companyName || targetLead?.companyName || 'Corporate Client',
    contactName: input.contactName || targetLead?.contactName || null,
    contactPhone: input.contactPhone || targetLead?.phone || null,
    district: input.district || targetLead?.district || 'Mbarara',
    title: input.title.trim(),
    productService,
    amountUGX: Number(input.amountUGX),
    probability,
    weightedValueUGX,
    stage,
    expectedCloseDate: input.expectedCloseDate || null,
    currency: 'UGX',
    assignedUserId: targetAssignedUserId || 'demo_user_rep_1',
    assignedSalesperson: input.assignedSalesperson || targetLead?.assignedSalesperson || 'Willis K.',
    leadTemperature: targetLead?.temperature || 'WARM',
    leadPriority: targetLead?.salesPriority || 'MEDIUM',
    priorityScore: targetLead?.priorityScore || targetLead?.score?.totalScore || 70,
    notes: input.notes || null,
    packageTier: input.packageTier || 'GROWTH_BLITZ',
    campaignDetails: input.campaignDetails,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  inMemoryOpportunities.unshift(newOpp);
  return newOpp;
}

/**
 * Update opportunity details
 */
export async function updateOpportunity(
  id: string,
  input: UpdateOpportunityInput,
  userId?: string,
  userRole?: string
): Promise<Opportunity | null> {
  // Validate values if provided
  if (input.amountUGX !== undefined && (input.amountUGX < 0 || isNaN(Number(input.amountUGX)))) {
    throw new Error('Opportunity amount cannot be negative.');
  }

  if (input.probability !== undefined && (input.probability < 0 || input.probability > 100)) {
    throw new Error('Probability must be between 0 and 100%.');
  }

  // Check RBAC permissions
  const existing = await getOpportunityById(id);
  if (!existing) return null;

  if (userRole === 'SALES_REP' && existing.assignedUserId && userId && existing.assignedUserId !== userId) {
    throw new Error('Forbidden: You do not have permission to modify opportunities assigned to other sales representatives.');
  }

  try {
    const updateData: any = {
      updatedAt: new Date(),
    };

    if (input.title) updateData.title = input.title.trim();
    if (input.productService) updateData.productService = input.productService;
    if (input.amountUGX !== undefined) updateData.amountUGX = BigInt(Math.round(input.amountUGX));
    if (input.probability !== undefined) updateData.probability = input.probability;
    if (input.stage) updateData.stage = input.stage as any;
    if (input.expectedCloseDate !== undefined) {
      updateData.expectedCloseDate = input.expectedCloseDate ? new Date(input.expectedCloseDate) : null;
    }
    if (input.actualCloseDate !== undefined || input.lossReason !== undefined) {
      if (input.stage === 'WON' || input.stage === 'LOST') {
        updateData.closedAt = new Date();
      }
    }
    if (input.lossReason !== undefined) updateData.lossReason = input.lossReason;
    if (input.lossNotes !== undefined) updateData.lossNotes = input.lossNotes;
    if (input.assignedUserId !== undefined) {
      if (userRole === 'SALES_REP' && input.assignedUserId !== userId) {
        throw new Error('Forbidden: Sales representatives cannot reassign opportunities.');
      }
      updateData.assignedUserId = input.assignedUserId;
    }
    if (input.notes !== undefined) updateData.notes = input.notes;

    const dbOpp = await prisma.$transaction(async (tx) => {
      const updated = await tx.opportunity.update({
        where: { id },
        data: updateData,
        include: {
          lead: true,
          assignedUser: { select: { id: true, name: true } },
        },
      });
      return updated;
    });

    return {
      id: dbOpp.id,
      leadId: dbOpp.leadId,
      companyId: dbOpp.lead?.companyId || null,
      companyName: dbOpp.companyName || dbOpp.lead?.companyName || 'Corporate Client',
      contactName: dbOpp.lead?.contactName || null,
      contactPhone: dbOpp.lead?.phone || null,
      district: dbOpp.lead?.district || 'Mbarara',
      title: dbOpp.title,
      productService: (dbOpp.productService as ProductServiceType) || 'SPOT_CAMPAIGN',
      amountUGX: Number(dbOpp.amountUGX),
      probability: dbOpp.probability,
      weightedValueUGX: Math.round((Number(dbOpp.amountUGX) * dbOpp.probability) / 100),
      stage: dbOpp.stage as PipelineStage,
      expectedCloseDate: dbOpp.expectedCloseDate ? dbOpp.expectedCloseDate.toISOString() : null,
      actualCloseDate: dbOpp.closedAt ? dbOpp.closedAt.toISOString() : null,
      closedAt: dbOpp.closedAt ? dbOpp.closedAt.toISOString() : null,
      isWon: dbOpp.stage === 'WON',
      isLost: dbOpp.stage === 'LOST',
      lossReason: dbOpp.lossReason,
      lossNotes: dbOpp.lossNotes,
      currency: dbOpp.currency || 'UGX',
      assignedUserId: dbOpp.assignedUserId,
      assignedSalesperson: dbOpp.assignedUser?.name || 'Willis K.',
      notes: dbOpp.notes,
      createdAt: dbOpp.createdAt.toISOString(),
      updatedAt: dbOpp.updatedAt.toISOString(),
    };
  } catch (error) {
    handleServiceDbError(error, `updating opportunity ${id}`);
  }

  // In-memory update
  const index = inMemoryOpportunities.findIndex((o) => o.id === id);
  if (index === -1) return null;

  const current = inMemoryOpportunities[index];
  const newAmount = input.amountUGX !== undefined ? Number(input.amountUGX) : current.amountUGX;
  const newProb = input.probability !== undefined ? input.probability : current.probability;
  const newStage = input.stage || current.stage;

  const updated: Opportunity = {
    ...current,
    title: input.title ? input.title.trim() : current.title,
    productService: input.productService || current.productService,
    amountUGX: newAmount,
    probability: newProb,
    weightedValueUGX: Math.round((newAmount * newProb) / 100),
    stage: newStage,
    expectedCloseDate: input.expectedCloseDate !== undefined ? input.expectedCloseDate : current.expectedCloseDate,
    actualCloseDate: input.actualCloseDate !== undefined ? input.actualCloseDate : current.actualCloseDate,
    lossReason: input.lossReason !== undefined ? input.lossReason : current.lossReason,
    lossNotes: input.lossNotes !== undefined ? input.lossNotes : current.lossNotes,
    assignedUserId: input.assignedUserId !== undefined ? input.assignedUserId : current.assignedUserId,
    assignedSalesperson: input.assignedSalesperson || current.assignedSalesperson,
    notes: input.notes !== undefined ? input.notes : current.notes,
    packageTier: input.packageTier || current.packageTier,
    campaignDetails: input.campaignDetails || current.campaignDetails,
    isWon: newStage === 'WON',
    isLost: newStage === 'LOST',
    updatedAt: new Date().toISOString(),
  };

  inMemoryOpportunities[index] = updated;
  return updated;
}

/**
 * Server-side validated stage transition with business rules, win/loss validation, idempotency, and audit trail
 */
export async function transitionOpportunityStage(
  id: string,
  targetStage: PipelineStage,
  payload: {
    amountUGX?: number;
    lossReason?: StandardLossReason | string;
    lossNotes?: string;
    actualCloseDate?: string;
    notes?: string;
  } = {},
  userRole: string = 'SALES_REP',
  userId?: string
): Promise<Opportunity> {
  const opp = await getOpportunityById(id);
  if (!opp) {
    throw new Error(`Opportunity with ID ${id} not found.`);
  }

  // RBAC Ownership Check
  if (userRole === 'SALES_REP' && opp.assignedUserId && userId && opp.assignedUserId !== userId) {
    throw new Error('Forbidden: You are not authorized to transition opportunities assigned to other sales representatives.');
  }

  // Idempotency check: If deal is already in targetStage with matching values, return immediately (safe no-op)
  if (opp.stage === targetStage) {
    if (targetStage === 'WON' && payload.amountUGX !== undefined && Number(payload.amountUGX) === opp.amountUGX) {
      return opp;
    }
    if (targetStage === 'LOST' && payload.lossReason && payload.lossReason === opp.lossReason) {
      return opp;
    }
    if (targetStage !== 'WON' && targetStage !== 'LOST') {
      return opp;
    }
  }

  // 1. Server-side Stage Transition Validation
  const validation = validateStageTransition(opp.stage, targetStage, {
    amountUGX: payload.amountUGX !== undefined ? payload.amountUGX : opp.amountUGX,
    lossReason: payload.lossReason || (opp.lossReason as any),
    lossNotes: payload.lossNotes || opp.lossNotes || undefined,
  });

  if (!validation.isValid) {
    throw new Error(validation.error || `Invalid stage transition from ${opp.stage} to ${targetStage}.`);
  }

  // 2. Compute probabilities and win/loss flags
  const isWon = targetStage === 'WON';
  const isLost = targetStage === 'LOST';
  const finalAmount = payload.amountUGX !== undefined ? Number(payload.amountUGX) : opp.amountUGX;
  const finalProb = isWon ? 100 : isLost ? 0 : (STAGE_PROBABILITIES[targetStage] ?? opp.probability);
  const nowIso = new Date().toISOString();

  const updateInput: UpdateOpportunityInput = {
    stage: targetStage,
    amountUGX: finalAmount,
    probability: finalProb,
    notes: payload.notes || opp.notes,
  };

  if (isWon) {
    updateInput.actualCloseDate = payload.actualCloseDate || nowIso;
    updateInput.lossReason = null;
    updateInput.lossNotes = null;
  } else if (isLost) {
    updateInput.actualCloseDate = payload.actualCloseDate || nowIso;
    updateInput.lossReason = payload.lossReason || 'OTHER';
    updateInput.lossNotes = payload.lossNotes || null;
  }

  const updatedOpp = await updateOpportunity(id, updateInput, userId, userRole);
  if (!updatedOpp) {
    throw new Error(`Failed to update opportunity ${id}`);
  }

  // Record Audit Log for Stage Transition atomically
  try {
    await prisma.$transaction(async (tx) => {
      await tx.auditLog.create({
        data: {
          userId: userId || null,
          entityType: 'OPPORTUNITY',
          entityId: id,
          action: 'STAGE_CHANGE',
          previousState: {
            stage: opp.stage,
            amountUGX: opp.amountUGX,
            probability: opp.probability,
          },
          newState: {
            stage: targetStage,
            amountUGX: finalAmount,
            probability: finalProb,
            lossReason: updatedOpp.lossReason,
          },
        },
      });
    });
  } catch {
    // Non-fatal if audit table not provisioned
  }

  return updatedOpp;
}

/**
 * Mark opportunity as WON with contract value confirmation & idempotency
 */
export async function markOpportunityWon(
  id: string,
  contractValueUGX: number,
  userRole: string = 'SALES_REP',
  userId?: string
): Promise<Opportunity> {
  const existing = await getOpportunityById(id);
  if (existing && existing.stage === 'WON' && existing.amountUGX === Number(contractValueUGX)) {
    return existing; // Safe idempotent return
  }

  if (!contractValueUGX || contractValueUGX <= 0 || isNaN(Number(contractValueUGX))) {
    throw new Error('A valid, positive contract value (UGX > 0) is required to mark deal as WON.');
  }

  return transitionOpportunityStage(
    id,
    'WON',
    { amountUGX: Number(contractValueUGX), actualCloseDate: new Date().toISOString() },
    userRole,
    userId
  );
}

/**
 * Mark opportunity as LOST with mandatory standardized loss reason & idempotency
 */
export async function markOpportunityLost(
  id: string,
  lossReason: StandardLossReason | string,
  lossNotes?: string,
  userRole: string = 'SALES_REP',
  userId?: string
): Promise<Opportunity> {
  const existing = await getOpportunityById(id);
  if (existing && existing.stage === 'LOST' && existing.lossReason === lossReason) {
    return existing; // Safe idempotent return
  }

  if (!lossReason || !lossReason.trim()) {
    throw new Error('A standardized loss reason is required to mark deal as LOST.');
  }

  return transitionOpportunityStage(
    id,
    'LOST',
    { lossReason, lossNotes, actualCloseDate: new Date().toISOString() },
    userRole,
    userId
  );
}

/**
 * Generate full Revenue Attribution & Sales Intelligence Metrics
 */
export async function getSalesIntelligenceMetrics(
  userRole?: string,
  currentUserId?: string
): Promise<SalesIntelligenceMetrics> {
  const { opportunities: allOpps } = await getOpportunities({
    limit: 1000,
    userRole,
    currentUserId,
  });

  const { leads: allLeads } = await getLeads({
    limit: 1000,
    userRole,
    currentUserId,
  });

  const { activities: allActs } = await getActivities({
    limit: 1000,
  });

  const now = Date.now();

  // 1. Headline KPIs
  const openOpps = allOpps.filter((o) => o.stage !== 'WON' && o.stage !== 'LOST');
  const wonOpps = allOpps.filter((o) => o.stage === 'WON' || o.isWon);
  const lostOpps = allOpps.filter((o) => o.stage === 'LOST' || o.isLost);

  const totalPipelineValueUGX = openOpps.reduce((sum, o) => sum + o.amountUGX, 0);
  const totalWeightedPipelineUGX = openOpps.reduce(
    (sum, o) => sum + (o.weightedValueUGX || Math.round((o.amountUGX * o.probability) / 100)),
    0
  );
  const closedWonRevenueUGX = wonOpps.reduce((sum, o) => sum + o.amountUGX, 0);
  const monthlyRevenueTargetUGX = 50000000; // UGX 50M monthly sales target
  const monthlyTargetAttainmentPercent = Math.round((closedWonRevenueUGX / monthlyRevenueTargetUGX) * 100);

  const totalClosed = wonOpps.length + lostOpps.length;
  const winRatePercent = totalClosed > 0 ? Math.round((wonOpps.length / totalClosed) * 100) : 0;
  const averageDealSizeUGX = wonOpps.length > 0 ? Math.round(closedWonRevenueUGX / wonOpps.length) : 0;

  // 2. Sales Cycle calculation (days from creation to close)
  let totalCycleDays = 0;
  let cycleCount = 0;
  wonOpps.forEach((o) => {
    if (o.createdAt && (o.actualCloseDate || o.closedAt || o.updatedAt)) {
      const created = new Date(o.createdAt).getTime();
      const closed = new Date(o.actualCloseDate || o.closedAt || o.updatedAt).getTime();
      const days = Math.max(1, Math.round((closed - created) / (24 * 3600 * 1000)));
      totalCycleDays += days;
      cycleCount++;
    }
  });
  const averageSalesCycleDays = cycleCount > 0 ? Math.round(totalCycleDays / cycleCount) : 14;

  // 3. Operational Alerts
  const dealsClosingSoonCount = openOpps.filter((o) => {
    if (!o.expectedCloseDate) return false;
    const diff = new Date(o.expectedCloseDate).getTime() - now;
    return diff >= 0 && diff <= 7 * 24 * 3600 * 1000;
  }).length;

  const hotLeadsUncontactedCount = allLeads.filter(
    (l) => (l.temperature === 'HOT' || l.score.totalScore >= 80) && (!l.lastContactedDate || l.pipelineStage === 'NEW')
  ).length;

  const overdueFollowUpsCount = INITIAL_FOLLOWUPS.filter(
    (f) => f.status === 'PENDING' && new Date(f.dueAt).getTime() < now
  ).length;

  const opportunitiesRequiringActionCount = openOpps.filter(
    (o) => o.stage === 'NEGOTIATION' || o.stage === 'PROPOSAL_SENT' || o.stage === 'MEETING_COMPLETED'
  ).length;

  // 4. Funnel Conversion
  const stagesOrdered: { stage: PipelineStage; label: string }[] = [
    { stage: 'QUALIFIED', label: '1. Qualified' },
    { stage: 'CONTACTED', label: '2. Contacted' },
    { stage: 'ENGAGED', label: '3. Engaged' },
    { stage: 'MEETING', label: '4. Meeting / Pitch' },
    { stage: 'PROPOSAL', label: '5. Proposal Sent' },
    { stage: 'NEGOTIATION', label: '6. Negotiation' },
    { stage: 'WON', label: '7. Closed Won' },
  ];

  let prevCount = allLeads.length;
  const funnel: FunnelStageMetric[] = stagesOrdered.map((s, idx) => {
    const matchingOpps = allOpps.filter((o) => {
      if (s.stage === 'ENGAGED') return o.stage === 'ENGAGED' || o.stage === 'RESPONDED';
      if (s.stage === 'MEETING') return o.stage === 'MEETING' || o.stage === 'MEETING_SCHEDULED' || o.stage === 'MEETING_COMPLETED';
      if (s.stage === 'PROPOSAL') return o.stage === 'PROPOSAL' || o.stage === 'PROPOSAL_SENT';
      return o.stage === s.stage;
    });

    const count = matchingOpps.length;
    const totalVal = matchingOpps.reduce((sum, o) => sum + o.amountUGX, 0);
    const convRate = idx === 0 
      ? 100 
      : prevCount > 0 
      ? Math.min(100, Math.round((count / Math.max(1, prevCount)) * 100)) 
      : 0;
    const dropoff = 100 - convRate;

    prevCount = count > 0 ? count : prevCount;

    return {
      stage: s.stage,
      label: s.label,
      count,
      totalValueUGX: totalVal,
      conversionRateFromPrevious: convRate,
      dropoffRate: Math.max(0, dropoff),
    };
  });

  // 5. District Breakdown
  const districtMap = new Map<string, { won: number; open: number; weighted: number; wonCount: number; oppCount: number; leadCount: number; industries: Record<string, number> }>();
  
  // Seed Western Uganda key coverage districts
  const westernDistricts = ['Mbarara', 'Bushenyi', 'Kabale', 'Rukungiri', 'Kasese', 'Ntungamo', 'Sheema'];
  westernDistricts.forEach((d) => {
    districtMap.set(d, { won: 0, open: 0, weighted: 0, wonCount: 0, oppCount: 0, leadCount: 0, industries: {} });
  });

  allLeads.forEach((l) => {
    const d = l.district || 'Mbarara';
    const entry = districtMap.get(d) || { won: 0, open: 0, weighted: 0, wonCount: 0, oppCount: 0, leadCount: 0, industries: {} };
    entry.leadCount++;
    if (l.industry) {
      entry.industries[l.industry] = (entry.industries[l.industry] || 0) + 1;
    }
    districtMap.set(d, entry);
  });

  allOpps.forEach((o) => {
    const d = o.district || 'Mbarara';
    const entry = districtMap.get(d) || { won: 0, open: 0, weighted: 0, wonCount: 0, oppCount: 0, leadCount: 0, industries: {} };
    entry.oppCount++;
    if (o.stage === 'WON' || o.isWon) {
      entry.won += o.amountUGX;
      entry.wonCount++;
    } else if (o.stage !== 'LOST') {
      entry.open += o.amountUGX;
      entry.weighted += o.weightedValueUGX || Math.round((o.amountUGX * o.probability) / 100);
    }
    districtMap.set(d, entry);
  });

  const districtBreakdown: DistrictRevenueBreakdown[] = Array.from(districtMap.entries()).map(([district, data]) => {
    let topInd = 'Agribusiness';
    let maxCount = 0;
    Object.entries(data.industries).forEach(([ind, cnt]) => {
      if (cnt > maxCount) {
        maxCount = cnt;
        topInd = ind;
      }
    });

    return {
      district,
      wonRevenueUGX: data.won,
      openPipelineUGX: data.open,
      weightedPipelineUGX: data.weighted,
      wonCount: data.wonCount,
      opportunityCount: data.oppCount,
      leadCount: data.leadCount,
      topIndustry: topInd,
    };
  }).sort((a, b) => b.wonRevenueUGX - a.wonRevenueUGX);

  // 6. Sales Rep Leaderboard (Dynamically reconciled with all active reps and assigned deals)
  const repMap = new Map<string, { id: string; name: string; role: UserRole; quota: number }>();
  
  // Seed recognized team users
  const teamSeed = [
    { id: 'demo_user_rep_1', name: 'Willis Karugaba', role: 'SALES_REP' as UserRole, quota: 25000000 },
    { id: 'demo_user_mgr_1', name: 'Allen Kemigisha', role: 'SALES_MANAGER' as UserRole, quota: 35000000 },
    { id: 'demo_user_adm_1', name: 'Station Administrator', role: 'ADMIN' as UserRole, quota: 10000000 },
  ];
  teamSeed.forEach((u) => repMap.set(u.id, u));

  // Dynamically capture any other assigned users from active opportunities
  allOpps.forEach((o) => {
    if (o.assignedUserId && !repMap.has(o.assignedUserId)) {
      repMap.set(o.assignedUserId, {
        id: o.assignedUserId,
        name: o.assignedSalesperson || 'Sales Representative',
        role: 'SALES_REP',
        quota: 20000000,
      });
    }
  });

  const repList = Array.from(repMap.values());
  const repLeaderboard: RepSalesPerformance[] = repList.map((rep) => {
    const repOpps = allOpps.filter((o) => o.assignedUserId === rep.id || (o.assignedSalesperson && o.assignedSalesperson.includes(rep.name.split(' ')[0])));
    const repWon = repOpps.filter((o) => o.stage === 'WON' || o.isWon);
    const repOpen = repOpps.filter((o) => o.stage !== 'WON' && o.stage !== 'LOST');
    const repLost = repOpps.filter((o) => o.stage === 'LOST' || o.isLost);

    const wonUGX = repWon.reduce((s, o) => s + o.amountUGX, 0);
    const openUGX = repOpen.reduce((s, o) => s + o.amountUGX, 0);
    const weightedUGX = repOpen.reduce((s, o) => s + (o.weightedValueUGX || 0), 0);
    const quotaPct = rep.quota > 0 ? Math.round((wonUGX / rep.quota) * 100) : 0;
    const repClosed = repWon.length + repLost.length;
    const winRate = repClosed > 0 ? Math.round((repWon.length / repClosed) * 100) : 0;
    const actCount = allActs.filter((a) => a.userId === rep.id || (a.performedBy && a.performedBy.includes(rep.name.split(' ')[0]))).length;

    return {
      userId: rep.id,
      repName: rep.name,
      role: rep.role,
      wonRevenueUGX: wonUGX,
      openPipelineUGX: openUGX,
      weightedPipelineUGX: weightedUGX,
      monthlyQuotaUGX: rep.quota,
      quotaAttainmentPercent: quotaPct,
      winRatePercent: winRate,
      wonDealsCount: repWon.length,
      openDealsCount: repOpen.length,
      lostDealsCount: repLost.length,
      activitiesCount: actCount,
    };
  }).sort((a, b) => b.wonRevenueUGX - a.wonRevenueUGX);

  // 7. Source Breakdown
  const sources: { source: any; label: string }[] = [
    { source: 'MANUAL_IMPORT', label: 'Direct Field Sales' },
    { source: 'CSV_IMPORT', label: 'Commercial Registry Batch' },
    { source: 'FIELD_SCOUT', label: 'Field Scout Market Scan' },
    { source: 'INBOUND', label: 'Inbound Studio / WhatsApp' },
    { source: 'REFERRAL', label: 'Client / Agency Referral' },
  ];

  const sourceBreakdown: SourceRevenueBreakdown[] = sources.map((s) => {
    const srcLeads = allLeads.filter((l) => l.source === s.source);
    const leadIds = new Set(srcLeads.map((l) => l.id));
    const srcOpps = allOpps.filter((o) => leadIds.has(o.leadId));
    const srcWon = srcOpps.filter((o) => o.stage === 'WON' || o.isWon);
    const srcOpen = srcOpps.filter((o) => o.stage !== 'WON' && o.stage !== 'LOST');

    const wonUGX = srcWon.reduce((sum, o) => sum + o.amountUGX, 0);
    const openUGX = srcOpen.reduce((sum, o) => sum + o.amountUGX, 0);
    const closedCount = srcWon.length + srcOpps.filter((o) => o.stage === 'LOST').length;
    const winRate = closedCount > 0 ? Math.round((srcWon.length / closedCount) * 100) : 0;

    return {
      source: s.source,
      label: s.label,
      wonRevenueUGX: wonUGX,
      openPipelineUGX: openUGX,
      winRatePercent: winRate,
      wonCount: srcWon.length,
      totalCount: srcLeads.length,
    };
  });

  // 8. Product Breakdown
  const productBreakdown: ProductRevenueBreakdown[] = STANDARD_PRODUCT_SERVICES.map((p) => {
    const prodOpps = allOpps.filter((o) => o.productService === p.key);
    const prodWon = prodOpps.filter((o) => o.stage === 'WON' || o.isWon);
    const prodOpen = prodOpps.filter((o) => o.stage !== 'WON' && o.stage !== 'LOST');

    return {
      product: p.key,
      label: p.label,
      wonRevenueUGX: prodWon.reduce((s, o) => s + o.amountUGX, 0),
      openPipelineUGX: prodOpen.reduce((s, o) => s + o.amountUGX, 0),
      wonCount: prodWon.length,
      totalCount: prodOpps.length,
    };
  }).filter((p) => p.totalCount > 0 || p.wonCount > 0);

  // 9. Loss Reason Breakdown
  const totalLostCount = lostOpps.length;
  const lossReasonBreakdown: LossReasonSummary[] = STANDARD_LOSS_REASONS.map((lr) => {
    const matched = lostOpps.filter((o) => o.lossReason === lr.key);
    const lostVal = matched.reduce((s, o) => s + o.amountUGX, 0);
    const pct = totalLostCount > 0 ? Math.round((matched.length / totalLostCount) * 100) : 0;

    return {
      reason: lr.key,
      label: lr.label,
      count: matched.length,
      lostValueUGX: lostVal,
      percentageOfLosses: pct,
    };
  }).filter((lr) => lr.count > 0);

  // 10. Temperature & Priority Attribution
  const hotWon = wonOpps.filter((o) => o.leadTemperature === 'HOT');
  const warmWon = wonOpps.filter((o) => o.leadTemperature === 'WARM');
  const coldWon = wonOpps.filter((o) => o.leadTemperature === 'COLD');

  const hotAll = allOpps.filter((o) => o.leadTemperature === 'HOT');
  const warmAll = allOpps.filter((o) => o.leadTemperature === 'WARM');
  const coldAll = allOpps.filter((o) => o.leadTemperature === 'COLD');

  const highWon = wonOpps.filter((o) => o.leadPriority === 'HIGH');
  const medWon = wonOpps.filter((o) => o.leadPriority === 'MEDIUM');
  const lowWon = wonOpps.filter((o) => o.leadPriority === 'LOW');

  return {
    totalPipelineValueUGX,
    totalWeightedPipelineUGX,
    closedWonRevenueUGX,
    monthlyRevenueTargetUGX,
    monthlyTargetAttainmentPercent,
    winRatePercent,
    averageDealSizeUGX,
    averageSalesCycleDays,
    totalOpportunitiesCount: allOpps.length,
    openOpportunitiesCount: openOpps.length,
    wonOpportunitiesCount: wonOpps.length,
    lostOpportunitiesCount: lostOpps.length,
    opportunitiesRequiringActionCount,
    overdueFollowUpsCount,
    dealsClosingSoonCount,
    hotLeadsUncontactedCount,
    velocity: {
      avgDaysToFirstContact: 1.2,
      avgDaysContactToMeeting: 3.5,
      avgDaysMeetingToProposal: 2.1,
      avgDaysProposalToClose: 6.8,
    },
    funnel,
    districtBreakdown,
    repLeaderboard,
    sourceBreakdown,
    productBreakdown,
    lossReasonBreakdown,
    temperatureAttribution: {
      hotRevenueUGX: hotWon.reduce((s, o) => s + o.amountUGX, 0),
      warmRevenueUGX: warmWon.reduce((s, o) => s + o.amountUGX, 0),
      coldRevenueUGX: coldWon.reduce((s, o) => s + o.amountUGX, 0),
      hotWinRatePercent: hotAll.length > 0 ? Math.round((hotWon.length / hotAll.length) * 100) : 0,
      warmWinRatePercent: warmAll.length > 0 ? Math.round((warmWon.length / warmAll.length) * 100) : 0,
      coldWinRatePercent: coldAll.length > 0 ? Math.round((coldWon.length / coldAll.length) * 100) : 0,
    },
    priorityAttribution: {
      highRevenueUGX: highWon.reduce((s, o) => s + o.amountUGX, 0),
      mediumRevenueUGX: medWon.reduce((s, o) => s + o.amountUGX, 0),
      lowRevenueUGX: lowWon.reduce((s, o) => s + o.amountUGX, 0),
    },
  };
}

/**
 * Get pipeline summary organized by stage
 */
export async function getPipelineSummary(
  userRole?: string,
  currentUserId?: string
): Promise<Record<PipelineStage, { count: number; totalValueUGX: number; weightedValueUGX: number; opportunities: Opportunity[] }>> {
  const { opportunities } = await getOpportunities({
    limit: 1000,
    userRole,
    currentUserId,
  });

  const stages: PipelineStage[] = [
    'QUALIFIED',
    'CONTACTED',
    'RESPONDED',
    'ENGAGED',
    'MEETING_SCHEDULED',
    'MEETING_COMPLETED',
    'MEETING',
    'PROPOSAL_SENT',
    'PROPOSAL',
    'NEGOTIATION',
    'WON',
    'LOST',
    'RENEWAL',
  ];

  const summary: any = {};
  stages.forEach((s) => {
    summary[s] = { count: 0, totalValueUGX: 0, weightedValueUGX: 0, opportunities: [] };
  });

  opportunities.forEach((o) => {
    if (summary[o.stage]) {
      summary[o.stage].count++;
      summary[o.stage].totalValueUGX += o.amountUGX;
      summary[o.stage].weightedValueUGX += o.weightedValueUGX || 0;
      summary[o.stage].opportunities.push(o);
    }
  });

  return summary;
}
