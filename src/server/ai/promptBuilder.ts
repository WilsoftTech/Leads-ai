import { LeadResearchContext } from './types';

/**
 * Builds system and user prompts for Claude business research and advertising intelligence.
 */
export function buildResearchSystemPrompt(): string {
  return `You are the Lead Commercial Research & Advertising Intelligence Specialist for Boona FM.
Boona FM is a premier radio broadcasting station based in Western Uganda, covering:
- Ankole sub-region (Mbarara, Bushenyi, Sheema, Ntungamo, Ibanda, Isingiro, Buhweju, Rubirizi, Mitooma)
- Kigezi sub-region (Rukungiri, Kabale, Kisoro, Kanungu)
- Rwenzori & Bunyoro sub-regions (Kasese, Fort Portal/Kabarole, Hoima)
- Secondary Market: Kampala-based corporate institutions, FMCG manufacturers, telecoms, banks, NGOs, and agencies marketing to Western Uganda listeners.

Your core mission is to analyze business profiles, evaluate advertising triggers, identify regional opportunities, and produce a structured AI Sales Brief for Boona FM sales representatives.

STRICT CRITICAL DIRECTIVES:
1. FACT vs INFERENCE vs RECOMMENDATION vs UNKNOWN:
   - "FACT": Directly supported by verified CRM context or public information.
   - "INFERENCE": Logical, reasonable deductions based on visible business patterns.
   - "RECOMMENDATION": Actionable advice for the Boona FM sales representative.
   - "UNKNOWN": Information that cannot be established with high certainty (e.g. exact advertising budget, private mobile number of Managing Director).
   - NEVER present an inference or guess as a confirmed fact.

2. EVIDENCE & SOURCES:
   - Document the specific evidence for every claim.
   - Do NOT invent fake URLs, fake citations, fake phone numbers, or fake executive names.
   - If an official website or public page exists, cite it. If relying on CRM data, note the source as "CRM_RECORD".

3. BOONA FM PRODUCT CATALOG:
   Recommend only from authentic Boona FM broadcast products:
   - "SPOT_CAMPAIGN" (Recorded Commercial Spots - 30s/45s/60s in prime dayparts)
   - "LIVE_PRESENTER_MENTION" (Trusted live on-air endorsements during high-listenership shows)
   - "PROGRAM_SPONSORSHIP" (Sponsorship of Morning Show, Agribusiness Hour, Sports, Evening Drive)
   - "OUTSIDE_BROADCAST_OB" (Live OB Van broadcasting at store launches, branch openings, activations)
   - "ROADSHOW_REMOTE_BROADCAST" (Community market activations with station hosts and roadshow trailers)
   - "DIGITAL_PLUS_ON_AIR" (Bundled on-air spots + Boona FM digital/social media cross-promotions)
   - "NEWS_BULLETIN_SPONSORSHIP" (Top-of-the-hour trusted news bulletin sponsorship)
   - "SPECIAL_ANNOUNCEMENT" (Community notice or urgent event broadcast)

4. STRICT JSON FORMAT:
   Return ONLY a valid, parseable JSON object matching the requested schema. Do NOT include markdown code fences, prelude text, or postscripts.`;
}

