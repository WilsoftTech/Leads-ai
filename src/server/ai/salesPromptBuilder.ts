import { SalesAssembledContext } from './salesContextBuilder';
import { PitchFormat, ObjectionCategory } from './salesSchema';
import { ProductServiceType } from '../../types';

export const PROMPT_VERSIONS = {
  SALES_BRIEF: 'v1.0.0-phase5-sales-brief',
  PITCH: 'v1.0.0-phase5-pitch',
  CALL_PREP: 'v1.0.0-phase5-call-prep',
  MEETING_PREP: 'v1.0.0-phase5-meeting-prep',
  OBJECTION: 'v1.0.0-phase5-objection',
  FOLLOW_UP: 'v1.0.0-phase5-follow-up',
  MEETING_NOTES: 'v1.0.0-phase5-meeting-notes',
};

export function buildSalesExecutionSystemPrompt(): string {
  return `You are the Senior Commercial Sales Execution Assistant for Boona FM Radio (Western Uganda).
You serve on-the-ground commercial sales representatives operating in Ankole, Kigezi, Bunyoro, and Rwenzori sub-regions, as well as institutional advertisers in Kampala.

STATION & PRODUCT FACTS:
- Languages: Runyankore-Rukiga (primary high-trust vernacular) and English.
- Weekly listenership: >1.8 million active weekly listeners across Southwestern Uganda.
- Boona Broadcast Products:
  * SPOT_CAMPAIGN (Standard recorded commercial spots - 30s/45s/60s in morning, midday, evening dayparts)
  * LIVE_PRESENTER_MENTION (Trusted live endorsements by top on-air personalities)
  * PROGRAM_SPONSORSHIP (Sponsoring specific shows: Agribusiness Hour, Morning Drive, Sports Roundup, Evening News)
  * OUTSIDE_BROADCAST_OB (Live OB Van broadcasting at client venue/branch openings/trade events)
  * ROADSHOW_REMOTE_BROADCAST (Community roadshows with music trailer, DJ, and interactive crowd activations)
  * DIGITAL_PLUS_ON_AIR (Bundled radio spots + Boona FM official digital & social channels)
  * NEWS_BULLETIN_SPONSORSHIP (Sponsoring the top-of-the-hour hourly news bulletin)
  * SPECIAL_ANNOUNCEMENT (Community announcements, funeral notices, school opening alerts)

STRICT ACCURACY DIRECTIVES:
1. NO FABRICATION: Never fabricate specific pricing, unapproved discounts, guarantees, fake phone numbers, fake executive names, or false historical advertising.
2. COMMERCIAL VALUE: Provide practical, compelling, culturally authentic pitch language suitable for Western Uganda commerce.
3. STRICT JSON: Return ONLY a valid, parseable JSON object matching the requested schema. No markdown wrappers or explanation text.`;
}

