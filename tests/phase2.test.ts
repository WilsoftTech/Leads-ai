import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../src/server/app';
import { generateToken, DEMO_USERS } from '../src/server/auth/authService';
import {
  getCompanies,
  createCompany,
  updateCompany,
  archiveCompany,
  detectCompanyDuplicates,
  resetInMemoryCompanies,
} from '../src/server/services/companyService';
import {
  getContacts,
  createContact,
  updateContact,
  archiveContact,
  detectContactDuplicates,
  resetInMemoryContacts,
} from '../src/server/services/contactService';
import {
  getLeads,
  createLead,
  updateLead,
  updateLeadStatus,
  assignLead,
  archiveLead,
  detectLeadDuplicates,
  resetInMemoryLeads,
} from '../src/server/services/leadService';
import {
  getActivities,
  createActivity,
  resetInMemoryActivities,
} from '../src/server/services/activityService';
import {
  parseCsvText,
  previewCsvImport,
  commitCsvImport,
  exportLeadsToCsv,
} from '../src/server/services/importExportService';

process.env.AUTH_SECRET = 'secure_test_auth_secret_for_vitest_runs_only_2026';

describe('Phase 2 — Companies, Contacts, Leads & CRM Core Tests', () => {
  const app = createExpressApp();
  const repUser = DEMO_USERS.find((u) => u.role === 'SALES_REP')!;
  const managerUser = DEMO_USERS.find((u) => u.role === 'SALES_MANAGER')!;
  const adminUser = DEMO_USERS.find((u) => u.role === 'ADMIN')!;

  const repToken = generateToken(repUser);
  const managerToken = generateToken(managerUser);
  const adminToken = generateToken(adminUser);

  beforeEach(() => {
    process.env.AUTH_SECRET = 'secure_test_auth_secret_for_vitest_runs_only_2026';
    resetInMemoryCompanies();
    resetInMemoryContacts();
    resetInMemoryLeads();
    resetInMemoryActivities();
  });

  // ========================================================
  // 1. Companies Unit & Integration
  // ========================================================
  describe('Company Operations', () => {
    it('should list companies with search, district and industry filters', async () => {
      const all = await getCompanies();
      expect(all.total).toBeGreaterThan(0);

      // Search by name
      const searchRes = await getCompanies({ search: 'Telecom' });
      expect(searchRes.companies.length).toBeGreaterThan(0);
      expect(searchRes.companies[0].name.toLowerCase()).toContain('telecom');

      // Filter by district
      const mbararaRes = await getCompanies({ district: 'Mbarara' });
      expect(mbararaRes.companies.every((c) => c.district === 'Mbarara')).toBe(true);

      // Filter by industry
      const agriRes = await getCompanies({ industry: 'Agribusiness' });
      expect(agriRes.companies.every((c) => c.industry === 'Agribusiness')).toBe(true);
    });

    it('should create a new company and detect duplicates by name', async () => {
      const newComp = await createCompany({
        name: 'Kazo Milk Processors Union',
        industry: 'Agribusiness',
        headquarters: 'Kazo Town',
        district: 'Kazo',
        region: 'Western Uganda',
        annualBudgetEstUGX: 30000000,
      });

      expect(newComp.id).toBeDefined();
      expect(newComp.name).toBe('Kazo Milk Processors Union');

      // Duplicate check
      const dupCheck = await detectCompanyDuplicates('Kazo Milk Processors Union');
      expect(dupCheck.isDuplicate).toBe(true);
      expect(dupCheck.matchedBy).toBe('NAME');
    });

    it('should update and soft-archive a company', async () => {
      const comp = await createCompany({
        name: 'Sheema Solar Hub Ltd',
        industry: 'Energy',
        district: 'Sheema',
      });

      const updated = await updateCompany(comp.id, {
        industry: 'Renewable Energy',
      });
      expect(updated?.industry).toBe('Renewable Energy');

      const archived = await archiveCompany(comp.id);
      expect(archived).toBe(true);

      // Verify archived company is filtered out from active list
      const activeList = await getCompanies({ isArchived: false });
      expect(activeList.companies.some((c) => c.id === comp.id)).toBe(false);
    });
  });

  // ========================================================
  // 2. Contacts Unit & Integration
  // ========================================================
  describe('Contact Operations', () => {
    it('should create contact and associate with company', async () => {
      const contact = await createContact({
        companyId: 'comp_01',
        name: 'Kenneth Tumwesigye',
        jobTitle: 'Regional Sales Lead',
        phone: '+256779112233',
        email: 'ktumwesigye@airtel.co.ug',
        decisionRole: 'DECISION_MAKER',
        preferredLanguage: 'Runyankore-Rukiga',
      });

      expect(contact.id).toBeDefined();
      expect(contact.companyId).toBe('comp_01');

      // Verify contact duplicate detection
      const dupCheck = await detectContactDuplicates('+256779112233', 'ktumwesigye@airtel.co.ug');
      expect(dupCheck.isDuplicate).toBe(true);
    });

    it('should update contact details and soft archive', async () => {
      const contact = await createContact({
        name: 'Daphne Kyomugisha',
        jobTitle: 'Marketing Assistant',
        phone: '+256701998877',
        decisionRole: 'INFLUENCER',
      });

      const updated = await updateContact(contact.id, {
        jobTitle: 'Senior Marketing Specialist',
      });
      expect(updated?.jobTitle).toBe('Senior Marketing Specialist');

      const archived = await archiveContact(contact.id);
      expect(archived).toBe(true);
    });
  });

  // ========================================================
  // 3. Leads Unit & Integration
  // ========================================================
  describe('Lead Operations', () => {
    it('should create lead with deterministic score calculation and Western Uganda relevance', async () => {
      const lead = await createLead({
        companyName: 'Mbarara Maize Millers Association',
        industry: 'Agribusiness',
        district: 'Mbarara',
        location: 'Kakoba, Mbarara',
        phone: '+256772884400',
        contactName: 'Deus Byamugisha',
        contactTitle: 'Managing Director',
        estimatedOpportunityUGX: 5000000,
        advertisingObjective: 'Promote grain buying season on Boona FM',
      });

      expect(lead.id).toBeDefined();
      expect(lead.score).toBeDefined();
      expect(lead.score.totalScore).toBeGreaterThan(0);
      expect(lead.temperature).toBeDefined();
      expect(lead.status).toBe('NEW');
    });

    it('should update lead status and transition pipeline stage', async () => {
      const lead = await createLead({
        companyName: 'Ibanda Agro-Seeds Hub',
        industry: 'Agribusiness',
        district: 'Ibanda',
      });

      const updated = await updateLeadStatus(lead.id, 'QUALIFIED');
      expect(updated?.status).toBe('QUALIFIED');

      const contacted = await updateLeadStatus(lead.id, 'CONTACTED');
      expect(contacted?.status).toBe('CONTACTED');
    });

    it('should enforce RBAC on salesperson reassignment', async () => {
      const lead = await createLead({
        companyName: 'Rubirizi Fish Processing Ltd',
        industry: 'FMCG',
        district: 'Rubirizi',
        assignedUserId: 'rep_other_99',
        assignedSalesperson: 'Other Rep',
      });

      // SALES_REP attempting to reassign someone else's lead should fail
      await expect(
        assignLead(lead.id, 'demo_user_rep_1', 'Willis K.', 'SALES_REP', 'demo_user_rep_1')
      ).rejects.toThrow();

      // SALES_MANAGER can reassign any lead
      const reassigned = await assignLead(
        lead.id,
        'demo_user_rep_1',
        'Willis K.',
        'SALES_MANAGER',
        'demo_user_mgr_1'
      );
      expect(reassigned?.assignedSalesperson).toBe('Willis K.');
    });
  });

  // ========================================================
  // 4. Activity Timeline Logging
  // ========================================================
  describe('Activity Logging', () => {
    it('should record activities and retrieve chronological timeline', async () => {
      const act = await createActivity({
        leadId: 'lead_01',
        companyId: 'comp_01',
        type: 'PHONE_CALL',
        subject: 'Introductory call with Grace Atuhaire',
        description: 'Discussed Q3 radio spot flight schedule for Sheema and Bushenyi coverage.',
        outcome: 'CONNECTED',
        performedBy: 'Willis K.',
      });

      expect(act.id).toBeDefined();

      const timeline = await getActivities({ leadId: 'lead_01' });
      expect(timeline.activities.length).toBeGreaterThan(0);
      expect(timeline.activities.some((a) => a.subject === 'Introductory call with Grace Atuhaire')).toBe(true);
    });
  });

  // ========================================================
  // 5. CSV 5-Step Import & Export
  // ========================================================
  describe('CSV Import & Export Engine', () => {
    it('should parse, preview, validate, and detect duplicates in CSV batch', async () => {
      const csvData =
        'Company Name,Industry,District,Location,Phone,Contact Name,Job Title,Est Opportunity UGX,Notes\n' +
        'Western Uganda Telecom (Airtel Regional Channel),Telecom,Mbarara,High Street,+256702118899,Grace Atuhaire,Lead,12000000,Existing telecom\n' +
        'Ntungamo Coffee Mill,Agribusiness,Ntungamo,Ntungamo Town,+256781223344,Julius Muhangi,Manager,4500000,Seasonal coffee campaign\n' +
        ',Missing Name,Mbarara,Location,+256700000000,Person,Role,1000000,Invalid row\n';

      const rows = parseCsvText(csvData);
      expect(rows.length).toBe(3);

      const preview = await previewCsvImport(rows);
      expect(preview.totalRows).toBe(3);
      expect(preview.duplicateCount).toBe(1); // Western Uganda Telecom already in mock data
      expect(preview.validCount).toBe(1); // Ntungamo Coffee Mill
      expect(preview.invalidCount).toBe(1); // Row without company name

      // Commit valid rows
      const commitRes = await commitCsvImport(preview.rows, { skipDuplicates: true });
      expect(commitRes.importedCount).toBe(1);
      expect(commitRes.skippedDuplicatesCount).toBe(1);
      expect(commitRes.errors.length).toBe(1);
    });

    it('should export filtered leads into formatted CSV string', async () => {
      const csvExport = await exportLeadsToCsv({ district: 'Mbarara' });
      expect(csvExport).toContain('Company Name');
      expect(csvExport).toContain('Mbarara');
      expect(csvExport.split('\n').length).toBeGreaterThan(1);
    });
  });

  // ========================================================
  // 6. REST API Endpoints & Supertest HTTP Verification
  // ========================================================
  describe('REST API Endpoints & RBAC Protection', () => {
    it('GET /api/companies should require authentication and return 401 when unauthorized', async () => {
      const res = await request(app).get('/api/companies');
      expect(res.status).toBe(401);
    });

    it('GET /api/companies should return list when authenticated', async () => {
      const res = await request(app)
        .get('/api/companies')
        .set('Authorization', `Bearer ${repToken}`);

      expect(res.status).toBe(200);
      expect(res.body.companies).toBeDefined();
      expect(Array.isArray(res.body.companies)).toBe(true);
    });

    it('POST /api/companies should create company via API', async () => {
      const res = await request(app)
        .post('/api/companies')
        .set('Authorization', `Bearer ${repToken}`)
        .send({
          name: 'Ankole Honey Producers SACCO',
          industry: 'Agribusiness',
          district: 'Bushenyi',
          annualBudgetEstUGX: 18000000,
        });

      expect(res.status).toBe(201);
      expect(res.body.name).toBe('Ankole Honey Producers SACCO');
    });

    it('POST /api/contacts should create contact linked to company via API', async () => {
      const res = await request(app)
        .post('/api/contacts')
        .set('Authorization', `Bearer ${repToken}`)
        .send({
          companyId: 'comp_01',
          name: 'Sarah Komuhangi',
          jobTitle: 'Accounts Manager',
          phone: '+256778990022',
          decisionRole: 'INFLUENCER',
        });

      expect(res.status).toBe(201);
      expect(res.body.name).toBe('Sarah Komuhangi');
    });

    it('POST /api/leads should create lead via API', async () => {
      const res = await request(app)
        .post('/api/leads')
        .set('Authorization', `Bearer ${repToken}`)
        .send({
          companyName: 'Bunyangabu Agro-Inputs',
          industry: 'Agribusiness',
          district: 'Bunyangabu',
          phone: '+256788112244',
          estimatedOpportunityUGX: 3200000,
        });

      expect(res.status).toBe(201);
      expect(res.body.companyName).toBe('Bunyangabu Agro-Inputs');
    });

    it('PATCH /api/leads/:id/status should update lead status via API', async () => {
      const res = await request(app)
        .patch('/api/leads/lead_01/status')
        .set('Authorization', `Bearer ${repToken}`)
        .send({ status: 'CONTACTED' });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('CONTACTED');
    });

    it('POST /api/leads/import/preview and commit should work via API', async () => {
      const previewRes = await request(app)
        .post('/api/leads/import/preview')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({
          rows: [
            {
              companyName: 'Kagadi Rice Millers',
              industry: 'Agribusiness',
              district: 'Kagadi',
              phone: '+256755123456',
              contactName: 'Apollo Tumwebaze',
              estimatedValue: 4000000,
            },
          ],
        });

      expect(previewRes.status).toBe(200);
      expect(previewRes.body.validCount).toBe(1);

      const commitRes = await request(app)
        .post('/api/leads/import/commit')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({
          validatedRows: previewRes.body.rows,
          options: { skipDuplicates: true },
        });

      expect(commitRes.status).toBe(200);
      expect(commitRes.body.importedCount).toBe(1);
    });

    it('GET /api/leads/export should return CSV attachment', async () => {
      const res = await request(app)
        .get('/api/leads/export')
        .set('Authorization', `Bearer ${repToken}`);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.text).toContain('Company Name');
    });
  });
});
