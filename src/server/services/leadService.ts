import { prisma, handleServiceDbError } from '../db/client';
import { 
  Lead, 
  LeadStatus, 
  LeadTemperature, 
  SalesPriority, 
  TriggerUrgency,
  PipelineStage, 
  LeadSource,
  ScoreBreakdown,
  ScoreHistoryEntry,
  RecommendedNextActionType,
  NextActionRecommendation
} from '../../types';
import { INITIAL_LEADS, INITIAL_COMPANIES, normalizeCompanyName, normalizePhoneNumber } from '../../data/mockData';
import { 
  calculateDeterministicScore, 
  getTemperatureFromScore, 
  calculateLeadSalesPriority,
  rankLeadsForSalesQueue,
  classifyTriggerUrgency,
  getRecommendedNextAction
} from '../../utils/scoringEngine';

// In-memory store fallback with initial seed data
export let inMemoryLeads: Lead[] = JSON.parse(JSON.stringify(INITIAL_LEADS));

export interface GetLeadsParams {
  search?: string;
  status?: string;
  pipelineStage?: string;
  temperature?: string;
  salesPriority?: string;
  priority?: string;
  district?: string;
  region?: string;
  industry?: string;
  source?: string;
  assignedUserId?: string;
  advertisingTrigger?: string;
  triggerUrgency?: string;
  nextAction?: string;
  minScore?: number | string;
  maxScore?: number | string;
  isArchived?: boolean | string;
  page?: number;
  limit?: number;
  sortBy?: 'companyName' | 'createdAt' | 'estimatedOpportunityUGX' | 'score' | 'priorityScore' | 'temperature' | 'status' | 'salesPriority';
  sortOrder?: 'asc' | 'desc';
  userRole?: string;
  currentUserId?: string;
}

export interface CreateLeadInput {
  companyId?: string | null;
  companyName: string;
  contactName?: string | null;
  contactTitle?: string | null;
  industry?: string | null;
  location?: string | null;
  district?: string | null;
  region?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  source?: LeadSource;
  status?: LeadStatus;
  pipelineStage?: PipelineStage;
  estimatedOpportunityUGX?: number | null;
  advertisingObjective?: string | null;
  advertisingTrigger?: string | null;
  westernUgandaRelevance?: string | null;
  notes?: string | null;
  assignedUserId?: string | null;
  assignedSalesperson?: string | null;
  nextFollowUpDate?: string | null;
  lastContactedDate?: string | null;
}

export interface UpdateLeadInput {
  companyId?: string | null;
  companyName?: string;
  contactName?: string | null;
  contactTitle?: string | null;
  industry?: string;
  location?: string | null;
  district?: string;
  region?: string;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  source?: LeadSource;
  status?: LeadStatus;
  pipelineStage?: PipelineStage;
  temperature?: LeadTemperature;
  estimatedOpportunityUGX?: number | null;
  advertisingObjective?: string | null;
  advertisingTrigger?: string | null;
  westernUgandaRelevance?: string | null;
  notes?: string | null;
  assignedUserId?: string | null;
  assignedSalesperson?: string | null;
  lossReason?: string | null;
  isArchived?: boolean;
  nextFollowUpDate?: string | null;
  lastContactedDate?: string | null;
}

export interface DuplicateLeadCheckResult {
  isDuplicate: boolean;
  matchedBy: 'COMPANY' | 'PHONE' | 'TITLE' | null;
  existingLead?: Lead;
  message?: string;
}

export function resetInMemoryLeads(data?: Lead[]): void {
  inMemoryLeads = data ? JSON.parse(JSON.stringify(data)) : JSON.parse(JSON.stringify(INITIAL_LEADS));
}

export function getInMemoryLeads(): Lead[] {
  return inMemoryLeads;
}

/**
 * Helper to build complete Lead intelligence (Score, Temperature, Priority, Next Action)
 */
export function buildLeadIntelligence(leadData: {
  id: string;
  companyName: string;
  industry?: string | null;
  location?: string | null;
  district?: string | null;
  region?: string | null;
  phone?: string | null;
  notes?: string | null;
  website?: string | null;
  contactsCount?: number;
  pipelineStage?: PipelineStage;
  advertisingTrigger?: string | null;
  advertisingObjective?: string | null;
  estimatedOpportunityUGX?: number | null;
  lastContactedDate?: string | null;
  nextFollowUpDate?: string | null;
  manualScore?: number | null;
  manualReason?: string | null;
  manualBy?: string | null;
  manualAt?: string | null;
  existingHistory?: ScoreHistoryEntry[];
}) {
  const calculatedBreakdown = calculateDeterministicScore({
    companyName: leadData.companyName,
    industry: leadData.industry || undefined,
    location: leadData.location || undefined,
    district: leadData.district || undefined,
    phone: leadData.phone || undefined,
    notes: leadData.notes || undefined,
    website: leadData.website || undefined,
    contactsCount: leadData.contactsCount || 1,
    advertisingTrigger: leadData.advertisingTrigger || undefined,
    advertisingObjective: leadData.advertisingObjective || undefined,
  });

  const isManual = typeof leadData.manualScore === 'number' && leadData.manualScore !== null;
  const effectiveScore = isManual ? leadData.manualScore! : calculatedBreakdown.totalScore;
  const temperature = getTemperatureFromScore(effectiveScore);

  const stage = leadData.pipelineStage || 'NEW';
  const priorityResult = calculateLeadSalesPriority({
    id: leadData.id,
    companyName: leadData.companyName,
    qualificationScore: effectiveScore,
    pipelineStage: stage,
    advertisingTrigger: leadData.advertisingTrigger,
    advertisingObjective: leadData.advertisingObjective,
    notes: leadData.notes,
    lastContactedDate: leadData.lastContactedDate,
    nextFollowUpDate: leadData.nextFollowUpDate,
    phone: leadData.phone,
    contactsCount: leadData.contactsCount,
    estimatedOpportunityUGX: leadData.estimatedOpportunityUGX,
  });

  const scoreHistory: ScoreHistoryEntry[] = leadData.existingHistory && leadData.existingHistory.length > 0
    ? [...leadData.existingHistory]
    : [
        {
          id: `hist_${leadData.id}_init`,
          leadId: leadData.id,
          previousScore: null,
          newScore: effectiveScore,
          breakdown: calculatedBreakdown,
          evidence: calculatedBreakdown.evidence,
          calculatedBy: isManual ? (leadData.manualBy || 'Sales Manager') : 'System Scoring Engine',
          calculationSource: isManual ? 'MANUAL_OVERRIDE' : 'SYSTEM_ENGINE',
          createdAt: leadData.manualAt || new Date().toISOString(),
        }
      ];

  return {
    calculatedScore: calculatedBreakdown.totalScore,
    effectiveScore,
    scoreBreakdown: {
      ...calculatedBreakdown,
      totalScore: effectiveScore,
      isManualOverride: isManual,
      manualOverrideReason: leadData.manualReason || undefined,
    },
    temperature,
    salesPriority: priorityResult.priority,
    priorityScore: priorityResult.priorityScore,
    priorityReasons: priorityResult.reasons,
    triggerUrgency: priorityResult.triggerUrgency,
    recommendedNextAction: priorityResult.recommendedNextAction,
    scoreHistory,
  };
}

