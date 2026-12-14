# Shogun Projects: South African Market Localization & Sovereignty Addendum (`SA_LOCALIZATION_SPEC.md`)

**Last Updated:** 2026-12-01  
**Parent Specification:** [shogun_projects_system_specification.md](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/shogun_projects_system_specification.md)  
**Target Jurisdiction:** Republic of South Africa (`Africa/Johannesburg`, SAST / UTC+2, `ZAR`)  
**Target Stack:** React 19, TypeScript (strict), Express, Prisma ORM, PostgreSQL 16+ (RLS + JSONB), Redis 7+ / BullMQ, Socket.io, MCP Gateway

---

## 1. Architectural Overview & Localization Topology

This addendum specifies the regional, regulatory, financial, and operational extensions required to run **Shogun Projects** for South African enterprise, mid-market, and public-sector tenants while enforcing strict multi-tenant Row-Level Security (RLS) and POPIA sovereignty.

```mermaid
graph TD
    subgraph Client & Edge
        SPA["React 19 SPA + TanStack Query"]
        PORTAL["External Client Portal & Public Booking/Forms"]
        OFFLINE["Implemented: IndexedDB Offline Mutation Queue"]
    end

    subgraph South African Compute Boundary - SAST
        API["Express REST API + Tenant RLS Guard + Redis Idempotency"]
        WS["Socket.io Gateway + Redis Pub/Sub"]
        MCP["MCP Gateway + POPIA PII Redactor"]
        WORKERS["BullMQ Workers: POPIA, B-BBEE, Accounting, E-Commerce, Social, WhatsApp"]
    end

    subgraph Local ZA Persistence & Storage
        PG[("PostgreSQL 16+ RLS: af-south-1 / JHB")]
        REDIS[("Redis 7+: Ephemeral PII Vault & Queues")]
        S3[("ZA Object Storage: tenants/tenantId/...")]
    end

    subgraph External & Regional Integrations
        PEACH["Peach Payments V2: Card, PayShap, Capitec Pay, PayByBank"]
        ACCT["Sage Business Cloud SA & Xero"]
        LLM["Offshore LLM Inference - Redacted Tokens Only"]
        WA["Implemented: Meta WhatsApp Business Cloud API"]
    end

    SPA --> OFFLINE
    SPA & PORTAL --> API & WS
    API --> PG & REDIS & S3
    WORKERS --> PG & REDIS
    MCP --> REDIS
    MCP -->|"Sanitized Tokens Only"| LLM
    API & WORKERS --> PEACH & ACCT
    WORKERS --> WA
```

---

## 2. Data Residency, Encryption & POPIA Infrastructure Controls

Implemented in [healthRoutes.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/routes/healthRoutes.ts), [env.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/config/env.ts), [db.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/config/db.ts), and [storageService.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/services/storageService.ts):

- **Data Residency Enforcement (POPIA Section 72):** Primary PostgreSQL, Redis, and object storage must reside within South African regions (`af-south-1` / Johannesburg) with `Africa/Johannesburg` timezone alignment.
- **Transport & Storage Safeguards (POPIA Section 19):**
  - Mandatory TLS (`rejectUnauthorized: true`) for PostgreSQL and Redis in production, with PgBouncer transaction-pooling compatibility.
  - Tenant-isolated object storage prefixes (`tenants/<tenantId>/...`) and short-lived pre-signed URLs bounded by `PRESIGNED_URL_TTL_SECONDS`.
- **Residency & Compliance Health Probe:**
  - `GET /api/v1/health/residency` returns live database connectivity, `pg_stat_ssl` session encryption status, Redis TLS state, active region, PgBouncer pooling configuration, and explicit `section19SecuritySafeguards` / `section72CrossBorderTransferControls` compliance flags.

---

## 3. POPIA Governance, Data Subject Rights (DSR) & AI PII Redaction

### 3.1. Governance API & Role Guard

Implemented in [popiaRoutes.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/routes/popiaRoutes.ts), [popiaDsrService.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/services/popiaDsrService.ts), and [popiaWorker.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/workers/popiaWorker.ts):

- **Access Control:** All `/api/v1/compliance/popia` endpoints are restricted by `requireInformationOfficerOrAdmin` to Tenant Administrators or designated Information / Deputy Information / Compliance Officers (checked against both user role and RBAC `Role` / `Profile` names).
- **Database Models (RLS-protected via `withPopiaRlsTx`):**
  - `PopiaConsentRecord` — tracks subject consent grants/withdrawals per processing purpose.
  - `PopiaRetentionPolicy` — defines per-module (`leads`, `contacts`, `accounts`, `deals`, `audit_logs`) retention windows (`1–36500` days) and expiry actions (`anonymize` or `hard_delete`).
  - `PopiaAuditLog` — immutable compliance audit trail for DSR exports, erasures, policy changes, and automated sweeps.
