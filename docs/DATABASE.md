# Relational Database Specification & Schema Design
## Project: Boona Sales AI
**Version:** 1.0.0  
**Status:** Phase 0 Architecture  
**Target Engine:** PostgreSQL (Prisma ORM)  

---

## 1. Data Model Overview

The database design provides a normalized, audit-compliant relational schema structured around the core entities of B2B media advertising sales. It supports soft deletion (archival), comprehensive interaction histories, deterministic score tracking, and structured AI research snapshots.

### Core Entity Relationships

```
┌──────────────┐       1:N       ┌──────────────┐
│     User     ├─────────────────►     Lead     │
│ (Sales Rep)  │                 │              │
└──────┬───────┘                 └───────┬──────┘
       │                                 │
       │ 1:N                             │ 1:1 / 1:N
       ├─────────────────┐               ├──────────────────► ┌──────────────────┐
       │                 │               │                    │    LeadScore     │
       ▼                 ▼               │                    │ (Historical Log) │
┌──────────────┐  ┌──────────────┐       │                    └──────────────────┘
│   Activity   │  │   Proposal   │       ├──────────────────► ┌──────────────────┐
│  (Call/Meet) │  │  (Rate Card) │       │                    │   LeadResearch   │
└──────────────┘  └──────────────┘       │                    │  (AI Snapshots)  │
                                         │                    └──────────────────┘
┌──────────────┐       1:N               │
│   Company    ├─────────────────────────┤
│ (Parent Org) │                         │
└──────┬───────┘                         │
       │ 1:N                             │
       ▼                                 ▼
┌──────────────┐                 ┌──────────────┐       1:N       ┌──────────────┐
│   Contact    ├─────────────────► Opportunity  ├─────────────────►   Campaign   │
│ (Individual) │                 │  (Deal Pipeline)               │  (Broadcast) │
└──────────────┘                 └──────────────┘                 └──────────────┘
```

---

## 2. Entity Specifications

### 2.1 User
Represents internal Boona FM staff (Sales Representatives, Sales Managers, Station Administrators).

| Field | Type | Attributes | Description |
| :--- | :--- | :--- | :--- |
| `id` | `String` (UUID / CUID) | `@id, @default(cuid())` | Unique user identifier |
| `email` | `String` | `@unique` | Corporate email address |
| `name` | `String` | | Full name |
| `role` | `Enum (Role)` | `@default(SALES_REP)` | `SALES_REP`, `SALES_MANAGER`, `ADMIN` |
| `passwordHash` | `String` | | Hashed password |
| `phone` | `String?` | | Internal phone/WhatsApp number |
| `monthlyQuotaUGX` | `BigInt` | `@default(0)` | Monthly sales target in UGX |
| `isActive` | `Boolean` | `@default(true)` | Active status flag |
| `createdAt` | `DateTime` | `@default(now())` | Creation timestamp |
| `updatedAt` | `DateTime` | `@updatedAt` | Last update timestamp |

---

### 2.2 Company
Represents corporate or business accounts. Companies may have multiple branch locations or contacts.

| Field | Type | Attributes | Description |
| :--- | :--- | :--- | :--- |
| `id` | `String` (UUID / CUID) | `@id, @default(cuid())` | Unique company identifier |
| `name` | `String` | `@db.VarChar(255)` | Registered business name |
| `normalizedName` | `String` | `@index` | Lowercase alphanumeric string for de-duplication |
| `industry` | `String` | `@index` | Industry vertical (e.g. Agribusiness, Banking, FMCG) |
| `website` | `String?` | | Official website or social media URL |
| `headquarters` | `String?` | | Primary HQ location (e.g. Kampala, Mbarara) |
| `annualBudgetEstUGX`| `BigInt?` | | Estimated annual ad budget |
| `isArchived` | `Boolean` | `@default(false)` | Soft-delete flag |
| `createdAt` | `DateTime` | `@default(now())` | Creation timestamp |
| `updatedAt` | `DateTime` | `@updatedAt` | Last update timestamp |

---

### 2.3 Contact
Represents individual marketing decision-makers, business proprietors, or agency planners.

