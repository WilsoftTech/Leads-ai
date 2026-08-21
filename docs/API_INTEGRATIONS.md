# External API Strategy & Integration Specifications
## Project: Boona Sales AI
**Version:** 1.0.0  
**Status:** Phase 0 Specification  

---

## 1. Integration Categorization Matrix

To adhere strictly to the **Zero/Near-Zero Initial Capital** directive, all external APIs are classified into three operational tiers:

```
┌─────────────────────────────────────────────────────────────────────────┐
│  REQUIRED (MVP Core)   │  None! Core CRM runs 100% locally on $0 cost  │
├────────────────────────┼────────────────────────────────────────────────┤
│  OPTIONAL (Enhanced)   │  Anthropic Claude API / Google Gemini API      │
├────────────────────────┼────────────────────────────────────────────────┤
│  FUTURE (Post-MVP)     │  Google Places, Web Search, WhatsApp Cloud,    │
│                        │  Email/SMTP, n8n, HubSpot CRM                  │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Integration Details & Specifications

### 2.1 Anthropic Claude API / Google Gemini API
- **Category**: `OPTIONAL` (Enhanced Intelligence)
- **Purpose**: Generates company research profiles, extracts advertising triggers, recommends radio campaign structures, and drafts localized sales outreach messages.
- **Provider Abstraction**: Integrated through the `AIProvider` interface. Accepts Anthropic API keys (`ANTHROPIC_API_KEY`) or Google Gemini keys (`GEMINI_API_KEY`).
- **Zero-Cost Strategy**: If no key is configured, the system seamlessly uses the `FallbackProvider` (deterministic heuristic rules) with zero crashes or degraded core functionality.
- **Security**: Kept strictly server-side; API keys are never bundled in client Javascript.

---

### 2.2 Google Places API (New)
- **Category**: `FUTURE` (Automated Business Discovery)
- **Purpose**: Automated discovery of new retail shops, hotels, clinics, schools, and agribusiness centers across Western Uganda districts.
- **Why Deferred for MVP**: Paid usage pricing and billing friction.
- **MVP Alternative**: Fast, resilient **CSV Batch Importer** allowing sales reps to upload 100+ local leads compiled from district directories, trade registries, and field scouts for $0.

---

### 2.3 Web Search / External Research Provider
- **Category**: `FUTURE` (Live Online Discovery)
- **Purpose**: Crawling company websites and local news for real-time announcements.
- **Why Deferred for MVP**: High cost per search query and high rate of offline businesses in rural Uganda.
- **MVP Alternative**: Field-scout notes and manual enrichment fields in the Lead Profile.

---

### 2.4 Email Service Provider (SMTP / Resend / SendGrid)
- **Category**: `FUTURE` (Direct In-App Delivery)
- **Purpose**: Sending formal proposals and rate card PDF attachments directly from the platform.
- **MVP Alternative**: Proposals are generated as formatted, printable / exportable quotations. Reps copy pitch text or download PDFs to send from their existing corporate email clients or print for physical delivery.

---

### 2.5 WhatsApp Integration
- **Category**: `FUTURE` (Automated API Messaging) / `MVP` (Click-to-Chat / Manual Draft)
- **Purpose**: Direct salesperson-to-client mobile communication.
- **MVP Approach**: "Click-to-Chat" deep links (`https://wa.me/{normalizedPhone}?text={encodedDraft}`). The AI generates a customized pitch draft; the salesperson clicks "Open in WhatsApp", reviews the text in WhatsApp Web or WhatsApp Mobile, edits it, and taps Send.
- **Anti-Spam Directive**: **No automated bulk messaging bots**. All communication remains strictly human-initiated.

---

### 2.6 n8n Workflow Automation
- **Category**: `FUTURE` (Advanced Workflow Orchestration)
- **Purpose**: Triggering background sync jobs, weekly digest summaries, and complex multi-step webhooks.
- **Why Deferred for MVP**: Adds operational hosting and maintenance overhead. MVP handles all scheduling via lightweight internal timers and database queries.

---

### 2.7 HubSpot CRM Sync
- **Category**: `FUTURE` (Enterprise CRM Co-existence)
- **Purpose**: Two-way synchronization of high-tier corporate accounts if national agencies require central corporate logging.
- **Why Deferred for MVP**: Boona Sales AI is an independent, complete internal CRM; HubSpot integration is strictly an optional external bridge for future enterprise scale.

---

## 3. Graceful Degradation Architecture

```
                               ┌────────────────────────────────┐
                               │     Salesperson Action         │
                               │  (e.g., Request Lead Research) │
                               └───────────────┬────────────────┘
                                               │
                                               ▼
                               ┌────────────────────────────────┐
                               │  Check AI Provider Configured? │
                               └───────┬────────────────┬───────┘
                                       │                │
                             YES (Key Present)     NO (Key Missing/Offline)
                                       │                │
                                       ▼                ▼
                     ┌───────────────────┐    ┌───────────────────────────┐
                     │ Anthropic / Gemini│    │  Local Heuristic Engine   │
                     │ LLM Inference     │    │  (Instant Sector Matrix)  │
                     └─────────┬─────────┘    └─────────────┬─────────────┘
                               │                            │
                               ▼                            ▼
                     ┌────────────────────────────────────────────────────┐
                     │ Validate Structured JSON Response (Zod)            │
                     └─────────────────────────┬──────────────────────────┘
                                               │
                                               ▼
                     ┌────────────────────────────────────────────────────┐
                     │ Render in UI with Provenance Badge                 │
                     │ [AI Enhanced - Claude 3.5] or [Standard Template]  │
                     └────────────────────────────────────────────────────┘
```
