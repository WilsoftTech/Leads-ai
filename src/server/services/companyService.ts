import { prisma, handleServiceDbError } from '../db/client';
import { Company, LeadStatus } from '../../types';
import { INITIAL_COMPANIES, INITIAL_CONTACTS, INITIAL_LEADS, normalizeCompanyName } from '../../data/mockData';

// In-memory store fallback for offline/test environments
export let inMemoryCompanies: Company[] = JSON.parse(JSON.stringify(INITIAL_COMPANIES));

export interface GetCompaniesParams {
  search?: string;
  industry?: string;
  district?: string;
  region?: string;
  isArchived?: boolean | string;
  page?: number;
  limit?: number;
  sortBy?: 'name' | 'createdAt' | 'industry' | 'annualBudgetEstUGX';
  sortOrder?: 'asc' | 'desc';
}

export interface CreateCompanyInput {
  name: string;
  industry: string;
  website?: string | null;
  headquarters?: string | null;
  district?: string | null;
  region?: string | null;
  annualBudgetEstUGX?: number | null;
}

export interface UpdateCompanyInput {
  name?: string;
  industry?: string;
  website?: string | null;
  headquarters?: string | null;
  district?: string | null;
  region?: string | null;
  annualBudgetEstUGX?: number | null;
  isArchived?: boolean;
}

export interface DuplicateCompanyCheckResult {
  isDuplicate: boolean;
  matchedBy: 'NAME' | 'WEBSITE' | null;
  existingCompany?: Company;
  message?: string;
}

export function resetInMemoryCompanies(data?: Company[]): void {
  inMemoryCompanies = data ? JSON.parse(JSON.stringify(data)) : JSON.parse(JSON.stringify(INITIAL_COMPANIES));
}

export function getInMemoryCompanies(): Company[] {
  return inMemoryCompanies;
}

/**
 * Detect duplicate company by normalized name or website
 */
export async function detectCompanyDuplicates(
  name: string,
  website?: string | null,
  excludeId?: string
): Promise<DuplicateCompanyCheckResult> {
  const normName = normalizeCompanyName(name);
  const cleanWebsite = website ? website.trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, '') : null;

  // Try Prisma first
  try {
    const dbMatch = await prisma.company.findFirst({
      where: {
        AND: [
          excludeId ? { id: { not: excludeId } } : {},
          { isArchived: false },
          {
            OR: [
              { normalizedName: normName },
              cleanWebsite ? { website: { contains: cleanWebsite, mode: 'insensitive' } } : {},
            ],
          },
        ],
      },
    });

    if (dbMatch) {
      const isNameMatch = dbMatch.normalizedName === normName;
      return {
        isDuplicate: true,
        matchedBy: isNameMatch ? 'NAME' : 'WEBSITE',
        existingCompany: {
          id: dbMatch.id,
          name: dbMatch.name,
          normalizedName: dbMatch.normalizedName,
          industry: dbMatch.industry,
          website: dbMatch.website,
          headquarters: dbMatch.headquarters,
          annualBudgetEstUGX: dbMatch.annualBudgetEstUGX ? Number(dbMatch.annualBudgetEstUGX) : null,
          isArchived: dbMatch.isArchived,
          createdAt: dbMatch.createdAt.toISOString(),
          updatedAt: dbMatch.updatedAt.toISOString(),
        },
        message: isNameMatch
          ? `A company with a matching name "${dbMatch.name}" already exists.`
          : `A company with website matching "${dbMatch.website}" already exists.`,
      };
    }
  } catch (error) {
    handleServiceDbError(error, 'detecting company duplicates');
    // Fallback to in-memory store in non-production
  }

  // Check in-memory store
  const match = inMemoryCompanies.find((c) => {
    if (excludeId && c.id === excludeId) return false;
    if (c.isArchived) return false;
    if (c.normalizedName === normName) return true;
    if (cleanWebsite && c.website) {
      const existingClean = c.website.trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, '');
      if (existingClean.includes(cleanWebsite) || cleanWebsite.includes(existingClean)) return true;
    }
    return false;
  });

  if (match) {
    const isNameMatch = match.normalizedName === normName;
    return {
      isDuplicate: true,
      matchedBy: isNameMatch ? 'NAME' : 'WEBSITE',
      existingCompany: match,
      message: isNameMatch
        ? `A company with a matching name "${match.name}" already exists.`
        : `A company with website matching "${match.website}" already exists.`,
    };
  }

  return { isDuplicate: false, matchedBy: null };
}

