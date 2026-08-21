# Sales Pipeline & Opportunity Lifecycle Specification
## Project: Boona Sales AI
**Version:** 1.0.0  
**Status:** Phase 0 Specification  

---

## 1. Sales Pipeline Stages Overview

The Boona FM sales pipeline reflects the unique rhythm of commercial radio advertising sales in Uganda. Deals transition across 10 defined stages, balancing rapid transactional sales (e.g., event announcements) and high-value strategic corporate sponsorships.

```
┌───────┐     ┌───────────┐     ┌───────────┐     ┌───────────┐     ┌─────────┐
│  NEW  ├────►│ QUALIFIED ├────►│ CONTACTED ├────►│ RESPONDED ├────►│ MEETING │
└───────┘     └───────────┘     └───────────┘     └───────────┘     └────┬────┘
                                                                         │
┌─────────┐     ┌─────────────┐     ┌─────────────┐     ┌───────────┐    │
│ RENEWAL │◄────┤     WON     │◄────┤ NEGOTIATION │◄────┤ PROPOSAL  │◄───┘
└─────────┘     └─────────────┘     └─────────────┘     └───────────┘
                      ▲
                      │ (If closed-lost, route to)
                ┌─────┴───────┐
                │    LOST     │
                └─────────────┘
```

---

## 2. Stage Definitions, Criteria & Win Probabilities

| Stage | Win Probability | Entry Criteria | Key Rep Actions | Exit / Advancement Criteria |
| :--- | :---: | :--- | :--- | :--- |
| **1. NEW** | 5% | Lead imported via CSV or manually registered. | Review lead score and research notes. | Rep verifies company relevance and basic reachability. |
| **2. QUALIFIED** | 15% | Lead passes deterministic scoring (>40) or manager override. | Assign lead owner; generate AI pitch & campaign idea. | Sales rep prepares personalized outreach angle. |
| **3. CONTACTED** | 25% | First outreach executed (Phone call placed, WhatsApp sent, or field visit logged). | Log activity outcome; follow up if unanswered within 48h. | Prospect responds or engages with message. |
| **4. RESPONDED** | 35% | Prospect replies, shows interest, or requests more information. | Answer inquiries; clarify advertising objective and budget. | Meeting or formal call scheduled. |
| **5. MEETING** | 50% | Commercial meeting or detailed discovery call completed. | Present Boona FM coverage, listener demographics, and rate options. | Client requests formal proposal/quotation. |
| **6. PROPOSAL** | 65% | Quotation/Proposal generated and delivered with rate card schedule. | Review quotation with decision-maker; handle objections. | Client enters price/schedule negotiation. |
| **7. NEGOTIATION** | 80% | Client negotiates spot volume, discount %, payment terms, or program choice. | Secure management approval on custom discounts; finalize flight dates. | Contract/LPO signed or verbal commitment secured. |
| **8. WON** | 100% | Signed contract, Local Purchase Order (LPO), or upfront payment received. | Hand over commercial audio copy to Boona Traffic/Production; schedule flight. | Campaign completes broadcast flight. |
| **9. LOST** | 0% | Prospect declines, chooses competitor, or cancels ad plans. | Select categorized loss reason and log feedback. | Deal archived; scheduled for re-engagement in 6 months. |
| **10. RENEWAL** | 70% | Existing broadcast campaign is within 2-4 weeks of completion. | Review campaign performance report; pitch renewed flight or seasonal upgrade. | Renewal proposal submitted -> Advances to WON. |

---

## 3. Loss Reasons Taxonomy

When moving a deal to `LOST`, sales reps must select an explicit reason:

1. `PRICE_TOO_HIGH`: Budget could not meet minimum rate card; client wanted deep discounts.
2. `COMPETITOR_RADIO_CHOSEN`: Client booked advertising on another regional station (e.g. Crooze FM, Radio West, Voice of Kigezi, Endigyito).
3. `BUDGET_FROZEN_CANCELLED`: Client had internal financial constraints or postponed marketing.
4. `NO_DECISION_UNRESPONSIVE`: Prospect stopped answering communications after multiple follow-ups.
5. `OUT_OF_MARKET_POOR_FIT`: Company does not have commercial interest in Western Uganda consumers.
6. `OTHER`: Custom text justification required.

---

## 4. Pipeline Valuation & Forecasting Metrics

The pipeline calculates real-time financial metrics in Ugandan Shillings (UGX):

1. **Total Unweighted Pipeline Value**:
   $$\text{Total Value} = \sum \text{AmountUGX of all Active Opportunities}$$
2. **Weighted Forecast Value**:
   $$\text{Weighted Value} = \sum (\text{AmountUGX} \times \text{Probability})$$
3. **Stage Velocity**:
   $$\text{Average Days in Stage} = \frac{\sum (\text{Stage Exit Date} - \text{Stage Entry Date})}{\text{Total Deals Transitioned}}$$

---

## 5. Activity & SLA Enforcement Rules

To ensure active momentum:
- **Hot Leads (Score ≥ 80)**: Must have first activity logged within **4 hours** of qualification.
- **High Leads (Score 60–79)**: Must have first activity logged within **24 hours**.
- **Stalled Deals**: Any deal remaining in `PROPOSAL` or `NEGOTIATION` for > 14 days without an activity triggers an `Urgent Attention` badge on the manager dashboard.
