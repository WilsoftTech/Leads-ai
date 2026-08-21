import Anthropic from '@anthropic-ai/sdk';
import { AI_CONFIG, getAnthropicApiKey, isAnthropicKeyConfigured, AIConfigurationError } from './config';
import { LeadResearchContext, ResearchExecutionResult, StructuredSalesBrief } from './types';
import { buildResearchSystemPrompt, buildResearchUserPrompt } from './promptBuilder';
import { validateStructuredSalesBrief } from './schema';
import { SalesAssembledContext } from './salesContextBuilder';
import {
  AISalesExecutionBrief,
  AISalesExecutionBriefSchema,
  PitchArtifact,
  PitchArtifactSchema,
  CallPreparationArtifact,
  CallPreparationArtifactSchema,
  MeetingPreparationArtifact,
  MeetingPreparationArtifactSchema,
  ObjectionAnalysisArtifact,
  ObjectionAnalysisArtifactSchema,
  FollowUpDraftArtifact,
  FollowUpDraftArtifactSchema,
  MeetingNotesAnalysisArtifact,
  MeetingNotesAnalysisArtifactSchema,
  PitchFormat,
  ObjectionCategory,
} from './salesSchema';
import { AISalesManagerBriefSchema, ValidatedAISalesManagerBrief } from './salesManagerSchema';
import { AIOptimizationBriefSchema, ValidatedAIOptimizationBrief } from './optimizationSchema';
import {
  PROMPT_VERSIONS,
  buildSalesExecutionSystemPrompt,
  buildSalesBriefPrompt,
  buildPitchPrompt,
  buildCallPrepPrompt,
  buildMeetingPrepPrompt,
  buildObjectionPrompt,
  buildFollowUpPrompt,
  buildMeetingNotesAnalysisPrompt,
} from './salesPromptBuilder';
import { ProductServiceType } from '../../types';

export interface AIResearchProvider {
  name: string;
  research(context: LeadResearchContext): Promise<ResearchExecutionResult>;
  // Phase 5 Extended Methods
  generateSalesBrief?(context: SalesAssembledContext): Promise<{ brief: AISalesExecutionBrief; promptVersion: string; model: string }>;
  generatePitch?(context: SalesAssembledContext, format: PitchFormat, options?: { selectedProduct?: ProductServiceType; customObjective?: string; targetContactName?: string }): Promise<{ pitch: PitchArtifact; promptVersion: string; model: string }>;
  generateCallPrep?(context: SalesAssembledContext): Promise<{ callPrep: CallPreparationArtifact; promptVersion: string; model: string }>;
  generateMeetingPrep?(context: SalesAssembledContext): Promise<{ meetingPrep: MeetingPreparationArtifact; promptVersion: string; model: string }>;
  analyzeObjection?(context: SalesAssembledContext, objectionText: string, category?: ObjectionCategory): Promise<{ analysis: ObjectionAnalysisArtifact; promptVersion: string; model: string }>;
  generateFollowUp?(context: SalesAssembledContext, options?: { channel?: 'WHATSAPP' | 'EMAIL' | 'PHONE' | 'IN_PERSON'; lastInteractionNotes?: string }): Promise<{ followUp: FollowUpDraftArtifact; promptVersion: string; model: string }>;
  analyzeMeetingNotes?(context: SalesAssembledContext, notes: string): Promise<{ analysis: MeetingNotesAnalysisArtifact; promptVersion: string; model: string }>;
  // Phase 6 Sales Manager Brief
  generateSalesManagerBrief?(context: any): Promise<{ brief: ValidatedAISalesManagerBrief; promptVersion: string; model: string }>;
  // Phase 7 Sales Performance & Optimization Brief
  generateOptimizationBrief?(context: any): Promise<{ brief: ValidatedAIOptimizationBrief; promptVersion: string; model: string }>;
}

function cleanAndParseJson(rawText: string): unknown {
  let jsonStr = rawText.trim();
  if (jsonStr.startsWith('```json')) {
    jsonStr = jsonStr.replace(/^```json\s*/, '').replace(/\s*```$/, '');
  } else if (jsonStr.startsWith('```')) {
    jsonStr = jsonStr.replace(/^```\s*/, '').replace(/\s*```$/, '');
  }

  try {
    return JSON.parse(jsonStr);
  } catch (parseErr: any) {
    throw new Error(`Claude returned non-parseable JSON: ${parseErr.message}`);
  }
}

/**
 * Standard Anthropic Claude Provider using the official @anthropic-ai/sdk.
 * Executes server-side business intelligence research with strict JSON schema enforcement.
 */
export class ClaudeAnthropicProvider implements AIResearchProvider {
  public readonly name = 'ClaudeAnthropicProvider';
  private client: Anthropic | null = null;

  private getClient(): Anthropic {
    if (!this.client) {
      const apiKey = getAnthropicApiKey();
      this.client = new Anthropic({
        apiKey,
        timeout: AI_CONFIG.timeoutMs,
      });
    }
    return this.client;
  }

  private async executeClaudeCall(systemPrompt: string, userPrompt: string): Promise<string> {
    const client = this.getClient();
    try {
      const response = await client.messages.create({
        model: AI_CONFIG.model,
        max_tokens: AI_CONFIG.maxOutputTokens,
        temperature: AI_CONFIG.temperature,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
      });

      const contentBlock = response.content[0];
      if (contentBlock && contentBlock.type === 'text') {
        return contentBlock.text;
      }
      return '';
    } catch (err: any) {
      if (err.status === 401 || err.message?.includes('401')) {
        throw new AIConfigurationError('Anthropic API authentication failed. Please check ANTHROPIC_API_KEY configuration.');
      }
      if (err.status === 429 || err.message?.includes('429')) {
        throw new Error('Claude rate limit reached. Please retry in a few moments.');
      }
      if (err.status === 529 || err.status === 503) {
        throw new Error('Claude service is temporarily overloaded. Please retry.');
      }
      throw new Error(`Claude execution failed: ${err.message || 'Unknown provider error'}`);
    }
  }

