# Phase 14 — Commercial Portfolio Strategy & Executive Growth Planning

## 1. Executive Summary & Objective

**Phase 14** transforms Boona FM Sales AI from account-level and retention-level execution into a comprehensive, deterministic **Commercial Portfolio Strategy & Executive Growth Planning Layer**.

It synthesizes:
- Authoritative Realized Won Revenue (100% strictly equal to sum of Closed-Won deals)
- Customer Lifetime Value (CLV) & Value Migration Tiers (Enterprise, Core, Growth, Micro)
- Account Retention Health & Renewal Urgency Cycles (0-100 index, churn probability)
- Whitespace & Expansion Signals (Cross-sell, upsell, digital combos, outside broadcasts)
- Western Uganda Territory Penetration (Rukungiri, Mbarara, Bushenyi, Kabale, Ntungamo, Kanungu, Mitooma, Sheema, Rubirizi)
- Radio Broadcast Product Portfolio Dynamics (Spots, Program Sponsorships, Outside Broadcasts, Digital Combos, News Mentions, Talkshows)
- Sales Rep Activity Velocity & Institutional Intelligence

---

## 2. Core Architecture & Architectural Safeguards

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                        Boona FM Sales AI Core Application                       │
├──────────────────────────┬──────────────────────────┬───────────────────────────┤
│  CRM Revenue & Pipeline  │  Retention & Economics   │  Territory & Products     │
│   (Opp / Closed-Won)     │ (CLV / Renewal / Health) │ (Districts / Broadcast)   │
└─────────────┬────────────┴────────────┬─────────────┴─────────────┬─────────────┘
              │                         │                           │
              ▼                         ▼                           ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                 Portfolio Strategy Engine (portfolioStrategyService.ts)          │
