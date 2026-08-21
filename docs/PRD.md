# Product Requirements Document (PRD)
## Project: Boona Sales AI
**Version:** 1.0.0 (Phase 0 Specification)  
**Target Organization:** Boona FM (Western Uganda)  
**Author:** Principal Software Architect  

---

## 1. Executive Summary & Vision

### 1.1 Objective
**Boona Sales AI** is an internal AI-powered sales intelligence, lead generation, and CRM platform custom-designed for **Boona FM**, a leading commercial radio station broadcasting across Western Uganda.

The platform transforms Boona FM's radio ad sales operations from manual, ad-hoc outreach into a structured, intelligence-driven pipeline. It assists sales executives in discovering potential advertisers, qualifying high-potential leads, assessing commercial relevance to Western Uganda listeners, tailoring creative radio advertising packages, generating contextual outreach messages (WhatsApp/Email/Call scripts), and tracking follow-ups through deal closure and renewals.

### 1.2 Long-Term Vision
While built initially as a dedicated internal sales tool for Boona FM, the platform is architected modularly with standard media sales domain abstractions. This creates a clear roadmap toward evolving into a multi-tenant vertical SaaS platform for regional radio broadcasters, television networks, independent media houses, and advertising agencies across Sub-Saharan Africa.

### 1.3 Zero-Capital Bootstrap Constraint
To ensure immediate viability without financial friction, the initial MVP is engineered strictly around a **zero or near-zero initial capital requirement**:
- Zero mandatory paid API dependencies for core CRM operations.
- Open-source, self-hostable core stack (PostgreSQL, Next.js / TypeScript, Tailwind CSS).
- Resilient offline/standalone operation (CSV batch import, manual enrichment, deterministic rules).
- Optional AI provider integration (Claude / Gemini) that activates when API keys are available but never blocks core workflows when absent or rate-limited.

---

## 2. Market Context & Operational Geography

### 2.1 Primary Broadcast Market: Western Uganda
Boona FM commands significant listenership across the agricultural, commercial, educational, and cultural hubs of Western Uganda. Target business categories include local agribusinesses, financial institutions (SACCOs, microfinance), regional retail chains, private schools, hospitality venues, healthcare centers, transport operators, and religious/community events.

**Key Coverage Districts & Towns:**
1. **Mbarara** (Regional commercial and industrial metropolis)
2. **Bushenyi** (Tea, dairy processing, and education hub)
3. **Rukungiri** (Agricultural and trade center)
4. **Ntungamo** (Cross-border trade and agriculture)
5. **Kabale** (Kigezi highlands, tourism, potato/vegetable trade)
6. **Kisoro** (Cross-border, tourism, and horticulture)
7. **Fort Portal** (Tourism city, tea, and cultural seat)
8. **Kasese** (Mining, logistics, cotton, cross-border DRC commerce)
9. **Hoima** (Albertine oil city, agriculture, real estate)
10. **Ibanda** (Livestock, coffee, and gold trade)
11. **Sheema** (Banana farming, education, and SACCOs)
12. **Kanungu** (Tea, tourism, and hydro developments)
13. **Rubirizi** (Tourism, crater lakes, fishing)
14. **Isingiro** (Livestock, banana capital)
15. **Mitooma** & **Buhweju** (Highland agriculture, tea, mining)

### 2.2 Secondary Broadcast Market: Kampala Route
National advertisers based in Kampala frequently struggle to achieve authentic regional penetration. Boona FM positions itself not as a local Kampala station, but as the **authoritative gateway for Kampala corporate brands to reach consumer wallets in Western Uganda**.

**Target Kampala Sectors:**
- **FMCG & Consumer Goods** (Beverages, soap, food processing, cooking oil)
- **Banking & Telecoms** (Mobile money, rural banking, telecom coverage rollouts)
- **Manufacturing & Construction** (Cement, iron sheets, paint, agricultural inputs)
- **Agrochemicals & Seed Companies** (Fertilizers, animal feeds, hybrid seeds)
- **Higher Education** (Universities, vocational institutes recruiting intake students)
- **Specialized Healthcare & Pharma** (Referral hospitals, medical equipment)
- **Automotive & Solar Energy** (Boda-boda distribution, solar home systems, trucks)
- **Advertising & Media Agencies** (Media planners booking regional roadshows/spot placements)

---

## 3. User Personas & Permissions

