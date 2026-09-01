import {
  CsvImportRowData,
  CsvImportRowValidation,
  CsvImportPreviewResponse,
  CsvImportCommitResponse,
  Lead,
  Company,
  Contact,
} from '../../types';
import { detectCompanyDuplicates, createCompany, getCompanies } from './companyService';
import { detectContactDuplicates, createContact } from './contactService';
import { detectLeadDuplicates, createLead, getLeads, GetLeadsParams } from './leadService';
import { normalizeCompanyName, normalizePhoneNumber } from '../../data/mockData';

/**
 * Parse CSV text into array of object rows
 */
export function parseCsvText(csvText: string): CsvImportRowData[] {
  const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);
  if (lines.length <= 1) return [];

  // Parse header line handling quotes
  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().trim().replace(/[^a-z0-9]/g, ''));
  const rows: CsvImportRowData[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i]);
    if (values.length === 0 || values.every((v) => !v.trim())) continue;

    const rowObj: any = {};
    headers.forEach((h, idx) => {
      rowObj[h] = values[idx] !== undefined ? values[idx].trim() : '';
    });

    // Map header variations
    const companyName =
      rowObj.companyname ||
      rowObj.company ||
      rowObj.businessname ||
      rowObj.organization ||
      values[0] ||
      '';

    const industry =
      rowObj.industry ||
      rowObj.sector ||
      rowObj.category ||
      values[1] ||
      'General';

    const district =
      rowObj.district ||
      rowObj.city ||
      rowObj.town ||
      values[2] ||
      'Mbarara';

    const location =
      rowObj.location ||
      rowObj.address ||
      rowObj.headquarters ||
      values[3] ||
      `${district} Town`;

    const phone =
      rowObj.phone ||
      rowObj.telephonenumber ||
      rowObj.contactphone ||
      rowObj.mobilenumber ||
      values[4] ||
      '';

    const contactName =
      rowObj.contactname ||
      rowObj.contactperson ||
      (rowObj.contactfirstname ? `${rowObj.contactfirstname} ${rowObj.contactlastname || ''}`.trim() : '') ||
      values[5] ||
      '';

    const contactJobTitle =
      rowObj.contactjobtitle ||
      rowObj.jobtitle ||
      rowObj.designation ||
      rowObj.title ||
      values[6] ||
      'Managing Director';

    const estimatedValue =
      Number(
        (rowObj.estimatedopportunityugx ||
          rowObj.estvalue ||
          rowObj.opportunityugx ||
          rowObj.budget ||
          rowObj.estimatedvalue ||
          values[7] ||
          '3500000').toString().replace(/[^0-9]/g, '')
      ) || 3500000;

    const notes =
      rowObj.notes ||
      rowObj.description ||
      rowObj.comment ||
      rowObj.advertisingobjective ||
      values[8] ||
      'Imported via CSV Batch';

    rows.push({
      companyName,
      industry,
      location,
      district,
      region: district.toLowerCase() === 'kampala' ? 'Central (Kampala Route)' : 'Western Uganda',
      website: rowObj.website || rowObj.url || '',
      phone,
      email: rowObj.email || rowObj.contactemail || '',
      contactName,
      contactJobTitle,
      contactPhone: rowObj.contactphone || phone,
      contactEmail: rowObj.contactemail || rowObj.email || '',
      advertisingObjective: rowObj.advertisingobjective || rowObj.campaignobjective || notes,
      advertisingTrigger: rowObj.advertisingtrigger || 'Seasonal promotion',
      estimatedValue,
      notes,
    });
  }

  return rows;
}

/**
 * Split CSV line respecting quoted commas
 */
function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Validate and preview CSV rows with duplicate detection
 */
export async function previewCsvImport(rows: CsvImportRowData[]): Promise<CsvImportPreviewResponse> {
  const validatedRows: CsvImportRowValidation[] = [];
  let validCount = 0;
  let invalidCount = 0;
  let duplicateCount = 0;

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const errors: string[] = [];
    const duplicates: { type: 'COMPANY' | 'CONTACT' | 'LEAD'; message: string; existingId?: string }[] = [];

    // Validation
    if (!r.companyName || r.companyName.trim().length < 2) {
      errors.push('Company Name is required (minimum 2 characters).');
    }

    if (r.phone && r.phone.replace(/[^0-9]/g, '').length < 6) {
      errors.push('Phone number appears invalid (too short).');
    }

    if (r.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email.trim())) {
      errors.push('Invalid email format.');
    }

    // Duplicate Check
    if (r.companyName && errors.length === 0) {
      const compDup = await detectCompanyDuplicates(r.companyName, r.website);
      if (compDup.isDuplicate && compDup.existingCompany) {
        duplicates.push({
          type: 'COMPANY',
          message: compDup.message || `Company "${r.companyName}" already exists in CRM.`,
          existingId: compDup.existingCompany.id,
        });
      }

      if (r.phone) {
        const leadDup = await detectLeadDuplicates(r.companyName, r.phone);
        if (leadDup.isDuplicate && leadDup.existingLead) {
          duplicates.push({
            type: 'LEAD',
            message: leadDup.message || `A lead for "${r.companyName}" already exists.`,
            existingId: leadDup.existingLead.id,
          });
        }
      }
    }

    let status: 'VALID' | 'INVALID' | 'DUPLICATE' = 'VALID';
    if (errors.length > 0) {
      status = 'INVALID';
      invalidCount++;
    } else if (duplicates.length > 0) {
      status = 'DUPLICATE';
      duplicateCount++;
    } else {
      validCount++;
    }

    validatedRows.push({
      rowNumber: i + 1,
      data: r,
      status,
      errors,
      duplicates,
    });
  }

  return {
    totalRows: rows.length,
    validCount,
    invalidCount,
    duplicateCount,
    rows: validatedRows,
  };
}