- **Endpoints:**
  - `GET /policies`, `PUT /policies` — inspect and update module retention policies.
  - `GET /audit-logs` — query tenant POPIA audit trail.
  - `POST /dsr/export` — export all personal data for a `contact`, `lead`, `account`, or `user`.
  - `POST /dsr/erase` — execute Right to Erasure (anonymization or unlinked hard-delete while preserving statutory financial records).
  - `GET /consents`, `POST /consents` — list and record consent mutations.
  - `POST /retention/sweep` — manually trigger `runPopiaRetentionSweep` (also scheduled via BullMQ `shogun-popia-retention-queue`).
  - `GET /ai-governance`, `PUT /ai-governance` — toggle tenant-level permission for offshore AI processing.

### 3.2. Zero-Trust MCP PII Redaction Vault

Implemented in [piiRedactor.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/mcp/piiRedactor.ts):

- Intercepts outbound MCP/LLM payloads and replaces 6 South African & general PII categories with deterministic placeholder tokens:
  - `SA_ID` — 13-digit South African ID numbers validated by `isValidSouthAfricanId` (`YYMMDD` calendar + leap-year check, citizenship digit `0|1|2`, and mod-10 Luhn checksum).
  - `SA_PHONE`, `EMAIL`, `CIPC_REG`, `SARS_TAX`, `BANK_ACCT`.
- Stores the reverse token map exclusively inside the local South African Redis instance under `tenant:<tenantId>:mcp:redact:<requestId>` with a strict **300-second (5-minute) TTL** (`MCP_REDACTION_TTL_SECONDS`). Raw PII never leaves the SA compute boundary.

---

## 4. SARS Tax Invoicing, Multi-Currency ZAR Margin Protection & B-BBEE Compliance

### 4.1. SARS VAT & Entity Validation

Implemented in [saTaxService.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/services/saTaxService.ts):

- **VAT Modes:** `EXCLUSIVE` (default), `INCLUSIVE`, `ZERO_RATED`, and `EXEMPT` at the standard SA VAT rate (`15.00%` / `0.1500`).
- **Deterministic Rounding:** Uses arbitrary-precision `Prisma.Decimal` with **Banker's Rounding** (`ROUND_HALF_EVEN`) to 2 decimal places for all tax invoice calculations.
- **South African Identifier Validation:**
  - SARS VAT Registration Number: `/^4\d{9}$/` (10 digits starting with `4`).
  - CIPC Company Registration Number: `/^(?:19|20)\d{2}\/\d{6}\/\d{2}$/` (`YYYY/NNNNNN/NN`).
  - National Treasury Central Supplier Database (CSD) Number: `/^MAAA\d{7}$/`.
- **FX-to-ZAR Margin Protection:** Supports `ZAR`, `USD`, `EUR`, and `GBP` quotes/catalog items with `calculateZarMarginProtection`, computing live ZAR cost/price conversion, margin erosion alerts, and recommended margin-protected ZAR pricing.

### 4.2. B-BBEE Certificate Expiry Monitoring

Implemented in [bbbeeExpiryWorker.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/workers/bbbeeExpiryWorker.ts):

- Runs on the BullMQ `shogun-bbbee-expiry-queue`.
- Scans tenant `Account` records inside `withTenantTx` for `bbbeeExpiryDate` values lapsing within **30 days** (`BBBEE_ALERT_LEAD_DAYS = 30`).
- Enqueues owner email alerts (`shogun-email-queue`) referencing the account's B-BBEE level and expiry date, and creates follow-up CRM/project renewal tracking so preferential procurement compliance is maintained.

---

## 5. South African Payment Rails (Peach Payments V2)

Implemented in [peachPaymentsService.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/services/peachPaymentsService.ts) and [paymentRoutes.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/routes/paymentRoutes.ts):

- **Supported ZAR Payment Methods:** `CARD`, `PAYSHAP`, `CAPITECPAY`, and `PAYBYBANK`.
- **Models & Isolation:** `TaxInvoice` and `PaymentTransaction` protected by tenant RLS (`apply-rls-payments.ts`).
- **Endpoints:**
  - `POST /api/v1/webhooks/peach-payments` — public inbound webhook verified via HMAC-SHA256 (`x-peach-signature` / `x-signature` against `req.rawBody`).
  - `GET /api/v1/portal/invoices` & `GET /api/v1/portal/invoices/:id` — tenant-scoped `TaxInvoice` and payment history retrieval.
  - `POST /api/v1/portal/invoices/:id/checkout` — initializes a Peach Payments V2 ZAR checkout session for a specific `TaxInvoice`.

---

## 6. Regional Accounting Ledger Synchronization (Sage Business Cloud SA & Xero)

