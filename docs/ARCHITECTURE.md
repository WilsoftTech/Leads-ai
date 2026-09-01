# System Architecture Specification
## Project: Boona Sales AI
**Version:** 1.0.0  
**Status:** Phase 0 Architecture Blueprint  

---

## 1. High-Level Architectural Overview

Boona Sales AI is engineered using a clean, modular multi-tier architecture separating user interface presentation, server-side business orchestration, relational persistence, and external service provider adapters.

```
┌────────────────────────────────────────────────────────────────────────┐
│                        PRESENTATION LAYER                              │
│  React 19 / TypeScript / Tailwind CSS / Lucide Icons / Responsive UI   │
│  - Dashboard Cockpit       - Leads Datatable & Drawer                  │
│  - Pipeline Kanban Board   - AI Sales Assistant Pitch Modals           │
│  - Activity & Follow-up UI - Quotation & Proposal Studio               │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │ HTTPS / JSON RPC / REST
┌──────────────────────────────────▼─────────────────────────────────────┐
│                   SERVER-SIDE ORCHESTRATION LAYER                      │
│  (Next.js App Router / Express Node.js Server Environment)             │
│                                                                        │
│  ┌───────────────────────┐  ┌──────────────────────────────────────┐  │
│  │   Auth & RBAC Guard   │  │   Deterministic Scoring Engine       │  │
│  │   - Salesperson       │  │   - 7-Dimension Mathematical Model   │  │
│  │   - Sales Manager     │  │   - Confidence & History Recorder    │  │
│  │   - System Admin      │  └──────────────────────────────────────┘  │
│  └───────────────────────┘                                             │
│  ┌───────────────────────┐  ┌──────────────────────────────────────┐  │
│  │   CSV Import Engine   │  │   Pipeline & Activity Controller     │  │
│  │   - Column Validation │  │   - Stage Transition Rules           │  │
│  │   - De-duplication    │  │   - Follow-up Timers & Notifications │  │
│  │   - Safe Transactions │  └──────────────────────────────────────┘  │
│  └───────────────────────┘                                             │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │                   AI SERVICE ORCHESTRATION                       │  │
│  │  - Prompt Construction   - Schema Validation (Zod)               │  │
│  │  - Rate Limit Buffer     - Fallback / Offline Handler            │  │
│  └──────────────────────────────────┬───────────────────────────────┘  │
└─────────────────────────────────────┼──────────────────────────────────┘
                                      │
            ┌─────────────────────────┴─────────────────────────┐
            │                                                   │
┌───────────▼──────────────────────────┐    ┌───────────────────▼────────┐
│      PERSISTENCE LAYER (ORM)         │    │   AI PROVIDER ADAPTERS     │
│   Prisma ORM / Drizzle ORM           │    │   (Interface: AIProvider)  │
│   PostgreSQL Relational Database     │    │   - ClaudeProvider (Anthropic)│
│   - Leads, Companies, Contacts       │    │   - GeminiProvider (Google)│
│   - LeadScores, Research Snapshots   │    │   - OfflineFallbackProvider│
│   - Activities, Proposals, AuditLog  │    │   (Structured JSON Output) │
└──────────────────────────────────────┘    └────────────────────────────┘
```

---

## 2. Existing Stack Discovery & Architectural Alignment

### 2.1 Existing Repository Inspection
Inspection of the initial workspace reveals:
- **Client & Bundler**: React 19, TypeScript (~5.8), Vite 6.2, Tailwind CSS v4 (`@tailwindcss/vite`).
- **Server Runtime**: Express 4.21, `tsx` 4.21, Node.js (`@types/node` 22), esbuild 0.25.
- **Installed AI SDKs**: `@google/genai` (Google Gemini SDK 2.4.0).
- **Icons & UI Utilities**: `lucide-react`, `motion` (Framer Motion 12).

### 2.2 Architectural Recommendation & Path
The project requirements specify a preference for:
- Frontend: Next.js / React, TypeScript, Tailwind CSS, shadcn/ui.
- Backend: Next.js App Router (Server Actions / Route Handlers) or Express API Backend.
- Database: PostgreSQL with Prisma ORM.