/**
 * Commit imported CSV rows to database / CRM
 */
export async function commitCsvImport(
  validatedRows: CsvImportRowValidation[],
  options: {
    skipDuplicates?: boolean;
    assignedUserId?: string;
    assignedSalesperson?: string;
  } = {},
  currentUserId?: string
): Promise<CsvImportCommitResponse> {
  let importedCount = 0;
  let skippedDuplicatesCount = 0;
  let companiesCreated = 0;
  let contactsCreated = 0;
  let leadsCreated = 0;
  const errors: { rowNumber: number; message: string }[] = [];

  for (const vr of validatedRows) {
    if (vr.status === 'INVALID') {
      errors.push({ rowNumber: vr.rowNumber, message: vr.errors.join('; ') });
      continue;
    }

    if (vr.status === 'DUPLICATE' && options.skipDuplicates) {
      skippedDuplicatesCount++;
      continue;
    }

    try {
      const d = vr.data;

      // 1. Find or create company
      let companyId: string | undefined;
      const compDup = await detectCompanyDuplicates(d.companyName, d.website);
      if (compDup.isDuplicate && compDup.existingCompany) {
        companyId = compDup.existingCompany.id;
      } else {
        const comp = await createCompany(
          {
            name: d.companyName,
            industry: d.industry || 'Agribusiness',
            website: d.website || null,
            headquarters: d.location || d.district,
            district: d.district || 'Mbarara',
            region: d.region || 'Western Uganda',
            annualBudgetEstUGX: Number(d.estimatedValue) || null,
          },
          currentUserId
        );
        companyId = comp.id;
        companiesCreated++;
      }

      // 2. Create contact if provided
      if (d.contactName && d.contactName.trim()) {
        const contPhone = d.contactPhone || d.phone || '+256700000000';
        const contDup = await detectContactDuplicates(contPhone, d.contactEmail || d.email, companyId);
        if (!contDup.isDuplicate) {
          await createContact(
            {
              companyId,
              companyName: d.companyName,
              name: d.contactName.trim(),
              jobTitle: d.contactJobTitle || 'Manager',
              phone: contPhone,
              email: d.contactEmail || d.email || null,
              whatsapp: contPhone,
              decisionRole: 'DECISION_MAKER',
              preferredLanguage: d.district?.toLowerCase() === 'kampala' ? 'English' : 'Runyankore-Rukiga',
              notes: 'Imported via CSV lead batch',
            },
            currentUserId
          );
          contactsCreated++;
        }
      }

      // 3. Create lead
      await createLead(
        {
          companyId,
          companyName: d.companyName,
          contactName: d.contactName || null,
          contactTitle: d.contactJobTitle || null,
          industry: d.industry || 'Agribusiness',
          location: d.location || `${d.district || 'Mbarara'} Town`,
          district: d.district || 'Mbarara',
          region: d.region || 'Western Uganda',
          phone: d.phone || d.contactPhone || '',
          email: d.email || d.contactEmail || null,
          website: d.website || null,
          source: 'CSV_IMPORT',
          status: 'NEW',
          pipelineStage: 'NEW',
          estimatedOpportunityUGX: Number(d.estimatedValue) || 3500000,
          advertisingObjective: d.advertisingObjective || 'Western Uganda Radio campaign on Boona 91.8 FM',
          advertisingTrigger: d.advertisingTrigger || 'Seasonal promotion',
          notes: d.notes || 'Imported via CSV',
          assignedUserId: options.assignedUserId || 'demo_user_rep_1',
          assignedSalesperson: options.assignedSalesperson || 'Willis K.',
        },
        currentUserId
      );
      leadsCreated++;
      importedCount++;
    } catch (err: any) {
      errors.push({ rowNumber: vr.rowNumber, message: err?.message || 'Failed to import row' });
    }
  }

  return {
    success: errors.length === 0 || importedCount > 0,
    importedCount,
    skippedDuplicatesCount,
    companiesCreated,
    contactsCreated,
    leadsCreated,
    errors,
  };
}

/**
 * Export filtered leads to CSV string
 */
export async function exportLeadsToCsv(params: GetLeadsParams = {}): Promise<string> {
  const result = await getLeads({ ...params, limit: 10000, page: 1 });
  const headers = [
    'Company Name',
    'Industry',
    'District',
    'Region',
    'Location',
    'Phone',
    'Contact Name',
    'Contact Title',
    'Status',
    'Score',
    'Temperature',
    'Estimated Opportunity (UGX)',
    'Assigned Salesperson',
    'Advertising Objective',
    'Advertising Trigger',
    'Notes',
    'Created At',
  ];

  const escapeCsv = (val: any) => `"${(val === undefined || val === null ? '' : String(val)).replace(/"/g, '""')}"`;

  const rows = result.leads.map((l) => [
    escapeCsv(l.companyName),
    escapeCsv(l.industry),
    escapeCsv(l.district),
    escapeCsv(l.region),
    escapeCsv(l.location),
    escapeCsv(l.phone),
    escapeCsv(l.contactName || (l.contacts[0]?.name ?? '')),
    escapeCsv(l.contactTitle || (l.contacts[0]?.jobTitle ?? '')),
    escapeCsv(l.status),
    l.score.totalScore,
    escapeCsv(l.temperature),
    l.estimatedOpportunityUGX,
    escapeCsv(l.assignedSalesperson),
    escapeCsv(l.advertisingObjective || ''),
    escapeCsv(l.advertisingTrigger || ''),
    escapeCsv(l.notes || ''),
    escapeCsv(l.createdAt),
  ]);

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}