  async research(context: LeadResearchContext): Promise<ResearchExecutionResult> {
    const startTime = Date.now();
    const systemPrompt = buildResearchSystemPrompt();
    const userPrompt = buildResearchUserPrompt(context);

    const rawText = await this.executeClaudeCall(systemPrompt, userPrompt);
    const parsedJson = cleanAndParseJson(rawText);
    const validatedBrief = validateStructuredSalesBrief(parsedJson);
    const durationMs = Date.now() - startTime;

    return {
      brief: validatedBrief as StructuredSalesBrief,
      model: AI_CONFIG.model,
      tokensUsed: {},
      durationMs,
    };
  }

  async generateSalesBrief(context: SalesAssembledContext) {
    const system = buildSalesExecutionSystemPrompt();
    const user = buildSalesBriefPrompt(context);
    const raw = await this.executeClaudeCall(system, user);
    const parsed = cleanAndParseJson(raw);
    const validated = AISalesExecutionBriefSchema.parse(parsed);
    return {
      brief: validated,
      promptVersion: PROMPT_VERSIONS.SALES_BRIEF,
      model: AI_CONFIG.model,
    };
  }

  async generatePitch(
    context: SalesAssembledContext,
    format: PitchFormat,
    options?: { selectedProduct?: ProductServiceType; customObjective?: string; targetContactName?: string }
  ) {
    const system = buildSalesExecutionSystemPrompt();
    const user = buildPitchPrompt(context, format, options);
    const raw = await this.executeClaudeCall(system, user);
    const parsed = cleanAndParseJson(raw);
    const validated = PitchArtifactSchema.parse(parsed);
    return {
      pitch: validated,
      promptVersion: PROMPT_VERSIONS.PITCH,
      model: AI_CONFIG.model,
    };
  }

  async generateCallPrep(context: SalesAssembledContext) {
    const system = buildSalesExecutionSystemPrompt();
    const user = buildCallPrepPrompt(context);
    const raw = await this.executeClaudeCall(system, user);
    const parsed = cleanAndParseJson(raw);
    const validated = CallPreparationArtifactSchema.parse(parsed);
    return {
      callPrep: validated,
      promptVersion: PROMPT_VERSIONS.CALL_PREP,
      model: AI_CONFIG.model,
    };
  }

  async generateMeetingPrep(context: SalesAssembledContext) {
    const system = buildSalesExecutionSystemPrompt();
    const user = buildMeetingPrepPrompt(context);
    const raw = await this.executeClaudeCall(system, user);
    const parsed = cleanAndParseJson(raw);
    const validated = MeetingPreparationArtifactSchema.parse(parsed);
    return {
      meetingPrep: validated,
      promptVersion: PROMPT_VERSIONS.MEETING_PREP,
      model: AI_CONFIG.model,
    };
  }

  async analyzeObjection(context: SalesAssembledContext, objectionText: string, category?: ObjectionCategory) {
    const system = buildSalesExecutionSystemPrompt();
    const user = buildObjectionPrompt(context, objectionText, category);
    const raw = await this.executeClaudeCall(system, user);
    const parsed = cleanAndParseJson(raw);
    const validated = ObjectionAnalysisArtifactSchema.parse(parsed);
    return {
      analysis: validated,
      promptVersion: PROMPT_VERSIONS.OBJECTION,
      model: AI_CONFIG.model,
    };
  }

  async generateFollowUp(context: SalesAssembledContext, options?: { channel?: 'WHATSAPP' | 'EMAIL' | 'PHONE' | 'IN_PERSON'; lastInteractionNotes?: string }) {
    const system = buildSalesExecutionSystemPrompt();
    const user = buildFollowUpPrompt(context, options);
    const raw = await this.executeClaudeCall(system, user);
    const parsed = cleanAndParseJson(raw);
    const validated = FollowUpDraftArtifactSchema.parse(parsed);
    return {
      followUp: validated,
      promptVersion: PROMPT_VERSIONS.FOLLOW_UP,
      model: AI_CONFIG.model,
    };
  }

  async analyzeMeetingNotes(context: SalesAssembledContext, notes: string) {
    const system = buildSalesExecutionSystemPrompt();
    const user = buildMeetingNotesAnalysisPrompt(context, notes);
    const raw = await this.executeClaudeCall(system, user);
    const parsed = cleanAndParseJson(raw);
    const validated = MeetingNotesAnalysisArtifactSchema.parse(parsed);
    return {
      analysis: validated,
      promptVersion: PROMPT_VERSIONS.MEETING_NOTES,
      model: AI_CONFIG.model,
    };
  }

  async generateSalesManagerBrief(context: any) {
    const system = `You are the Boona FM Commercial Sales Management AI Advisory Engine for Western Uganda radio advertising. You analyze deterministic sales radar metrics, pipeline health data, and rep performance to provide decision support for sales leadership. You never mutate records. Your output is strictly advisory. Return only valid JSON conforming to the schema.`;
    const user = `Generate an Executive AI Sales Manager Daily Brief based on the following deterministic CRM data:
Context: ${JSON.stringify(context, null, 2)}

Respond with a JSON object matching this schema:
{
  "summary": "High-level strategic digest of today's commercial landscape across Western Uganda",
  "priorities": [{"title": "...", "rationale": "...", "targetAccount": "...", "expectedValueUGX": 5000000, "suggestedAction": "..."}],
  "risks": [{"title": "...", "severity": "HIGH", "accountOrTerritory": "...", "evidence": "...", "mitigationAdvice": "..."}],
  "opportunities": [{"title": "...", "potentialUGX": 7500000, "targetAccount": "...", "keyTrigger": "...", "strategy": "..."}],
  "territoryInsights": [{"territory": "...", "status": "...", "observation": "...", "recommendation": "..."}],
  "activityInsights": [{"observation": "...", "metricContext": "...", "recommendation": "..."}],
  "recommendations": [{"category": "CLOSING_PUSH", "action": "...", "impact": "...", "owner": "..."}],
  "uncertainties": ["..."],
  "confidence": "HIGH",
  "isAdvisory": true
}`;
    const raw = await this.executeClaudeCall(system, user);
    const parsed = cleanAndParseJson(raw);
    const validated = AISalesManagerBriefSchema.parse(parsed);
    return {
      brief: validated,
      promptVersion: 'v1.0.0-sales-manager-brief',
      model: AI_CONFIG.model,
    };
  }