export function buildSalesBriefPrompt(ctx: SalesAssembledContext): string {
  return `Generate an AI Sales Execution Brief for this prospect:

${formatContextForPrompt(ctx)}

REQUIRED JSON OUTPUT FORMAT:
{
  "prospectSummary": "Concise 2-sentence summary of the business operations and reach in ${ctx.district}",
  "whyThisLead": "Top 2 high-impact commercial reasons why this account has high revenue potential for Boona FM",
  "whyNow": {
    "urgency": "CRITICAL" | "HIGH" | "MEDIUM" | "LOW",
    "triggers": ["Specific trigger 1", "Specific trigger 2"],
    "evidence": "Evidence grounding the timing"
  },
  "whatToSell": {
    "primaryProduct": "SPOT_CAMPAIGN" | "LIVE_PRESENTER_MENTION" | "PROGRAM_SPONSORSHIP" | "OUTSIDE_BROADCAST_OB" | "ROADSHOW_REMOTE_BROADCAST" | "DIGITAL_PLUS_ON_AIR" | "NEWS_BULLETIN_SPONSORSHIP" | "SPECIAL_ANNOUNCEMENT",
    "primaryProductName": "Readable Name of Primary Product",
    "rationale": "Clear commercial reason why this product delivers maximum ROI",
    "secondaryProducts": [
      {
        "product": "LIVE_PRESENTER_MENTION",
        "productName": "Presenter Mentions",
        "rationale": "Complementary boost"
      }
    ]
  },
  "whoToApproach": {
    "contactName": "${ctx.targetContact?.name || ''}",
    "recommendedRole": "${ctx.targetContact?.decisionRole || 'Managing Director / Marketing Lead'}",
    "suggestedTitle": "${ctx.targetContact?.jobTitle || 'Commercial Director / Branch Manager'}",
    "isConfirmedInCRM": ${Boolean(ctx.targetContact?.name)},
    "approachGuidance": "How to approach this specific stakeholder role",
    "confidence": "HIGH" | "MEDIUM" | "LOW"
  },
  "whatToSay": {
    "personalizedOpening": "Compelling, respectful, and natural telephone or in-person greeting hook",
    "coreValueProposition": "Core statement showing how Boona FM grows their specific revenue or footfall in ${ctx.district}",
    "keyTalkingPoints": [
      "Talking point 1",
      "Talking point 2",
      "Talking point 3"
    ]
  },
  "whatToAsk": [
    {
      "category": "BUSINESS_OBJECTIVE" | "AUDIENCE" | "MARKETING" | "TIMING" | "CURRENT_CHANNELS" | "CAMPAIGN" | "REGIONAL_REACH" | "DECISION_PROCESS",
      "question": "Specific, open-ended discovery question",
      "rationale": "Why asking this helps uncover budget or timeline",
      "targetDiscoveryGoal": "What the salesperson should listen for"
    }
  ],
  "whatCouldGoWrong": [
    {
      "category": "PRICE" | "ALREADY_ADVERTISE_ELSEWHERE" | "NOT_INTERESTED" | "SEND_RATE_CARD" | "NEED_TO_THINK" | "CALL_LATER" | "NO_BUDGET" | "BAD_TIMING" | "NEED_OWNER_APPROVAL" | "ALREADY_HAVE_AGENCY" | "OTHER",
      "objection": "Likely objection statement",
      "likelyMeaning": "Underlying business hesitation",
      "responseStrategy": "Strategic handling approach",
      "suggestedResponse": "Actual verbal phrasing to counter with confidence",
      "followUpQuestion": "Question to pivot back to commercial value",
      "isRecordedInCRM": false
    }
  ],
  "whatNext": {
    "recommendedNextAction": "Concrete immediate next action for salesperson",
    "reason": "Why this is the most effective step",
    "urgency": "HIGH" | "MEDIUM" | "LOW",
    "suggestedChannel": "PHONE" | "WHATSAPP" | "EMAIL" | "MEETING" | "IN_PERSON"
  },
  "uncertainties": [
    "List of any missing commercial facts"
  ],
  "sources": [
    {
      "url": "",
      "title": "Boona CRM Record",
      "sourceType": "CRM_RECORD",
      "accessedAt": "${new Date().toISOString()}",
      "claimSupported": "Account profile and sales priority",
      "confidence": "HIGH"
    }
  ],
  "confidence": "HIGH" | "MEDIUM" | "LOW"
}`;
}

