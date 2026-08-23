# Phase 15: Strategic Portfolio Execution & Executive Action Management

## 1. System Overview

**Boona FM Sales AI — Phase 15** establishes the execution and governance layer built directly on top of the Phase 14 Portfolio Strategy and Territory Intelligence foundation. It translates analytical portfolio classifications, CLV forecasts, and retention risks into prioritized, auditable commercial actions with strict management governance.

### Core Guarantees:
1. **Additive Execution Layer**: Phase 15 executes commercial initiatives without altering closed-won historical revenue or core pipeline records.
2. **Deterministic Action Scoring**: Every executive action item is scored across 6 weighted mathematical dimensions (0–100) with deterministic tie-breaking.
3. **Governance & Sensitivity Routing**: Commercial initiatives involving major financial commitments (>= 10,000,000 UGX), high discounts, multi-territory deployments, or sensitive strategic classifications automatically require manager or admin approvals.
4. **Finite State Machine & Audit Trails**: Initiatives follow strict lifecycle transitions with tamper-evident history records capturing `actorId`, `actorRole`, `timestamp`, and `rationale`.
5. **Expected vs Realized Financial Reconciliation**: Expected commercial impact is tracked as a planning benchmark; realized revenue is derived strictly from reconciled closed-won deals and GAAP-compliant invoices.
6. **Epistemic AI Grounding**: Strategic recommendations are strictly classified into `[FACT]`, `[OBSERVATION]`, `[INFERENCE]`, and `[RECOMMENDATION]`.

---

## 2. Architecture & Components

```
┌────────────────────────────────────────────────────────────────────────┐
│                        Executive Action Center                         │
├────────────────────────────────────────────────────────────────────────┤
│  ┌──────────────────────┐ ┌───────────────────┐ ┌───────────────────┐  │
│  │ Action Queue Engine  │ │ Performance & ROI │ │ Approval Center   │  │
│  │ (Priority 0-100)     │ │ (Reconciliation)  │ │ (Manager / Admin) │  │
│  └──────────┬───────────┘ └─────────┬─────────┘ └─────────┬─────────┘  │
│             │                       │                     │            │
│  ┌──────────┴───────────────────────┴─────────────────────┴─────────┐  │
│  │            Strategic Initiative Lifecycle Engine (FSM)           │  │
│  │     DRAFT -> PROPOSED -> PENDING_APPROVAL -> APPROVED -> ...     │  │
│  └──────────────────────────────────┬───────────────────────────────┘  │
└─────────────────────────────────────┼──────────────────────────────────┘
                                      │
┌─────────────────────────────────────┴──────────────────────────────────┐
│                 Phase 14 Portfolio Strategy Intelligence               │
│     Customer Economic Profiles | CLV | Retention & Expansion Models    │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Finite State Machine (FSM)

Strategic Initiatives transition strictly according to the following state graph:

```
[DRAFT] ───────► [PROPOSED] ───────► [IN_PROGRESS] ───────► [COMPLETED] (Terminal)
                      │                     ▲                      ▲
                      │ (Sensitive)         │ (Unblock)            │
                      ▼                     ▼                      │
             [PENDING_APPROVAL] ────► [BLOCKED] ───────────────────┘
                      │
                      ├──────► [APPROVED] ──► [IN_PROGRESS]
                      │
                      └──────► [REJECTED] (Terminal)