  async generateOptimizationBrief(context: any) {
    const system = `You are the Boona FM Sales Performance & Optimization AI Advisor for Western Uganda broadcast radio sales operations. You analyze historical conversion funnels, win/loss telemetry, lead score calibration, radar accuracy, and rep performance to propose evidence-grounded hypotheses, sales experiments, and revenue optimization strategies. You NEVER mutate CRM records. Your output is strictly advisory. Return only valid JSON conforming to the schema.`;
    const user = `Generate an Executive Sales Performance Optimization Brief based on the following deterministic analytical dataset:
Context: ${JSON.stringify(context, null, 2)}

Respond with a JSON object matching this schema:
{
  "period": "...",
  "executiveSummary": "Concise, data-grounded overview of revenue drivers and conversion trends",
  "observedPatterns": [
    {
      "title": "...",
      "evidence": "...",
      "sampleSize": 10,
      "period": "...",
      "confidence": "HIGH",
      "limitation": "..."
    }
  ],
  "performanceRisks": [
    {
      "title": "...",
      "severity": "HIGH",
      "evidence": "...",
      "potentialImpact": "...",
      "mitigation": "..."
    }
  ],
  "optimizationOpportunities": [
    {
      "title": "...",
      "area": "...",
      "rationale": "...",
      "expectedLift": "...",
      "prerequisite": "..."
    }
  ],
  "hypotheses": [
    {
      "statement": "...",
      "dataPoints": ["..."],
      "testMethod": "..."
    }
  ],
  "recommendedExperiments": [
    {
      "id": "exp_1",
      "title": "...",
      "hypothesis": "...",
      "baseline": "...",
      "metric": "...",
      "target": "...",
      "durationDays": 14,
      "ownerRole": "SALES_MANAGER",
      "status": "PROPOSED",
      "rationale": "...",
      "risks": "...",
      "isReversible": true
    }
  ],
  "uncertainties": ["..."],
  "confidence": "HIGH",
  "isAdvisory": true
}`;
    const raw = await this.executeClaudeCall(system, user);
    const parsed = cleanAndParseJson(raw);
    const validated = AIOptimizationBriefSchema.parse(parsed);
    return {
      brief: validated,
      promptVersion: 'v1.0.0-sales-optimization-brief',
      model: AI_CONFIG.model,
    };
  }
}

/**
 * Deterministic Mock Claude Provider for zero-cost testing, CI/CD, and offline operations.
 * Fully conforms to the structured JSON schema and guarantees 100% test reproducibility.
 */
export class MockClaudeProvider implements AIResearchProvider {
  public readonly name = 'MockClaudeProvider (Offline / Test Mode)';

  async research(context: LeadResearchContext): Promise<ResearchExecutionResult> {
    const startTime = Date.now();
    const isKampala = (context.district || '').toLowerCase().includes('kampala');
    const isAgri = (context.industry || '').toLowerCase().includes('agri') || (context.industry || '').toLowerCase().includes('farm');
    const isEdu = (context.industry || '').toLowerCase().includes('edu') || (context.industry || '').toLowerCase().includes('school');
    const isHealth = (context.industry || '').toLowerCase().includes('health') || (context.industry || '').toLowerCase().includes('hospital');

    const primarySubRegion = isKampala ? 'Ankole & Kigezi Regional Corridors' : `${context.district} & Greater Western Region`;

    const brief: StructuredSalesBrief = {
      companyOverview: {
        summary: `${context.companyName} is an active enterprise operating in the ${context.industry} sector, serving customers across ${context.district} and the greater Western Uganda trade corridor.`,
        industry: context.industry,
        locations: [context.district, 'Mbarara', 'Bushenyi', 'Rukungiri'].filter(Boolean),
        targetCustomers: isAgri
          ? 'Smallholder farmers, agro-dealers, commercial tea/coffee estates, and cooperative unions.'
          : isEdu
          ? 'Parents, secondary school leavers, and vocational trainees across Western Uganda.'
          : isHealth
          ? 'Patients, families, clinic operators, and regional health insurance holders.'
          : 'Mass-market consumers, township retail shoppers, SACCO members, and local businesses.',
      },
      businessSignals: [
        {
          signal: `Active operations confirmed in ${context.district} within the ${context.industry} commercial ecosystem.`,
          classification: 'FACT',
          evidence: `Verified CRM registration and local district business presence in ${context.district}.`,
          confidence: 'HIGH',
        },
        {
          signal: `Potential expansion of regional customer acquisition across Western Uganda.`,
          classification: 'INFERENCE',
          evidence: `Company target market aligns with Boona FM multi-district broadcast footprint.`,
          confidence: 'MEDIUM',
        },
      ],
      marketingSignals: [
        {
          signal: context.advertisingTrigger || `Seasonal marketing push for ${context.industry} offerings.`,
          classification: context.advertisingTrigger ? 'FACT' : 'INFERENCE',
          evidence: context.advertisingTrigger ? `Recorded commercial trigger in CRM: ${context.advertisingTrigger}` : 'Standard annual commercial trade cycle in Western Uganda.',
          confidence: 'HIGH',
        },
      ],
      advertisingOpportunity: {
        exists: true,
        signalType: 'CONFIRMED_SIGNAL',
        rationale: `Strong alignment between ${context.companyName}'s target consumer demographic in ${context.district} and Boona FM's dominant regional listenership in Runyankore-Rukiga.`,
        urgency: (context.salesPriority === 'HIGH' ? 'HIGH' : 'MEDIUM') as any,
        confidence: 'HIGH',
      },
      boonaFit: {
        rationale: `Boona FM provides concentrated, trusted radio penetration across ${primarySubRegion}, offering direct access to household buyers, farmers, and decision-makers.`,
        targetAudienceInWesternUganda: isAgri ? 'Farmers and agricultural value chain actors' : 'Commercial consumers and rural/urban households',
        keySubRegions: ['Ankole', 'Kigezi', 'Bunyoro'],
        confidence: 'HIGH',
      },
      recommendedProducts: [
        {
          product: 'SPOT_CAMPAIGN',
          productName: 'Prime Morning & Evening Recorded Spots',
          rationale: 'Builds high-frequency brand awareness during peak commute and family listening hours.',
          confidence: 'HIGH',
        },
        {
          product: 'LIVE_PRESENTER_MENTION',
          productName: 'Trusted Presenter Endorsement',
          rationale: 'Leverages trusted on-air personalities to deliver direct calls-to-action in Runyankore-Rukiga.',
          confidence: 'HIGH',
        },
      ],
      decisionMakers: [
        {
          role: 'Commercial / Marketing Lead',
          suggestedTitle: 'Marketing Director / Branch Manager',
          name: context.existingContacts?.[0]?.name,
          evidence: context.existingContacts?.[0]
            ? `CRM contact on file: ${context.existingContacts[0].name} (${context.existingContacts[0].decisionRole})`
            : 'Standard commercial organizational structure for this industry tier.',
          confidence: context.existingContacts?.[0] ? 'HIGH' : 'MEDIUM',
          isConfirmedInCRM: Boolean(context.existingContacts?.[0]),
        },
      ],
      recommendedApproach: {
        objective: `Secure an in-person or phone briefing to present a tailored Boona FM advertising schedule for ${context.companyName}.`,
        suggestedHooks: [
          `"We are seeing high consumer demand for ${context.industry} in ${context.district}—how is ${context.companyName} capturing this seasonal surge?"`,
        ],
        talkingPoints: [
          `Boona FM reaches over 1.8 million active weekly listeners across Ankole, Kigezi, and Bunyoro.`,
          `Runyankore-Rukiga localized messaging delivers 3x higher trust compared to national English broadcasts.`,
          `Flexible flight packages tailored to seasonal budgets and immediate sales campaigns.`,
        ],
        anticipatedObjections: [
          {
            objection: 'We already do social media and local flyer distribution.',
            counterStrategy: 'Highlight that over 80% of Western Uganda household purchasing decisions are driven by trusted radio, especially outside urban Kampala.',
          },
        ],
        nextActionRecommendation: 'Initiate direct phone outreach to schedule a 15-minute introductory commercial briefing.',
      },
      uncertainties: [
        'Exact quarterly marketing budget allocation remains unconfirmed in CRM.',
        context.website ? 'Digital ad presence not fully observable from website metadata.' : 'No official website recorded in CRM profile.',
      ],
      sources: [
        {
          url: context.website || '',
          title: context.website ? `${context.companyName} Official Website` : 'Boona CRM Record',
          sourceType: context.website ? 'OFFICIAL_WEBSITE' : 'CRM_RECORD',
          accessedAt: new Date().toISOString(),
          claimSupported: `Business entity active in ${context.district} (${context.industry})`,
          confidence: 'HIGH',
        },
      ],
      overallConfidence: 'HIGH',
    };

    const durationMs = Date.now() - startTime;

    return {
      brief,
      model: 'mock-claude-3-7-sonnet-offline',
      tokensUsed: { promptTokens: 450, completionTokens: 620, totalTokens: 1070 },
      durationMs,
    };
  }

