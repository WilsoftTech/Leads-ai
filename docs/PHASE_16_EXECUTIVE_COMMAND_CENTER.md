# Phase 16: Executive Command Center & Commercial Decision Automation

## 1. Executive Summary & Architectural Overview

The **Phase 16: Executive Command Center & Commercial Decision Automation** provides an executive-grade, unified decision and commercial operating layer for Boona FM 91.8 (Western Uganda's broadcast leader). It synthesizes deterministic intelligence from all underlying operational domains into an actionable commercial operating system.

### Core Architectural Principles
1. **Unified Read-Only Orchestration Layer**: The Command Center aggregates intelligence from authoritative domain services (Opportunity Radar, Customer Retention, Strategic Execution, Sales Analytics, Customer Economics, Revenue Operations, and Revenue Forecasting) without mutating, duplicating, or replacing them.
2. **Deterministic Mathematical Integrity**: All financial calculations are evaluated using strict integer UGX arithmetic (`safeUgxAmount`), bounded ratios (`safeBoundedPercent`), and safe division (`safeDivision`) to guarantee zero floating-point drift or `NaN`/`Infinity` propagation.
3. **Multi-Horizon Commercial Health Scoring**: An executive index (0–100) computed deterministically across 7 weighted dimensions:
   - **Revenue Quota Attainment** (25%)
   - **Forecast Confidence & Model Accuracy** (20%)
   - **Pipeline Health & Velocity** (15%)
   - **Customer Retention & Renewal Stability** (15%)
   - **Strategic Key Account Stability** (10%)
   - **Sales Team Execution Cadence** (10%)
   - **Strategic Initiative Milestone Progress** (5%)
4. **Epistemic Classification for Advisory AI**: AI briefings and summaries are grounded strictly against authoritative data points and categorized using epistemic tags: `[FACT]`, `[OBSERVATION]`, `[INFERENCE]`, `[RECOMMENDATION]`.
5. **Role-Based Access Control (RBAC)**:
   - **SALES_REP**: Can view executive health, high-level scorecard, and rep-scoped action queue items. Cannot create historical snapshots.
   - **SALES_MANAGER** & **ADMIN**: Full operational access, risk drill-downs, action prioritization, snapshot capture, variance analysis, and brief generation.

---

## 2. Mathematical Formulations & Deterministic Logic

### 2.1 Integer UGX Arithmetic & Rounding
$$\text{safeUgxAmount}(v) = \max(0, \lfloor v + 0.5 \rfloor)$$
Guarantees positive integer currency representation (UGX) throughout all summaries, scorecards, and snapshots.

### 2.2 Commercial Health Index Calculation
$$\text{Health Score} = \sum_{i=1}^{7} w_i \cdot \text{Score}_i$$
Where:
- $w_1 = 0.25$ (Revenue Attainment)
- $w_2 = 0.20$ (Forecast Confidence)
- $w_3 = 0.15$ (Pipeline Health)
- $w_4 = 0.15$ (Retention Stability)
- $w_5 = 0.10$ (Strategic Accounts)
- $w_6 = 0.10$ (Sales Execution)
- $w_7 = 0.05$ (Strategic Initiatives)

**Classification Thresholds:**
- $\ge 85$: `EXCELLENT`
- $70 - 84.9$: `HEALTHY`
- $55 - 69.9$: `WATCH`
- $40 - 54.9$: `AT_RISK`
- $< 40$: `CRITICAL`

### 2.3 Executive Risk Matrix Aggregator
Categorizes operational and commercial exposures into 7 distinct risk domains:
1. `PIPELINE`: Stalled proposals and high-value quiet opportunities.
2. `SALES_EXECUTION`: Overdue task touchpoints and SLA breaches.
3. `RETENTION`: Expiring broadcast campaigns and churn risks.
4. `STRATEGIC_ACCOUNT`: Accounts with high portfolio concentration or health degradation.
5. `STRATEGIC_INITIATIVE`: Blocked or off-track station initiatives.
6. `FORECAST`: Quota gap shortfalls and model variance.
7. `CUSTOMER_ECONOMICS`: Concentration risks (HHI index) and unprofitable discount structures.

### 2.4 Prioritized Executive Action Queue
Deduplicates and sorts commercial decision actions using a deterministic score:
$$\text{Priority Score} = \text{Severity Weight} \times 0.40 + \text{Impact Score} \times 0.40 + \text{Urgency Factor} \times 0.20$$
With Safety Classifications:
- `INFORMATION_ONLY`: High-level monitoring.
- `RECOMMENDATION`: Suggested rep or manager workflow.
- `SAFE_AUTOMATION`: Deterministic automated logging/reminders.
- `APPROVAL_REQUIRED`: Discount approvals, custom rate card exceptions, and contract revisions.

---

## 3. REST API Surface

| Method | Endpoint | Access Roles | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/command-center` | All Authenticated | Returns full aggregated Executive Overview |
| `GET` | `/api/command-center/overview` | All Authenticated | Alias for overview with optional `?period=` |
| `GET` | `/api/command-center/health` | All Authenticated | Commercial Health Score and factor breakdown |
| `GET` | `/api/command-center/kpis` | All Authenticated | Executive Scorecard and key commercial metrics |
| `GET` | `/api/command-center/risks` | All Authenticated | Executive Risk Matrix with filtering (`?category=`, `?severity=`) |
| `GET` | `/api/command-center/actions` | All Authenticated | Prioritized Action Queue (`?source=`, `?safetyClassification=`) |
| `POST` | `/api/command-center/brief` | All Authenticated | Generates or refreshes Advisory AI Executive Brief |
| `GET` | `/api/command-center/snapshots` | All Authenticated | Retrieves historical snapshots and period-over-period delta |
| `POST` | `/api/command-center/snapshots` | `SALES_MANAGER`, `ADMIN` | Captures an immutable point-in-time commercial snapshot |

---

## 4. Frontend Workspace (`ExecutiveCommandCenterModule`)

The Executive Command Center interface features:
- **Commercial Health Hero**: Radial health index meter with status badges, quota attainment progress, and revenue gap diagnostics.
- **Executive Scorecard KPI Grid**: Real-time UGX metrics for Closed-Won Revenue, Quota, Weighted Pipeline, Total Revenue at Risk, Renewal Exposure, and Active Initiatives.
- **Prioritized Commercial Action Queue**: Interactive action table with status progression (`PENDING`, `IN_PROGRESS`, `COMPLETED`), severity badges, financial impact counters, and one-click navigation to underlying modules.
- **Commercial Risk Heatmap**: Filterable risk matrix categorized across Pipeline, Retention, Execution, Strategic, and Forecasting dimensions.
- **Strategic Portfolio & Territory Heatmaps**: Multi-district performance across Western Uganda core districts (Mbarara, Bushenyi, Kabale, Rukungiri, Kasese, Ntungamo, Sheema, Isingiro) and core broadcast product lines (Commercial Spots, Prime Sponsorships, Roadshows, Digital Streams).
- **Advisory AI Executive Brief**: Grounded briefing panel displaying executive summaries, epistemic claim classification chips, and on-demand cache refresh.
- **Snapshot Capture & Historical Variance**: Snapshot modal allowing managers to freeze period metrics and inspect period-over-period growth or degradation.
