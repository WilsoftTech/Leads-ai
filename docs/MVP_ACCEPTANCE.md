# MVP Acceptance Criteria & Test Scenarios
## Project: Boona Sales AI
**Version:** 1.0.0  
**Status:** Phase 0 Specification  

---

## 1. Primary Acceptance Test Checklist

The Boona Sales AI Minimum Viable Product must satisfy these 20 core acceptance criteria. Items 1–12 and 17–19 must pass completely in **Zero-AI / Offline mode**.

| # | Acceptance Criterion | Test Action & Verification | Zero-AI Capable? |
| :-: | :--- | :--- | :---: |
| **1** | **User Authentication** | Salesperson logs in using verified credentials; receives role-appropriate session. | Yes (100%) |
| **2** | **CSV Batch Import** | Upload a CSV containing 100 business records; system validates columns, reports invalid rows, and imports valid records without database corruption. | Yes (100%) |
| **3** | **View All Leads** | Display all imported leads in a paginated, high-density data table with sorting. | Yes (100%) |
| **4** | **Search & Filter Leads** | Instant search by company name, and multi-filter by District, Industry, Temperature, and Score. | Yes (100%) |
| **5** | **Lead Assignment** | Assign single or batch leads to specific sales representatives; updates ownership in real-time. | Yes (100%) |
| **6** | **Lead Scoring** | Execute deterministic mathematical score calculation (0-100) across 7 dimensions. | Yes (100%) |
| **7** | **Filter Hot/High Leads** | One-click filter to view top-tier leads (Score ≥ 60) for immediate outreach priority. | Yes (100%) |
| **8** | **Open Lead Profile** | Open detailed lead drawer/page displaying all attributes, historical scores, and activity timeline. | Yes (100%) |
| **9** | **Record Company Information** | Create or edit company details (annual ad budget, HQ location, subsidiary branches). | Yes (100%) |
| **10** | **Record Contacts** | Add marketing decision-makers with verified WhatsApp/phone numbers and decision roles. | Yes (100%) |
| **11** | **Record Activities** | Log calls, meetings, WhatsApp interactions, notes, and outcome statuses. | Yes (100%) |
| **12** | **Pipeline Stage Movement** | Drag or update deal stage from `NEW` to `QUALIFIED`, `CONTACTED`, `MEETING`, etc. | Yes (100%) |
| **13** | **Request AI Research** | Trigger AI research button for an unresearched company when provider is configured. | Enhanced (Fallback available) |
| **14** | **Structured AI Research Output** | Receive business summary, Western Uganda footprint, target demographic match, and ad triggers. | Enhanced (Fallback available) |
| **15** | **Recommend Ad Campaign** | Generate tailored package recommendation (Spots, LPMs, Shows, Budget in UGX). | Enhanced (Fallback available) |
| **16** | **Generate Personalized Pitch** | Generate editable WhatsApp, email, or cold-call script grounded in Western Uganda context. | Enhanced (Fallback available) |
| **17** | **Schedule Follow-up** | Create a dated task reminder; verifies presence on morning dashboard. | Yes (100%) |
| **18** | **Generate Proposal / Quotation** | Generate standard Boona FM rate quotation with line items, discounts, and total in UGX. | Yes (100%) |
| **19** | **Track Won / Lost Deals** | Mark opportunity as `WON` (records revenue) or `LOST` (records categorized reason). | Yes (100%) |
| **20** | **View Basic Sales Metrics** | Dashboard reflects total leads, active pipeline value, conversion rates, and revenue. | Yes (100%) |

---

## 2. Critical Test Scenarios

### Scenario A: Zero-Cost Offline Workflow (No AI API Keys)
- **Precondition**: `ANTHROPIC_API_KEY` and `GEMINI_API_KEY` are unset.
- **Steps**:
  1. Upload `test_western_uganda_leads_100.csv`.
  2. Confirm 100 leads appear with correct deterministic scores and temperature badges.
  3. Filter by `District = Bushenyi` and `Temperature = HOT`.
  4. Open Lead Profile -> Click "Generate Research".
  5. System returns rule-based heuristic template (`[Standard Rule Template - AI Offline]`) with zero errors.
  6. Create Proposal with 30 spots in Morning Express (UGX 1,500,000).
  7. Move deal stage to `WON`.
  8. Dashboard reflects UGX 1,500,000 closed revenue.