Implemented in [server/src/modules/accounting/index.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/modules/accounting/index.ts), [accountingRoutes.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/routes/accountingRoutes.ts), and [accountingSyncWorker.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/workers/accountingSyncWorker.ts):

- **Adapters:** `SageSouthAfricaAdapter` (`SAGE_ZA`) and `XeroAdapter` (`XERO`) behind a unified `AccountingAdapter` interface.
- **Credential Security:** Per-tenant credentials stored encrypted in `TenantAccountingConnection.encryptedCredentials` ([accountingCrypto.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/modules/accounting/accountingCrypto.ts)) and masked on API reads.
- **Event-Driven Queue:** Syncs `invoice.issued`, `invoice.paid`, and `expense.approved` events via `shogun-accounting-sync-queue` (5-attempt exponential backoff) with default SA sales account (`200`) and VAT tax type (`OUTPUT3`) mappings.
- **Tenant Admin Endpoints (`/api/v1/accounting`):**
  - `GET /connections`, `PUT /connections/:provider` (`SAGE_ZA` | `XERO`)
  - `POST /connections/:provider/test` — verifies live adapter connectivity.
  - `GET /queue-monitor` — inspects BullMQ queue health and recent sync history.
  - `POST /sync/retry` — replays failed or manual domain sync jobs.

---

## 7. South African Public Holidays & Working Calendar Engine

Implemented in [saCalendarService.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/services/saCalendarService.ts), [schedulingEngine.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/services/schedulingEngine.ts), and [calendarRoutes.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/routes/calendarRoutes.ts):

- **Statutory Holiday Rules (Public Holidays Act 36 of 1994):**
  - Automatically resolves fixed statutory holidays, Easter/Good Friday/Family Day, **Section 2(1) Sunday-to-Monday observed holidays**, and **Section 2A presidential ad-hoc declared holidays**.
  - Supports tenant-specific shutdown windows (e.g., *December Builder's Shutdown* for AEC/construction firms).
- **Models:** `WorkingCalendar` (with shared global ZA baseline `GLOBAL_ZA_CALENDAR_ID`) and `PublicHoliday`.
- **Scheduling & Capacity Integration:** Powers Gantt working-day duration calculations (`addWorkingDays`, `countWorkingDays`) and PPM team capacity (`calculateAvailableTeamCapacity`).
- **Endpoints (`/api/v1/calendars`):**
  - `GET /?year=YYYY` — returns active calendar, holiday list, and annual working-day/hour stats.
  - `PUT /default` — configures tenant `workDays` and `dailyWorkHours` (Admin).
  - `POST /holidays` — adds ad-hoc or custom tenant holiday (Admin).
  - `POST /shutdown` — creates a multi-day shutdown range (Admin).
  - `DELETE /holidays/:id` — removes custom holiday (Admin).
  - `POST /calculate` — computes schedule dates and team capacity across SA working days.

---

## 8. Implementation Status Matrix

| Capability | Status | Primary Implementation |
| --- | --- | --- |
| POPIA Residency & TLS Health Probe | **Implemented** | `server/src/routes/healthRoutes.ts` |
| POPIA DSR (Export/Erase), Consents, Retention Policies & Worker | **Implemented** | `server/src/routes/popiaRoutes.ts`, `popiaDsrService.ts`, `popiaWorker.ts` |
| MCP Zero-Trust PII Redactor + SA ID Luhn Validator | **Implemented** | `server/src/mcp/piiRedactor.ts` |
| SARS VAT (15% Banker's Rounding) & FX-to-ZAR Margin Protection | **Implemented** | `server/src/services/saTaxService.ts` |
| B-BBEE 30-Day Certificate Expiry Worker | **Implemented** | `server/src/workers/bbbeeExpiryWorker.ts` |
| Peach Payments V2 Checkout & HMAC Webhooks | **Implemented** | `server/src/services/peachPaymentsService.ts`, `paymentRoutes.ts` |
| Sage Business Cloud SA & Xero Accounting Sync | **Implemented** | `server/src/modules/accounting/`, `accountingSyncWorker.ts` |
| SA Statutory Holidays, Observed Mondays & Builder's Shutdown | **Implemented** | `server/src/services/saCalendarService.ts`, `calendarRoutes.ts` |
| External Client Portal & Stakeholder Magic-Link / OTP Auth | **Implemented** | `server/src/routes/portalAuthRoutes.ts`, `portalRoutes.ts`, `src/modules/portal/` |
| IndexedDB Offline Mutation Queue & Redis Idempotency Guard | **Implemented** | `src/lib/offlineSync/`, `OfflineSyncIndicator.tsx`, `server/src/middleware/idempotencyMiddleware.ts` |
| Meta WhatsApp Business Cloud API Worker & Interactive Approvals | **Implemented** | `server/src/modules/whatsapp/`, `whatsappWebhookRoutes.ts`, `whatsappWorker.ts` |