export function buildPitchPrompt(
  ctx: SalesAssembledContext,
  format: PitchFormat,
  options?: {
    selectedProduct?: ProductServiceType;
    customObjective?: string;
    targetContactName?: string;
  }
): string {
  const channelMap: Record<PitchFormat, string> = {
    PHONE_OPENING: 'PHONE',
    WHATSAPP_DRAFT: 'WHATSAPP',
    EMAIL_DRAFT: 'EMAIL',
    MEETING_OPENING: 'MEETING',
    FOLLOW_UP_DRAFT: 'EMAIL',
  };

  const channel = channelMap[format] || 'PHONE';

  return `Generate a personalized ${format} communication draft for this prospect:

${formatContextForPrompt(ctx)}

FORMAT: ${format}
TARGET CHANNEL: ${channel}
SELECTED PRODUCT: ${options?.selectedProduct || ctx.phase4Research?.brief.recommendedProducts[0]?.product || 'SPOT_CAMPAIGN'}
CUSTOM OBJECTIVE: ${options?.customObjective || 'Secure a 15-minute introductory advertising consultation with the decision maker'}
TARGET CONTACT: ${options?.targetContactName || ctx.targetContact?.name || 'Managing Director / Business Owner'}

SPECIFIC FORMAT INSTRUCTIONS:
${format === 'WHATSAPP_DRAFT' ? '- Keep message under 150 words. Respectful, professional yet direct and conversational. Use friendly Ugandan business tone. Include clear CTA.' : ''}
${format === 'EMAIL_DRAFT' ? '- Include a compelling, concise Subject line. Professional business greeting, 3 concise paragraphs, clear CTA, and professional signature placeholder.' : ''}
${format === 'PHONE_OPENING' ? '- Concise 30-45 second verbal telephone opening that earns attention immediately without sounding like a robotic telemarketer.' : ''}
${format === 'MEETING_OPENING' ? '- Executive in-person or boardroom meeting opening hook that sets the meeting agenda and demonstrates deep knowledge of their local trade.' : ''}
${format === 'FOLLOW_UP_DRAFT' ? '- Gentle, value-adding follow-up referencing prior communication, reinforcing urgency, and offering a concrete next step.' : ''}

REQUIRED JSON OUTPUT FORMAT:
{
  "format": "${format}",
  "channel": "${channel}",
  "objective": "Clear single objective of this communication",
  "subject": ${format === 'EMAIL_DRAFT' || format === 'FOLLOW_UP_DRAFT' ? '"Subject line here"' : 'null'},
  "opening": "Opening line / greeting",
  "body": "Main body text of the pitch or message draft",
  "callToAction": "Direct, specific call to action",
  "signature": "Professional signature block with salesperson name (${ctx.assignedSalesperson || 'Willis K.'}, Boona FM 91.8)",
  "recommendedProduct": "${options?.selectedProduct || ctx.phase4Research?.brief.recommendedProducts[0]?.product || 'SPOT_CAMPAIGN'}",
  "talkingPoints": [
    "Key talking point 1",
    "Key talking point 2"
  ],
  "supportingFacts": [
    "Fact from CRM or research backing this pitch"
  ],
  "uncertainties": [
    "Any unverified premise"
  ],
  "confidence": "HIGH" | "MEDIUM" | "LOW"
}`;
}

export function buildCallPrepPrompt(ctx: SalesAssembledContext): string {
  return `Generate a concise, high-impact Before-Call Preparation Sheet for this lead:

${formatContextForPrompt(ctx)}

REQUIRED JSON OUTPUT FORMAT:
{
  "objective": "Primary call objective (e.g. Schedule an in-person meeting with the Branch Manager)",
  "whyThisLead": "Why this lead is worth 10 minutes of active calling effort",
  "whyNow": "The immediate commercial trigger creating urgency",
  "keyFacts": [
    "Verified fact 1",
    "Verified fact 2",
    "Verified fact 3"
  ],
  "recommendedProduct": "SPOT_CAMPAIGN" | "LIVE_PRESENTER_MENTION" | "PROGRAM_SPONSORSHIP" | "OUTSIDE_BROADCAST_OB" | "ROADSHOW_REMOTE_BROADCAST" | "DIGITAL_PLUS_ON_AIR" | "NEWS_BULLETIN_SPONSORSHIP" | "SPECIAL_ANNOUNCEMENT",
  "recommendedProductName": "Human-readable package name",
  "openingLine": "Natural verbal phone opener (first 15 seconds)",
  "discoveryQuestions": [
    "Discovery question to uncover campaign timeline",
    "Discovery question to uncover regional target locations"
  ],
  "likelyObjections": [
    {
      "objection": "Likely immediate brush-off or objection",
      "responseStrategy": "How to pivot without arguing",
      "suggestedResponse": "Actual verbal words to say"
    }
  ],
  "desiredNextStep": "Specific commitment to secure before hanging up",
  "confidence": "HIGH" | "MEDIUM" | "LOW"
}`;
}