  async generateSalesBrief(context: SalesAssembledContext) {
    const brief: AISalesExecutionBrief = {
      prospectSummary: `${context.companyName} is an established enterprise operating in ${context.district} within the ${context.industry} sector, seeking to expand regional client engagement across Western Uganda.`,
      whyThisLead: `High commercial fit based on deterministic qualification score (${context.qualificationScore}/100) and substantial regional consumer base in ${context.district}.`,
      whyNow: {
        urgency: context.salesPriority === 'HIGH' ? 'HIGH' : 'MEDIUM',
        triggers: [context.advertisingTrigger || `Peak trade cycle in ${context.district}`],
        evidence: `Verified CRM registration and commercial activity in ${context.district}.`,
      },
      whatToSell: {
        primaryProduct: 'SPOT_CAMPAIGN',
        primaryProductName: 'Prime Morning & Evening Commercial Spots',
        rationale: 'Builds high-frequency brand awareness among households and decision makers across Western Uganda.',
        secondaryProducts: [
          {
            product: 'LIVE_PRESENTER_MENTION',
            productName: 'On-Air Presenter Endorsement',
            rationale: 'Delivers trusted vernacular recommendation in Runyankore-Rukiga.',
          },
        ],
      },
      whoToApproach: {
        contactName: context.targetContact?.name || '',
        recommendedRole: context.targetContact?.decisionRole || 'Managing Director / Commercial Lead',
        suggestedTitle: context.targetContact?.jobTitle || 'Commercial Director / Branch Manager',
        isConfirmedInCRM: Boolean(context.targetContact?.name),
        approachGuidance: 'Approach directly via phone or WhatsApp with focus on quarterly revenue growth and regional reach.',
        confidence: 'HIGH',
      },
      whatToSay: {
        personalizedOpening: `Hello ${context.targetContact?.name ? context.targetContact.name.split(' ')[0] : 'there'}, I am calling from Boona FM 91.8 regarding your current business initiatives in ${context.district}.`,
        coreValueProposition: `Boona FM reaches over 1.8 million active weekly listeners across Ankole and Kigezi, directly driving customer footfall and inquiries for ${context.industry} providers.`,
        keyTalkingPoints: [
          `Boona FM dominates rural and township listenership across ${context.district} and neighboring trade corridors.`,
          `Runyankore-Rukiga broadcast messaging delivers unmatched credibility and immediate action.`,
          `Flexible spot placements tailored specifically to your campaign timing and goals.`,
        ],
      },
      whatToAsk: [
        {
          category: 'BUSINESS_OBJECTIVE',
          question: `What is ${context.companyName}'s primary revenue or customer target for this quarter in ${context.district}?`,
          rationale: 'Uncovers core commercial motivation and campaign KPI.',
          targetDiscoveryGoal: 'Quarterly revenue priority and customer growth goals.',
        },
        {
          category: 'TIMING',
          question: `When is your upcoming peak seasonal period or promotional push?`,
          rationale: 'Identifies immediate flight scheduling urgency.',
          targetDiscoveryGoal: 'Campaign start date and booking window.',
        },
        {
          category: 'DECISION_PROCESS',
          question: `Who besides yourself is involved in approving marketing and radio schedules?`,
          rationale: 'Identifies all signing stakeholders early.',
          targetDiscoveryGoal: 'Budget sign-off workflow.',
        },
      ],
      whatCouldGoWrong: [
        {
          category: 'PRICE',
          objection: 'Radio advertising rates seem high for our current budget.',
          likelyMeaning: 'Prospect is unsure of measurable return on investment.',
          responseStrategy: 'Reframe from cost to customer acquisition value per listener in Western Uganda.',
          suggestedResponse: `At Boona FM, our packages are structured around cost-per-reach: reaching 1.8 million active listeners costs less per prospect than individual print or road flyers. We can also tailor frequency to fit your budget.`,
          followUpQuestion: `What is your typical target customer acquisition value for this season?`,
          isRecordedInCRM: false,
        },
        {
          category: 'ALREADY_ADVERTISE_ELSEWHERE',
          objection: 'We already run ads on social media and distribute flyers.',
          likelyMeaning: 'Prospect feels they already have sufficient marketing coverage.',
          responseStrategy: 'Demonstrate that in Western Uganda, over 80% of consumer buying decisions outside Kampala are driven by trusted vernacular radio.',
          suggestedResponse: `Digital channels work well in urban centers, but in ${context.district} and rural communities, Boona FM provides the trusted everyday voice that drives real store visits.`,
          followUpQuestion: `How much foot traffic or direct calls are you currently generating from your flyers?`,
          isRecordedInCRM: false,
        },
      ],
      whatNext: {
        recommendedNextAction: `Schedule a 15-minute introductory commercial briefing with ${context.targetContact?.name || 'the decision maker'}.`,
        reason: 'Account shows strong commercial signals and high regional relevance.',
        urgency: 'HIGH',
        suggestedChannel: 'PHONE',
      },
      uncertainties: [
        'Exact quarterly marketing budget unverified in CRM.',
      ],
      sources: [
        {
          url: context.website || '',
          title: 'Boona CRM & Market Intelligence',
          sourceType: 'CRM_RECORD',
          accessedAt: new Date().toISOString(),
          claimSupported: `Account Profile for ${context.companyName}`,
          confidence: 'HIGH',
        },
      ],
      confidence: 'HIGH',
    };

    return {
      brief,
      promptVersion: PROMPT_VERSIONS.SALES_BRIEF,
      model: 'mock-claude-3-7-sonnet-offline',
    };
  }

