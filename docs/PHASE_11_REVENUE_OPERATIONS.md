# Phase 11: Revenue Operations Automation & Intelligent Follow-Up Architecture

## 1. Overview & Core Objective
Phase 11 introduces a governed, deterministic Revenue Operations Automation layer for Boona Sales AI. It bridges intelligence, forecasting, and CRM execution into an automated workflow engine that answers critical operational revenue questions:
- Who requires attention today?
- Which actions are overdue or at risk?
- What is the mathematically prioritized next best action?
- Which operations can be safely automated vs. require managerial approval?

---

## 2. Follow-Up Prioritization Engine
The intelligent follow-up engine computes a reproducible `followUpPriorityScore` $[5..100]$ using integer scoring logic:
1. **Stage Weighting**: `CLOSING` / `NEGOTIATION` ($+35$), `PROPOSAL` ($+28$), `MEETING` ($+20$), `DISCOVERY` ($+12$).
2. **Temperature**: `HOT` ($+25$), `WARM` ($+15$), `COLD` ($+5$).
3. **Sales Priority**: `P0_IMMEDIATE` ($+20$), `P1_HIGH` ($+14$), `P2_MEDIUM` ($+8$).
4. **Deal Value**: $\ge \text{UGX } 20\text{M}$ ($+20$), $\ge 10\text{M}$ ($+14$), $\ge 3\text{M}$ ($+8$).
5. **Overdue / Inactivity**: Dynamic penalty / bonus points up to $+20$ for aging follow-ups.
6. **Renewal Window**: $+15$ points for impending contract expirations.

### Deterministic Tie-Breaking
$$\text{priorityScore DESC} \longrightarrow \text{expectedValue DESC} \longrightarrow \text{dueAt ASC} \longrightarrow \text{id ASC}$$

---

## 3. Governed State Machine & Authorization
Follow-up lifecycles follow a strict finite state machine:
- `SCHEDULED` $\rightarrow$ `DUE` $\rightarrow$ `IN_PROGRESS` $\rightarrow$ `COMPLETED` / `SKIPPED` / `CANCELLED` / `EXPIRED` / `ESCALATED`.
- Terminal states (`COMPLETED`, `CANCELLED`) cannot be re-opened except via explicit Admin override.
- Strict ownership verification prevents sales reps from modifying other reps' actions.

---

## 4. Automation Safety & Approval Boundaries
Every proposed automation action is classified:
- `RECOMMENDATION`: Advisory suggestion for rep guidance.
- `SAFE_AUTOMATION`: Deterministically validated low-risk actions (e.g. standard schedule creation, deep link generation).
- `APPROVAL_REQUIRED`: High-impact actions (bulk campaigns, manager escalations, stage promotions, contract discounts) that require `SALES_MANAGER` or `ADMIN` signoff before execution.
- `NOT_CONFIRMED`: Zero-capital unconfirmed external dispatch state (e.g. WhatsApp deep link opened but receipt unverified).

---

## 5. Idempotency & Concurrency Control
- Execution requests require a unique `idempotencyKey` ($\text{companyId} + \text{entityId} + \text{actionType} + \text{window}$).
- An in-memory atomic lock map (`executionLocks`) defends against race conditions, rapid double-clicks, and duplicate background tasks.
- Duplicate requests return the original execution record without re-executing actions or creating redundant activities.

---

## 6. Zero-Capital & Advisory Safety Guarantees
- Localized drafting in **Runyankore / Rukiga** and **English** generates direct WhatsApp click-to-chat (`wa.me`) and `mailto:` deep links.
- AI generated artifacts are marked `isAdvisory: true` and classified with epistemic tags (`[FACT]`, `[OBSERVATION]`, `[RECOMMENDATION]`).
- The automation engine strictly guarantees **Zero-Mutation** of CRM financial fields (`amountUGX`, `wonAmountUGX`, `quotaUGX`, `stage`).