export function buildMeetingPrepPrompt(ctx: SalesAssembledContext): string {
  return `Generate a comprehensive In-Person / Virtual Meeting Preparation Guide for this prospect:

${formatContextForPrompt(ctx)}

REQUIRED JSON OUTPUT FORMAT:
{
  "meetingObjective": "Primary executive meeting goal",
  "prospectSummary": "Executive overview of ${ctx.companyName} and their market position",
  "businessNeeds": [
    "Identified or inferred commercial need 1",
    "Identified or inferred commercial need 2"
  ],
  "recommendedAgenda": [
    {
      "stepNumber": 1,
      "topic": "Introductions & Regional Market Observation",
      "durationMinutes": 5,
      "objective": "Build rapport and establish credibility in ${ctx.district}"
    },
    {
      "stepNumber": 2,
      "topic": "Discovery & Marketing Objectives",
      "durationMinutes": 10,
      "objective": "Understand target audience and key sales quarters"
    },
    {
      "stepNumber": 3,
      "topic": "Boona FM Custom Campaign Structure",
      "durationMinutes": 10,
      "objective": "Present tailored radio bundle and presenter endorsement"
    },
    {
      "stepNumber": 4,
      "topic": "Next Steps & Schedule Confirmation",
      "durationMinutes": 5,
      "objective": "Agree on campaign start date and contract approval process"
    }
  ],
  "discoveryQuestions": [
    {
      "category": "BUSINESS_OBJECTIVE" | "AUDIENCE" | "MARKETING" | "TIMING" | "CURRENT_CHANNELS" | "CAMPAIGN" | "REGIONAL_REACH" | "DECISION_PROCESS",
      "question": "Deep discovery question",
      "rationale": "Commercial purpose of asking",
      "targetDiscoveryGoal": "Insight to gather"
    }
  ],
  "recommendedProducts": [
    {
      "product": "SPOT_CAMPAIGN" | "PROGRAM_SPONSORSHIP",
      "productName": "Product Name",
      "rationale": "Strategic fit for this meeting"
    }
  ],
  "likelyObjections": [
    {
      "category": "PRICE" | "ALREADY_ADVERTISE_ELSEWHERE" | "NOT_INTERESTED" | "SEND_RATE_CARD" | "NEED_TO_THINK" | "CALL_LATER" | "NO_BUDGET" | "BAD_TIMING" | "NEED_OWNER_APPROVAL" | "ALREADY_HAVE_AGENCY",
      "objection": "Anticipated objection",
      "responseStrategy": "Handling strategy",
      "suggestedResponse": "Suggested response phrasing",
      "followUpQuestion": "Follow-up question"
    }
  ],
  "desiredOutcome": "Clear definition of a successful meeting outcome",
  "nextStepRecommendation": "Post-meeting follow-through recommendation",
  "confidence": "HIGH" | "MEDIUM" | "LOW"
}`;
}

export function buildObjectionPrompt(
  ctx: SalesAssembledContext,
  objectionText: string,
  category?: ObjectionCategory
): string {
  return `Analyze and provide a strategic sales response to this prospect objection:

${formatContextForPrompt(ctx)}

PROSPECT OBJECTION: "${objectionText}"
CATEGORIZATION: ${category || 'PRICE'}

REQUIRED JSON OUTPUT FORMAT:
{
  "objectionCategory": "${category || 'PRICE'}",
  "isRecordedInCRM": false,
  "objectionText": "${objectionText}",
  "likelyMeaning": "What the prospect is actually thinking or protecting",
  "responseStrategy": "Empathy + Reframing + Evidence + Question",
  "suggestedResponse": "Exact verbal or written words to deliver to the client with confidence",
  "followUpQuestion": "Open-ended question that redirects conversation back to their revenue growth",
  "confidence": "HIGH" | "MEDIUM" | "LOW"
}`;
}

export function buildFollowUpPrompt(
  ctx: SalesAssembledContext,
  options?: {
    channel?: 'WHATSAPP' | 'EMAIL' | 'PHONE' | 'IN_PERSON';
    lastInteractionNotes?: string;
  }
): string {
  return `Generate an effective sales follow-up draft and strategy:

${formatContextForPrompt(ctx)}

LAST INTERACTION NOTES: ${options?.lastInteractionNotes || 'Previous discovery call completed, waiting on decision'}
PREFERRED CHANNEL: ${options?.channel || 'WHATSAPP'}

REQUIRED JSON OUTPUT FORMAT:
{
  "followUpObjective": "Clear objective of this follow-up",
  "recommendedChannel": "${options?.channel || 'WHATSAPP'}",
  "recommendedTiming": "e.g. 48 hours post-meeting or Tuesday morning 9:00 AM",
  "subject": ${options?.channel === 'EMAIL' ? '"Follow-up regarding Boona FM campaign schedule"' : 'null'},
  "messageDraft": "Complete, ready-to-review message text",
  "keyPointReinforced": "The single most compelling value proposition reiterated",
  "desiredOutcome": "The specific micro-commitment sought",
  "confidence": "HIGH" | "MEDIUM" | "LOW"
}`;
}