| Field | Type | Attributes | Description |
| :--- | :--- | :--- | :--- |
| `id` | `String` (UUID / CUID) | `@id, @default(cuid())` | Unique contact identifier |
| `companyId` | `String?` | `@relation` | Foreign key to `Company` |
| `name` | `String` | | Contact person's full name |
| `jobTitle` | `String?` | | Title (e.g. Marketing Manager, Director) |
| `phone` | `String` | `@index` | Raw phone number |
| `normalizedPhone` | `String` | `@index` | E.164 formatted number (e.g. +256700000000) |
| `email` | `String?` | | Email address |
| `whatsapp` | `String?` | | WhatsApp phone number |
| `decisionRole` | `Enum (DecisionRole)`| `@default(DECISION_MAKER)`| `DECISION_MAKER`, `INFLUENCER`, `GATEKEEPER` |
| `preferredLanguage`| `String?` | `@default("English")` | Runyankore-Rukiga, English, Luganda |
| `isArchived` | `Boolean` | `@default(false)` | Soft-delete flag |
| `createdAt` | `DateTime` | `@default(now())` | Creation timestamp |
| `updatedAt` | `DateTime` | `@updatedAt` | Last update timestamp |

---

### 2.4 Lead
The primary commercial prospect record entering Boona FM's sales funnel.

| Field | Type | Attributes | Description |
| :--- | :--- | :--- | :--- |
| `id` | `String` (UUID / CUID) | `@id, @default(cuid())` | Unique lead identifier |
| `companyId` | `String?` | `@relation` | Associated company |
| `companyName` | `String` | | Company name as provided at import |
| `contactName` | `String?` | | Primary contact person |
| `contactTitle` | `String?` | | Job title |
| `phone` | `String?` | `@index` | Primary contact phone |
| `email` | `String?` | | Contact email |
| `location` | `String?` | | Town / Trading Centre (e.g. Ishaka, Katete) |
| `district` | `String` | `@index` | District (e.g. Bushenyi, Mbarara, Kampala) |
| `region` | `String` | `@default("Western Uganda")` | Region |
| `industry` | `String` | `@index` | Industry classification |
| `website` | `String?` | | Website or social link |
| `source` | `Enum (LeadSource)`| `@default(MANUAL_IMPORT)` | `MANUAL_IMPORT`, `FIELD_SCOUT`, `CSV_IMPORT`, `INBOUND`, `REFERRAL` |
| `status` | `Enum (LeadStatus)`| `@default(NEW), @index` | `NEW`, `QUALIFIED`, `CONTACTED`, `RESPONDED`, `UNQUALIFIED` |
| `temperature` | `Enum (Temperature)`| `@default(MEDIUM), @index` | `HOT`, `HIGH`, `MEDIUM`, `LOW` |
| `currentScore` | `Int` | `@default(0), @index` | Current computed score (0-100) |
| `isManualScore` | `Boolean` | `@default(false)` | Manual override indicator |
| `manualScoreReason`| `String?` | | Justification for manual score override |
| `westernUgandaRelevance`| `String?` | | Qualitative note on regional relevance |
| `estimatedOpportunityUGX`| `BigInt?` | | Potential deal value in UGX |
| `assignedUserId` | `String?` | `@relation` | Sales rep in charge |
| `lastContactedAt`| `DateTime?` | | Timestamp of last activity |
| `nextFollowUpAt` | `DateTime?` | `@index` | Next scheduled follow-up date |
| `notes` | `String?` | `@db.Text` | General sales notes |
| `isArchived` | `Boolean` | `@default(false)` | Soft-delete flag |
| `createdAt` | `DateTime` | `@default(now()), @index`| Creation timestamp |
| `updatedAt` | `DateTime` | `@updatedAt` | Last modification timestamp |

---

### 2.5 LeadScore (Historical Score Log)
Preserves an audit trail of every score calculation or manual override.

