# Deterministic Lead Scoring Model & Algorithm Specification
## Project: Boona Sales AI
**Version:** 1.0.0  
**Status:** Phase 0 Specification  

---

## 1. Overview & Core Philosophy

The Boona Sales AI Lead Scoring Engine is strictly **deterministic and auditable**. Rather than relying on an unpredictable, unexplainable LLM prompt to invent score numbers, the engine applies clear mathematical rules across 7 weighted business dimensions.

```
Total Lead Score (0 - 100) = 
    Market Fit                 (0 - 20)
  + Advertising Need           (0 - 20)
  + Western Uganda Relevance   (0 - 20)
  + Company Potential          (0 - 15)
  + Growth Signals             (0 - 10)
  + Marketing Activity         (0 - 10)
  + Contact Availability       (0 - 5)
```

---

## 2. Dimension Breakdown & Scoring Rules

### 2.1 Market Fit (Max: 20 Points)
Measures how naturally the company's business model aligns with radio broadcast advertising.

| Condition / Criterion | Points | Evidence Tag |
| :--- | :---: | :--- |
| **High B2C Mass Market** (FMCG, Beverages, Agribusiness inputs, Retail, Healthcare, Education, Telecom, Banking/SACCO) | +20 | `MARKET_FIT_MASS_B2C` |
| **Mid-Market B2C / Broad B2B** (Solar Energy, Construction/Hardware, Transport/Logistics, Hospitality, Auto Spares) | +14 | `MARKET_FIT_MID_B2C` |
| **Niche Commercial / Institutional** (Professional Services, Legal, Specialist IT, Equipment Wholesale) | +8 | `MARKET_FIT_NICHE` |
| **Unclassified / Missing Industry** | +4 | `MARKET_FIT_UNCLASSIFIED` |

---

### 2.2 Advertising Need (Max: 20 Points)
Measures the urgency or inherent necessity for broadcast audio promotion in their vertical.

| Condition / Criterion | Points | Evidence Tag |
| :--- | :---: | :--- |
| **High Seasonal or High-Frequency Ad Need** (Schools before intake, SACCOs before AGM, Fertilizers during planting season, FMCG consumer promotions) | +20 | `AD_NEED_HIGH_URGENCY` |
| **Standard Year-Round Consumer Awareness** (Hospitals, regional supermarkets, hotels, fuel stations) | +14 | `AD_NEED_CONTINUOUS` |
| **Occasional / Event-Driven Ad Need** (Tours, community expos, one-off events) | +8 | `AD_NEED_OCCASIONAL` |
| **Low / Unclear Ad Need** | +3 | `AD_NEED_LOW` |

---

### 2.3 Western Uganda Relevance (Max: 20 Points)
Evaluates direct commercial benefit to Boona FM's primary listenership.

| Condition / Criterion | Points | Evidence Tag |
| :--- | :---: | :--- |
| **Direct Physical Presence in Core Broadcast Districts** (Branches/HQ in Mbarara, Bushenyi, Rukungiri, Ntungamo, Kabale, Fort Portal, Kasese, etc.) | +20 | `GEO_CORE_WESTERN_PHYSICAL` |
| **Kampala Enterprise targeting Western Region** (National bank, telecom, FMCG distributor, Kampala university recruiting Western intake) | +18 | `GEO_KAMPALA_REGIONAL_EXPANSION` |
| **Peripheral Western / Adjacent Districts** (Kagadi, Kyenjojo, Kamwenge, Sembabule) | +12 | `GEO_PERIPHERAL_WESTERN` |
| **National General / Unspecified Regional Focus** | +6 | `GEO_NATIONAL_GENERAL` |

---

### 2.4 Company Potential & Size (Max: 15 Points)
Estimates commercial capacity to pay standard radio spot rate cards and sustain multi-week campaigns.