/**
 * Detect duplicate lead by company name or phone
 */
export async function detectLeadDuplicates(
  companyName: string,
  phone?: string | null,
  excludeId?: string
): Promise<DuplicateLeadCheckResult> {
  const normName = normalizeCompanyName(companyName);
  const normPhone = phone ? normalizePhoneNumber(phone) : null;

  try {
    const dbMatch = await prisma.lead.findFirst({
      where: {
        AND: [
          excludeId ? { id: { not: excludeId } } : {},
          { isArchived: false },
          {
            OR: [
              { companyName: { equals: companyName.trim(), mode: 'insensitive' } },
              normPhone ? { phone: { contains: normPhone } } : {},
            ],
          },
        ],
      },
      include: {
        assignedUser: { select: { id: true, name: true } },
      },
    });

    if (dbMatch) {
      const isNameMatch = normalizeCompanyName(dbMatch.companyName) === normName;
      const lead = await getLeadById(dbMatch.id);
      return {
        isDuplicate: true,
        matchedBy: isNameMatch ? 'COMPANY' : 'PHONE',
        existingLead: lead || undefined,
        message: isNameMatch
          ? `A lead for company "${dbMatch.companyName}" already exists (Assigned to: ${
              dbMatch.assignedUser?.name || 'Unassigned'
            }).`
          : `A lead with contact phone "${dbMatch.phone}" already exists.`,
      };
    }
  } catch (error) {
    handleServiceDbError(error, 'detecting lead duplicates');
  }

  // In-memory duplicate check
  const match = inMemoryLeads.find((l) => {
    if (excludeId && l.id === excludeId) return false;
    if (l.isArchived) return false;
    if (normalizeCompanyName(l.companyName) === normName) return true;
    if (normPhone && l.phone && normalizePhoneNumber(l.phone) === normPhone) return true;
    return false;
  });

  if (match) {
    const isNameMatch = normalizeCompanyName(match.companyName) === normName;
    return {
      isDuplicate: true,
      matchedBy: isNameMatch ? 'COMPANY' : 'PHONE',
      existingLead: match,
      message: isNameMatch
        ? `A lead for company "${match.companyName}" already exists (Assigned to: ${match.assignedSalesperson || 'Unassigned'}).`
        : `A lead with contact phone "${match.phone}" already exists.`,
    };
  }

  return { isDuplicate: false, matchedBy: null };
}

/**
 * Get leads with advanced multi-dimensional filters, pagination, and sorting
 */