| Field | Type | Attributes | Description |
| :--- | :--- | :--- | :--- |
| `id` | `String` (UUID / CUID) | `@id, @default(cuid())` | Score record ID |
| `leadId` | `String` | `@relation, @index` | Associated Lead |
| `totalScore` | `Int` | | Overall calculated score (0-100) |
| `marketFit` | `Int` | | Market Fit component (0-20) |
| `advertisingNeed` | `Int` | | Advertising Need component (0-20) |
| `westernUgandaRelevance`| `Int`| | Regional relevance component (0-20) |
| `companyPotential`| `Int` | | Potential component (0-15) |
| `growthSignals` | `Int` | | Growth signals component (0-10) |
| `marketingActivity`| `Int` | | Marketing activity component (0-10) |
| `contactAvailability`| `Int`| | Contact availability component (0-5) |
| `confidence` | `Float` | | Confidence percentage (e.g. 0.85 = 85%) |
| `evidence` | `Json` | | Array of rule matches and evidence strings |
| `calculatedBy` | `String` | `@default("SYSTEM_ENGINE")` | `SYSTEM_ENGINE` or User ID |
| `createdAt` | `DateTime` | `@default(now())` | Calculation timestamp |

---

### 2.6 LeadResearch (AI Research Snapshots)
Stores structured research outputs generated by the AI provider.

| Field | Type | Attributes | Description |
| :--- | :--- | :--- | :--- |
| `id` | `String` (UUID / CUID) | `@id, @default(cuid())` | Snapshot ID |
| `leadId` | `String` | `@relation, @index` | Associated Lead |
| `providerName` | `String` | | e.g. `Anthropic Claude 3.5`, `Gemini 2.5`, `Offline Heuristic` |
| `businessSummary` | `String` | `@db.Text` | Executive business overview |
| `targetAudience` | `String` | | Primary listener demographic match |
| `offerings` | `Json` | | Array of products and services |
| `advertisingTriggers`| `Json` | | Array of detected timely ad triggers |
| `recommendedAngle` | `String` | `@db.Text` | Strategic pitch angle for Boona FM |
| `rawPrompt` | `String?` | `@db.Text` | Prompt submitted (for audit) |
| `rawResponse` | `String?` | `@db.Text` | Raw JSON response payload |
| `createdAt` | `DateTime` | `@default(now())` | Generation timestamp |

---

### 2.7 Opportunity (Deal Pipeline)
Tracks qualified leads moving through active negotiation and closing stages.

| Field | Type | Attributes | Description |
| :--- | :--- | :--- | :--- |
| `id` | `String` (UUID / CUID) | `@id, @default(cuid())` | Opportunity ID |
| `leadId` | `String` | `@relation, @index` | Associated Lead |
| `title` | `String` | | Deal title (e.g. "Q3 Brand Campaign - 60 Spots") |
| `stage` | `Enum (Stage)` | `@default(QUALIFIED), @index`| `QUALIFIED`, `CONTACTED`, `RESPONDED`, `MEETING`, `PROPOSAL`, `NEGOTIATION`, `WON`, `LOST`, `RENEWAL` |
| `amountUGX` | `BigInt` | `@default(0)` | Proposed deal value in UGX |
| `probability` | `Int` | `@default(20)` | Win probability percentage (0-100) |
| `expectedCloseDate`| `DateTime?` | | Expected contract date |
| `closedAt` | `DateTime?` | | Actual date won or lost |
| `lossReason` | `String?` | | Categorized reason if lost |
| `assignedUserId` | `String?` | `@relation` | Deal owner |
| `createdAt` | `DateTime` | `@default(now())` | Creation timestamp |
| `updatedAt` | `DateTime` | `@updatedAt` | Last update timestamp |

---

### 2.8 Campaign
Represents closed broadcast advertising schedules.

| Field | Type | Attributes | Description |
| :--- | :--- | :--- | :--- |
| `id` | `String` (UUID / CUID) | `@id, @default(cuid())` | Campaign ID |
| `opportunityId` | `String` | `@relation, @index` | Parent opportunity |
| `campaignName` | `String` | | Campaign broadcast name |
| `packageType` | `String` | | Spot Campaign, LPM (Live Mention), Show Sponsorship, Roadshow |
| `totalSpots` | `Int` | `@default(0)` | Total contracted spots |
| `startDate` | `DateTime` | | First flight date |
| `endDate` | `DateTime` | | Final flight date |
| `status` | `Enum (CampaignStatus)`| `@default(SCHEDULED)` | `SCHEDULED`, `ON_AIR`, `COMPLETED`, `CANCELLED` |
| `contractValueUGX`| `BigInt` | | Total contracted UGX |