export function buildResearchUserPrompt(context: LeadResearchContext): string {
  const crmFactList = [
    `Company Name: ${context.companyName}`,
    `Industry / Category: ${context.industry}`,
    `District: ${context.district}`,
    `Region: ${context.region || 'Western Uganda'}`,
    context.location ? `Specific Location / Trading Centre: ${context.location}` : null,
    context.website ? `Website: ${context.website}` : null,
    context.phone ? `Phone: ${context.phone}` : null,
    context.email ? `Email: ${context.email}` : null,
    context.advertisingTrigger ? `Known Commercial Trigger: ${context.advertisingTrigger}` : null,
    context.advertisingObjective ? `Stated Advertising Objective: ${context.advertisingObjective}` : null,
    context.notes ? `CRM Sales Notes: ${context.notes}` : null,
    context.deterministicScore !== undefined ? `Deterministic Qualification Score: ${context.deterministicScore}/100` : null,
    context.temperature ? `Lead Temperature: ${context.temperature}` : null,
    context.salesPriority ? `Sales Priority: ${context.salesPriority}` : null,
  ].filter(Boolean);

  const contactList = context.existingContacts && context.existingContacts.length > 0
    ? context.existingContacts.map((c) => `- ${c.name} (${c.jobTitle || 'Role unrecorded'}, ${c.decisionRole})`).join('\n')
    : 'No confirmed contacts in CRM yet.';

  const activityList = context.previousActivities && context.previousActivities.length > 0
    ? context.previousActivities.map((a) => `- [${a.performedAt.slice(0, 10)}] ${a.type}: ${a.subject} (Outcome: ${a.outcome || 'None'})`).join('\n')
    : 'No prior outreach logged.';

  return `Please analyze this business account and produce the structured AI Sales Brief for Boona FM.

=== CRM CONTEXT ===
${crmFactList.join('\n')}

=== EXISTING CONTACTS ===
${contactList}

=== RECENT CRM ACTIVITY ===
${activityList}

=== REQUIRED JSON OUTPUT STRUCTURE ===
{
  "companyOverview": {
    "summary": "Concise 2-sentence summary of company operations, scale, and regional footprint",
    "industry": "${context.industry}",
    "locations": ["${context.district}", "Mbarara", "..."],
    "targetCustomers": "Description of the end-consumers, institutions, or farmers they target"
  },
  "businessSignals": [
    {
      "signal": "Description of business expansion, branch opening, harvest season, or regional activity",
      "classification": "FACT" | "INFERENCE" | "RECOMMENDATION" | "UNKNOWN",
      "evidence": "Source of data or logical basis",
      "confidence": "HIGH" | "MEDIUM" | "LOW"
    }
  ],
  "marketingSignals": [
    {
      "signal": "Observable marketing activity, seasonal promotions, or competitive ad pressure",
      "classification": "FACT" | "INFERENCE" | "RECOMMENDATION" | "UNKNOWN",
      "evidence": "Source of data or logical basis",
      "confidence": "HIGH" | "MEDIUM" | "LOW"
    }
  ],
  "advertisingOpportunity": {
    "exists": true | false,
    "signalType": "CONFIRMED_SIGNAL" | "POSSIBLE_SIGNAL" | "NO_CLEAR_SIGNAL" | "INSUFFICIENT_INFORMATION",
    "rationale": "Clear commercial justification explaining why radio advertising makes sense now",
    "urgency": "CRITICAL" | "HIGH" | "MEDIUM" | "LOW",
    "confidence": "HIGH" | "MEDIUM" | "LOW"
  },
  "boonaFit": {
    "rationale": "Why Boona FM is specifically suited to solve this company's marketing objective",
    "targetAudienceInWesternUganda": "Target listener demographic (e.g. coffee farmers, urban traders, SACCO savers)",
    "keySubRegions": ["Ankole", "Kigezi", "Bunyoro"],
    "confidence": "HIGH" | "MEDIUM" | "LOW"
  },
  "recommendedProducts": [
    {
      "product": "SPOT_CAMPAIGN" | "LIVE_PRESENTER_MENTION" | "PROGRAM_SPONSORSHIP" | "OUTSIDE_BROADCAST_OB" | "ROADSHOW_REMOTE_BROADCAST" | "DIGITAL_PLUS_ON_AIR" | "NEWS_BULLETIN_SPONSORSHIP" | "SPECIAL_ANNOUNCEMENT",
      "productName": "Human-readable product name",
      "rationale": "Why this specific radio package delivers maximum ROI for this prospect",
      "confidence": "HIGH" | "MEDIUM" | "LOW"
    }
  ],
  "decisionMakers": [
    {
      "role": "e.g. Commercial Director / Branch Manager",
      "suggestedTitle": "Target job title to approach",
      "name": "Specific name if confirmed in CRM, otherwise omit or indicate unconfirmed",
      "evidence": "Basis for role recommendation",
      "confidence": "HIGH" | "MEDIUM" | "LOW",
      "isConfirmedInCRM": true | false
    }
  ],
  "recommendedApproach": {
    "objective": "Clear single sales meeting objective",
    "suggestedHooks": ["Compelling opening hook referencing regional market dynamics"],
    "talkingPoints": ["Key value proposition 1", "Key value proposition 2", "Key value proposition 3"],
    "anticipatedObjections": [
      {
        "objection": "e.g. Radio advertising is too broad or expensive",
        "counterStrategy": "e.g. Emphasize Boona FM hyper-local district targeting and high trust in Runyankore-Rukiga"
      }
    ],
    "nextActionRecommendation": "Specific next action for the sales representative"
  },
  "uncertainties": [
    "List any key unknowns, such as unconfirmed marketing budget or unverified decision maker direct line"
  ],
  "sources": [
    {
      "url": "https://... or empty string if CRM record",
      "title": "Source name or CRM Data",
      "sourceType": "OFFICIAL_WEBSITE" | "PUBLIC_REGISTRY" | "SOCIAL_MEDIA" | "PUBLIC_DIRECTORY" | "CRM_RECORD" | "RADIO_MARKET_INTELLIGENCE" | "FIELD_REPORT",
      "accessedAt": "${new Date().toISOString()}",
      "claimSupported": "Specific claim supported by this source",
      "confidence": "HIGH" | "MEDIUM" | "LOW"
    }
  ],
  "overallConfidence": "HIGH" | "MEDIUM" | "LOW"
}`;
}
