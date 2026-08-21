import { prisma, handleServiceDbError } from '../db/client';
import { Contact, DecisionRole } from '../../types';
import { INITIAL_CONTACTS, INITIAL_COMPANIES, normalizePhoneNumber } from '../../data/mockData';

// In-memory store fallback
let inMemoryContacts: Contact[] = JSON.parse(JSON.stringify(INITIAL_CONTACTS));

export interface GetContactsParams {
  search?: string;
  companyId?: string;
  decisionRole?: string;
  isArchived?: boolean | string;
  page?: number;
  limit?: number;
  sortBy?: 'name' | 'createdAt' | 'jobTitle' | 'companyName';
  sortOrder?: 'asc' | 'desc';
}

export interface CreateContactInput {
  companyId?: string | null;
  companyName?: string | null;
  name: string;
  jobTitle?: string | null;
  phone: string;
  whatsapp?: string | null;
  email?: string | null;
  decisionRole: DecisionRole;
  preferredLanguage?: string | null;
  notes?: string | null;
}

export interface UpdateContactInput {
  companyId?: string | null;
  name?: string;
  jobTitle?: string | null;
  phone?: string;
  whatsapp?: string | null;
  email?: string | null;
  decisionRole?: DecisionRole;
  preferredLanguage?: string | null;
  notes?: string | null;
  isArchived?: boolean;
}

export interface DuplicateContactCheckResult {
  isDuplicate: boolean;
  matchedBy: 'PHONE' | 'EMAIL' | null;
  existingContact?: Contact;
  message?: string;
}

export function resetInMemoryContacts(data?: Contact[]): void {
  inMemoryContacts = data ? JSON.parse(JSON.stringify(data)) : JSON.parse(JSON.stringify(INITIAL_CONTACTS));
}

export function getInMemoryContacts(): Contact[] {
  return inMemoryContacts;
}

/**
 * Detect duplicate contact within same company or system wide by phone/email
 */
export async function detectContactDuplicates(
  phone: string,
  email?: string | null,
  companyId?: string | null,
  excludeId?: string
): Promise<DuplicateContactCheckResult> {
  const normPhone = normalizePhoneNumber(phone);
  const cleanEmail = email ? email.trim().toLowerCase() : null;

  // Try Prisma
  try {
    const dbMatch = await prisma.contact.findFirst({
      where: {
        AND: [
          excludeId ? { id: { not: excludeId } } : {},
          { isArchived: false },
          ...(companyId ? [{ companyId }] : []),
          {
            OR: [
              { normalizedPhone: normPhone },
              { phone: phone.trim() },
              cleanEmail ? { email: { equals: cleanEmail, mode: 'insensitive' } } : {},
            ],
          },
        ],
      },
      include: {
        company: { select: { id: true, name: true } },
      },
    });

    if (dbMatch) {
      const isPhoneMatch = dbMatch.normalizedPhone === normPhone || dbMatch.phone === phone.trim();
      return {
        isDuplicate: true,
        matchedBy: isPhoneMatch ? 'PHONE' : 'EMAIL',
        existingContact: {
          id: dbMatch.id,
          companyId: dbMatch.companyId,
          companyName: dbMatch.company?.name,
          name: dbMatch.name,
          jobTitle: dbMatch.jobTitle,
          phone: dbMatch.phone,
          normalizedPhone: dbMatch.normalizedPhone,
          email: dbMatch.email,
          whatsapp: dbMatch.whatsapp,
          decisionRole: dbMatch.decisionRole as DecisionRole,
          preferredLanguage: dbMatch.preferredLanguage,
          isArchived: dbMatch.isArchived,
          createdAt: dbMatch.createdAt.toISOString(),
          updatedAt: dbMatch.updatedAt.toISOString(),
        },
        message: isPhoneMatch
          ? `A contact with phone number "${dbMatch.phone}" (${dbMatch.name}) already exists${
              dbMatch.company ? ` at ${dbMatch.company.name}` : ''
            }.`
          : `A contact with email "${dbMatch.email}" (${dbMatch.name}) already exists.`,
      };
    }
  } catch (error) {
    handleServiceDbError(error, 'detecting contact duplicates');
    // In-memory fallback in non-production
  }

  // Check in-memory store
  const match = inMemoryContacts.find((ct) => {
    if (excludeId && ct.id === excludeId) return false;
    if (ct.isArchived) return false;
    if (companyId && ct.companyId && ct.companyId !== companyId) return false;
    if (ct.normalizedPhone === normPhone || ct.phone.replace(/[^0-9]/g, '') === normPhone.replace(/[^0-9]/g, '')) {
      return true;
    }
    if (cleanEmail && ct.email && ct.email.trim().toLowerCase() === cleanEmail) {
      return true;
    }
    return false;
  });

  if (match) {
    const isPhoneMatch =
      match.normalizedPhone === normPhone || match.phone.replace(/[^0-9]/g, '') === normPhone.replace(/[^0-9]/g, '');
    return {
      isDuplicate: true,
      matchedBy: isPhoneMatch ? 'PHONE' : 'EMAIL',
      existingContact: match,
      message: isPhoneMatch
        ? `A contact with phone number "${match.phone}" (${match.name}) already exists${
            match.companyName ? ` at ${match.companyName}` : ''
          }.`
        : `A contact with email "${match.email}" (${match.name}) already exists.`,
    };
  }

  return { isDuplicate: false, matchedBy: null };
}