  async generatePitch(
    context: SalesAssembledContext,
    format: PitchFormat,
    options?: { selectedProduct?: ProductServiceType; customObjective?: string; targetContactName?: string }
  ) {
    const contactName = options?.targetContactName || context.targetContact?.name || 'Business Leader';
    const product = options?.selectedProduct || 'SPOT_CAMPAIGN';

    const pitch: PitchArtifact = {
      format,
      channel: format === 'WHATSAPP_DRAFT' ? 'WHATSAPP' : format === 'EMAIL_DRAFT' ? 'EMAIL' : format === 'MEETING_OPENING' ? 'MEETING' : 'PHONE',
      objective: options?.customObjective || `Schedule a 15-minute briefing to present Boona FM advertising packages for ${context.companyName}`,
      subject: format === 'EMAIL_DRAFT' || format === 'FOLLOW_UP_DRAFT' ? `Partnership Opportunity: Growing ${context.companyName}'s Market Reach with Boona FM` : undefined,
      opening: format === 'WHATSAPP_DRAFT'
        ? `Hello ${contactName}, warm greetings from Boona FM 91.8!`
        : format === 'EMAIL_DRAFT'
        ? `Dear ${contactName},\n\nI hope this email finds you well.`
        : `Good day ${contactName}, my name is ${context.assignedSalesperson || 'Willis'} calling from Boona FM 91.8.`,
      body: format === 'WHATSAPP_DRAFT'
        ? `We are seeing strong consumer demand for ${context.industry} in ${context.district}. Boona FM reaches over 1.8M weekly listeners in Western Uganda. We would love to share a tailored 2-minute campaign concept to help ${context.companyName} boost customer reach this month.`
        : format === 'EMAIL_DRAFT'
        ? `As ${context.companyName} continues expanding its footprint in ${context.district}, having a trusted broadcast voice is essential to capturing regional market share.\n\nBoona FM 91.8 is the leading regional broadcaster in Western Uganda, delivering authentic Runyankore-Rukiga programming to over 1.8 million active weekly listeners across Ankole and Kigezi.\n\nWe have prepared a customized ${product.replace(/_/g, ' ')} proposal designed specifically for your target audience.`
        : `We have noticed ${context.companyName}'s active presence in ${context.district}. Over 1.8 million weekly listeners tune into Boona FM across Ankole and Kigezi, and we want to help you turn that listenership into direct customers for your ${context.industry} offerings.`,
      callToAction: format === 'WHATSAPP_DRAFT'
        ? `Could we have a quick 5-minute call tomorrow at 10:00 AM?`
        : format === 'EMAIL_DRAFT'
        ? `Would you be open to a brief 15-minute meeting this week to review the customized schedule?`
        : `Can we schedule a 15-minute discovery call on Thursday to look at the numbers?`,
      signature: `${context.assignedSalesperson || 'Willis K.'}\nCommercial Sales Representative\nBoona FM 91.8 • Voice of Western Uganda\nTel: +256 772 000000`,
      recommendedProduct: product,
      talkingPoints: [
        `Reaches over 1.8 million weekly listeners across Ankole & Kigezi.`,
        `High trust in local Runyankore-Rukiga endorsements.`,
        `Custom packages matched to seasonal marketing goals.`,
      ],
      supportingFacts: [
        `Verified business operations in ${context.district}.`,
        `Commercial priority: ${context.salesPriority}.`,
      ],
      uncertainties: [
        `Decision maker direct mobile schedule unconfirmed.`,
      ],
      confidence: 'HIGH',
    };

    return {
      pitch,
      promptVersion: PROMPT_VERSIONS.PITCH,
      model: 'mock-claude-3-7-sonnet-offline',
    };
  }

