# CLAUDE.md - Engineering Rules & System Guidelines
## Project: Boona Sales AI

This document defines the permanent engineering standards, architectural rules, and coding principles for **Boona Sales AI**, an internal sales intelligence and lead-generation CRM platform designed for **Boona FM** (Western Uganda).

---

### 1. Core Mission & Business Context
- **Organization**: Boona FM (Broadcasting in Western Uganda: Mbarara, Bushenyi, Rukungiri, Ntungamo, Kabale, Kisoro, Fort Portal, Kasese, Hoima, Ibanda, Sheema, Kanungu, Rubirizi, Isingiro, Mitooma, Buhweju).
- **Secondary Market**: Kampala-based enterprises, FMCGs, banks, telecoms, agencies, and institutions aiming to reach Western Uganda radio listeners.
- **Core Value**: Help sales representatives discover, qualify, prioritize, research, and close advertising deals with AI assistance while keeping human decision-makers firmly in control.
- **Capital Constraint**: Near-Zero Initial Capital. Core features must function 100% reliably without paid third-party APIs or mandatory external subscriptions.

---

### 2. Golden Architectural Rules

1. **Human in the Loop (Strict Directive)**:
   - The system NEVER performs autonomous cold outreach (no unsolicited bulk emails, automated WhatsApp blasting, or unsupervised lead contact).
   - All AI-generated outreach copy, campaign proposals, and sales strategies require explicit human approval and editing before dispatch.

2. **Deterministic Over AI (Scoring & Core Logic)**:
   - Lead scoring is calculated via deterministic mathematical formulas and explicit weighted rules.
   - AI is used for qualitative research synthesis, trigger discovery, and natural language recommendations—never as an opaque "black-box" scorer.

3. **Zero-Cost Resilience & Graceful Degradation**:
   - The application must remain fully functional as a high-performance CRM (CSV import/export, pipeline management, manual notes, activities, follow-ups, proposals) when external AI APIs are unconfigured, rate-limited, or offline.
   - AI features must fail gracefully with descriptive fallback UI states, never crashing the UI or blocking manual workflows.

4. **Structured AI Contracts**:
   - All AI interactions must enforce strict, typed JSON output schemas (via Zod or equivalent structural validators).
   - Never parse unstructured AI prose into core database fields.
   - Implement provider abstraction (`AIProvider` interface) to decouple the app from specific LLM vendors (Claude, Gemini, OpenAI, etc.).

5. **Server-Side API Key & Secrets Isolation**:
   - AI keys, database credentials, and service tokens MUST NEVER be exposed to client-side bundles or browser environments.
   - All external provider calls and database queries reside strictly in server-side handlers/actions.

6. **Data Integrity & Auditability**:
   - Important sales and commercial data (leads, contacts, companies, opportunities, proposals) must not be hard-deleted casually. Use soft deletion (`isArchived`, `deletedAt`) and historical status tracking.
   - Maintain historical records of lead scores, AI research snapshots, and activity logs.

---

### 3. Coding Standards & Conventions

- **Language & Runtime**: TypeScript (strict mode enabled, no implicit `any`).
- **Data Validation**: Strict runtime schema validation using Zod for all API payloads, CSV parsing inputs, and AI responses.
- **Database Access**: Relational PostgreSQL via Prisma ORM with explicit migrations, indexed lookups, and transactional integrity.
- **Component Architecture**: Clean separation between presentation components and business domain hooks/actions. Avoid mixing direct database or external API logic inside React components.
- **Styling**: Tailwind CSS with consistent neutral tones, accessible contrast ratios (WCAG AA), desktop-first density, and clean typography. No arbitrary neon glows or low-value visual clutter.
- **Testing**:
  - Unit tests for lead-scoring algorithms, CSV sanitization, and pipeline state transitions.
  - Integration tests for AI provider fallback mechanisms and database operations.
  - End-to-end tests for critical sales workflows (CSV Import -> Qualify -> Score -> Pipeline update -> Proposal creation).

---

### 4. Phase-Gated Development Workflow

1. **Phase 0**: Architecture, Specifications, Data Models, and Technical Directives (No code execution/deployments).
2. **Phase 1**: Core Data Foundation, Database Schemas, Authentication, CSV Import/Export Engine, Deterministic Lead Scoring, and Base CRM UI.
3. **Phase 2**: AI Provider Abstraction, Lead Research Module, Advertising Trigger Engine, and Campaign Recommendation System.
4. **Phase 3**: AI Sales Assistant, WhatsApp/Email Drafter, Proposal Builder, and Activity/Follow-up Timers.
5. **Phase 4**: Basic Analytics Dashboard, Opportunity Radar, Audit Trails, and System Hardening.

*Strict Rule: Do not begin writing code for subsequent phases until the current phase passes full architectural verification.*
