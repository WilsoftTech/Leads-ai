# AI Architecture & Service Contracts Specification
## Project: Boona Sales AI
**Version:** 1.0.0  
**Status:** Phase 0 Specification  

---

## 1. AI Layer Philosophy & Human-in-the-Loop Guardrails

The AI layer in Boona Sales AI functions as a **high-leverage cognitive assistant for the human salesperson**. It processes messy company information, extracts actionable advertising triggers, matches businesses with Boona FM's broadcast offerings, and drafts personalized sales communication.

### Core Operating Principles:
1. **Never Replace Human Judgment**: The AI proposes ideas, drafts pitches, and identifies angles; the human salesperson reviews, customizes, approves, and executes.
2. **Zero Arbitrary Prose Parsing**: All AI operations require strictly defined, machine-validated JSON contracts (using Zod schemas). The application never relies on fragile regex or string searching on LLM prose.
3. **Provider Agnostic**: All AI calls sit behind an `AIProvider` interface. The primary provider is Anthropic Claude (Claude 3.5 Sonnet / Claude 3 Haiku), with built-in adapters for Google Gemini and an offline rule-based fallback provider.
4. **Graceful Degradation**: If an AI API key is missing, invalid, or rate-limited, the system seamlessly falls back to domain-specific deterministic heuristics, ensuring the sales workflow is never blocked.

---

## 2. AI Provider Interface Definition

```typescript
// src/server/ai/types.ts

export interface AIProviderConfig {
  apiKey?: string;
  modelName?: string;
  temperature?: number;
  maxTokens?: number;
}

export interface IAIProvider {
  readonly id: string;
  readonly displayName: string;
  
  isAvailable(): boolean;
  
  researchLead(input: LeadResearchInput): Promise<LeadResearchOutput>;
  detectOpportunities(input: OpportunityDetectionInput): Promise<OpportunityDetectionOutput>;
  recommendCampaign(input: CampaignRecommendationInput): Promise<CampaignRecommendationOutput>;
  generateSalesPitch(input: PitchGenerationInput): Promise<PitchGenerationOutput>;
  generateFollowUpStrategy(input: FollowUpStrategyInput): Promise<FollowUpStrategyOutput>;
}
```

---

## 3. Strict JSON Contracts & Zod Schemas

### 3.1 Lead Research & Profiling Contract

```typescript
import { z } from 'zod';

export const LeadResearchInputSchema = z.object({
  companyName: z.string().min(1),
  industry: z.string().optional(),
  location: z.string().optional(),
  district: z.string().optional(),
  website: z.string().optional(),
  providedNotes: z.string().optional(),
});

export type LeadResearchInput = z.infer<typeof LeadResearchInputSchema>;

export const LeadResearchOutputSchema = z.object({
  businessSummary: z.string().describe("Concise 2-3 sentence summary of what the company does and its primary business model"),
  primaryProducts: z.array(z.string()).describe("List of main goods, services, or brands offered"),
  targetAudience: z.string().describe("Primary customer segment (e.g. rural farmers, urban students, traders)"),
  westernUgandaFootprint: z.object({
    hasPhysicalPresence: z.boolean(),
    regionalLocations: z.array(z.string()),
    marketStrategy: z.string().describe("How they sell or distribute to Western Uganda"),
  }),
  competitivePosition: z.string().describe("Market tier or perceived reputation"),
  estimatedRevenueTier: z.enum(["MICRO", "SME", "MID_MARKET", "ENTERPRISE"]),
  confidenceScore: z.number().min(0).max(1),
});

export type LeadResearchOutput = z.infer<typeof LeadResearchOutputSchema>;
```

---

### 3.2 Advertising Opportunity & Trigger Detection Contract

```typescript
export const OpportunityDetectionInputSchema = z.object({
  companyName: z.string(),
  industry: z.string(),
  district: z.string(),
  businessSummary: z.string(),
  currentMonth: z.string(),
});

export const OpportunityDetectionOutputSchema = z.object({
  seasonalTriggers: z.array(z.object({
    title: z.string(),
    timingWindow: z.string(),
    relevanceExplanation: z.string(),
  })).describe("Seasonal events relevant to Western Uganda (e.g. Coffee harvest, Back-to-school)"),
  commercialTriggers: z.array(z.object({
    event: z.string(),
    urgencyLevel: z.enum(["HIGH", "MEDIUM", "LOW"]),
    suggestedHook: z.string(),
  })).describe("Business milestones (e.g. New branch, AGM, discount promotion)"),
  recommendedBroadcastObjective: z.enum([
    "BRAND_AWARENESS",
    "DIRECT_RESPONSE_SALES",
    "EVENT_ATTENDANCE",
    "TRUST_BUILDING",
    "PUBLIC_ANNOUNCEMENT"
  ]),
});

export type OpportunityDetectionOutput = z.infer<typeof OpportunityDetectionOutputSchema>;
```

---

### 3.3 Campaign Recommendation Contract