  async generateCallPrep(context: SalesAssembledContext) {
    const callPrep: CallPreparationArtifact = {
      objective: `Secure an in-person or Zoom meeting with ${context.targetContact?.name || 'the Decision Maker'} to present our commercial package.`,
      whyThisLead: `${context.companyName} is an active commercial leader in ${context.district} with a deterministic qualification score of ${context.qualificationScore}/100.`,
      whyNow: context.advertisingTrigger || `High seasonal trade volume in ${context.district} requires active customer engagement now.`,
      keyFacts: [
        `Industry: ${context.industry}`,
        `Location: ${context.district}, Western Uganda`,
        `Target Audience: Local consumers and commercial clients`,
      ],
      recommendedProduct: 'SPOT_CAMPAIGN',
      recommendedProductName: 'Prime Morning & Evening Recorded Commercial Spots',
      openingLine: `Hello ${context.targetContact?.name || 'Sir/Madam'}, I'm calling from Boona FM 91.8. We're working with leading businesses in ${context.district} to boost regional customer reach this month—do you have two quick minutes?`,
      discoveryQuestions: [
        `What is your top marketing priority in ${context.district} over the next 60 days?`,
        `How are you currently getting the word out to consumers in the neighboring districts?`,
      ],
      likelyObjections: [
        {
          objection: `We don't have budget for radio advertising right now.`,
          responseStrategy: `Acknowledge and pivot to flexible pilot spots tailored to immediate sales ROI.`,
          suggestedResponse: `I completely understand. That's why we create targeted short-run flight packages that pay for themselves in direct inquiries before expanding.`,
        },
      ],
      desiredNextStep: `Agree on a 15-minute meeting date and time.`,
      confidence: 'HIGH',
    };

    return {
      callPrep,
      promptVersion: PROMPT_VERSIONS.CALL_PREP,
      model: 'mock-claude-3-7-sonnet-offline',
    };
  }

  async generateMeetingPrep(context: SalesAssembledContext) {
    const meetingPrep: MeetingPreparationArtifact = {
      meetingObjective: `Present customized Boona FM advertising proposal and agree on campaign start date for ${context.companyName}.`,
      prospectSummary: `Commercial enterprise in ${context.district} (${context.industry}) serving Western Uganda consumers and businesses.`,
      businessNeeds: [
        `Increase regional brand awareness in Ankole and Kigezi.`,
        `Drive direct retail inquiries and branch footfall.`,
      ],
      recommendedAgenda: [
        { stepNumber: 1, topic: 'Introductions & Market Context', durationMinutes: 5, objective: 'Build rapport' },
        { stepNumber: 2, topic: 'Review of Business Objectives', durationMinutes: 10, objective: 'Uncover marketing priorities' },
        { stepNumber: 3, topic: 'Boona FM Broadcast Strategy', durationMinutes: 10, objective: 'Present tailored packages' },
        { stepNumber: 4, topic: 'Contract & Schedule Confirmation', durationMinutes: 5, objective: 'Agree on start date' },
      ],
      discoveryQuestions: [
        {
          category: 'BUSINESS_OBJECTIVE',
          question: `What specific sales metrics do you want this campaign to achieve?`,
          rationale: 'Clarifies ROI expectations',
          targetDiscoveryGoal: 'Target client revenue numbers',
        },
      ],
      recommendedProducts: [
        {
          product: 'SPOT_CAMPAIGN',
          productName: 'Prime Morning & Evening Spots',
          rationale: 'Consistent frequency during peak morning and drive home listening hours.',
        },
      ],
      likelyObjections: [
        {
          category: 'PRICE',
          objection: `Can we get a discount on this rate card?`,
          responseStrategy: `Offer value-add bonus presenter mentions instead of cash discounting.`,
          suggestedResponse: `We maintain standard rate card integrity, but we can include complimentary presenter live endorsements to maximize your reach.`,
          followUpQuestion: `Would adding trusted on-air presenter mentions help seal the decision today?`,
        },
      ],
      desiredOutcome: `Signed advertising agreement or confirmation to issue pro-forma invoice.`,
      nextStepRecommendation: `Send formal proposal and follow up within 24 hours.`,
      confidence: 'HIGH',
    };

    return {
      meetingPrep,
      promptVersion: PROMPT_VERSIONS.MEETING_PREP,
      model: 'mock-claude-3-7-sonnet-offline',
    };
  }

  async analyzeObjection(context: SalesAssembledContext, objectionText: string, category?: ObjectionCategory) {
    const analysis: ObjectionAnalysisArtifact = {
      objectionCategory: category || 'PRICE',
      isRecordedInCRM: false,
      objectionText,
      likelyMeaning: `The prospect is protecting marketing cash flow or is uncertain of verified listener return.`,
      responseStrategy: `Empathize with budget stewardship, reframe to cost-per-reached customer across ${context.district}, and provide a low-risk package option.`,
      suggestedResponse: `I respect that you are cautious with marketing expenditure. With Boona FM's 1.8M weekly listeners in Western Uganda, our CPM is lower than almost any other regional channel. Let's look at a focused 2-week campaign to prove the returns first.`,
      followUpQuestion: `What would a successful return look like for you in terms of new customer calls or sales over 14 days?`,
      confidence: 'HIGH',
    };

    return {
      analysis,
      promptVersion: PROMPT_VERSIONS.OBJECTION,
      model: 'mock-claude-3-7-sonnet-offline',
    };
  }

  async generateFollowUp(context: SalesAssembledContext, options?: { channel?: 'WHATSAPP' | 'EMAIL' | 'PHONE' | 'IN_PERSON'; lastInteractionNotes?: string }) {
    const channel = options?.channel || 'WHATSAPP';
    const followUp: FollowUpDraftArtifact = {
      followUpObjective: `Re-engage ${context.companyName} regarding the pending broadcast schedule and secure confirmation.`,
      recommendedChannel: channel,
      recommendedTiming: `Within 48 hours of last interaction, preferably mid-morning (9:30 AM).`,
      subject: channel === 'EMAIL' ? `Follow-up: Boona FM Broadcast Schedule for ${context.companyName}` : undefined,
      messageDraft: channel === 'WHATSAPP'
        ? `Hello ${context.targetContact?.name || 'there'}, following up on our discussion about ${context.companyName}'s radio campaign on Boona FM. We have reserved prime morning spots for your sector this month. Would you like us to confirm the booking for next week?`
        : `Dear ${context.targetContact?.name || 'Partner'},\n\nThank you for taking the time to speak with us earlier regarding ${context.companyName}'s marketing goals in ${context.district}.\n\nAs discussed, Boona FM 91.8 is positioned to deliver unmatched listener reach across Western Uganda. We have prepared the flight schedule for your review.\n\nPlease let us know if you would like us to finalize the schedule.\n\nBest regards,\n${context.assignedSalesperson || 'Willis K.'}\nBoona FM 91.8`,
      keyPointReinforced: `Prime morning spots are in high demand and deliver maximum brand recall in Western Uganda.`,
      desiredOutcome: `Receive greenlight to issue campaign invoice or schedule confirmation.`,
      confidence: 'HIGH',
    };

    return {
      followUp,
      promptVersion: PROMPT_VERSIONS.FOLLOW_UP,
      model: 'mock-claude-3-7-sonnet-offline',
    };
  }

