import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../src/server/app';
import { generateToken, DEMO_USERS } from '../src/server/auth/authService';
import {
  setCustomAIResearchProvider,
  MockClaudeProvider,
} from '../src/server/ai/claudeProvider';
import {
  resetInMemorySalesExecutionStore,
  executeSalesBrief,
  executePitchGeneration,
  executeCallPrep,
  executeMeetingPrep,
  executeObjectionAnalysis,
  executeFollowUpGeneration,
  executeMeetingNotesAnalysis,
} from '../src/server/services/salesExecutionService';
import {
  resetInMemoryLeads,
  createLead,
} from '../src/server/services/leadService';

process.env.AUTH_SECRET = 'secure_test_auth_secret_for_vitest_runs_only_2026';

describe('Phase 5: AI Sales Execution Assistant Test Suite', () => {
  const app = createExpressApp();

  const rep1 = DEMO_USERS.find((u) => u.id === 'demo_user_rep_1')!;
  const rep2 = {
    id: 'demo_user_rep_2',
    email: 'darius@boonafm.ug',
    name: 'Darius Muhwezi',
    role: 'SALES_REP' as const,
    monthlyQuotaUGX: 20000000,
  };
  const managerUser = DEMO_USERS.find((u) => u.role === 'SALES_MANAGER')!;

  const rep1Token = generateToken(rep1);
  const rep2Token = generateToken(rep2);
  const managerToken = generateToken(managerUser);

  let testLeadRep1: any;
  let testLeadRep2: any;

  beforeEach(async () => {
    process.env.AUTH_SECRET = 'secure_test_auth_secret_for_vitest_runs_only_2026';
    setCustomAIResearchProvider(new MockClaudeProvider());
    resetInMemorySalesExecutionStore();
    resetInMemoryLeads();

    testLeadRep1 = await createLead({
      companyName: 'Kigezi Highland Tea Processors Ltd',
      industry: 'Agriculture & Processing',
      district: 'Kabale',
      region: 'Kigezi',
      location: 'Kabale Industrial Road',
      phone: '+256 772 111222',
      email: 'sales@kigezitea.ug',
      source: 'FIELD_SCOUT',
      assignedSalesperson: rep1.name,
      assignedUserId: rep1.id,
      advertisingTrigger: 'Seasonal Tea Harvesting Season Promotion',
      advertisingObjective: 'Recruit smallholder outgrowers across Rubanda and Rukiga',
      estimatedOpportunityUGX: 18000000,
    });

    testLeadRep2 = await createLead({
      companyName: 'Ankole Dairy Cooperative Union',
      industry: 'Dairy & Agriculture',
      district: 'Mbarara',
      region: 'Ankole',
      location: 'Mbarara Town',
      phone: '+256 701 999888',
      email: 'info@adcu.co.ug',
      source: 'INBOUND',
      assignedSalesperson: rep2.name,
      assignedUserId: rep2.id,
      advertisingTrigger: 'New UHT Milk Product Launch',
      advertisingObjective: 'Township retail awareness and farmer supply expansion',
      estimatedOpportunityUGX: 25000000,
    });
  });

  it('1. Generates structured AI Sales Brief answering 7 core sales execution questions', async () => {
    const record = await executeSalesBrief(testLeadRep1.id, {
      userRole: 'SALES_REP',
      userId: rep1.id,
      userName: rep1.name,
    });

    expect(record.artifactType).toBe('SALES_BRIEF');
    expect(record.leadId).toBe(testLeadRep1.id);
    expect(record.content).toBeDefined();

    const brief = record.content as any;
    expect(brief.prospectSummary).toContain('Kigezi Highland Tea');
    expect(brief.whyThisLead).toBeTruthy();
    expect(brief.whyNow.triggers.length).toBeGreaterThan(0);
    expect(brief.whatToSell.primaryProduct).toBe('SPOT_CAMPAIGN');
    expect(brief.whatToSay.personalizedOpening).toBeTruthy();
    expect(brief.whatToAsk.length).toBeGreaterThan(0);
    expect(brief.whatCouldGoWrong.length).toBeGreaterThan(0);
    expect(brief.whatNext.recommendedNextAction).toBeTruthy();
  });

  it('2. Generates personalized WhatsApp message draft with Ugandan business tone', async () => {
    const record = await executePitchGeneration(testLeadRep1.id, 'WHATSAPP_DRAFT', {
      userRole: 'SALES_REP',
      userId: rep1.id,
      userName: rep1.name,
    });

    expect(record.artifactType).toBe('PITCH');
    const pitch = record.content as any;
    expect(pitch.format).toBe('WHATSAPP_DRAFT');
    expect(pitch.channel).toBe('WHATSAPP');
    expect(pitch.body).toContain('Boona FM');
    expect(pitch.callToAction).toBeTruthy();
  });

  it('3. Generates formal commercial email pitch with subject line and signature', async () => {
    const record = await executePitchGeneration(testLeadRep1.id, 'EMAIL_DRAFT', {
      userRole: 'SALES_REP',
      userId: rep1.id,
      userName: rep1.name,
    });

    const pitch = record.content as any;
    expect(pitch.format).toBe('EMAIL_DRAFT');
    expect(pitch.subject).toContain('Boona FM');
    expect(pitch.body).toBeTruthy();
    expect(pitch.signature).toContain(rep1.name);
  });

  it('4. Generates live Phone Call Prep sheet with 15-second opening hook', async () => {
    const record = await executeCallPrep(testLeadRep1.id, {
      userRole: 'SALES_REP',
      userId: rep1.id,
      userName: rep1.name,
    });

    expect(record.artifactType).toBe('CALL_PREP');
    const prep = record.content as any;
    expect(prep.openingLine).toBeTruthy();
    expect(prep.discoveryQuestions.length).toBeGreaterThan(0);
    expect(prep.desiredNextStep).toBeTruthy();
  });

  it('5. Generates structured Meeting Preparation guide with timed agenda', async () => {
    const record = await executeMeetingPrep(testLeadRep1.id, {
      userRole: 'SALES_REP',
      userId: rep1.id,
      userName: rep1.name,
    });

    expect(record.artifactType).toBe('MEETING_PREP');
    const meeting = record.content as any;
    expect(meeting.recommendedAgenda.length).toBeGreaterThan(1);
    expect(meeting.recommendedAgenda[0].durationMinutes).toBeGreaterThan(0);
    expect(meeting.desiredOutcome).toBeTruthy();
  });

  it('6. Analyzes prospect objection and suggests verbal response and follow-up question', async () => {
    const record = await executeObjectionAnalysis(
      testLeadRep1.id,
      'Your rates are too high compared to local flyers',
      'PRICE',
      {
        userRole: 'SALES_REP',
        userId: rep1.id,
        userName: rep1.name,
      }
    );

    expect(record.artifactType).toBe('OBJECTION_ANALYSIS');
    const analysis = record.content as any;
    expect(analysis.objectionCategory).toBe('PRICE');
    expect(analysis.likelyMeaning).toBeTruthy();
    expect(analysis.suggestedResponse).toBeTruthy();
    expect(analysis.followUpQuestion).toBeTruthy();
  });

  it('7. Generates smart follow-up message with reinforced value proposition', async () => {
    const record = await executeFollowUpGeneration(testLeadRep1.id, {
      channel: 'WHATSAPP',
      lastInteractionNotes: 'Client interested in morning spots',
      userRole: 'SALES_REP',
      userId: rep1.id,
      userName: rep1.name,
    });

    expect(record.artifactType).toBe('FOLLOW_UP_DRAFT');
    const followUp = record.content as any;
    expect(followUp.messageDraft).toBeTruthy();
    expect(followUp.recommendedTiming).toBeTruthy();
  });

  it('8. Analyzes post-meeting notes and extracts commitments and action items', async () => {
    const record = await executeMeetingNotesAnalysis(
      testLeadRep1.id,
      'Met GM in Kabale. Agreed to do 20 spots next month. Need to send quote by Friday.',
      {
        userRole: 'SALES_REP',
        userId: rep1.id,
        userName: rep1.name,
      }
    );

    expect(record.artifactType).toBe('MEETING_NOTES_ANALYSIS');
    const notesAnalysis = record.content as any;
    expect(notesAnalysis.summary).toBeTruthy();
    expect(notesAnalysis.actionItems.length).toBeGreaterThan(0);
    expect(notesAnalysis.commitmentsMade.length).toBeGreaterThan(0);
  });

  it('9. Enforces RBAC & tenant isolation: Sales rep cannot access another rep lead', async () => {
    // Rep 1 attempting to execute sales assistant on Rep 2 lead
    const res = await request(app)
      .post(`/api/leads/${testLeadRep2.id}/ai/sales-brief`)
      .set('Authorization', `Bearer ${rep1Token}`)
      .send({});

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('10. Allows Sales Manager to view and generate sales brief for any rep lead', async () => {
    const res = await request(app)
      .post(`/api/leads/${testLeadRep2.id}/ai/sales-brief`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({});

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.record.artifactType).toBe('SALES_BRIEF');
  });

  it('11. Guarantees Zero-Mutation of CRM core fields during Phase 5 execution', async () => {
    const originalScore = testLeadRep1.calculatedScore;
    const originalTemperature = testLeadRep1.temperature;
    const originalPriority = testLeadRep1.salesPriority;
    const originalStatus = testLeadRep1.status;
    const originalStage = testLeadRep1.pipelineStage;

    await request(app)
      .post(`/api/leads/${testLeadRep1.id}/ai/sales-brief`)
      .set('Authorization', `Bearer ${rep1Token}`)
      .send({});

    await request(app)
      .post(`/api/leads/${testLeadRep1.id}/ai/pitch`)
      .set('Authorization', `Bearer ${rep1Token}`)
      .send({ format: 'WHATSAPP_DRAFT' });

    // Verify lead in database / memory
    const { getLeadById } = await import('../src/server/services/leadService');
    const leadAfter = await getLeadById(testLeadRep1.id);

    expect(leadAfter?.calculatedScore).toBe(originalScore);
    expect(leadAfter?.temperature).toBe(originalTemperature);
    expect(leadAfter?.salesPriority).toBe(originalPriority);
    expect(leadAfter?.status).toBe(originalStatus);
    expect(leadAfter?.pipelineStage).toBe(originalStage);
  });
});