| Condition / Criterion | Points | Evidence Tag |
| :--- | :---: | :--- |
| **Tier 1 Enterprise / Large Regional Player** (Multi-branch SACCO, Large Secondary/Vocational School, National Brand, Regional Bottler) | +15 | `POTENTIAL_TIER_1_ENTERPRISE` |
| **Tier 2 Established SME** (Busy local hospital, 2-3 branch supermarket, leading hardware store, dairy processor) | +10 | `POTENTIAL_TIER_2_ESTABLISHED` |
| **Tier 3 Single-Location SME** (Single retail shop, local restaurant, small clinic) | +5 | `POTENTIAL_TIER_3_SMALL_SME` |
| **Unknown / Micro Enterprise** | +2 | `POTENTIAL_TIER_4_MICRO` |

---

### 2.5 Growth Signals (Max: 10 Points)
Detects timely commercial events indicating fresh advertising budgets.

| Condition / Criterion | Points | Evidence Tag |
| :--- | :---: | :--- |
| **Active Expansion / New Branch / Product Launch** (Explicit mention in notes or discovery data) | +10 | `GROWTH_NEW_EXPANSION` |
| **Recruitment / Intake Drive / Seasonal Promo** (Active hiring, student admissions, holiday discounts) | +7 | `GROWTH_INTAKE_PROMO` |
| **Stable Ongoing Business** | +4 | `GROWTH_STABLE_BASELINE` |
| **No Growth Signal Detected** | +0 | `GROWTH_NONE` |

---

### 2.6 Marketing Activity & Readiness (Max: 10 Points)
Checks whether the prospect actively invests in marketing (radio, print, billboards, social media, roadshows).

| Condition / Criterion | Points | Evidence Tag |
| :--- | :---: | :--- |
| **Active Marketing Presence** (Known radio advertiser on competitor stations, active billboards, regular social ads) | +10 | `MARKETING_HIGH_AWARENESS` |
| **Moderate Digital / Local Flyer Presence** (Has website, active WhatsApp business, local signage) | +6 | `MARKETING_MODERATE_PRESENCE` |
| **Minimal / Zero Visible Advertising History** | +2 | `MARKETING_MINIMAL` |

---

### 2.7 Contact Availability & Reachability (Max: 5 Points)
Evaluates whether sales reps have direct access to decision-makers.

| Condition / Criterion | Points | Evidence Tag |
| :--- | :---: | :--- |
| **Verified Direct Decision Maker Contact** (Managing Director / Marketing Manager phone & WhatsApp) | +5 | `CONTACT_DIRECT_DECISION_MAKER` |
| **General Office Contact / Gatekeeper Phone** (Front desk line, general email) | +3 | `CONTACT_GENERAL_OFFICE` |
| **Incomplete / Missing Phone Number** | +0 | `CONTACT_INCOMPLETE` |

---

## 3. Lead Temperature Classification

Leads are classified into visual Temperature Tiers based on their score:

```
┌─────────────────────────────────────────────────────────────┐
│  SCORE RANGE    TEMPERATURE    ACTION PRIORITY             │
├─────────────────────────────────────────────────────────────┤
│  80 - 100       HOT            Contact within 4 hours      │
│  60 - 79        HIGH           Contact within 24 hours     │
│  40 - 59        MEDIUM         Nurture & Queue Follow-up   │
│  0  - 39        LOW            Archive / Low-priority Pool │
└─────────────────────────────────────────────────────────────┘
```

*Configuration Note:* Threshold values are stored in system settings and can be customized by the Station Manager.

---

## 4. Confidence & Data Completeness Calculation

Confidence ($C$) is calculated based on how much verified information is present in the lead profile:

$$C = \frac{\sum \text{Weights of Present Fields}}{\text{Total Possible Field Weights}}$$

| Field | Weight |
| :--- | :---: |
| Verified Phone Number | 25% |
| Verified District / Location | 20% |
| Clear Industry Classification | 20% |
| Contact Person & Job Title | 15% |
| Detailed Notes / Website / Social Link | 20% |
| **Total** | **100%** |

---

## 5. Manual Overrides & Audit Trail

Sales Managers have permission to manually override a calculated lead score:
1. **Required Input**: `overrideScore` (0-100) and `overrideReason` (mandatory explanation).
2. **Audit Action**: The system logs a new `LeadScore` record with `calculatedBy = [UserId]` and generates an `AuditLog` entry.
3. **UI Representation**: The lead score badge displays an `[Override]` indicator showing both calculated baseline and manual adjustment.