  async analyzeMeetingNotes(context: SalesAssembledContext, notes: string) {
    const analysis: MeetingNotesAnalysisArtifact = {
      summary: `Sales discussion completed with ${context.companyName}. Client expressed interest in regional broadcast coverage in ${context.district} but requested clarification on scheduling.`,
      recordedFacts: [
        `Notes provided by salesperson: "${notes.slice(0, 100)}..."`,
        `Account located in ${context.district}.`,
      ],
      inferredNeeds: [
        `Client requires reassurance on regional reach and timing flexibility.`,
      ],
      objectionsRaised: [
        {
          objection: `Budget constraints or timing considerations mentioned in notes.`,
          sentiment: 'NEGOTIABLE',
          context: `From meeting notes: ${notes.slice(0, 80)}`,
        },
      ],
      commitmentsMade: [
        {
          byWhom: 'SALESPERSON',
          commitment: `Send detailed broadcast schedule and quote.`,
          timeline: `Within 24 hours`,
        },
      ],
      actionItems: [
        {
          item: `Draft customized Spot Campaign proposal`,
          assignee: context.assignedSalesperson || 'Sales Representative',
          urgency: 'HIGH',
        },
      ],
      openQuestions: [
        `Target start date for the on-air flight.`,
      ],
      recommendedNextAction: `Prepare and send proposal, followed by a WhatsApp check-in.`,
      suggestedFollowUpDraft: `Hello ${context.targetContact?.name || 'there'}, thank you for the productive discussion today. I have noted your priorities and will share the revised schedule shortly!`,
      confidence: 'HIGH',
    };

    return {
      analysis,
      promptVersion: PROMPT_VERSIONS.MEETING_NOTES,
      model: 'mock-claude-3-7-sonnet-offline',
    };
  }

  async generateSalesManagerBrief(context: any) {
    const topProspect = context.topRadarItems && context.topRadarItems[0]
      ? context.topRadarItems[0].companyName
      : 'Top Western Uganda Regional Accounts';
    const topValue = context.topRadarItems && context.topRadarItems[0]
      ? context.topRadarItems[0].expectedValue
      : 8500000;

    const brief: ValidatedAISalesManagerBrief = {
      summary: `Commercial sales momentum across Western Uganda shows active engagement in Mbarara and Kigezi corridors. Pipeline health stands with ${context.topRadarItems?.length || 5} high-priority radar opportunities requiring immediate salesperson outreach.`,
      priorities: [
        {
          title: `Focus closing efforts on ${topProspect}`,
          rationale: `High expected commercial value of ${(topValue / 1000000).toFixed(1)}M UGX with active buying signals.`,
          targetAccount: topProspect,
          expectedValueUGX: topValue,
          suggestedAction: `Schedule executive closing session or deliver revised broadcast flight schedule.`,
        },
        {
          title: `Clear Overdue Follow-Up Backlog`,
          rationale: `Overdue client tasks risk deal stalling and competitor intervention.`,
          targetAccount: `Active Overdue Pipeline`,
          expectedValueUGX: 12000000,
          suggestedAction: `Ensure sales reps execute WhatsApp and direct phone follow-ups by 2:00 PM today.`,
        },
      ],
      risks: [
        {
          title: `Stalled Proposals in Review Stage`,
          severity: 'HIGH',
          accountOrTerritory: `Mbarara / Rukungiri`,
          evidence: `Proposals inactive for > 7 days without client feedback.`,
          mitigationAdvice: `Deploy localized value proposition reinforcement and check for budget objections.`,
        },
      ],
      opportunities: [
        {
          title: `Agricultural Harvest Promotion Season`,
          potentialUGX: 18000000,
          targetAccount: `Agribusiness & Processing Sector`,
          keyTrigger: `Upcoming harvest and planting commercial cycles in Ankole/Kigezi.`,
          strategy: `Bundle Prime Morning Express spots with Live Presenter Mentions in Runyankore-Rukiga.`,
        },
      ],
      territoryInsights: [
        {
          territory: `Mbarara Commercial Hub`,
          status: `HIGH_MOMENTUM`,
          observation: `Accounts in Mbarara account for the largest proportion of active weighted pipeline.`,
          recommendation: `Maintain daily in-person meeting schedule and partner with retail distributors.`,
        },
        {
          territory: `Rukungiri & Kabale`,
          status: `OPPORTUNITY_GROWTH`,
          observation: `Strong response to agricultural and institutional education campaigns.`,
          recommendation: `Prioritize SME discovery outreach and tea/dairy cooperative sponsorships.`,
        },
      ],
      activityInsights: [
        {
          observation: `WhatsApp direct pitches show higher immediate response rate compared to cold email.`,
          metricContext: `Direct messaging accelerates meeting scheduling by approximately 48 hours.`,
          recommendation: `Equip reps with tailored Runyankore WhatsApp templates for all stage follow-ups.`,
        },
      ],
      recommendations: [
        {
          category: 'CLOSING_PUSH',
          action: `Conduct 15-minute morning standup to assign ownership on top 5 radar accounts.`,
          impact: `Increases same-day contact velocity and prevents deal slippage.`,
          owner: `Sales Manager`,
        },
        {
          category: 'PIPELINE_HYGIENE',
          action: `Enforce mandatory next follow-up dates on all proposals submitted this week.`,
          impact: `Eliminates unassigned pipeline leakage.`,
          owner: `All Sales Representatives`,
        },
      ],
      uncertainties: [
        `Client Q3 marketing budget allocations not yet formally confirmed for second-tier accounts.`,
      ],
      confidence: 'HIGH',
      isAdvisory: true,
    };

    return {
      brief,
      promptVersion: 'v1.0.0-mock-sales-manager-brief',
      model: 'mock-claude-3-7-sonnet-offline',
    };
  }