/**
 * Get contacts list with pagination and filters
 */
export async function getContacts(params: GetContactsParams = {}): Promise<{
  contacts: Contact[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(params.limit) || 20));
  const isArchived = params.isArchived === true || params.isArchived === 'true';
  const search = params.search ? params.search.trim().toLowerCase() : '';
  const companyId = params.companyId && params.companyId !== 'ALL' ? params.companyId : undefined;
  const decisionRole = params.decisionRole && params.decisionRole !== 'ALL' ? params.decisionRole : undefined;
  const sortBy = params.sortBy || 'createdAt';
  const sortOrder = params.sortOrder || 'desc';

  // Try Prisma
  try {
    const whereClause: any = {
      isArchived,
      ...(companyId ? { companyId } : {}),
      ...(decisionRole ? { decisionRole } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { jobTitle: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { company: { name: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [total, dbContacts] = await Promise.all([
      prisma.contact.count({ where: whereClause }),
      prisma.contact.findMany({
        where: whereClause,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          company: { select: { id: true, name: true } },
        },
      }),
    ]);

    const formatted: Contact[] = dbContacts.map((ct) => ({
      id: ct.id,
      companyId: ct.companyId,
      companyName: ct.company?.name,
      name: ct.name,
      jobTitle: ct.jobTitle,
      phone: ct.phone,
      normalizedPhone: ct.normalizedPhone,
      email: ct.email,
      whatsapp: ct.whatsapp,
      decisionRole: ct.decisionRole as DecisionRole,
      preferredLanguage: ct.preferredLanguage,
      isArchived: ct.isArchived,
      createdAt: ct.createdAt.toISOString(),
      updatedAt: ct.updatedAt.toISOString(),
    }));

    return {
      contacts: formatted,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  } catch (error) {
    handleServiceDbError(error, 'fetching contacts');
    // In-memory fallback in non-production
  }

  // Filter in-memory
  let result = inMemoryContacts.filter((ct) => {
    if (ct.isArchived !== isArchived) return false;
    if (companyId && ct.companyId !== companyId) return false;
    if (decisionRole && ct.decisionRole !== decisionRole) return false;
    if (search) {
      const match =
        ct.name.toLowerCase().includes(search) ||
        (ct.jobTitle && ct.jobTitle.toLowerCase().includes(search)) ||
        ct.phone.includes(search) ||
        (ct.email && ct.email.toLowerCase().includes(search)) ||
        (ct.companyName && ct.companyName.toLowerCase().includes(search));
      if (!match) return false;
    }
    return true;
  });

  // Sort
  result.sort((a, b) => {
    let comparison = 0;
    if (sortBy === 'name') {
      comparison = a.name.localeCompare(b.name);
    } else if (sortBy === 'jobTitle') {
      comparison = (a.jobTitle || '').localeCompare(b.jobTitle || '');
    } else if (sortBy === 'companyName') {
      comparison = (a.companyName || '').localeCompare(b.companyName || '');
    } else {
      comparison = new Date(a.createdAt || '').getTime() - new Date(b.createdAt || '').getTime();
    }
    return sortOrder === 'asc' ? comparison : -comparison;
  });

  const total = result.length;
  const paged = result.slice((page - 1) * limit, page * limit);

  return {
    contacts: paged,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit) || 1,
  };
}

/**
 * Get contact by ID
 */
export async function getContactById(id: string): Promise<Contact | null> {
  // Try Prisma
  try {
    const dbContact = await prisma.contact.findUnique({
      where: { id },
      include: {
        company: { select: { id: true, name: true, industry: true } },
      },
    });

    if (dbContact) {
      return {
        id: dbContact.id,
        companyId: dbContact.companyId,
        companyName: dbContact.company?.name,
        name: dbContact.name,
        jobTitle: dbContact.jobTitle,
        phone: dbContact.phone,
        normalizedPhone: dbContact.normalizedPhone,
        email: dbContact.email,
        whatsapp: dbContact.whatsapp,
        decisionRole: dbContact.decisionRole as DecisionRole,
        preferredLanguage: dbContact.preferredLanguage,
        isArchived: dbContact.isArchived,
        createdAt: dbContact.createdAt.toISOString(),
        updatedAt: dbContact.updatedAt.toISOString(),
      };
    }
  } catch (error) {
    handleServiceDbError(error, 'fetching contact by id');
    // In-memory fallback in non-production
  }

  const match = inMemoryContacts.find((c) => c.id === id);
  return match || null;
}

/**
 * Create a new Contact
 */
export async function createContact(input: CreateContactInput, userId?: string): Promise<Contact> {
  const normPhone = normalizePhoneNumber(input.phone);
  const now = new Date().toISOString();

  // Try Prisma
  try {
    const dbContact = await prisma.contact.create({
      data: {
        companyId: input.companyId || null,
        name: input.name.trim(),
        jobTitle: input.jobTitle?.trim() || null,
        phone: input.phone.trim(),
        normalizedPhone: normPhone,
        whatsapp: input.whatsapp?.trim() || input.phone.trim(),
        email: input.email?.trim() || null,
        decisionRole: (input.decisionRole || 'DECISION_MAKER') as any,
        preferredLanguage: input.preferredLanguage?.trim() || 'English',
      },
      include: {
        company: { select: { id: true, name: true } },
      },
    });

    // Audit log
    try {
      await prisma.auditLog.create({
        data: {
          userId: userId || null,
          entityType: 'CONTACT',
          entityId: dbContact.id,
          action: 'CREATE',
          newState: {
            name: dbContact.name,
            phone: dbContact.phone,
            companyId: dbContact.companyId,
          },
        },
      });
    } catch {
      // ignore
    }

    const created: Contact = {
      id: dbContact.id,
      companyId: dbContact.companyId,
      companyName: dbContact.company?.name || input.companyName || undefined,
      name: dbContact.name,
      jobTitle: dbContact.jobTitle,
      phone: dbContact.phone,
      normalizedPhone: dbContact.normalizedPhone,
      email: dbContact.email,
      whatsapp: dbContact.whatsapp,
      decisionRole: dbContact.decisionRole as DecisionRole,
      preferredLanguage: dbContact.preferredLanguage,
      isArchived: dbContact.isArchived,
      createdAt: dbContact.createdAt.toISOString(),
      updatedAt: dbContact.updatedAt.toISOString(),
    };

    inMemoryContacts.unshift(created);
    return created;
  } catch (error) {
    handleServiceDbError(error, 'creating contact');
    // In-memory fallback in non-production
  }

  // Find company name for in-memory
  let companyName = input.companyName;
  if (!companyName && input.companyId) {
    const comp = INITIAL_COMPANIES.find((c) => c.id === input.companyId);
    if (comp) companyName = comp.name;
  }

  const newContact: Contact = {
    id: `cont_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
    companyId: input.companyId || null,
    companyName: companyName || undefined,
    name: input.name.trim(),
    jobTitle: input.jobTitle?.trim() || 'Manager',
    phone: input.phone.trim(),
    normalizedPhone: normPhone,
    whatsapp: input.whatsapp?.trim() || input.phone.trim(),
    email: input.email?.trim() || null,
    decisionRole: input.decisionRole || 'DECISION_MAKER',
    preferredLanguage: input.preferredLanguage?.trim() || 'English',
    notes: input.notes?.trim() || null,
    isArchived: false,
    createdAt: now,
    updatedAt: now,
  };

  inMemoryContacts.unshift(newContact);
  return newContact;
}

/**
 * Update an existing Contact
 */
export async function updateContact(
  id: string,
  input: UpdateContactInput,
  userId?: string
): Promise<Contact | null> {
  const normPhone = input.phone ? normalizePhoneNumber(input.phone) : undefined;
  const now = new Date().toISOString();

  // Try Prisma
  try {
    const updateData: any = {};
    if (input.companyId !== undefined) updateData.companyId = input.companyId || null;
    if (input.name !== undefined) updateData.name = input.name.trim();
    if (input.jobTitle !== undefined) updateData.jobTitle = input.jobTitle?.trim() || null;
    if (input.phone !== undefined) {
      updateData.phone = input.phone.trim();
      updateData.normalizedPhone = normPhone;
    }
    if (input.whatsapp !== undefined) updateData.whatsapp = input.whatsapp?.trim() || null;
    if (input.email !== undefined) updateData.email = input.email?.trim() || null;
    if (input.decisionRole !== undefined) updateData.decisionRole = input.decisionRole;
    if (input.preferredLanguage !== undefined) updateData.preferredLanguage = input.preferredLanguage?.trim() || null;
    if (input.isArchived !== undefined) updateData.isArchived = input.isArchived;

    const dbUpdated = await prisma.contact.update({
      where: { id },
      data: updateData,
      include: { company: { select: { id: true, name: true } } },
    });

    // Audit log
    try {
      await prisma.auditLog.create({
        data: {
          userId: userId || null,
          entityType: 'CONTACT',
          entityId: dbUpdated.id,
          action: input.isArchived ? 'ARCHIVE' : 'UPDATE',
          newState: updateData,
        },
      });
    } catch {
      // ignore
    }

    const updated: Contact = {
      id: dbUpdated.id,
      companyId: dbUpdated.companyId,
      companyName: dbUpdated.company?.name,
      name: dbUpdated.name,
      jobTitle: dbUpdated.jobTitle,
      phone: dbUpdated.phone,
      normalizedPhone: dbUpdated.normalizedPhone,
      email: dbUpdated.email,
      whatsapp: dbUpdated.whatsapp,
      decisionRole: dbUpdated.decisionRole as DecisionRole,
      preferredLanguage: dbUpdated.preferredLanguage,
      isArchived: dbUpdated.isArchived,
      createdAt: dbUpdated.createdAt.toISOString(),
      updatedAt: dbUpdated.updatedAt.toISOString(),
    };

    const idx = inMemoryContacts.findIndex((c) => c.id === id);
    if (idx !== -1) {
      inMemoryContacts[idx] = { ...inMemoryContacts[idx], ...updated };
    }

    return updated;
  } catch (error) {
    handleServiceDbError(error, 'updating contact');
    // In-memory fallback in non-production
  }

  const idx = inMemoryContacts.findIndex((c) => c.id === id);
  if (idx === -1) return null;

  const current = inMemoryContacts[idx];
  const updated: Contact = {
    ...current,
    ...(input.companyId !== undefined ? { companyId: input.companyId || null } : {}),
    ...(input.name !== undefined ? { name: input.name.trim() } : {}),
    ...(input.jobTitle !== undefined ? { jobTitle: input.jobTitle?.trim() || null } : {}),
    ...(input.phone !== undefined ? { phone: input.phone.trim(), normalizedPhone: normPhone } : {}),
    ...(input.whatsapp !== undefined ? { whatsapp: input.whatsapp?.trim() || null } : {}),
    ...(input.email !== undefined ? { email: input.email?.trim() || null } : {}),
    ...(input.decisionRole !== undefined ? { decisionRole: input.decisionRole } : {}),
    ...(input.preferredLanguage !== undefined ? { preferredLanguage: input.preferredLanguage?.trim() || null } : {}),
    ...(input.notes !== undefined ? { notes: input.notes?.trim() || null } : {}),
    ...(input.isArchived !== undefined ? { isArchived: input.isArchived } : {}),
    updatedAt: now,
  };

  inMemoryContacts[idx] = updated;
  return updated;
}

/**
 * Archive a Contact (Soft-delete)
 */
export async function archiveContact(id: string, userId?: string): Promise<boolean> {
  const result = await updateContact(id, { isArchived: true }, userId);
  return !!result;
}