export async function getLeads(params: GetLeadsParams = {}): Promise<{
  leads: Lead[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(params.limit) || 20));
  const isArchived = params.isArchived === true || params.isArchived === 'true';
  const search = params.search ? params.search.trim().toLowerCase() : '';
  const status = params.status && params.status !== 'ALL' ? params.status : undefined;
  const pipelineStage = params.pipelineStage && params.pipelineStage !== 'ALL' ? params.pipelineStage : undefined;
  const temperature = params.temperature && params.temperature !== 'ALL' ? params.temperature : undefined;
  const salesPriority = (params.salesPriority || params.priority) && (params.salesPriority || params.priority) !== 'ALL' 
    ? (params.salesPriority || params.priority) 
    : undefined;
  const district = params.district && params.district !== 'ALL' ? params.district : undefined;
  const region = params.region && params.region !== 'ALL' ? params.region : undefined;
  const industry = params.industry && params.industry !== 'ALL' ? params.industry : undefined;
  const source = params.source && params.source !== 'ALL' ? params.source : undefined;
  const assignedUserId = params.assignedUserId && params.assignedUserId !== 'ALL' ? params.assignedUserId : undefined;
  const advertisingTrigger = params.advertisingTrigger && params.advertisingTrigger !== 'ALL' ? params.advertisingTrigger : undefined;
  const nextAction = params.nextAction && params.nextAction !== 'ALL' ? params.nextAction : undefined;
  const minScore = params.minScore !== undefined && params.minScore !== '' ? Number(params.minScore) : undefined;
  const maxScore = params.maxScore !== undefined && params.maxScore !== '' ? Number(params.maxScore) : undefined;
  const sortBy = params.sortBy || 'createdAt';
  const sortOrder = params.sortOrder || 'desc';

  // Server-side RBAC scoping
  const userRole = params.userRole;
  const currentUserId = params.currentUserId;
  let rbacUserIdFilter = assignedUserId;
  if (userRole === 'SALES_REP' && currentUserId) {
    rbacUserIdFilter = currentUserId;
  }

  // Try Prisma first
  try {
    const whereClause: any = {
      isArchived,
      ...(status ? { status } : {}),
      ...(temperature ? { temperature } : {}),
      ...(district ? { district } : {}),
      ...(region ? { region } : {}),
      ...(industry ? { industry } : {}),
      ...(source ? { source } : {}),
      ...(rbacUserIdFilter ? { assignedUserId: rbacUserIdFilter } : {}),
      ...(minScore !== undefined || maxScore !== undefined ? {
        currentScore: {
          ...(minScore !== undefined ? { gte: minScore } : {}),
          ...(maxScore !== undefined ? { lte: maxScore } : {}),
        }
      } : {}),
      ...(search
        ? {
            OR: [
              { companyName: { contains: search, mode: 'insensitive' } },
              { contactName: { contains: search, mode: 'insensitive' } },
              { district: { contains: search, mode: 'insensitive' } },
              { industry: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search, mode: 'insensitive' } },
              { notes: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const dbLeads = await prisma.lead.findMany({
      where: whereClause,
      include: {
        assignedUser: { select: { id: true, name: true, email: true } },
        company: { select: { id: true, name: true, industry: true } },
      },
    });

    // Format and calculate intelligence
    let formatted: Lead[] = dbLeads.map((l) => {
      const lastContact = l.lastContactedAt ? l.lastContactedAt.toISOString().slice(0, 10) : undefined;
      const nextFollowUp = l.nextFollowUpAt ? l.nextFollowUpAt.toISOString().slice(0, 10) : undefined;
      const intel = buildLeadIntelligence({
        id: l.id,
        companyName: l.companyName,
        industry: l.industry,
        location: l.location,
        district: l.district,
        region: l.region,
        phone: l.phone,
        notes: l.notes,
        website: l.website,
        contactsCount: 1,
        pipelineStage: (l.status === 'NEW' ? 'NEW' : 'QUALIFIED') as PipelineStage,
        advertisingTrigger: 'Seasonal promotion',
        advertisingObjective: 'Radio campaign on Boona 91.8 FM',
        estimatedOpportunityUGX: l.estimatedOpportunityUGX ? Number(l.estimatedOpportunityUGX) : 3500000,
        lastContactedDate: lastContact,
        nextFollowUpDate: nextFollowUp,
        manualScore: l.isManualScore ? l.currentScore : null,
        manualReason: l.manualScoreReason,
      });

      return {
        id: l.id,
        companyId: l.companyId,
        companyName: l.companyName,
        contactName: l.contactName,
        contactTitle: l.contactTitle,
        industry: l.industry,
        location: l.location || `${l.district} Town`,
        district: l.district,
        region: l.region,
        phone: l.phone || '',
        email: l.email,
        website: l.website,
        contacts: l.contactName
          ? [
              {
                id: `c_${l.id}`,
                companyId: l.companyId,
                name: l.contactName,
                jobTitle: l.contactTitle,
                phone: l.phone || '',
                whatsapp: l.phone || '',
                decisionRole: 'DECISION_MAKER',
                preferredLanguage: l.district.toLowerCase() === 'kampala' ? 'English' : 'Runyankore-Rukiga',
              },
            ]
          : [],
        source: l.source as any,
        status: l.status as any,
        pipelineStage: (l.status === 'NEW' ? 'NEW' : 'QUALIFIED') as any,
        temperature: intel.temperature,
        salesPriority: intel.salesPriority,
        priorityScore: intel.priorityScore,
        priorityReasons: intel.priorityReasons,
        triggerUrgency: intel.triggerUrgency,
        recommendedNextAction: intel.recommendedNextAction,
        calculatedScore: intel.calculatedScore,
        manualOverrideScore: l.isManualScore ? l.currentScore : null,
        manualOverrideReason: l.manualScoreReason,
        scoreHistory: intel.scoreHistory,
        score: intel.scoreBreakdown,
        targetAudience: 'Western Uganda commercial audience',
        advertisingObjective: 'Radio campaign on Boona 91.8 FM',
        advertisingTrigger: 'Seasonal promotion',
        estimatedOpportunityUGX: l.estimatedOpportunityUGX ? Number(l.estimatedOpportunityUGX) : 0,
        assignedUserId: l.assignedUserId,
        assignedSalesperson: l.assignedUser?.name || 'Unassigned',
        notes: l.notes || '',
        isArchived: l.isArchived,
        lastContactedDate: lastContact,
        nextFollowUpDate: nextFollowUp,
        createdAt: l.createdAt.toISOString(),
        updatedAt: l.updatedAt.toISOString(),
      };
    });

    // In-memory filter enhancements for custom computed fields (salesPriority, nextAction, trigger)
    if (salesPriority) {
      formatted = formatted.filter((l) => l.salesPriority === salesPriority);
    }
    if (nextAction) {
      formatted = formatted.filter((l) => l.recommendedNextAction?.action === nextAction);
    }
    if (advertisingTrigger) {
      formatted = formatted.filter((l) => 
        (l.advertisingTrigger && l.advertisingTrigger.toLowerCase().includes(advertisingTrigger.toLowerCase())) ||
        (l.notes && l.notes.toLowerCase().includes(advertisingTrigger.toLowerCase()))
      );
    }

    // Sort
    formatted.sort((a, b) => {
      let comparison = 0;
      if (sortBy === 'companyName') {
        comparison = a.companyName.localeCompare(b.companyName);
      } else if (sortBy === 'estimatedOpportunityUGX') {
        comparison = (a.estimatedOpportunityUGX || 0) - (b.estimatedOpportunityUGX || 0);
      } else if (sortBy === 'score') {
        comparison = (a.score.totalScore || 0) - (b.score.totalScore || 0);
      } else if (sortBy === 'priorityScore') {
        comparison = (a.priorityScore || 0) - (b.priorityScore || 0);
      } else if (sortBy === 'salesPriority') {
        const pOrder: Record<SalesPriority, number> = { HIGH: 3, MEDIUM: 2, LOW: 1 };
        comparison = (pOrder[a.salesPriority || 'LOW'] || 0) - (pOrder[b.salesPriority || 'LOW'] || 0);
      } else if (sortBy === 'temperature') {
        const tempOrder: Record<LeadTemperature, number> = { HOT: 3, WARM: 2, COLD: 1 };
        comparison = (tempOrder[a.temperature] || 0) - (tempOrder[b.temperature] || 0);
      } else if (sortBy === 'status') {
        comparison = a.status.localeCompare(b.status);
      } else {
        comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });

    const total = formatted.length;
    const paged = formatted.slice((page - 1) * limit, page * limit);

    return {
      leads: paged,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  } catch (error) {
    handleServiceDbError(error, 'fetching leads from database');
  }

  // Filter in-memory leads
  let result = inMemoryLeads.filter((l) => {
    if (l.isArchived !== isArchived) return false;
    if (status && l.status !== status) return false;
    if (pipelineStage && l.pipelineStage !== pipelineStage) return false;
    if (temperature && l.temperature !== temperature) return false;
    if (salesPriority && l.salesPriority !== salesPriority) return false;
    if (district && l.district.toLowerCase() !== district.toLowerCase()) return false;
    if (region && l.region.toLowerCase() !== region.toLowerCase()) return false;
    if (industry && l.industry.toLowerCase() !== industry.toLowerCase()) return false;
    if (source && l.source !== source) return false;
    if (rbacUserIdFilter && l.assignedUserId !== rbacUserIdFilter) return false;
    if (nextAction && l.recommendedNextAction?.action !== nextAction) return false;
    if (advertisingTrigger) {
      const matchTrig = (l.advertisingTrigger && l.advertisingTrigger.toLowerCase().includes(advertisingTrigger.toLowerCase())) ||
        (l.notes && l.notes.toLowerCase().includes(advertisingTrigger.toLowerCase()));
      if (!matchTrig) return false;
    }
    if (minScore !== undefined && l.score.totalScore < minScore) return false;
    if (maxScore !== undefined && l.score.totalScore > maxScore) return false;

    if (search) {
      const q = search;
      const match =
        l.companyName.toLowerCase().includes(q) ||
        l.industry.toLowerCase().includes(q) ||
        l.district.toLowerCase().includes(q) ||
        (l.contactName && l.contactName.toLowerCase().includes(q)) ||
        (l.contacts && l.contacts.some((c) => c.name.toLowerCase().includes(q) || c.phone.includes(q))) ||
        (l.notes && l.notes.toLowerCase().includes(q)) ||
        (l.advertisingTrigger && l.advertisingTrigger.toLowerCase().includes(q));
      if (!match) return false;
    }
    return true;
  });

  // Sort in-memory
  result.sort((a, b) => {
    let comparison = 0;
    if (sortBy === 'companyName') {
      comparison = a.companyName.localeCompare(b.companyName);
    } else if (sortBy === 'estimatedOpportunityUGX') {
      comparison = (a.estimatedOpportunityUGX || 0) - (b.estimatedOpportunityUGX || 0);
    } else if (sortBy === 'score') {
      comparison = (a.score.totalScore || 0) - (b.score.totalScore || 0);
    } else if (sortBy === 'priorityScore') {
      comparison = (a.priorityScore || 0) - (b.priorityScore || 0);
    } else if (sortBy === 'salesPriority') {
      const pOrder: Record<SalesPriority, number> = { HIGH: 3, MEDIUM: 2, LOW: 1 };
      comparison = (pOrder[a.salesPriority || 'LOW'] || 0) - (pOrder[b.salesPriority || 'LOW'] || 0);
    } else if (sortBy === 'temperature') {
      const tempOrder: Record<LeadTemperature, number> = { HOT: 3, WARM: 2, COLD: 1 };
      comparison = (tempOrder[a.temperature] || 0) - (tempOrder[b.temperature] || 0);
    } else if (sortBy === 'status') {
      comparison = a.status.localeCompare(b.status);
    } else {
      comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    }
    return sortOrder === 'asc' ? comparison : -comparison;
  });

  const total = result.length;
  const paged = result.slice((page - 1) * limit, page * limit);

  return {
    leads: paged,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit) || 1,
  };
}

/**
 * Get prioritized Sales Queue leads ranked deterministically with server-side RBAC
 */
export async function getSalesQueueLeads(params: {
  userRole?: string;
  currentUserId?: string;
  district?: string;
  salesPriority?: string;
  limit?: number;
}): Promise<Lead[]> {
  const { leads } = await getLeads({
    userRole: params.userRole,
    currentUserId: params.currentUserId,
    district: params.district,
    salesPriority: params.salesPriority,
    limit: params.limit || 100,
  });

  // Rank deterministically
  return rankLeadsForSalesQueue(leads);
}

/**
 * Get lead by ID
 */
export async function getLeadById(id: string): Promise<Lead | null> {
  try {
    const dbLead = await prisma.lead.findUnique({
      where: { id },
      include: {
        assignedUser: { select: { id: true, name: true, email: true } },
        company: {
          include: {
            contacts: { where: { isArchived: false } },
          },
        },
      },
    });

    if (dbLead) {
      const lastContact = dbLead.lastContactedAt ? dbLead.lastContactedAt.toISOString().slice(0, 10) : undefined;
      const nextFollowUp = dbLead.nextFollowUpAt ? dbLead.nextFollowUpAt.toISOString().slice(0, 10) : undefined;
      const intel = buildLeadIntelligence({
        id: dbLead.id,
        companyName: dbLead.companyName,
        industry: dbLead.industry,
        location: dbLead.location,
        district: dbLead.district,
        region: dbLead.region,
        phone: dbLead.phone,
        notes: dbLead.notes,
        website: dbLead.website,
        contactsCount: dbLead.company?.contacts.length || (dbLead.contactName ? 1 : 0),
        pipelineStage: (dbLead.status === 'NEW' ? 'NEW' : 'QUALIFIED') as PipelineStage,
        advertisingTrigger: 'Seasonal promotion',
        advertisingObjective: 'Radio campaign on Boona 91.8 FM',
        estimatedOpportunityUGX: dbLead.estimatedOpportunityUGX ? Number(dbLead.estimatedOpportunityUGX) : 3500000,
        lastContactedDate: lastContact,
        nextFollowUpDate: nextFollowUp,
        manualScore: dbLead.isManualScore ? dbLead.currentScore : null,
        manualReason: dbLead.manualScoreReason,
      });

      return {
        id: dbLead.id,
        companyId: dbLead.companyId,
        companyName: dbLead.companyName,
        contactName: dbLead.contactName,
        contactTitle: dbLead.contactTitle,
        industry: dbLead.industry,
        location: dbLead.location || `${dbLead.district} Town`,
        district: dbLead.district,
        region: dbLead.region,
        phone: dbLead.phone || '',
        email: dbLead.email,
        website: dbLead.website,
        contacts: dbLead.company?.contacts.map((ct) => ({
          id: ct.id,
          companyId: ct.companyId,
          companyName: dbLead.companyName,
          name: ct.name,
          jobTitle: ct.jobTitle,
          phone: ct.phone,
          normalizedPhone: ct.normalizedPhone,
          email: ct.email,
          whatsapp: ct.whatsapp,
          decisionRole: ct.decisionRole as any,
          preferredLanguage: ct.preferredLanguage,
          isArchived: ct.isArchived,
          createdAt: ct.createdAt.toISOString(),
          updatedAt: ct.updatedAt.toISOString(),
        })) || (dbLead.contactName ? [
          {
            id: `c_${dbLead.id}`,
            companyId: dbLead.companyId,
            name: dbLead.contactName,
            jobTitle: dbLead.contactTitle,
            phone: dbLead.phone || '',
            whatsapp: dbLead.phone || '',
            decisionRole: 'DECISION_MAKER',
            preferredLanguage: dbLead.district.toLowerCase() === 'kampala' ? 'English' : 'Runyankore-Rukiga',
          },
        ] : []),
        source: dbLead.source as any,
        status: dbLead.status as any,
        pipelineStage: (dbLead.status === 'NEW' ? 'NEW' : 'QUALIFIED') as any,
        temperature: intel.temperature,
        salesPriority: intel.salesPriority,
        priorityScore: intel.priorityScore,
        priorityReasons: intel.priorityReasons,
        triggerUrgency: intel.triggerUrgency,
        recommendedNextAction: intel.recommendedNextAction,
        calculatedScore: intel.calculatedScore,
        manualOverrideScore: dbLead.isManualScore ? dbLead.currentScore : null,
        manualOverrideReason: dbLead.manualScoreReason,
        scoreHistory: intel.scoreHistory,
        score: intel.scoreBreakdown,
        targetAudience: 'Western Uganda commercial audience',
        advertisingObjective: 'Radio campaign on Boona 91.8 FM',
        advertisingTrigger: 'Seasonal promotion',
        estimatedOpportunityUGX: dbLead.estimatedOpportunityUGX ? Number(dbLead.estimatedOpportunityUGX) : 0,
        assignedUserId: dbLead.assignedUserId,
        assignedSalesperson: dbLead.assignedUser?.name || 'Unassigned',
        notes: dbLead.notes || '',
        isArchived: dbLead.isArchived,
        lastContactedDate: lastContact,
        nextFollowUpDate: nextFollowUp,
        createdAt: dbLead.createdAt.toISOString(),
        updatedAt: dbLead.updatedAt.toISOString(),
      };
    }
  } catch (error) {
    handleServiceDbError(error, 'fetching lead by id');
  }

  const match = inMemoryLeads.find((l) => l.id === id);
  return match || null;
}

/**
 * Create a new Lead with full deterministic intelligence and initial score history
 */
export async function createLead(input: CreateLeadInput, userId?: string): Promise<Lead> {
  const district = input.district?.trim() || 'Mbarara';
  const region = input.region?.trim() || (district.toLowerCase() === 'kampala' ? 'Central (Kampala Route)' : 'Western Uganda');
  const industry = input.industry?.trim() || 'Agribusiness';
  const location = input.location?.trim() || `${district} Town`;
  const phone = input.phone?.trim() || '';
  const estimatedUGX = input.estimatedOpportunityUGX ? Number(input.estimatedOpportunityUGX) : 3500000;
  const tempId = `lead_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
  const now = new Date().toISOString();

  const intel = buildLeadIntelligence({
    id: tempId,
    companyName: input.companyName.trim(),
    industry,
    location,
    district,
    region,
    phone,
    notes: input.notes?.trim(),
    website: input.website?.trim(),
    contactsCount: input.contactName ? 1 : 0,
    pipelineStage: input.pipelineStage || 'NEW',
    advertisingTrigger: input.advertisingTrigger?.trim() || 'Seasonal promotion',
    advertisingObjective: input.advertisingObjective?.trim() || 'Radio campaign on Boona 91.8 FM',
    estimatedOpportunityUGX: estimatedUGX,
    lastContactedDate: input.lastContactedDate || undefined,
    nextFollowUpDate: input.nextFollowUpDate || undefined,
  });

  try {
    let companyId = input.companyId;
    if (!companyId) {
      const normName = normalizeCompanyName(input.companyName);
      const existingComp = await prisma.company.findFirst({
        where: { normalizedName: normName, isArchived: false },
      });
      if (existingComp) {
        companyId = existingComp.id;
      } else {
        const newComp = await prisma.company.create({
          data: {
            name: input.companyName.trim(),
            normalizedName: normName,
            industry,
            headquarters: location,
          },
        });
        companyId = newComp.id;
      }
    }

    const dbLead = await prisma.lead.create({
      data: {
        companyId,
        companyName: input.companyName.trim(),
        contactName: input.contactName?.trim() || null,
        contactTitle: input.contactTitle?.trim() || null,
        industry,
        location,
        district,
        region,
        phone: phone || null,
        email: input.email?.trim() || null,
        website: input.website?.trim() || null,
        source: (input.source || 'MANUAL_IMPORT') as any,
        status: (input.status || 'NEW') as any,
        temperature: (intel.temperature as any),
        currentScore: intel.effectiveScore,
        estimatedOpportunityUGX: BigInt(estimatedUGX),
        assignedUserId: input.assignedUserId || null,
        notes: input.notes?.trim() || null,
      },
      include: {
        assignedUser: { select: { id: true, name: true } },
      },
    });

    try {
      await prisma.auditLog.create({
        data: {
          userId: userId || null,
          entityType: 'LEAD',
          entityId: dbLead.id,
          action: 'CREATE',
          newState: {
            companyName: dbLead.companyName,
            status: dbLead.status,
            score: dbLead.currentScore,
            priority: intel.salesPriority,
          },
        },
      });
    } catch {}

    const created: Lead = {
      id: dbLead.id,
      companyId: dbLead.companyId,
      companyName: dbLead.companyName,
      contactName: dbLead.contactName,
      contactTitle: dbLead.contactTitle,
      industry: dbLead.industry,
      location: dbLead.location || location,
      district: dbLead.district,
      region: dbLead.region,
      phone: dbLead.phone || '',
      email: dbLead.email,
      website: dbLead.website,
      contacts: input.contactName
        ? [
            {
              id: `c_${dbLead.id}`,
              companyId: dbLead.companyId,
              name: input.contactName,
              jobTitle: input.contactTitle || 'Manager',
              phone: phone,
              whatsapp: phone,
              decisionRole: 'DECISION_MAKER',
              preferredLanguage: district.toLowerCase() === 'kampala' ? 'English' : 'Runyankore-Rukiga',
            },
          ]
        : [],
      source: dbLead.source as any,
      status: dbLead.status as any,
      pipelineStage: input.pipelineStage || 'NEW',
      temperature: intel.temperature,
      salesPriority: intel.salesPriority,
      priorityScore: intel.priorityScore,
      priorityReasons: intel.priorityReasons,
      triggerUrgency: intel.triggerUrgency,
      recommendedNextAction: intel.recommendedNextAction,
      calculatedScore: intel.calculatedScore,
      scoreHistory: intel.scoreHistory,
      score: intel.scoreBreakdown,
      targetAudience: 'Western Uganda commercial audience',
      advertisingObjective: input.advertisingObjective || 'Radio campaign on Boona 91.8 FM',
      advertisingTrigger: input.advertisingTrigger || 'Seasonal promotion',
      estimatedOpportunityUGX: estimatedUGX,
      assignedUserId: dbLead.assignedUserId,
      assignedSalesperson: dbLead.assignedUser?.name || input.assignedSalesperson || 'Unassigned',
      notes: dbLead.notes || '',
      isArchived: false,
      createdAt: dbLead.createdAt.toISOString(),
      updatedAt: dbLead.updatedAt.toISOString(),
      lastContactedDate: input.lastContactedDate || undefined,
      nextFollowUpDate: input.nextFollowUpDate || undefined,
    };

    inMemoryLeads.unshift(created);
    return created;
  } catch (error) {
    handleServiceDbError(error, 'creating lead');
  }

  let compId = input.companyId;
  if (!compId) {
    const norm = normalizeCompanyName(input.companyName);
    const existing = INITIAL_COMPANIES.find((c) => c.normalizedName === norm);
    compId = existing ? existing.id : `comp_${Date.now()}`;
  }

  const newLead: Lead = {
    id: tempId,
    companyId: compId,
    companyName: input.companyName.trim(),
    contactName: input.contactName?.trim() || null,
    contactTitle: input.contactTitle?.trim() || 'Manager',
    industry,
    location,
    district,
    region,
    phone,
    email: input.email?.trim() || null,
    website: input.website?.trim() || null,
    contacts: input.contactName
      ? [
          {
            id: `c_${Date.now()}`,
            companyId: compId,
            name: input.contactName.trim(),
            jobTitle: input.contactTitle?.trim() || 'Manager',
            phone,
            whatsapp: phone,
            decisionRole: 'DECISION_MAKER',
            preferredLanguage: district.toLowerCase() === 'kampala' ? 'English' : 'Runyankore-Rukiga',
          },
        ]
      : [],
    source: input.source || 'MANUAL_IMPORT',
    status: input.status || 'NEW',
    pipelineStage: input.pipelineStage || 'NEW',
    temperature: intel.temperature,
    salesPriority: intel.salesPriority,
    priorityScore: intel.priorityScore,
    priorityReasons: intel.priorityReasons,
    triggerUrgency: intel.triggerUrgency,
    recommendedNextAction: intel.recommendedNextAction,
    calculatedScore: intel.calculatedScore,
    scoreHistory: intel.scoreHistory,
    score: intel.scoreBreakdown,
    targetAudience: 'Western Uganda commercial audience',
    advertisingObjective: input.advertisingObjective || 'Radio campaign on Boona 91.8 FM',
    advertisingTrigger: input.advertisingTrigger || 'Seasonal promotion',
    estimatedOpportunityUGX: estimatedUGX,
    assignedUserId: input.assignedUserId || null,
    assignedSalesperson: input.assignedSalesperson || 'Unassigned',
    notes: input.notes?.trim() || '',
    isArchived: false,
    createdAt: now,
    updatedAt: now,
    lastContactedDate: input.lastContactedDate || undefined,
    nextFollowUpDate: input.nextFollowUpDate || undefined,
  };

  inMemoryLeads.unshift(newLead);
  return newLead;
}

/**
 * Recalculate lead deterministic score, update history and priority
 */
export async function recalculateLeadScore(
  id: string,
  userId?: string,
  calculationSource: 'SYSTEM_ENGINE' | 'IMPORT' = 'SYSTEM_ENGINE'
): Promise<Lead | null> {
  const lead = await getLeadById(id);
  if (!lead) return null;

  const previousEffectiveScore = lead.score.totalScore;
  const newBreakdown = calculateDeterministicScore({
    companyName: lead.companyName,
    industry: lead.industry,
    location: lead.location,
    district: lead.district,
    phone: lead.phone,
    notes: lead.notes,
    website: lead.website || undefined,
    contactsCount: lead.contacts?.length || (lead.contactName ? 1 : 0),
    advertisingTrigger: lead.advertisingTrigger,
    advertisingObjective: lead.advertisingObjective,
  });

  const isManual = !!lead.score.isManualOverride;
  const effectiveScore = isManual ? (lead.manualOverrideScore ?? previousEffectiveScore) : newBreakdown.totalScore;
  const newTemp = getTemperatureFromScore(effectiveScore);

  const priorityResult = calculateLeadSalesPriority({
    id: lead.id,
    companyName: lead.companyName,
    qualificationScore: effectiveScore,
    pipelineStage: lead.pipelineStage,
    advertisingTrigger: lead.advertisingTrigger,
    advertisingObjective: lead.advertisingObjective,
    notes: lead.notes,
    lastContactedDate: lead.lastContactedDate,
    nextFollowUpDate: lead.nextFollowUpDate,
    phone: lead.phone,
    contactsCount: lead.contacts?.length || 1,
    estimatedOpportunityUGX: lead.estimatedOpportunityUGX,
  });

  const now = new Date().toISOString();
  const historyEntry: ScoreHistoryEntry = {
    id: `hist_${id}_${Date.now()}`,
    leadId: id,
    previousScore: previousEffectiveScore,
    newScore: effectiveScore,
    breakdown: newBreakdown,
    evidence: newBreakdown.evidence,
    calculatedBy: isManual ? (lead.manualOverrideBy || 'Sales Manager') : 'System Scoring Engine',
    calculationSource: isManual ? 'MANUAL_OVERRIDE' : calculationSource,
    createdAt: now,
  };

  const updatedHistory = [...(lead.scoreHistory || []), historyEntry];

  const updatedLeadData: Lead = {
    ...lead,
    calculatedScore: newBreakdown.totalScore,
    temperature: newTemp,
    salesPriority: priorityResult.priority,
    priorityScore: priorityResult.priorityScore,
    priorityReasons: priorityResult.reasons,
    triggerUrgency: priorityResult.triggerUrgency,
    recommendedNextAction: priorityResult.recommendedNextAction,
    scoreHistory: updatedHistory,
    score: {
      ...newBreakdown,
      totalScore: effectiveScore,
      isManualOverride: isManual,
      manualOverrideReason: lead.score.manualOverrideReason,
    },
    updatedAt: now,
  };

  try {
    await prisma.lead.update({
      where: { id },
      data: {
        currentScore: effectiveScore,
        temperature: newTemp as any,
      },
    });

    try {
      await prisma.auditLog.create({
        data: {
          userId: userId || null,
          entityType: 'LEAD',
          entityId: id,
          action: 'RECALCULATE_SCORE',
          previousState: { score: previousEffectiveScore },
          newState: { score: effectiveScore, temperature: newTemp, priority: priorityResult.priority },
        },
      });
    } catch {}
  } catch (error) {
    handleServiceDbError(error, 'recalculating lead score in DB');
  }

  const idx = inMemoryLeads.findIndex((l) => l.id === id);
  if (idx !== -1) {
    inMemoryLeads[idx] = updatedLeadData;
  }

  return updatedLeadData;
}

/**
 * Manual score override with strict role validation (Only SALES_MANAGER and ADMIN)
 */
export async function manualOverrideScore(
  id: string,
  manualScore: number,
  reason: string,
  userRole: string,
  userId?: string,
  userName?: string
): Promise<Lead> {
  // Enforce server-side authorization
  if (userRole !== 'SALES_MANAGER' && userRole !== 'ADMIN') {
    throw new Error('Unauthorized: Only SALES_MANAGER or ADMIN may override lead scores.');
  }

  if (typeof manualScore !== 'number' || manualScore < 0 || manualScore > 100 || isNaN(manualScore)) {
    throw new Error('Invalid score: Score must be a number between 0 and 100.');
  }

  if (!reason || typeof reason !== 'string' || reason.trim().length < 3) {
    throw new Error('Reason required: A detailed justification is required for manual score override.');
  }

  const lead = await getLeadById(id);
  if (!lead) {
    throw new Error(`Lead with ID ${id} not found.`);
  }

  const previousEffectiveScore = lead.score.totalScore;
  const underlyingCalculatedScore = lead.calculatedScore ?? lead.score.totalScore;
  const newTemp = getTemperatureFromScore(manualScore);
  const now = new Date().toISOString();

  const priorityResult = calculateLeadSalesPriority({
    id: lead.id,
    companyName: lead.companyName,
    qualificationScore: manualScore,
    pipelineStage: lead.pipelineStage,
    advertisingTrigger: lead.advertisingTrigger,
    advertisingObjective: lead.advertisingObjective,
    notes: lead.notes,
    lastContactedDate: lead.lastContactedDate,
    nextFollowUpDate: lead.nextFollowUpDate,
    phone: lead.phone,
    contactsCount: lead.contacts?.length || 1,
    estimatedOpportunityUGX: lead.estimatedOpportunityUGX,
  });

  const historyEntry: ScoreHistoryEntry = {
    id: `hist_ovr_${id}_${Date.now()}`,
    leadId: id,
    previousScore: previousEffectiveScore,
    newScore: manualScore,
    breakdown: {
      ...lead.score,
      totalScore: manualScore,
      isManualOverride: true,
      manualOverrideReason: reason.trim(),
    },
    evidence: [...lead.score.evidence, `Manual override by ${userName || 'Manager'}: ${reason.trim()}`],
    calculatedBy: userName || 'Sales Manager',
    calculationSource: 'MANUAL_OVERRIDE',
    createdAt: now,
  };

  const updatedLead: Lead = {
    ...lead,
    calculatedScore: underlyingCalculatedScore,
    manualOverrideScore: manualScore,
    manualOverrideReason: reason.trim(),
    manualOverrideBy: userName || userId || 'Manager',
    manualOverrideAt: now,
    temperature: newTemp,
    salesPriority: priorityResult.priority,
    priorityScore: priorityResult.priorityScore,
    priorityReasons: [...priorityResult.reasons, `Manual score adjustment: ${reason.trim()}`],
    recommendedNextAction: priorityResult.recommendedNextAction,
    scoreHistory: [...(lead.scoreHistory || []), historyEntry],
    score: {
      ...lead.score,
      totalScore: manualScore,
      isManualOverride: true,
      manualOverrideReason: reason.trim(),
    },
    updatedAt: now,
  };

  try {
    await prisma.lead.update({
      where: { id },
      data: {
        currentScore: manualScore,
        temperature: newTemp as any,
        isManualScore: true,
        manualScoreReason: reason.trim(),
      },
    });

    try {
      await prisma.auditLog.create({
        data: {
          userId: userId || null,
          entityType: 'LEAD',
          entityId: id,
          action: 'MANUAL_OVERRIDE_SCORE',
          previousState: { score: previousEffectiveScore },
          newState: {
            score: manualScore,
            reason: reason.trim(),
            overrideBy: userName || userId,
          },
        },
      });
    } catch {}
  } catch (error) {
    handleServiceDbError(error, 'persisting manual override');
  }

  const idx = inMemoryLeads.findIndex((l) => l.id === id);
  if (idx !== -1) {
    inMemoryLeads[idx] = updatedLead;
  }

  return updatedLead;
}

/**
 * Update an existing Lead and conditionally re-calculate intelligence if qualification fields changed
 */
export async function updateLead(id: string, input: UpdateLeadInput, userId?: string): Promise<Lead | null> {
  const existing = await getLeadById(id);
  if (!existing) return null;

  const now = new Date().toISOString();

  // Check if qualification-relevant fields changed
  const qualificationFieldsChanged = 
    (input.industry !== undefined && input.industry !== existing.industry) ||
    (input.district !== undefined && input.district !== existing.district) ||
    (input.region !== undefined && input.region !== existing.region) ||
    (input.phone !== undefined && input.phone !== existing.phone) ||
    (input.notes !== undefined && input.notes !== existing.notes) ||
    (input.advertisingTrigger !== undefined && input.advertisingTrigger !== existing.advertisingTrigger) ||
    (input.advertisingObjective !== undefined && input.advertisingObjective !== existing.advertisingObjective) ||
    (input.pipelineStage !== undefined && input.pipelineStage !== existing.pipelineStage) ||
    (input.lastContactedDate !== undefined && input.lastContactedDate !== existing.lastContactedDate) ||
    (input.nextFollowUpDate !== undefined && input.nextFollowUpDate !== existing.nextFollowUpDate) ||
    (input.estimatedOpportunityUGX !== undefined && input.estimatedOpportunityUGX !== existing.estimatedOpportunityUGX);

  try {
    const updateData: any = {};
    if (input.companyName !== undefined) updateData.companyName = input.companyName.trim();
    if (input.companyId !== undefined) updateData.companyId = input.companyId || null;
    if (input.contactName !== undefined) updateData.contactName = input.contactName?.trim() || null;
    if (input.contactTitle !== undefined) updateData.contactTitle = input.contactTitle?.trim() || null;
    if (input.industry !== undefined) updateData.industry = input.industry.trim();
    if (input.location !== undefined) updateData.location = input.location?.trim() || null;
    if (input.district !== undefined) updateData.district = input.district.trim();
    if (input.region !== undefined) updateData.region = input.region.trim();
    if (input.phone !== undefined) updateData.phone = input.phone?.trim() || null;
    if (input.email !== undefined) updateData.email = input.email?.trim() || null;
    if (input.website !== undefined) updateData.website = input.website?.trim() || null;
    if (input.source !== undefined) updateData.source = input.source;
    if (input.status !== undefined) updateData.status = input.status;
    if (input.temperature !== undefined) updateData.temperature = input.temperature;
    if (input.estimatedOpportunityUGX !== undefined) {
      updateData.estimatedOpportunityUGX = input.estimatedOpportunityUGX ? BigInt(input.estimatedOpportunityUGX) : null;
    }
    if (input.notes !== undefined) updateData.notes = input.notes?.trim() || null;
    if (input.assignedUserId !== undefined) updateData.assignedUserId = input.assignedUserId || null;
    if (input.isArchived !== undefined) updateData.isArchived = input.isArchived;

    await prisma.lead.update({
      where: { id },
      data: updateData,
    });
  } catch (error) {
    handleServiceDbError(error, 'updating lead in DB');
  }

  // Merge updated fields into in-memory object
  const merged: Lead = {
    ...existing,
    ...(input.companyName !== undefined ? { companyName: input.companyName.trim() } : {}),
    ...(input.companyId !== undefined ? { companyId: input.companyId || null } : {}),
    ...(input.contactName !== undefined ? { contactName: input.contactName?.trim() || null } : {}),
    ...(input.contactTitle !== undefined ? { contactTitle: input.contactTitle?.trim() || null } : {}),
    ...(input.industry !== undefined ? { industry: input.industry.trim() } : {}),
    ...(input.location !== undefined ? { location: input.location?.trim() || '' } : {}),
    ...(input.district !== undefined ? { district: input.district.trim() } : {}),
    ...(input.region !== undefined ? { region: input.region.trim() } : {}),
    ...(input.phone !== undefined ? { phone: input.phone?.trim() || '' } : {}),
    ...(input.email !== undefined ? { email: input.email?.trim() || null } : {}),
    ...(input.website !== undefined ? { website: input.website?.trim() || null } : {}),
    ...(input.source !== undefined ? { source: input.source } : {}),
    ...(input.status !== undefined ? { status: input.status } : {}),
    ...(input.pipelineStage !== undefined ? { pipelineStage: input.pipelineStage } : {}),
    ...(input.estimatedOpportunityUGX !== undefined ? { estimatedOpportunityUGX: Number(input.estimatedOpportunityUGX) || 0 } : {}),
    ...(input.advertisingObjective !== undefined ? { advertisingObjective: input.advertisingObjective?.trim() } : {}),
    ...(input.advertisingTrigger !== undefined ? { advertisingTrigger: input.advertisingTrigger?.trim() } : {}),
    ...(input.westernUgandaRelevance !== undefined ? { westernUgandaRelevance: input.westernUgandaRelevance?.trim() } : {}),
    ...(input.notes !== undefined ? { notes: input.notes?.trim() || '' } : {}),
    ...(input.assignedUserId !== undefined ? { assignedUserId: input.assignedUserId || null } : {}),
    ...(input.assignedSalesperson !== undefined ? { assignedSalesperson: input.assignedSalesperson } : {}),
    ...(input.lossReason !== undefined ? { lossReason: input.lossReason?.trim() } : {}),
    ...(input.isArchived !== undefined ? { isArchived: input.isArchived } : {}),
    ...(input.lastContactedDate !== undefined ? { lastContactedDate: input.lastContactedDate || undefined } : {}),
    ...(input.nextFollowUpDate !== undefined ? { nextFollowUpDate: input.nextFollowUpDate || undefined } : {}),
    updatedAt: now,
  };

  const idx = inMemoryLeads.findIndex((l) => l.id === id);
  if (idx !== -1) {
    inMemoryLeads[idx] = merged;
  }

  // If relevant fields changed and there is no active manual override, recalculate
  if (qualificationFieldsChanged) {
    return recalculateLeadScore(id, userId, 'SYSTEM_ENGINE');
  }

  return merged;
}

/**
 * Get qualification and sales priority metrics for Bento Dashboard
 */
export async function getDashboardQualificationMetrics(userRole?: string, currentUserId?: string) {
  const { leads } = await getLeads({ userRole, currentUserId, limit: 500 });

  const totalLeads = leads.length;
  const hotLeads = leads.filter((l) => l.temperature === 'HOT').length;
  const warmLeads = leads.filter((l) => l.temperature === 'WARM').length;
  const coldLeads = leads.filter((l) => l.temperature === 'COLD').length;
  const qualifiedLeads = leads.filter((l) => l.status === 'QUALIFIED' || l.pipelineStage === 'QUALIFIED' || l.score.totalScore >= 60).length;

  const highPriority = leads.filter((l) => l.salesPriority === 'HIGH').length;
  const mediumPriority = leads.filter((l) => l.salesPriority === 'MEDIUM').length;
  const lowPriority = leads.filter((l) => l.salesPriority === 'LOW').length;

  const unassignedLeads = leads.filter((l) => !l.assignedUserId || l.assignedSalesperson === 'Unassigned').length;

  const now = new Date();
  const requiringFollowUp = leads.filter((l) => {
    if (l.nextFollowUpDate) {
      const d = new Date(l.nextFollowUpDate);
      return d.getTime() <= now.getTime() + (24 * 60 * 60 * 1000); // overdue or due within 24h
    }
    return l.pipelineStage === 'NEW' || l.pipelineStage === 'CONTACTED';
  }).length;

  return {
    totalLeads,
    qualifiedLeads,
    hotLeads,
    warmLeads,
    coldLeads,
    highPriority,
    mediumPriority,
    lowPriority,
    unassignedLeads,
    requiringFollowUp,
  };
}

/**
 * Update lead status with optional reason and audit trail
 */
export async function updateLeadStatus(
  id: string,
  status: LeadStatus,
  reason?: string,
  userId?: string
): Promise<Lead | null> {
  const updateData: UpdateLeadInput = { status };
  if (status === 'UNQUALIFIED' && reason) {
    updateData.lossReason = reason;
  }
  return updateLead(id, updateData, userId);
}

/**
 * Assign or reassign lead with RBAC check
 */
export async function assignLead(
  id: string,
  assignedUserId: string | null,
  assignedSalespersonName: string,
  userRole: string,
  currentUserId?: string
): Promise<Lead | null> {
  if (userRole === 'SALES_REP' && currentUserId) {
    const existing = await getLeadById(id);
    if (existing && existing.assignedUserId && existing.assignedUserId !== currentUserId) {
      throw new Error('SALES_REP cannot reassign leads belonging to other sales representatives.');
    }
  }

  return updateLead(
    id,
    {
      assignedUserId,
      assignedSalesperson: assignedSalespersonName,
    },
    currentUserId
  );
}

/**
 * Archive a Lead (Soft-delete)
 */
export async function archiveLead(id: string, userId?: string): Promise<boolean> {
  const result = await updateLead(id, { isArchived: true }, userId);
  return !!result;
}