**Architectural Assessment:**
1. **Option A (Unified Next.js Full-Stack)**: Excellent for standard monolithic React deployments with Server Actions.
2. **Option B (React 19 + Express 4 + Prisma/PostgreSQL Full-Stack)**: The currently scaffolded repository is configured with an Express backend running on Port 3000 alongside Vite middleware. This provides full server-side secret isolation, robust REST/RPC API routing (`/api/*`), native support for long-running AI streaming, and zero client-side credential exposure.

*Phase 0 Decision*: Both architectures strictly satisfy all security and functional requirements. For the current workspace container, the server-side Express API + React SPA architecture provides instant zero-friction compatibility while adhering strictly to the database and AI abstraction requirements.

---

## 3. Layered Component Architecture

### 3.1 Directory Structure Blueprint

```
/
├── docs/                        # Complete Phase 0 Technical Documentation
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── AI_SPEC.md
│   ├── LEAD_SCORING.md
│   ├── SALES_PIPELINE.md
│   ├── API_INTEGRATIONS.md
│   ├── SECURITY.md
│   ├── MVP_ACCEPTANCE.md
│   ├── ROADMAP.md
│   └── IMPLEMENTATION_STATUS.md
├── src/
│   ├── server/                  # Server-Side Only (Node.js/Express)
│   │   ├── ai/                  # AI Provider Abstraction
│   │   │   ├── AIProvider.ts    # Core Interface
│   │   │   ├── ClaudeProvider.ts# Anthropic Claude Adapter
│   │   │   ├── GeminiProvider.ts# Google Gemini Adapter
│   │   │   └── FallbackProvider.ts # Offline/Graceful Degradation
│   │   ├── scoring/             # Deterministic Scoring Engine
│   │   │   └── scoringEngine.ts
│   │   ├── db/                  # Database Client & Repositories
│   │   │   ├── client.ts        # Prisma / PostgreSQL Client
│   │   │   └── repositories/    # Data Access Objects (DAO)
│   │   ├── routes/              # Express API Route Handlers
│   │   │   ├── leads.router.ts
│   │   │   ├── ai.router.ts
│   │   │   ├── pipeline.router.ts
│   │   │   ├── activities.router.ts
│   │   │   ├── proposals.router.ts
│   │   │   └── analytics.router.ts
│   │   └── middleware/          # Auth, RBAC, Validation & Audit
│   │       ├── authMiddleware.ts
│   │       └── auditMiddleware.ts
│   ├── client/                  # Client-Side Presentation (React 19)
│   │   ├── components/          # Reusable UI Atoms & Molecules
│   │   │   ├── ui/              # Badges, Buttons, Dialogs, Inputs
│   │   │   ├── layout/          # AppHeader, Sidebar, Navigation
│   │   │   ├── dashboard/       # Cockpit, KPI Cards, Priority Feed
│   │   │   ├── leads/           # LeadsTable, LeadDrawer, ScoreBreakdown
│   │   │   ├── pipeline/        # KanbanBoard, DealCard, StageColumn
│   │   │   ├── ai/              # PitchGeneratorModal, ResearchViewer
│   │   │   ├── activities/      # ActivityTimeline, LogCallModal
│   │   │   └── proposals/       # QuotationBuilder, RateCardSelector
│   │   ├── hooks/               # Custom React Hooks
│   │   ├── services/            # Client API Fetchers
│   │   └── types/               # Shared TypeScript Type Definitions
│   ├── types.ts                 # Global Domain Types
│   ├── App.tsx                  # Main Client Application Root
│   ├── main.tsx                 # Client Entry Point
│   └── index.css                # Global Tailwind CSS Styles
├── prisma/                      # Database Schema & Migrations
│   └── schema.prisma
├── CLAUDE.md                    # Permanent Engineering Standards
├── metadata.json
├── package.json
└── tsconfig.json
```

---

## 4. AI Provider Abstraction Pattern

To avoid tight vendor lock-in with Anthropic Claude, all AI operations are mediated through a standard `AIProvider` interface.

