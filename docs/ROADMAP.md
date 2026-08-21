# Implementation Roadmap & Phase Milestones
## Project: Boona Sales AI
**Version:** 1.0.0  
**Status:** Phase 0 Architecture  

---

## 1. Phased Delivery Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│ PHASE 0: Architecture & Technical Specifications  [CURRENT - 100%]       │
│ - Comprehensive technical PRD, Database, AI contracts & Security docs.  │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
┌────────────────────────────────────▼────────────────────────────────────┐
│ PHASE 1: Core CRM Foundation & Deterministic Engine                     │
│ - Relational schema & Prisma client setup                               │
│ - Authentication & Role-Based Access Control                            │
│ - CSV Batch Import/Export Engine with header validation                 │
│ - 7-Dimension Deterministic Lead Scoring Engine                         │
│ - Lead & Company Management Datatables with multi-filtering             │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
┌────────────────────────────────────▼────────────────────────────────────┐
│ PHASE 2: AI Provider Layer & Intelligence Modules                       │
│ - Provider Abstraction (Anthropic Claude + Google Gemini + Fallback)    │
│ - Structured Lead Research & Opportunity Trigger Engine                 │
│ - Radio Campaign Recommendation Engine (Show/Spot/LPM mapping)          │
│ - Cultural grounding for Western Uganda & Kampala route                 │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
┌────────────────────────────────────▼────────────────────────────────────┐
│ PHASE 3: AI Sales Assistant, Proposals & Pipeline                       │
│ - Contextual WhatsApp / Email / Call Script Drafter                     │
│ - Human approval & Click-to-Chat deep links                             │
│ - Interactive 10-Stage Pipeline Kanban Board                            │
│ - Radio Quotation & Proposal Studio (UGX rate card calculations)        │
│ - Activity logger & Follow-up Task Engine                               │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
┌────────────────────────────────────▼────────────────────────────────────┐
│ PHASE 4: Commercial Analytics & System Hardening                        │
│ - Sales Dashboard Cockpit & Revenue KPI tracking                        │
│ - Station Rate Card & Temperature Threshold Configurator                │
│ - Audit Logging & Security Sanitization Verification                    │
│ - 20/20 Acceptance Criteria End-to-End Verification                     │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Phase Breakdown & Exit Criteria

### Phase 1: Core CRM Foundation & Deterministic Engine
- **Objectives**:
  - Implement relational schema (`User`, `Company`, `Contact`, `Lead`, `LeadScore`, `Activity`).
  - Build CSV Importer with de-duplication and transaction rollback.
  - Implement mathematical lead scoring (Market Fit 20, Need 20, Western UG 20, Potential 15, Growth 10, Marketing 10, Contact 5).
- **Exit Criteria**: Sales rep can upload a 100-lead CSV, view calculated scores and temperature tiers, and filter by Western Uganda districts with $0 external spend.

### Phase 2: AI Intelligence & Recommendation Engine
- **Objectives**:
  - Build `AIProvider` abstraction with Anthropic Claude and Gemini adapters.
  - Implement strict Zod schema validation for all LLM inputs and outputs.
  - Build the deterministic `FallbackProvider` ensuring full offline operation.
- **Exit Criteria**: Requesting research on any lead returns structured company profile, advertising triggers, and Boona FM campaign packages without runtime crashes.

### Phase 3: AI Sales Assistant, Quotations & Pipeline
- **Objectives**:
  - Build pitch draft generator with editable review containers and WhatsApp Click-to-Chat.
  - Build 10-stage drag-and-drop Pipeline board.
  - Build Boona FM Proposal & Rate Card Calculator (Spots, Live Mentions, Volume Discounts, VAT in UGX).
- **Exit Criteria**: Sales rep moves lead across pipeline stages, drafts approved pitch, logs call notes, and produces an exportable UGX quotation.

### Phase 4: Analytics, Settings & Hardening
- **Objectives**:
  - Build commercial management dashboard with pipeline forecasting and quota tracking.
  - Implement system configuration studio (Rate cards, threshold tuners).
  - Perform security audits, CSV injection prevention, and RBAC verification.
- **Exit Criteria**: Full verification of all 20 MVP Acceptance Criteria.

---

## 3. Post-MVP Future Horizons (Phase 5+)
- **Automated Business Discovery**: Google Places API crawler for newly registered regional outlets.
- **WhatsApp Cloud API**: Direct two-way in-app conversational threads.
- **Multi-Tenant SaaS Architecture**: Tenant isolation, multi-station broadcasting group management, and white-label media sales intelligence.