---

### 2.9 Activity
Chronological log of customer interactions (calls, meetings, WhatsApp chats).

| Field | Type | Attributes | Description |
| :--- | :--- | :--- | :--- |
| `id` | `String` (UUID / CUID) | `@id, @default(cuid())` | Activity ID |
| `leadId` | `String?` | `@relation, @index` | Target lead |
| `opportunityId` | `String?` | `@relation, @index` | Associated opportunity |
| `userId` | `String` | `@relation` | Authoring salesperson |
| `type` | `Enum (ActivityType)` | | `PHONE_CALL`, `WHATSAPP_MESSAGE`, `IN_PERSON_MEETING`, `EMAIL`, `STATION_VISIT`, `NOTE` |
| `subject` | `String` | | Brief title / summary |
| `description` | `String?` | `@db.Text` | Detailed call notes or transcript |
| `outcome` | `String?` | | `CONNECTED`, `VOICEMAIL`, `MEETING_SCHEDULED`, `NO_ANSWER`, `PROPOSAL_REQUESTED` |
| `performedAt` | `DateTime` | `@default(now())` | When activity took place |
| `createdAt` | `DateTime` | `@default(now())` | Record creation timestamp |

---

### 2.10 FollowUp
Scheduled task reminders for sales reps.

| Field | Type | Attributes | Description |
| :--- | :--- | :--- | :--- |
| `id` | `String` (UUID / CUID) | `@id, @default(cuid())` | Follow-up ID |
| `leadId` | `String` | `@relation, @index` | Associated lead |
| `userId` | `String` | `@relation, @index` | Assigned salesperson |
| `title` | `String` | | Action description (e.g. "Send revised rate card") |
| `dueAt` | `DateTime` | `@index` | Due date and time |
| `priority` | `Enum (Priority)` | `@default(NORMAL)` | `URGENT`, `HIGH`, `NORMAL`, `LOW` |
| `status` | `Enum (TaskStatus)`| `@default(PENDING)` | `PENDING`, `COMPLETED`, `CANCELLED` |
| `completedAt` | `DateTime?` | | Completion timestamp |

---

### 2.11 Proposal
Commercial quotations and advertising schedules delivered to clients.

| Field | Type | Attributes | Description |
| :--- | :--- | :--- | :--- |
| `id` | `String` (UUID / CUID) | `@id, @default(cuid())` | Proposal ID |
| `leadId` | `String` | `@relation, @index` | Target lead |
| `opportunityId` | `String?` | `@relation` | Target opportunity |
| `proposalNumber` | `String` | `@unique` | e.g. `BN-2026-08-001` |
| `grossAmountUGX` | `BigInt` | | Subtotal before discount |
| `discountPercentage`| `Float`| `@default(0.0)` | Agreed volume discount % |
| `netAmountUGX` | `BigInt` | | Net amount in UGX |
| `vatUGX` | `BigInt` | `@default(0)` | VAT (18% if applicable) |
| `totalAmountUGX` | `BigInt` | | Grand total in UGX |
| `lineItems` | `Json` | | Array of package items (spots, times, rates) |
| `termsAndConditions`| `String?`| `@db.Text` | Payment and broadcast terms |
| `status` | `Enum (PropStatus)`| `@default(DRAFT)` | `DRAFT`, `SENT`, `ACCEPTED`, `REJECTED`, `EXPIRED` |
| `validUntil` | `DateTime?` | | Quotation validity date |
| `createdByUserId` | `String` | `@relation` | Authoring sales rep |
| `createdAt` | `DateTime` | `@default(now())` | Creation timestamp |

---

### 2.12 AIInteraction & AuditLog
Preserves operational security, compliance, and LLM telemetry.