```typescript
// src/server/ai/AIProvider.ts

export interface LeadResearchRequest {
  companyName: string;
  industry?: string;
  location?: string;
  district?: string;
  website?: string;
  notes?: string;
}

export interface LeadResearchResponse {
  businessSummary: string;
  primaryOfferings: string[];
  targetAudience: string;
  westernUgandaRelevance: string;
  advertisingTriggers: string[];
  recommendedAngle: string;
  confidenceScore: number;
}

export interface CampaignRecommendationRequest {
  companyName: string;
  industry: string;
  district: string;
  estimatedBudgetUGX?: number;
  objective?: string;
}

export interface CampaignRecommendationResponse {
  recommendedPackage: 'STARTER_SPOT' | 'GROWTH_CAMPAIGN' | 'PRIME_SPONSORSHIP' | 'ROADSHOW_OB';
  rationale: string;
  suggestedDayparts: string[];
  estimatedReach: string;
  spotCountPerDay: number;
  suggestedDurationWeeks: number;
  suggestedPrograms: string[];
}

export interface PitchGenerationRequest {
  leadName: string;
  companyName: string;
  decisionMakerTitle?: string;
  industry: string;
  district: string;
  channel: 'WHATSAPP' | 'EMAIL' | 'CALL_SCRIPT';
  languageTone: 'PROFESSIONAL_ENGLISH' | 'LOCAL_FRIENDLY';
}

export interface PitchGenerationResponse {
  channel: 'WHATSAPP' | 'EMAIL' | 'CALL_SCRIPT';
  subjectLine?: string;
  messageBody: string;
  keyTalkingPoints: string[];
  anticipatedObjections: { objection: string; counterPitch: string }[];
}

export interface AIProvider {
  name: string;
  isConfigured(): boolean;
  researchLead(req: LeadResearchRequest): Promise<LeadResearchResponse>;
  recommendCampaign(req: CampaignRecommendationRequest): Promise<CampaignRecommendationResponse>;
  generateSalesPitch(req: PitchGenerationRequest): Promise<PitchGenerationResponse>;
}
```