* Any non-terminal state may transition to [CANCELLED] (Terminal).
```

### State Definitions:
- `DRAFT`: Local working draft.
- `PROPOSED`: Standard non-sensitive initiative proposed for execution.
- `PENDING_APPROVAL`: Automatically assigned to sensitive initiatives requiring manager review.
- `APPROVED`: Authorized by Sales Manager or Administrator.
- `IN_PROGRESS`: Active operational execution in progress.
- `BLOCKED`: Stalled due to technical, resource, or operational blockers.
- `COMPLETED`: Successfully finalized with recorded `realizedRevenueImpactUGX`.
- `REJECTED`: Declined during governance review with documented reason.
- `CANCELLED`: Withdrawn by the owner or commercial leadership.

---

## 4. Deterministic Action Scoring Algorithm

Actions are scored on a scale of **0 to 100** using 6 weighted components:

$$\text{Score} = w_1 \cdot S_{\text{rev}} + w_2 \cdot S_{\text{strat}} + w_3 \cdot S_{\text{urgency}} + w_4 \cdot S_{\text{health}} + w_5 \cdot S_{\text{conf}} - w_6 \cdot S_{\text{effort}}$$

| Component | Weight | Criteria |
|---|---|---|
| **Revenue Impact** | 30% | Normalized based on total expected revenue and revenue at risk (UGX). |
| **Strategic Importance** | 20% | Critical/Enterprise = 100%, Strategic = 85%, High = 70%, Medium = 40%, Low = 15%. |
| **Urgency Horizon** | 20% | Overdue = 100%, ≤7 days = 90%, ≤14 days = 75%, ≤30 days = 50%, >30 days = 25%. |
| **Account Health Risk** | 15% | Churn risk score / health vulnerability percentage (0–100). |
| **Execution Confidence** | 10% | Estimated probability of commercial realization (0–100%). |
| **Resource Effort Penalty** | 5% | Deduction based on required operational complexity (Low = 0, High = -5). |

---

## 5. Management Escalation Engine

The escalation engine monitors the portfolio continuously and automatically generates escalation alerts for:
1. **Blocked Initiatives**: Initiatives in `BLOCKED` state with total commercial exposure $\ge 10,000,000$ UGX (Critical) or $< 10,000,000$ UGX (High).
2. **Overdue Critical Actions**: Critical initiatives exceeding target completion dates without milestone closure.
3. **Strategic Enterprise Churn Alarms**: Strategic Enterprise accounts with Churn Risk Score $\ge 75\%$ or Health Score $\le 35$.
4. **Overdue High-Value Renewals**: Contracts $\ge 5,000,000$ UGX expiring without signed renewal extension.

---

## 6. API Route Catalog

| Method | Path | Access | Description |
|---|---|---|---|
| `GET` | `/api/strategy/action-queue` | Authenticated | Daily prioritized strategic action queue with tie-break ranking |
| `GET` | `/api/strategy/performance` | Authenticated | Initiative execution metrics, ROI, and expected vs. realized tracking |
| `GET` | `/api/strategy/escalations` | Authenticated | Active management escalations requiring leadership intervention |
| `PATCH` | `/api/strategy/escalations/:id/resolve` | Manager / Admin | Acknowledge or resolve an active management escalation |
| `GET` | `/api/strategy/approvals` | Authenticated | Pending sensitive approvals queue |
| `GET` | `/api/strategy/execution-report` | Authenticated | Unified executive commercial execution report |
| `GET` | `/api/strategy/executive-brief` | Authenticated | Epistemic AI Strategic Execution Advisor Brief |
| `GET` | `/api/strategy/initiatives` | Authenticated | List all strategic execution initiatives |
| `GET` | `/api/strategy/initiatives/:id` | Authenticated | Retrieve initiative by ID |
| `POST` | `/api/strategy/initiatives` | Authenticated | Create a new strategic initiative (with auto-sensitivity routing) |
| `PUT` / `PATCH` | `/api/strategy/initiatives/:id/transition` | RBAC Protected | Transition lifecycle state with audit metadata |
| `POST` | `/api/strategy/initiatives/:id/approve` | Manager / Admin | Approve pending initiative |
| `POST` | `/api/strategy/initiatives/:id/reject` | Manager / Admin | Reject pending initiative |
| `POST` | `/api/strategy/initiatives/:id/start` | Authenticated | Start execution (`IN_PROGRESS`) |
| `POST` | `/api/strategy/initiatives/:id/block` | Authenticated | Mark initiative as `BLOCKED` with reason |
| `POST` | `/api/strategy/initiatives/:id/complete` | Authenticated | Complete initiative and record realized revenue |

---

## 7. Verification & Compliance

- **Test Suite**: `tests/phase_15_strategic_execution.test.ts` (22 automated test cases covering state transitions, scoring, RBAC, financial reconciliation, and API contracts).
- **Financial Baseline**: Closed-won revenue remains immutable and reconciled.
- **Tenant Isolation**: Multi-tenant partitioning enforced on `companyId`.