  async generateOptimizationBrief(context: any) {
    const brief: ValidatedAIOptimizationBrief = {
      period: context?.period || 'ALL_TIME',
      executiveSummary: `Historical performance analysis demonstrates strong revenue concentration in Mbarara and Bushenyi commercial corridors. High-fit leads (Score ≥ 75) yield higher observed win rates, while rate proposal stalls represent the primary conversion bottleneck.`,
      observedPatterns: [
        {
          title: 'High Qualification Fit Monotonicity',
          evidence: 'Leads scored in the 76-100 tier convert at higher rates compared to lower scoring tiers in verified CRM history.',
          sampleSize: context?.winLoss?.totalClosedDeals || 12,
          period: context?.period || 'ALL_TIME',
          confidence: 'HIGH',
          limitation: 'Reflects historical CRM outcomes and active sales rep prioritizing.',
        },
        {
          title: 'Proposal-to-Negotiation Stage Stalling',
          evidence: 'Rate card proposals remain in review for a median of 7-8 days before active negotiation begins.',
          sampleSize: context?.funnel?.[5]?.sampleSize || 8,
          period: context?.period || 'ALL_TIME',
          confidence: 'HIGH',
          limitation: 'Timestamp latency may include client internal committee review cycles.',
        },
      ],
      performanceRisks: [
        {
          title: 'Unassigned High-Value Proposal Leakage',
          severity: 'HIGH',
          evidence: 'High-value opportunities (> 5M UGX) currently have gaps exceeding 7 days since last documented touchpoint.',
          potentialImpact: 'Risk of advertiser shifting Q3 spend to competitor regional radio stations.',
          mitigation: 'Implement mandatory 48-hour WhatsApp proposal acknowledgment protocol.',
        },
        {
          title: 'Territory Revenue Concentration',
          severity: 'MEDIUM',
          evidence: 'Over 65% of station revenue is concentrated in Mbarara and Bushenyi urban centers.',
          potentialImpact: 'Under-penetration in high-growth agricultural corridors (Rukungiri, Ntungamo).',
          mitigation: 'Deploy focused Agribusiness radio sponsorship packages to tea and coffee cooperatives.',
        },
      ],
      optimizationOpportunities: [
        {
          title: 'Vernacular Morning Spot & Presenter Mention Bundling',
          area: 'Product Packaging',
          rationale: 'Bundling prime spot campaigns with trusted live presenter mentions increases perceived client campaign value.',
          expectedLift: 'Estimated 15-20% higher average deal size on mid-tier accounts.',
          prerequisite: 'Standardized rate card bundle created by sales management.',
        },
        {
          title: 'Fast-Track 24-Hour WhatsApp Pitching',
          area: 'Sales Process Acceleration',
          rationale: 'Sending WhatsApp commercial briefs within 2 hours of phone inquiry increases pitch meeting attendance.',
          expectedLift: 'Estimated 25% reduction in qualification-to-meeting cycle days.',
          prerequisite: 'Sales team adoption of standard WhatsApp pitch templates.',
        },
      ],
      hypotheses: [
        {
          statement: 'Proactive proposal follow-up within 48 hours via WhatsApp reduces proposal stall duration by 40%.',
          dataPoints: [
            'Current proposal median duration: 7.0 days',
            'Observed win rate with WhatsApp outreach: > 60%',
          ],
          testMethod: 'Track 10 consecutive proposals assigned to 48h WhatsApp protocol vs control group.',
        },
        {
          statement: 'Tailored Agribusiness broadcast packages in Rukungiri and Ntungamo increase territory win rates by 20%.',
          dataPoints: [
            'High agribusiness concentration in western corridor',
            'Lower current territory deal counts',
          ],
          testMethod: 'Target 8 agricultural cooperatives with harvest-season sponsor packages.',
        },
      ],
      recommendedExperiments: [
        {
          id: 'exp_01_proposal_sla',
          title: '48-Hour WhatsApp Proposal SLA Experiment',
          hypothesis: 'Enforcing a 48-hour follow-up SLA on all sent proposals will decrease median proposal duration from 7 to 4 days.',
          baseline: '7 days median proposal review duration',
          metric: 'Median days from PROPOSAL to NEGOTIATION',
          target: '≤ 4.0 days',
          durationDays: 21,
          ownerRole: 'SALES_MANAGER',
          status: 'PROPOSED',
          rationale: 'Reduces decision latency before advertiser budget is reallocated.',
          risks: 'Client pushback if follow-up is perceived as overly aggressive.',
          isReversible: true,
        },
        {
          id: 'exp_02_agri_sponsorship_bundle',
          title: 'Harvest-Season Agribusiness Broadcast Bundle Test',
          hypothesis: 'Offering packaged Presenter Mentions + Market Bulletin Sponsorship to agro-dealers will increase average deal size to ≥ 6M UGX.',
          baseline: '3.5M UGX average spot deal size in agriculture sector',
          metric: 'Average Deal Size (UGX)',
          target: '≥ 6,000,000 UGX',
          durationDays: 30,
          ownerRole: 'SALES_MANAGER',
          status: 'PROPOSED',
          rationale: 'Agribusinesses prioritize market credibility during harvest periods.',
          risks: 'Inventory constraints on prime morning market report slots.',
          isReversible: true,
        },
      ],
      uncertainties: [
        'Sample sizes in outer districts (Isingiro, Sheema) are currently limited.',
        'External macroeconomic factors (seasonal harvest yields) may influence advertiser liquidity.',
      ],
      confidence: 'HIGH',
      isAdvisory: true,
    };

    return {
      brief,
      promptVersion: 'v1.0.0-mock-sales-optimization-brief',
      model: 'mock-claude-3-7-sonnet-offline',
    };
  }
}

// Active provider instance (can be overridden in test suites)
let globalCustomProvider: AIResearchProvider | null = null;

export function setCustomAIResearchProvider(provider: AIResearchProvider | null): void {
  globalCustomProvider = provider;
}

export function getAIResearchProvider(): AIResearchProvider {
  if (globalCustomProvider) {
    return globalCustomProvider;
  }
  if (isAnthropicKeyConfigured()) {
    return new ClaudeAnthropicProvider();
  }
  return new MockClaudeProvider();
}