│  - 0-100 Deterministic Strategic Opportunity Scoring                             │
│  - 7 Strategic Portfolio Segments (DEFEND, RETAIN, ACCELERATE, EXPAND, etc.)     │
│  - 10 Commercial Growth Levers with Concrete Playbooks                          │
│  - Ranked Priority Queue with Deterministic Tie-Breaking                        │
│  - 30/60/90-Day Growth Plan & Strategic Initiative Governance State Machine     │
│  - Territory & Product Strategy Matrices (Zero Floating-Point Drift)            │
│  - Ephemeral Scenario Simulator (Read-Only, Non-Mutating)                       │
│  - Grounded AI Executive Strategy Advisor (Epistemic Claim Tagging)             │
└─────────────────────────────────────────────────────────────────────────────────┘
```

### Absolute Financial Invariants
1. **Strict Realized Revenue Integrity**: Realized Won revenue strictly represents historical Closed-Won deals. It is never blended with pipeline forecasts, simulated uplifts, or hypothetical expansion values.
2. **Deterministic Reproducibility**: Given the identical set of CRM opportunities, leads, renewal cycles, and expansion models, the scoring, segmentation, priority rankings, and growth allocations produce 100% identical results.
3. **Zero Floating-Point Drift**: All currency metrics are computed with explicit integer rounding (`Math.round()`) in Uganda Shillings (UGX).
4. **Non-Mutating AI & Simulation Safety**: Running scenario simulations, generating AI strategy briefs, or viewing strategic queues never mutates underlying CRM leads, deals, or account contracts.

---

## 3. Deterministic Strategic Opportunity Scoring

Every active customer account is evaluated against an objective, multi-factor scoring model normalized to a **0 - 100 integer scale**:

| Factor | Weight | Evaluation Criteria |
| :--- | :--- | :--- |
| **Realized Won Revenue** | **15%** | Scaled against portfolio maximum realized revenue. Rewards proven financial value. |
| **Customer Lifetime Value (CLV)** | **15%** | Evaluates long-term forward value trajectory and contract durability. |
| **Retention Health & Churn Risk** | **15%** | Inverted churn risk index. Highlights accounts requiring urgent defense. |
| **Expansion & Whitespace Upside** | **15%** | Quantifies unadopted broadcast products and addressable whitespace. |
| **Renewal Urgency & Contract Proximity**| **10%** | Proximity to renewal date (e.g., < 30 days = maximum urgency weight). |
| **Territory Strategic Alignment** | **10%** | Prioritizes key commercial hubs (Mbarara, Rukungiri, Bushenyi, Kabale). |
| **Product Cross-Sell Whitespace** | **10%** | Number of unadopted core broadcast formats (OBs, Sponsorships, Combos). |
| **Strategic Account Importance** | **10%** | Enterprise Tier 1 & Tier 2 account classification bonus. |

---

## 4. Seven Strategic Portfolio Postures

Accounts are deterministically categorized into seven distinct commercial postures:

1. **`DEFEND`** (High Realized Value / CLV + High Churn Risk or Renewal Imminent)
   - *Strategy*: Executive outreach, airtime value-add packaging, immediate renewal lock-in.
2. **`RETAIN`** (Moderate-High Realized Value + Moderate Risk)
   - *Strategy*: Proactive campaign performance reporting, scheduled renewal milestone reviews.
3. **`ACCELERATE`** (High Value + High Health + High Expansion Potential)
   - *Strategy*: Station GM sponsorship pitches, premium multi-month bundle proposals.
4. **`EXPAND`** (High Whitespace + High Health)
   - *Strategy*: Cross-sell Outside Broadcasts (OBs) and Digital Simulcast packages.
5. **`DEVELOP`** (High Whitespace / Emerging Account + Lower Historical Spend)
   - *Strategy*: Structured spot schedules, industry-specific programming introductions.
6. **`MONITOR`** (Stable Account + Low Risk + Standard Penetration)
   - *Strategy*: Standard relationship maintenance, scheduled periodic touchpoints.
7. **`DEPRIORITIZE`** (Zero Revenue + Low Engagement + Inactive)
   - *Strategy*: Automated digital drip campaigns, low manual sales rep time allocation.

---

## 5. Ten Commercial Growth Levers

The engine maps accounts to 10 executable commercial growth levers:

1. **`RETENTION_RENEWAL_PROTECTION`**: Lock in annual airtime and show sponsorships before contract expiry.
2. **`CROSS_SELL_UNADOPTED_PRODUCTS`**: Introduce Outside Broadcasts (OBs) or digital combos to single-product advertisers.
3. **`UPSELL_AIRTIME_VOLUME`**: Expand spot frequencies during prime morning (*Ekirooto*) and drive-time programs.
4. **`WIN_BACK_LAPSED_ACCOUNTS`**: Re-engage former seasonal advertisers with special harvest/festive rate bundles.
5. **`TERRITORY_EXPANSION`**: Target regional commercial hubs in Western Uganda (Mbarara, Bushenyi, Kabale, Ntungamo).
6. **`PRODUCT_EXPANSION`**: Bundle live event coverage, talkshow appearances, and on-air mentions.
7. **`NEW_ACCOUNT_ACQUISITION`**: Convert high-scoring radar leads in key growth verticals (Agri-business, Health, Education).
8. **`PRICING_VALUE_PACKAGING`**: Tiered volume packages offering attractive cost-per-spot for multi-month commitments.
9. **`DIGITAL_EXTENSION`**: Monetize Facebook, YouTube, and website livestream simulcasts alongside FM broadcasts.
10. **`SPONSORSHIP_EXPANSION`**: Secure exclusive category naming rights for signature Boona FM programming.

---

## 6. 30/60/90-Day Growth Plan & Initiative Governance

Strategic execution is structured across three rolling executive horizons:

- **Next 30 Days (Immediate Execution)**: High-urgency renewal defense, critical churn interventions, fast-moving cross-sell deals.
- **Days 31 - 60 (Expansion Acceleration)**: Multi-product bundling, territory roadshows, mid-term sponsorship negotiations.
- **Days 61 - 90 (Strategic Market Positioning)**: New product line launches, annual anchor agreements, district-wide trade expos.

### Initiative Lifecycle State Machine

```
   [DRAFT] ───► [PROPOSED] ───► [PENDING_APPROVAL] ───► [APPROVED] ───► [ACTIVE] ───► [COMPLETED]
                     │                   │                    │            │
                     ▼                   ▼                    ▼            ▼
                [CANCELLED]         [CANCELLED]          [CANCELLED]    [PAUSED]