```prisma
model AIInteraction {
  id           String   @id @default(cuid())
  userId       String
  leadId       String?
  actionType   String   // LEAD_RESEARCH, CAMPAIGN_RECOMMENDATION, PITCH_GENERATION
  promptTokens Int      @default(0)
  completionTokens Int  @default(0)
  durationMs   Int      @default(0)
  status       String   // SUCCESS, FAILED, FALLBACK
  errorMessage String?
  createdAt    DateTime @default(now())

  @@index([userId])
  @@index([leadId])
}

model AuditLog {
  id         String   @id @default(cuid())
  userId     String?
  entityType String   // LEAD, OPPORTUNITY, PROPOSAL, SCORE
  entityId   String
  action     String   // CREATE, UPDATE, STAGE_CHANGE, OVERRIDE, ARCHIVE
  previousState Json?
  newState      Json?
  ipAddress     String?
  createdAt     DateTime @default(now())

  @@index([entityType, entityId])
  @@index([createdAt])
}
```

---

## 3. De-duplication & Data Integrity Strategy

1. **Company De-duplication**:
   - `normalizedName`: Strips punctuation, lowercase, removes suffixes like "Ltd", "Uganda", "Enterprises".
   - Before inserting, queries for matching `normalizedName` or exact `website` domain.
2. **Contact De-duplication**:
   - `normalizedPhone`: Converts all local variations (e.g. `0772 123 456`, `+256 772 123 456`, `256772123456`) into standard `+256772123456`.
   - Rejects duplicate contacts within the same company or flags merge conflicts.
3. **Archival over Hard Deletes**:
   - Core sales records have `isArchived: Boolean` flags to prevent accidental cascade losses of commercial history.

---

## 4. Opportunity Radar Indexing & Query Performance (Phase 6 & 6.5)

### 4.1 Index Coverage Matrix for Radar Queries
The Opportunity Radar engine relies on compound and single-column indexes in PostgreSQL to guarantee sub-50ms response times:

```prisma
// Essential Radar Indexes in prisma/schema.prisma
model Opportunity {
  // ...
  @@index([stage])
  @@index([assignedUserId])
  @@index([leadId])
  @@index([district])
  @@index([isWon, isLost])
  @@index([createdAt])
  @@index([dueAt])
}

model Activity {
  // ...
  @@index([leadId])
  @@index([opportunityId])
  @@index([userId])
  @@index([type])
  @@index([performedAt])
}
```

### 4.2 N+1 Query Elimination Strategy
- All radar metrics aggregate data via batched `Promise.all` fetching of active opportunities, leads, and activities.
- In-memory aggregations for territory distribution, product mix, and pipeline health operate in $O(N)$ linear scans over the fetched set, completely avoiding nested database query roundtrips.

---

## 5. Phase 16 Executive Snapshot Persistence & Performance

### 5.1 ExecutiveSnapshotRecord Model
For long-term point-in-time trend reporting and variance analysis:

```prisma
model ExecutiveSnapshotRecord {
  id                                  String   @id @default(cuid())
  companyId                           String   @default("comp_boona_fm_default")
  snapshotDate                        DateTime @default(now())
  period                              String   @default("THIS_MONTH")
  commercialHealthScore               Float
  commercialHealthClassification      String
  actualClosedWonRevenueUGX           BigInt
  quotaUGX                            BigInt
  attainmentPercentage                Float
  forecastRevenueUGX                  BigInt
  pipelineValueUGX                    BigInt
  revenueAtRiskUGX                    BigInt
  retentionExposureUGX                BigInt
  strategicPortfolioConcentrationHHI  Float
  actionBacklogCount                  Int
  createdByUserId                     String?
  createdByName                       String?
  notes                               String?
  snapshotPayload                     Json?
  createdAt                           DateTime @default(now())

  @@index([companyId, snapshotDate])
  @@index([period])
}
```

### 5.2 Immutable Snapshots & Variance Calculations
- Once written, records in `ExecutiveSnapshotRecord` are never mutated or deleted.
- Comparison between consecutive snapshots computes directional delta across Health, Attainment, Revenue, Pipeline, and Risk.