| Persona | Role | Key Responsibilities | Access Level |
| :--- | :--- | :--- | :--- |
| **Sales Executive (Hunter/Closer)** | Day-to-day radio ad sales rep | Imports leads, makes phone calls, conducts field visits, requests AI campaign ideas, logs activities, sends human-reviewed proposals. | Assigned Leads, Own Pipeline, Proposals, Activities. |
| **Sales Manager / Head of Sales** | Sales team leader & strategist | Assigns leads, sets monthly revenue quotas, reviews pipeline velocity, overrides lead scores, inspects team outreach activity. | Global Leads, Team Pipeline, Quota Settings, Analytics. |
| **Station Manager / Admin** | Commercial director / Technical admin | Configures system settings, rate cards, AI provider keys, audits data logs, manages user accounts. | Full System Admin, User Management, API Config. |

---

## 4. End-to-End Business Workflow

The system enforces a 16-stage commercial journey designed specifically for radio ad sales:

```
[1. Lead Discovery] (CSV / Field Leads / Directories)
       ↓
[2. Lead Import & De-duplication]
       ↓
[3. Lead Qualification] (Fit Check)
       ↓
[4. Deterministic Scoring] (0-100 Score + Temp Tier)
       ↓
[5. AI Business Research] (Background, Value Prop, Presence)
       ↓
[6. Advertising Opportunity Detection] (Seasonal, Triggers)
       ↓
[7. Campaign Recommendation] (Show Spot, Mention, Sponsor)
       ↓
[8. Personalized Sales Strategy] (Pitch Angle, Objections)
       ↓
[9. Human Review & Approval] (Salesperson edits pitch)
       ↓
[10. Outreach Execution] (Phone, WhatsApp, Field Visit)
       ↓
[11. Activity Tracking & Follow-up]
       ↓
[12. Commercial Meeting]
       ↓
[13. Proposal Generation & Delivery]
       ↓
[14. Contract Negotiation]
       ↓
[15. Deal Won / Lost]
       ↓
[16. Campaign Execution, Proof-of-Performance & Renewal]
```

### 4.1 Strict Human-in-the-Loop Directives
To preserve Boona FM's brand reputation and ensure genuine interpersonal trust:
1. **No Autonomous Messaging**: The system will never send automated cold emails, SMS, or WhatsApp messages directly to prospects.
2. **Mandatory Edit Step**: All AI-generated pitch angles, WhatsApp drafts, and email templates appear in an editable draft container for salesperson inspection.
3. **Audit Trail**: Any proposal dispatch or pipeline stage change must log the authenticated salesperson responsible.

---

## 5. Core Functional Modules (MVP Scope)

### Module 1: Dashboard & Morning Cockpit
- **Purpose**: Gives sales reps and managers an instant view of daily priorities.
- **Features**:
  - Urgent follow-ups due today.
  - Hot / High-temperature uncontacted leads.
  - Active proposals awaiting decision.
  - Monthly closed revenue vs. target quota.
  - Quick-action shortcuts (New Lead, Quick Log Activity).

### Module 2: Lead Management
- **Purpose**: Centralized registry for all commercial prospects.
- **Features**:
  - Filterable, searchable datatable (by District, Industry, Score, Temperature, Status, Assigned Rep).
  - Bulk CSV import with validation and preview.
  - CSV export with active filters.
  - Quick inline assignment and status tagging.

### Module 3: Company Management
- **Purpose**: Master entity for corporate accounts with multiple subsidiaries or locations.
- **Features**:
  - Parent/Subsidiary relationship tracking.
  - Location registry (Headquarters vs. Western Uganda regional branches).
  - Annual ad budget estimate and fiscal cycle tracking.

### Module 4: Contact Management
- **Purpose**: Directory of marketing decision-makers, business owners, and agency media buyers.
- **Features**:
  - Direct WhatsApp numbers, mobile phone, email, and job title.
  - Decision authority ranking (Final Decision Maker, Influencer, Gatekeeper).
  - Preferred language notes (Runyankore-Rukiga, English, Luganda).

### Module 5: Deterministic Lead Scoring
- **Purpose**: Mathematically rank leads based on 7 objective dimensions (Total = 100).
- **Features**:
  - Breakdown score visualizer (Market Fit 20, Advertising Need 20, Western Uganda Relevance 20, Company Potential 15, Growth Signals 10, Marketing Activity 10, Contact Availability 5).
  - Lead Temperature badge (HOT: 80–100, HIGH: 60–79, MEDIUM: 40–59, LOW: 0–39).
  - Rule-based explanation and evidence points.
  - Manual override toggle with audit note.

### Module 6: AI Lead Research & Company Profile
- **Purpose**: On-demand qualitative research synthesis using structured LLM intelligence.
- **Features**:
  - Business summary, primary revenue streams, and competitive positioning.
  - Western Uganda market footprint analysis.
  - Target listener demographic matching (e.g., rural farmers, urban youth, traders).