### 4.1 Graceful Degradation & Fallback Architecture
When no AI API key is configured or the provider API fails:
1. The `FallbackProvider` intercepts the request.
2. It returns rule-based heuristics derived from deterministic data (e.g., matching the company's industry to standard Boona FM sector advertising templates).
3. The UI clearly badges the research result as `[Standard Rule Template - AI Offline]` rather than failing or hanging.

---

## 5. Critical Data Flows

### 5.1 Lead Lifecycle & Sales Flow
```
[User Uploads CSV]
       ↓
[Server: Parse, Sanitize & Validate Headers]
       ↓
[Server: De-duplicate against Existing Companies/Phones]
       ↓
[Server: Execute Batch Database Insert (Transaction)]
       ↓
[Server: Run Deterministic Scoring Engine]
       ↓
[Client: Render Filterable Datatable with Temperature Badges]
       ↓
[User clicks "Request AI Research"]
       ↓
[Server: Check AIProvider -> Generate Structured JSON -> Cache in LeadResearch table]
       ↓
[User views Campaign Recommendations -> Configures Proposal]
       ↓
[User drags Lead across Pipeline: QUALIFIED -> MEETING -> PROPOSAL -> WON]
       ↓
[Server: Log Audit Trail & Activity Record]
```

### 5.2 Deterministic Scoring Data Flow
```
[Lead Attributes (Location, District, Industry, Contact Phone, Marketing Notes)]
       ↓
[Scoring Matrix Evaluates 7 Dimensions (20 + 20 + 20 + 15 + 10 + 10 + 5 = 100)]
       ↓
[Compute Raw Score (0-100) & Assign Temperature (HOT / HIGH / MEDIUM / LOW)]
       ↓
[Generate Evidence Array & Confidence Level (%)]
       ↓
[Persist LeadScore Snapshot with Timestamp]
```

---

## 6. Zero-Cost Infrastructure Strategy

| Layer | Technology Choice | Zero-Cost Operational Tier |
| :--- | :--- | :--- |
| **Compute / Server** | Node.js / Express or Next.js | Free container tiers / Self-hosted Linux VPS ($0) |
| **Database** | PostgreSQL | Local PostgreSQL / Neon Free Tier / Supabase Free Tier ($0) |
| **ORM** | Prisma / Drizzle | Open Source ($0) |
| **Authentication** | Auth.js / Secure Session JWT / Clerk Free | Open Source Session Auth / Free Tier ($0) |
| **AI Processing** | Claude 3.5 Sonnet / Gemini 2.5 Flash | Free/Standard pay-as-you-go credit or zero-cost offline heuristic fallback ($0) |
| **Storage / Exports** | In-memory CSV Stream / Filesystem | Native server memory ($0) |
| **External APIs** | None mandatory | $0 Required |

---

## 7. Phase 6 & 6.5 Opportunity Radar & AI Sales Manager Architecture

### 7.1 Architecture & Data Flow
The Opportunity Radar acts as the real-time operational engine for Boona FM sales teams. It operates via deterministic priority ranking and non-mutating AI executive advisory:

```
┌────────────────────────────────────────────────────────────────────────┐
│               OPPORTUNITY RADAR DATA AGGREGATION PIPELINE              │
│                                                                        │
│  [Opportunities Table]  +  [Leads Table]  +  [Activities Table]        │
│           │                      │                     │               │
│           └──────────────────────┼─────────────────────┘               │
│                                  ▼                                     │
│               [Deterministic Radar Scoring Engine]                     │
│               - 5 Dimension Formula (Sum = 100 pts)                    │
│               - Lead Quality (25%) + Deal Value (25%)                  │
│               - Stage Velocity (20%) + Urgency/Stalling (15%)          │
│               - Commercial Signals (15%)                               │
│               - Closed Deal Capping (Max 20 pts)                       │
│                                  │                                     │
│                                  ▼                                     │
│               [Ranked Items & Daily Sales Plan]                        │
│               - Sorting: priorityScore DESC, value DESC, id ASC        │
│               - RBAC Scoping: Rep Assigned vs Manager Station-Wide     │
│                                  │                                     │
│                                  ▼                                     │
│               [AI Sales Manager Brief Service]                         │
│               - Read-only context assembly                             │
│               - Multi-user cache map (30m TTL, user-role keyed)        │
│               - In-flight deduplication promise locks                  │
│               - Runtime Zod schema validation (AISalesManagerBrief)    │
│               - Zero CRM record mutation guarantee                     │
└────────────────────────────────────────────────────────────────────────┘
```

### 7.2 Financial & Operational Reconciliation Invariants
- Total Pipeline $\equiv \sum \text{Territory Pipeline} \equiv \sum \text{Product Pipeline}$.
- Closed-Won Revenue $\equiv \sum \text{Territory Won} \equiv \sum \text{Product Won}$.
- Zero floating-point drift: all monetary values stored and calculated with whole UGX integer precision.

---

## 8. Phase 16 Executive Command Center & Commercial Decision Automation Architecture

### 8.1 Unified Orchestration & Decision Layer
The Executive Command Center provides a single pane of glass aggregating all 15 operational sub-systems:
- **Zero Duplication**: Consumes outputs from Opportunity Radar, Customer Retention, Unit Economics, Strategic Portfolio, Strategic Execution, and Revenue Forecasting.
- **Deterministic Commercial Health Index (0–100)**: Formulated across 7 weighted dimensions (Revenue Attainment 25%, Forecast Confidence 20%, Pipeline Health 15%, Retention Stability 15%, Strategic Accounts 10%, Sales Execution 10%, Strategic Initiatives 5%).
- **Prioritized Commercial Action Queue**: Ranks actions deterministically across domains with clear safety tiers (`INFORMATION_ONLY`, `RECOMMENDATION`, `SAFE_AUTOMATION`, `APPROVAL_REQUIRED`).
- **Advisory AI Executive Command Brief**: Strictly non-mutating, grounded synthesis with explicit epistemic claims tags (`[FACT]`, `[OBSERVATION]`, `[INFERENCE]`, `[RECOMMENDATION]`).
- **Immutable Snapshots**: Captures point-in-time commercial state with deterministic period variance tracking.