```

- **Roles & Permissions**:
  - `SALES_REP`: Can draft and propose initiatives.
  - `SALES_MANAGER` & `ADMIN`: Can review, approve, activate, pause, complete, or cancel initiatives.
- **Audit Trails**: Every state transition logs the user ID, user name, role, timestamp, and audit rationale.

---

## 7. Territory & Product Portfolio Strategy Matrices

### Western Uganda Territory Matrix
Aggregates commercial performance, risk, and whitespace across districts:
- **`ACCELERATE`**: High revenue + High whitespace (e.g., Mbarara commercial center).
- **`GROW`**: High whitespace + Moderate historical revenue (e.g., Bushenyi, Kabale).
- **`DEFEND`**: High historical revenue + Elevated revenue at risk (e.g., Rukungiri home market).
- **`RECOVER`**: Lapsed revenue + Re-engagement opportunities.
- **`MONITOR`**: Steady coverage areas.

### Broadcast Product Portfolio Matrix
Analyzes spot advertising, show sponsorships, outside broadcasts, talkshows, and digital combos:
- **Core Broadcast Engine**: Spot advertising & Announcements.
- **High-Margin Growth Drivers**: Prime program sponsorships & Outside Broadcasts.
- **Emerging Digital Combos**: On-air + Social media live-stream combos.

---

## 8. Ephemeral Strategic Scenario Simulator

The simulator provides interactive, read-only what-if modeling:
- Supported scenarios: `BALANCED`, `RETENTION_FIRST`, `EXPANSION_FIRST`, `TERRITORY_GROWTH`, `PRODUCT_CROSS_SELL`, `DEFENSIVE`.
- Configurable levers: Churn reduction (0-50%), Retention uplift (0-50%), Expansion uplift (0-50%).
- Calculates projected portfolio impact, incremental upside (UGX), mitigated risk (UGX), and net growth percentage without modifying any CRM data.

---

## 9. Grounded AI Executive Strategy Advisor

Produces an executive briefing with epistemic claim tagging:
- `[FACT]`: Grounded in authoritative CRM records (e.g., total Closed-Won revenue).
- `[OBSERVATION]`: Derived from empirical data patterns (e.g., top territory revenue shares).
- `[INFERENCE]`: Probabilistic conclusions drawn from customer health and pipeline trends.
- `[RECOMMENDATION]`: Actionable commercial suggestions for leadership.
- Includes trade-off analyses, management strategic questions, and structured executive meeting agendas.

---

## 10. API Specification Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/strategy/portfolio` | Full executive commercial portfolio strategy report |
| `GET` | `/api/strategy/priority-queue` | Ranked strategic priority queue with filtering |
| `GET` | `/api/strategy/30-60-90-plan` | 30/60/90-day growth plan with assigned initiatives |
| `GET` | `/api/strategy/territories` | Western Uganda territory strategy matrix |
| `GET` | `/api/strategy/products` | Broadcast product portfolio strategy breakdown |
| `GET` | `/api/strategy/growth-levers` | 10 growth levers analysis & playbooks |
| `POST`| `/api/strategy/simulate` | Ephemeral scenario simulation (read-only) |
| `GET` | `/api/strategy/ai-brief` | Grounded AI executive strategy brief |
| `GET` | `/api/strategy/initiatives` | List strategic initiatives |
| `POST`| `/api/strategy/initiatives` | Propose new strategic initiative |
| `PUT` | `/api/strategy/initiatives/:id/transition`| Transition initiative lifecycle state |
