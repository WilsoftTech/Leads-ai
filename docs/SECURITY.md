# Security & Access Control Architecture
## Project: Boona Sales AI
**Version:** 1.0.0  
**Status:** Phase 0 Specification  

---

## 1. Role-Based Access Control (RBAC) Matrix

Boona Sales AI enforces strict role-based authorization across all data queries and server actions:

| Action / Capability | Salesperson | Sales Manager | Station Manager / Admin |
| :--- | :---: | :---: | :---: |
| **View Own Assigned Leads** | Allowed | Allowed | Allowed |
| **View All Team Leads & Pipeline** | Read-Only | Allowed | Allowed |
| **Import Leads via CSV** | Allowed | Allowed | Allowed |
| **Export Leads to CSV** | Restricted (Own Only) | Allowed (All) | Allowed (All) |
| **Reassign Lead Ownership** | Denied | Allowed | Allowed |
| **Manual Lead Score Override** | Denied | Allowed (With Reason) | Allowed |
| **Edit System Rate Cards** | Denied | Denied | Allowed |
| **Manage Users & Permissions** | Denied | Denied | Allowed |
| **Configure AI Keys & Settings** | Denied | Denied | Allowed |
| **Inspect System Audit Logs** | Denied | Read-Only | Allowed |

---

## 2. Authentication & Session Security

1. **Password Hashing**: Passwords stored using `bcrypt` / `argon2` with high work factor (salt rounds ≥ 12).
2. **Session Storage**: Secure, signed HTTP-only cookies (`SameSite=Lax` or `Strict`, `Secure=true` in production). Tokens are never accessible via client-side `document.cookie` scripts.
3. **Session Expiry**: Idle session timeout after 8 hours; absolute re-authentication required every 7 days.

---

## 3. Server-Side Secret & API Key Isolation

```
┌─────────────────────────────────────────────────────────────┐
│                      CLIENT BROWSER                         │
│  - Receives only compiled UI assets (HTML/JS/CSS)           │
│  - NEVER has access to GEMINI_API_KEY, ANTHROPIC_API_KEY,   │
│    or DATABASE_URL                                          │
└──────────────────────────────┬──────────────────────────────┘
                               │ HTTPS (Encrypted Request)
┌──────────────────────────────▼──────────────────────────────┐
│                    NODE.JS SERVER RUNTIME                   │
│  - Evaluates process.env.ANTHROPIC_API_KEY                  │
│  - Evaluates process.env.DATABASE_URL                       │
│  - Handles all direct database queries & LLM API calls      │
└─────────────────────────────────────────────────────────────┘
```

- **Environment Variables**: Managed strictly via server-side configuration (`.env`).
- **No Client Prefix**: Never prefix private API keys with `VITE_` or `NEXT_PUBLIC_`.

---

## 4. Data Protection & Input Sanitization

### 4.1 SQL & NoSQL Injection Prevention
- All database queries are executed via Prisma ORM parameterized queries or prepared SQL statements. Raw string concatenation in database queries is strictly forbidden.

### 4.2 CSV Injection (Formula Injection) Prevention
To prevent malicious formulas from executing when sales managers open exported CSVs in Microsoft Excel or Google Sheets:
- Any text field starting with `= `, `+`, `-`, `@`, `\t`, or `\r` is automatically escaped with a leading single quote (`'`).

### 4.3 XSS & HTML Sanitization
- All client rendering handles dynamic strings through React's native string escaping.
- Rich-text or notes fields are parsed through a strict whitelist sanitizer (DOMPurify).

---

## 5. Audit Logging Architecture

Every state-altering commercial action creates an immutable `AuditLog` entry:

```typescript
// Sample Audit Action Payload
{
  userId: "usr_clx9821a",
  userEmail: "manager@boonafm.ug",
  entityType: "LEAD",
  entityId: "lead_8921jk3",
  action: "MANUAL_SCORE_OVERRIDE",
  previousState: { currentScore: 48, temperature: "MEDIUM" },
  newState: { currentScore: 85, temperature: "HOT", reason: "Direct owner committed to 3-month contract" },
  ipAddress: "197.239.x.x",
  timestamp: "2026-08-14T08:50:00Z"
}
```

---

## 6. Opportunity Radar & AI Sales Manager Security (Phase 6 & 6.5)

### 6.1 Radar RBAC Scoping Enforcement
- `radarRouter` enforces `requireAuth` on every endpoint.
- User identity (`req.user.id`, `req.user.role`) is derived solely from verified cryptographic JWT session tokens.
- Sales Representatives (`SALES_REP`) are strictly isolated to their own assigned leads and opportunities across `/api/radar/today`, `/api/radar/items`, `/api/radar/quota-risk`, and `/api/radar/pipeline-health`.
- Sales Managers (`SALES_MANAGER`) and Admins (`ADMIN`) have full station visibility across all team pipelines and revenue outlooks.

### 6.2 AI Sales Manager Non-Mutation Guarantee
- All AI Sales Manager brief generation functions (`salesManagerAIService.ts`) execute strictly in read-only advisory mode (`isAdvisory: true`).
- AI endpoints are mathematically incapable of modifying, deleting, or inserting records into the CRM database.
- Prompt contexts are sanitized: zero internal API secrets, database connection strings, or authorization headers are passed to LLMs.

---

## 7. Executive Command Center Security & RBAC (Phase 16)

### 7.1 Multi-Tiered Executive RBAC Matrix
- **`SALES_REP`**: Permitted read-only access to high-level commercial health index, own scorecard metrics, own pipeline risks, and rep-scoped action queue items. Cannot trigger or create historical snapshots (HTTP 403).
- **`SALES_MANAGER`**: Station-wide visibility into team quotas, pipeline risks, retention queue, strategic accounts, territory breakdowns, action prioritization, and historical snapshot capture.
- **`ADMIN`**: Full station-wide administrative access including cross-module orchestration, snapshot management, and system-wide advisory brief generation.

### 7.2 Epistemic AI Advisory & Non-Mutation Invariants
- All AI briefings (`generateAIExecutiveCommandBrief`) are marked `isAdvisory: true` and `isGrounded: true`.
- Claims are strictly tagged as `[FACT]`, `[OBSERVATION]`, `[INFERENCE]`, or `[RECOMMENDATION]`.
- Output is validated via Zod schemas. LLM failure gracefully degrades to a deterministic structured fallback.
- Read operations never mutate underlying CRM entities, revenue ledgers, or quotas.