/**
 * Get companies with pagination, filtering, and summary metrics
 */
export async function getCompanies(params: GetCompaniesParams = {}): Promise<{
  companies: Company[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(params.limit) || 20));
  const isArchived = params.isArchived === true || params.isArchived === 'true';
  const search = params.search ? params.search.trim().toLowerCase() : '';
  const industry = params.industry && params.industry !== 'ALL' ? params.industry : undefined;
  const district = params.district && params.district !== 'ALL' ? params.district : undefined;
  const region = params.region && params.region !== 'ALL' ? params.region : undefined;
  const sortBy = params.sortBy || 'createdAt';
  const sortOrder = params.sortOrder || 'desc';

  // Try Prisma
  try {
    const whereClause: any = {
      isArchived,
      ...(industry ? { industry } : {}),
      ...(district ? { district } : {}),
      ...(region ? { region } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { industry: { contains: search, mode: 'insensitive' } },
              { headquarters: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [total, dbCompanies] = await Promise.all([
      prisma.company.count({ where: whereClause }),
      prisma.company.findMany({
        where: whereClause,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          contacts: { where: { isArchived: false } },
          leads: { where: { isArchived: false } },
        },
      }),
    ]);

    const formatted: Company[] = dbCompanies.map((c) => {
      const leadStatusSummary: Record<LeadStatus, number> = {
        NEW: 0,
        QUALIFIED: 0,
        CONTACTED: 0,
        RESPONDED: 0,
        UNQUALIFIED: 0,
      };
      c.leads.forEach((l) => {
        if (leadStatusSummary[l.status as LeadStatus] !== undefined) {
          leadStatusSummary[l.status as LeadStatus]++;
        }
      });

      return {
        id: c.id,
        name: c.name,
        normalizedName: c.normalizedName,
        industry: c.industry,
        website: c.website,
        headquarters: c.headquarters,
        district: c.headquarters || 'Western Uganda',
        region: 'Western Uganda',
        annualBudgetEstUGX: c.annualBudgetEstUGX ? Number(c.annualBudgetEstUGX) : null,
        isArchived: c.isArchived,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
        contactsCount: c.contacts.length,
        leadsCount: c.leads.length,
        leadStatusSummary,
        contacts: c.contacts.map((ct) => ({
          id: ct.id,
          companyId: ct.companyId,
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
        })),
      };
    });

    return {
      companies: formatted,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  } catch (error) {
    handleServiceDbError(error, 'fetching companies');
    // In-memory fallback in non-production
  }

  // Filter in-memory
  let result = inMemoryCompanies.filter((c) => {
    if (c.isArchived !== isArchived) return false;
    if (industry && c.industry !== industry) return false;
    if (district && c.district !== district) return false;
    if (region && c.region !== region) return false;
    if (search) {
      const match =
        c.name.toLowerCase().includes(search) ||
        c.industry.toLowerCase().includes(search) ||
        (c.headquarters && c.headquarters.toLowerCase().includes(search)) ||
        (c.district && c.district.toLowerCase().includes(search));
      if (!match) return false;
    }
    return true;
  });

  // Sort
  result.sort((a, b) => {
    let comparison = 0;
    if (sortBy === 'name') {
      comparison = a.name.localeCompare(b.name);
    } else if (sortBy === 'industry') {
      comparison = a.industry.localeCompare(b.industry);
    } else if (sortBy === 'annualBudgetEstUGX') {
      comparison = (a.annualBudgetEstUGX || 0) - (b.annualBudgetEstUGX || 0);
    } else {
      comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    }
    return sortOrder === 'asc' ? comparison : -comparison;
  });

  const total = result.length;
  const paged = result.slice((page - 1) * limit, page * limit);

  // Attach contact and lead count summaries from in-memory stores
  const enriched = paged.map((c) => {
    const compContacts = INITIAL_CONTACTS.filter((ct) => ct.companyId === c.id && !ct.isArchived);
    const compLeads = INITIAL_LEADS.filter((l) => l.companyId === c.id && !l.isArchived);
    const leadStatusSummary: Record<LeadStatus, number> = {
      NEW: 0,
      QUALIFIED: 0,
      CONTACTED: 0,
      RESPONDED: 0,
      UNQUALIFIED: 0,
    };
    compLeads.forEach((l) => {
      if (leadStatusSummary[l.status] !== undefined) {
        leadStatusSummary[l.status]++;
      }
    });

    return {
      ...c,
      contactsCount: compContacts.length,
      leadsCount: compLeads.length,
      leadStatusSummary,
      contacts: compContacts,
      leads: compLeads,
    };
  });

  return {
    companies: enriched,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit) || 1,
  };
}

/**
 * Get company by ID with associated Contacts, Leads, and Activities
 */
export async function getCompanyById(id: string): Promise<Company | null> {
  // Try Prisma
  try {
    const dbCompany = await prisma.company.findUnique({
      where: { id },
      include: {
        contacts: { where: { isArchived: false }, orderBy: { createdAt: 'desc' } },
        leads: {
          where: { isArchived: false },
          orderBy: { createdAt: 'desc' },
          include: {
            assignedUser: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });

    if (dbCompany) {
      const leadStatusSummary: Record<LeadStatus, number> = {
        NEW: 0,
        QUALIFIED: 0,
        CONTACTED: 0,
        RESPONDED: 0,
        UNQUALIFIED: 0,
      };
      dbCompany.leads.forEach((l) => {
        if (leadStatusSummary[l.status as LeadStatus] !== undefined) {
          leadStatusSummary[l.status as LeadStatus]++;
        }
      });

      return {
        id: dbCompany.id,
        name: dbCompany.name,
        normalizedName: dbCompany.normalizedName,
        industry: dbCompany.industry,
        website: dbCompany.website,
        headquarters: dbCompany.headquarters,
        district: dbCompany.headquarters || 'Western Uganda',
        region: 'Western Uganda',
        annualBudgetEstUGX: dbCompany.annualBudgetEstUGX ? Number(dbCompany.annualBudgetEstUGX) : null,
        isArchived: dbCompany.isArchived,
        createdAt: dbCompany.createdAt.toISOString(),
        updatedAt: dbCompany.updatedAt.toISOString(),
        contactsCount: dbCompany.contacts.length,
        leadsCount: dbCompany.leads.length,
        leadStatusSummary,
        contacts: dbCompany.contacts.map((ct) => ({
          id: ct.id,
          companyId: ct.companyId,
          companyName: dbCompany.name,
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
        })),
        leads: dbCompany.leads.map((l) => ({
          id: l.id,
          companyId: l.companyId,
          companyName: l.companyName,
          contactName: l.contactName,
          contactTitle: l.contactTitle,
          industry: l.industry,
          location: l.location || '',
          district: l.district,
          region: l.region,
          phone: l.phone || '',
          email: l.email,
          website: l.website,
          contacts: [],
          source: l.source as any,
          status: l.status as any,
          pipelineStage: (l.status === 'NEW' ? 'NEW' : 'QUALIFIED') as any,
          temperature: l.temperature as any,
          score: {
            totalScore: l.currentScore,
            marketFit: 15,
            advertisingNeed: 15,
            westernUgandaRelevance: 15,
            companyPotential: 10,
            growthSignals: 8,
            marketingActivity: 8,
            contactAvailability: 4,
            confidence: 0.85,
            evidence: ['Historical CRM record'],
            calculatedAt: l.updatedAt.toISOString(),
          },
          estimatedOpportunityUGX: l.estimatedOpportunityUGX ? Number(l.estimatedOpportunityUGX) : 0,
          assignedUserId: l.assignedUserId,
          assignedSalesperson: l.assignedUser?.name || 'Unassigned',
          notes: l.notes || '',
          isArchived: l.isArchived,
          createdAt: l.createdAt.toISOString(),
          updatedAt: l.updatedAt.toISOString(),
        })),
      };
    }
  } catch (error) {
    handleServiceDbError(error, 'fetching company by id');
    // In-memory fallback in non-production
  }

  const match = inMemoryCompanies.find((c) => c.id === id);
  if (!match) return null;

  const compContacts = INITIAL_CONTACTS.filter((ct) => ct.companyId === match.id && !ct.isArchived);
  const compLeads = INITIAL_LEADS.filter((l) => l.companyId === match.id && !l.isArchived);
  const leadStatusSummary: Record<LeadStatus, number> = {
    NEW: 0,
    QUALIFIED: 0,
    CONTACTED: 0,
    RESPONDED: 0,
    UNQUALIFIED: 0,
  };
  compLeads.forEach((l) => {
    if (leadStatusSummary[l.status] !== undefined) {
      leadStatusSummary[l.status]++;
    }
  });

  return {
    ...match,
    contactsCount: compContacts.length,
    leadsCount: compLeads.length,
    leadStatusSummary,
    contacts: compContacts,
    leads: compLeads,
  };
}

/**
 * Create a new Company
 */
export async function createCompany(input: CreateCompanyInput, userId?: string): Promise<Company> {
  const normName = normalizeCompanyName(input.name);
  const now = new Date().toISOString();

  // Try Prisma
  try {
    const dbCompany = await prisma.company.create({
      data: {
        name: input.name.trim(),
        normalizedName: normName,
        industry: input.industry.trim(),
        website: input.website?.trim() || null,
        headquarters: input.headquarters?.trim() || input.district?.trim() || null,
        annualBudgetEstUGX: input.annualBudgetEstUGX ? BigInt(input.annualBudgetEstUGX) : null,
      },
    });

    // Audit log
    try {
      await prisma.auditLog.create({
        data: {
          userId: userId || null,
          entityType: 'COMPANY',
          entityId: dbCompany.id,
          action: 'CREATE',
          newState: {
            name: dbCompany.name,
            industry: dbCompany.industry,
          },
        },
      });
    } catch {
      // ignore
    }

    const created: Company = {
      id: dbCompany.id,
      name: dbCompany.name,
      normalizedName: dbCompany.normalizedName,
      industry: dbCompany.industry,
      website: dbCompany.website,
      headquarters: dbCompany.headquarters,
      district: input.district || dbCompany.headquarters || 'Western Uganda',
      region: input.region || 'Western Uganda',
      annualBudgetEstUGX: dbCompany.annualBudgetEstUGX ? Number(dbCompany.annualBudgetEstUGX) : null,
      isArchived: dbCompany.isArchived,
      createdAt: dbCompany.createdAt.toISOString(),
      updatedAt: dbCompany.updatedAt.toISOString(),
      contactsCount: 0,
      leadsCount: 0,
      leadStatusSummary: { NEW: 0, QUALIFIED: 0, CONTACTED: 0, RESPONDED: 0, UNQUALIFIED: 0 },
      contacts: [],
      leads: [],
    };

    inMemoryCompanies.unshift(created);
    return created;
  } catch (error) {
    handleServiceDbError(error, 'creating company');
    // In-memory fallback in non-production
  }

  const newCompany: Company = {
    id: `comp_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
    name: input.name.trim(),
    normalizedName: normName,
    industry: input.industry.trim(),
    website: input.website?.trim() || null,
    headquarters: input.headquarters?.trim() || input.district?.trim() || 'Western Uganda',
    district: input.district?.trim() || 'Mbarara',
    region: input.region?.trim() || 'Western Uganda',
    annualBudgetEstUGX: input.annualBudgetEstUGX || null,
    isArchived: false,
    createdAt: now,
    updatedAt: now,
    contactsCount: 0,
    leadsCount: 0,
    leadStatusSummary: { NEW: 0, QUALIFIED: 0, CONTACTED: 0, RESPONDED: 0, UNQUALIFIED: 0 },
    contacts: [],
    leads: [],
  };

  inMemoryCompanies.unshift(newCompany);
  return newCompany;
}

/**
 * Update an existing Company
 */
export async function updateCompany(
  id: string,
  input: UpdateCompanyInput,
  userId?: string
): Promise<Company | null> {
  const normName = input.name ? normalizeCompanyName(input.name) : undefined;
  const now = new Date().toISOString();

  // Try Prisma
  try {
    const updateData: any = {};
    if (input.name !== undefined) {
      updateData.name = input.name.trim();
      updateData.normalizedName = normName;
    }
    if (input.industry !== undefined) updateData.industry = input.industry.trim();
    if (input.website !== undefined) updateData.website = input.website?.trim() || null;
    if (input.headquarters !== undefined) updateData.headquarters = input.headquarters?.trim() || null;
    if (input.annualBudgetEstUGX !== undefined) {
      updateData.annualBudgetEstUGX = input.annualBudgetEstUGX ? BigInt(input.annualBudgetEstUGX) : null;
    }
    if (input.isArchived !== undefined) updateData.isArchived = input.isArchived;

    const dbUpdated = await prisma.company.update({
      where: { id },
      data: updateData,
    });

    // Audit log
    try {
      await prisma.auditLog.create({
        data: {
          userId: userId || null,
          entityType: 'COMPANY',
          entityId: dbUpdated.id,
          action: input.isArchived ? 'ARCHIVE' : 'UPDATE',
          newState: updateData,
        },
      });
    } catch {
      // ignore
    }

    const updated: Company = {
      id: dbUpdated.id,
      name: dbUpdated.name,
      normalizedName: dbUpdated.normalizedName,
      industry: dbUpdated.industry,
      website: dbUpdated.website,
      headquarters: dbUpdated.headquarters,
      district: input.district || dbUpdated.headquarters || 'Western Uganda',
      region: input.region || 'Western Uganda',
      annualBudgetEstUGX: dbUpdated.annualBudgetEstUGX ? Number(dbUpdated.annualBudgetEstUGX) : null,
      isArchived: dbUpdated.isArchived,
      createdAt: dbUpdated.createdAt.toISOString(),
      updatedAt: dbUpdated.updatedAt.toISOString(),
    };

    // Update in-memory
    const idx = inMemoryCompanies.findIndex((c) => c.id === id);
    if (idx !== -1) {
      inMemoryCompanies[idx] = { ...inMemoryCompanies[idx], ...updated };
    }

    return updated;
  } catch (error) {
    handleServiceDbError(error, 'updating company');
    // In-memory fallback in non-production
  }

  const idx = inMemoryCompanies.findIndex((c) => c.id === id);
  if (idx === -1) return null;

  const current = inMemoryCompanies[idx];
  const updated: Company = {
    ...current,
    ...(input.name !== undefined ? { name: input.name.trim(), normalizedName: normName! } : {}),
    ...(input.industry !== undefined ? { industry: input.industry.trim() } : {}),
    ...(input.website !== undefined ? { website: input.website?.trim() || null } : {}),
    ...(input.headquarters !== undefined ? { headquarters: input.headquarters?.trim() || null } : {}),
    ...(input.district !== undefined ? { district: input.district?.trim() || null } : {}),
    ...(input.region !== undefined ? { region: input.region?.trim() || null } : {}),
    ...(input.annualBudgetEstUGX !== undefined ? { annualBudgetEstUGX: input.annualBudgetEstUGX } : {}),
    ...(input.isArchived !== undefined ? { isArchived: input.isArchived } : {}),
    updatedAt: now,
  };

  inMemoryCompanies[idx] = updated;
  return updated;
}

/**
 * Archive a Company (Soft-delete)
 */
export async function archiveCompany(id: string, userId?: string): Promise<boolean> {
  const result = await updateCompany(id, { isArchived: true }, userId);
  return !!result;
}