### Module 7: Advertising Opportunity & Trigger Detection
- **Purpose**: Identify contextual reasons why the prospect should buy radio ads right now.
- **Features**:
  - Seasonal events (Back-to-School, Harvest seasons, Festive periods, Easter, Christmas).
  - Commercial triggers (New branch opening, new product launch, trade expo, price promotion).
  - Regulatory or deadline triggers (SACCO AGM notices, student admissions).

### Module 8: Campaign Recommendation Engine
- **Purpose**: Recommend optimal Boona FM broadcast formats and dayparts.
- **Features**:
  - Placement types: 30s Recorded Spots, Live Presenter Mentions (LPMs), Program Sponsorships (e.g., Morning Drive, Agribusiness Hour, Sports Show, Evening News), OB (Outside Broadcast) Roadshows.
  - Recommended duration, frequency, and flight dates.
  - Estimated budget tier in Ugandan Shillings (UGX).

### Module 9: AI Sales Assistant & Pitch Generator
- **Purpose**: Generate high-converting outreach scripts tailored to the decision maker.
- **Features**:
  - WhatsApp cold pitch message generator (in English and localized Runyankore-Rukiga friendly tones).
  - Cold call opening hook and objection-handling matrix (e.g., "Radio is too expensive", "We only use digital").
  - Value proposition tailored specifically to Western Uganda consumer reach.

### Module 10: Sales Pipeline (Kanban & List View)
- **Purpose**: Visual management of deal stages from initial qualification to renewal.
- **Stages**: `NEW` -> `QUALIFIED` -> `CONTACTED` -> `RESPONDED` -> `MEETING` -> `PROPOSAL` -> `NEGOTIATION` -> `WON` -> `LOST` -> `RENEWAL`.
- **Features**:
  - Drag-and-drop pipeline card movement.
  - Deal value in UGX.
  - Loss reason capture (Price, Competitor Radio, Budget Cancelled, No Decision).

### Module 11: Activity Logging & Call Notes
- **Purpose**: Complete chronological diary of interactions.
- **Features**:
  - Types: Phone Call, WhatsApp Message, In-Person Meeting, Station Tour, Email.
  - Outcome logging (Connected, Voicemail, Meeting Booked, Gatekeeper Block).
  - Instant follow-up creation from note.

### Module 12: Follow-up & Task Reminder Engine
- **Purpose**: Zero-leakage follow-up tracking for busy sales reps.
- **Features**:
  - Due date and time selector.
  - Priority badge (Urgent, High, Normal).
  - Status toggle (Pending, Completed, Rescheduled).

### Module 13: Proposal & Quotation Generator
- **Purpose**: Create standardized radio advertising proposals rapidly.
- **Features**:
  - Package builder (Spots per day, Mentions, Sponsorships).
  - Auto-calculation of gross total, volume discount (%), and VAT (18%).
  - Printable / PDF-ready commercial quotation format with terms and Boona FM banking details.

### Module 14: Basic Commercial Analytics
- **Purpose**: Essential performance metrics for commercial management.
- **Features**:
  - Total Active Pipeline Value (UGX).
  - Conversion rate from Lead to Closed Won.
  - Top lead distribution by Industry and District.
  - Sales rep performance table (Activities logged, proposals submitted, revenue won).

### Module 15: System Settings & Rate Cards
- **Purpose**: Configuration hub for station administrators.
- **Features**:
  - Boona FM standard spot and mention rate cards.
  - Lead temperature and scoring weight customizations.
  - AI Provider settings (API keys, model selector, prompt template overrides).
  - Team member management and role assignments.

---

## 6. Non-Functional Requirements

1. **Performance**:
   - Initial page loads under 1.5 seconds.
   - Lead table searching and filtering response under 100ms.
   - AI response streaming/loading states handled smoothly with asynchronous feedback.
2. **Reliability & Offline-Readiness**:
   - Core CRUD functions available 100% of the time regardless of external AI API status.
   - Graceful error messaging if network drops during AI generation.
3. **Usability**:
   - Clean, professional design optimized for sales reps working on 13–15" laptops, tablets in the field, and smartphones.
   - High data density tables with adjustable column views.
4. **Security**:
   - Role-Based Access Control (RBAC).
   - Server-side API key containment.
   - Encrypted session tokens and sanitized database queries (preventing SQL injection & XSS).

---

## 7. Out of Scope (Non-Goals for MVP)

- Automated WhatsApp bot blasting or mass spamming.
- Direct programmatic radio ad playlist injection / automation system synchronization.
- Complex multi-tenant enterprise billing or payment gateway processing (Airtel Money / MTN MoMo API for automated checkout).
- Automated Google Places web scrapers (replaced with robust CSV importer).
- Vector databases, embeddings, and complex RAG infrastructure.