- **Expected Result**: 100% test success with zero crashes or API error dialogs.

### Scenario B: AI-Enhanced Intelligence Flow
- **Precondition**: Valid AI API key is configured in settings.
- **Steps**:
  1. Open a Kampala-based FMCG Lead (e.g., Cooking Oil Manufacturer).
  2. Click "Run AI Research & Opportunity Scan".
  3. Verify structured JSON output parses into UI fields (Target audience: rural households, triggers: harvest season cooking promo).
  4. Generate WhatsApp pitch in `LOCAL_WESTERN_UGANDA_FRIENDLY` tone.
  5. Verify salesperson can edit the draft before clicking "Open in WhatsApp".
- **Expected Result**: Pitch draft is culturally grounded, references Boona FM's Western Uganda reach, and requires human approval before sending.

---

## 3. Phase 6 & 6.5 Opportunity Radar Acceptance Criteria

| # | Acceptance Criterion | Test Action & Verification | Zero-AI Capable? |
| :-: | :--- | :--- | :---: |
| **21** | **Today's Sales Plan** | `/api/radar/today` returns top 5 actionable deals ranked deterministically. | Yes (100%) |
| **22** | **Deterministic Radar Ranking** | Evaluates 5 dimensions (Lead Quality 25%, Value 25%, Stage 20%, Urgency 15%, Signals 15%). | Yes (100%) |
| **23** | **At-Risk & Stalled Detection** | Accurately identifies quiet high-value deals ($\ge 10\text{M UGX}, \ge 7\text{d}$ quiet) and stalled proposals/negotiations. | Yes (100%) |
| **24** | **Pipeline & Revenue Outlook** | Reconciles active pipeline, weighted pipeline, closed-won revenue, and rep quota attainment without drift. | Yes (100%) |
| **25** | **AI Sales Manager Brief** | Generates executive station brief in advisory-only mode (`isAdvisory: true`) with zero database mutations. | Enhanced (Offline fallback available) |
| **26** | **RBAC Scoping & Security** | Sales reps access only assigned records; Sales Managers/Admins access station-wide analytics. | Yes (100%) |

---

## 4. Phase 16 Executive Command Center Acceptance Criteria

| # | Acceptance Criterion | Test Action & Verification | Zero-AI Capable? |
| :-: | :--- | :--- | :---: |
| **27** | **Executive KPI Aggregation** | Consolidates actual revenue, quota, attainment, pipeline, and risk without duplication. | Yes (100%) |
| **28** | **Deterministic Commercial Health** | Evaluates 7 weighted dimensions (0–100) with bounded classifications (`EXCELLENT` to `CRITICAL`). | Yes (100%) |
| **29** | **Consolidated Risk Matrix** | Aggregates exposures across Pipeline, Renewals, Strategic Accounts, Initiatives, and Execution. | Yes (100%) |
| **30** | **Prioritized Executive Actions** | Deduplicates and orders actions deterministically with safety classifications. | Yes (100%) |
| **31** | **Immutable Snapshots** | Persists historical executive metrics and computes variance across periods. | Yes (100%) |
| **32** | **Advisory Epistemic AI Brief** | Formulates grounded executive briefs tagged with `[FACT]`, `[OBSERVATION]`, `[INFERENCE]`, `[RECOMMENDATION]`. | Enhanced (Fallback available) |
| **33** | **Strict Non-Mutation** | Zero mutation of underlying records during command center retrieval or AI generation. | Yes (100%) |
| **34** | **Financial Invariants** | Authoritative won revenue strictly preserved; safe integer UGX arithmetic enforced throughout. | Yes (100%) |