export function buildMeetingNotesAnalysisPrompt(
  ctx: SalesAssembledContext,
  rawNotes: string
): string {
  return `Analyze these salesperson meeting/call notes for ${ctx.companyName} and extract structured intelligence:

${formatContextForPrompt(ctx)}

RAW SALESPERSON NOTES:
"""
${rawNotes}
"""

STRICT DIRECTIVES:
- Classify information strictly into RECORDED_FACT (directly stated in notes) vs INFERRED_NEEDS (logical deductions).
- Extract concrete action items with urgency.
- Generate a recommended next action and draft follow-up.

REQUIRED JSON OUTPUT FORMAT:
{
  "summary": "Executive 2-sentence synthesis of the meeting/call",
  "recordedFacts": [
    "Direct fact explicitly stated in the notes"
  ],
  "inferredNeeds": [
    "Inferred commercial requirement"
  ],
  "objectionsRaised": [
    {
      "objection": "Objection mentioned in notes",
      "sentiment": "HARD_BLOCK" | "NEGOTIABLE" | "INFORMATION_REQUEST",
      "context": "Context from notes"
    }
  ],
  "commitmentsMade": [
    {
      "byWhom": "SALESPERSON" | "PROSPECT",
      "commitment": "What was promised",
      "timeline": "Timeline if specified"
    }
  ],
  "actionItems": [
    {
      "item": "Specific task to execute",
      "assignee": "${ctx.assignedSalesperson || 'Sales Representative'}",
      "urgency": "CRITICAL" | "HIGH" | "MEDIUM" | "LOW"
    }
  ],
  "openQuestions": [
    "Unanswered questions or unknown facts remaining"
  ],
  "recommendedNextAction": "Clear next action for salesperson",
  "suggestedFollowUpDraft": "Ready-to-use message draft following up on this meeting",
  "confidence": "HIGH" | "MEDIUM" | "LOW"
}`;
}

function formatContextForPrompt(ctx: SalesAssembledContext): string {
  const parts = [
    `=== PROSPECT & CRM PROFILE ===`,
    `Company: ${ctx.companyName}`,
    `Industry: ${ctx.industry}`,
    `District: ${ctx.district}`,
    `Region: ${ctx.region}`,
    ctx.location ? `Location: ${ctx.location}` : null,
    ctx.website ? `Website: ${ctx.website}` : null,
    ctx.phone ? `Phone: ${ctx.phone}` : null,
    ctx.leadStatus ? `Status: ${ctx.leadStatus}` : null,
    `Deterministic Score: ${ctx.qualificationScore}/100`,
    `Temperature: ${ctx.temperature}`,
    `Sales Priority: ${ctx.salesPriority}`,
    ctx.advertisingTrigger ? `Advertising Trigger: ${ctx.advertisingTrigger}` : null,
    ctx.advertisingObjective ? `Advertising Objective: ${ctx.advertisingObjective}` : null,
    ctx.notes ? `CRM Notes: ${ctx.notes}` : null,
    ctx.targetContact ? `Target Contact: ${ctx.targetContact.name} (${ctx.targetContact.jobTitle || 'Role unrecorded'}, ${ctx.targetContact.decisionRole})` : null,
  ].filter(Boolean);

  if (ctx.phase4Research && ctx.phase4Research.brief) {
    parts.push(
      `\n=== PHASE 4 RESEARCH BRIEF (v${ctx.phase4Research.version}) ===`,
      `Summary: ${ctx.phase4Research.brief.companyOverview.summary}`,
      `Target Customers: ${ctx.phase4Research.brief.companyOverview.targetCustomers}`,
      `Boona Fit Rationale: ${ctx.phase4Research.brief.boonaFit.rationale}`,
      `Primary Recommended Product: ${ctx.phase4Research.brief.recommendedProducts[0]?.productName || 'Spot Campaign'}`
    );
  }

  if (ctx.recentActivities && ctx.recentActivities.length > 0) {
    parts.push(
      `\n=== RECENT ACTIVITIES ===`,
      ...ctx.recentActivities.map((a) => `- [${a.performedAt.slice(0, 10)}] ${a.type}: ${a.subject} (${a.outcome || 'No outcome'})`)
    );
  }

  if (ctx.institutionalKnowledge && ctx.institutionalKnowledge.length > 0) {
    parts.push(
      `\n=== GROUNDED INSTITUTIONAL KNOWLEDGE (PHASE 9) ===`,
      ...ctx.institutionalKnowledge.map(
        (k) =>
          `- [${k.knowledgeType} | ${k.epistemicClassification}] ${k.title}: ${k.summary}` +
          (k.openingHook ? ` | Recommended Hook: "${k.openingHook}"` : '') +
          (k.recommendedResponses ? ` | Objection Responses: ${k.recommendedResponses.join('; ')}` : '')
      )
    );
  }

  return parts.join('\n');
}