```typescript
export const CampaignRecommendationInputSchema = z.object({
  companyName: z.string(),
  industry: z.string(),
  district: z.string(),
  targetAudience: z.string(),
  budgetRangeUGX: z.number().optional(),
});

export const CampaignRecommendationOutputSchema = z.object({
  campaignName: z.string().describe("Creative radio campaign title"),
  packageTier: z.enum(["STARTER_IMPACT", "GROWTH_BLITZ", "PRIME_DOMINANCE", "COMMUNITY_ROADSHOW"]),
  estimatedBudgetUGX: z.number().describe("Recommended investment in UGX"),
  durationWeeks: z.number().min(1).max(52),
  recommendedComponents: z.object({
    dailyRecordedSpots: z.number().describe("Count of 30-second recorded commercials per day"),
    dailyLiveMentions: z.number().describe("Presenter Live Mentions (LPMs) per day"),
    programSponsorships: z.array(z.string()).describe("Recommended shows, e.g. Morning Express, Agribusiness Hour"),
    specialFeatures: z.array(z.string()).describe("e.g. Roadshow activations, DJ endorsement"),
  }),
  daypartStrategy: z.array(z.object({
    daypart: z.enum(["MORNING_DRIVE", "MID_MORNING", "AFTERNOON_DRIVE", "EVENING", "WEEKEND_SPECIALTY"]),
    justification: z.string(),
  })),
  valuePropositionPitch: z.string().describe("Why this package maximizes ROI for the client"),
});

export type CampaignRecommendationOutput = z.infer<typeof CampaignRecommendationOutputSchema>;
```

---

### 3.4 Sales Pitch & Outreach Generation Contract

```typescript
export const PitchGenerationInputSchema = z.object({
  leadName: z.string(),
  contactPerson: z.string().optional(),
  contactJobTitle: z.string().optional(),
  companyName: z.string(),
  industry: z.string(),
  district: z.string(),
  campaignRecommendation: z.string(),
  channel: z.enum(["WHATSAPP", "EMAIL", "PHONE_SCRIPT"]),
  tone: z.enum(["PROFESSIONAL_EXECUTIVE", "WARM_RELATIONAL", "LOCAL_WESTERN_UGANDA_FRIENDLY"]),
});

export const PitchGenerationOutputSchema = z.object({
  channel: z.enum(["WHATSAPP", "EMAIL", "PHONE_SCRIPT"]),
  subjectOrHeadline: z.string(),
  outreachDraft: z.string().describe("Ready-to-edit message with placeholders"),
  openingHook: z.string().describe("Attention grabber in the first 5 seconds"),
  keyTalkingPoints: z.array(z.string()),
  anticipatedObjections: z.array(z.object({
    objection: z.string(),
    counterPitch: z.string(),
  })),
  nextStepCallToAction: z.string(),
});

export type PitchGenerationOutput = z.infer<typeof PitchGenerationOutputSchema>;
```

---

## 4. Prompt Engineering & Cultural Grounding

Prompts are designed with deep domain context for Western Uganda's radio advertising landscape:

### Core System Context Injection:
```
You are the Chief Commercial Strategist for Boona FM, a dominant radio station broadcasting across Western Uganda (covering Mbarara, Bushenyi, Rukungiri, Ntungamo, Kabale, Fort Portal, Kasese, and surrounding districts).

Boona FM reaches commercial traders, agribusiness leaders, coffee/tea farmers, civil servants, students, and everyday families across the region.

When recommending campaigns or drafting pitches:
1. Emphasize Boona FM's authentic regional trust and listener loyalty.
2. For Kampala-based enterprises, position Boona FM as their direct commercial bridge into Western Uganda households and retail channels.
3. Keep messaging polite, respectful, business-focused, and tailored to Ugandan commercial etiquette.
4. Always respond in strict JSON adhering to the specified schema.
```

---

## 5. Offline & Heuristic Fallback Provider

To ensure **zero-cost resilience**, the `FallbackProvider` operates deterministically when no AI API key is configured.

```typescript
// Heuristic Rule Matrix for Offline Mode
const INDUSTRY_CAMPAIGN_MAP: Record<string, any> = {
  "Agribusiness": {
    packageTier: "GROWTH_BLITZ",
    estimatedBudgetUGX: 2500000,
    durationWeeks: 4,
    recommendedComponents: {
      dailyRecordedSpots: 4,
      dailyLiveMentions: 2,
      programSponsorships: ["Boona Agribusiness & Farming Hour", "Early Morning Farm Report"],
      specialFeatures: ["Market Day Live Cross"],
    },
    daypartStrategy: [
      { daypart: "MORNING_DRIVE", justification: "Farmers tune in before heading to plantations." },
      { daypart: "EVENING", justification: "Farmers return home to listen to agricultural price indices." }
    ]
  },
  "Education": {
    packageTier: "PRIME_DOMINANCE",
    estimatedBudgetUGX: 3800000,
    durationWeeks: 6,
    recommendedComponents: {
      dailyRecordedSpots: 6,
      dailyLiveMentions: 3,
      programSponsorships: ["Mid-Morning Drive", "Youth & Education Beat"],
      specialFeatures: ["Director Live Studio Interview"],
    },
    daypartStrategy: [
      { daypart: "MORNING_DRIVE", justification: "Parents listen during school runs and commutes." },
      { daypart: "AFTERNOON_DRIVE", justification: "After-work family listening." }
    ]
  }
};
```

This guarantees 100% testable, zero-crash behavior out of the box.
