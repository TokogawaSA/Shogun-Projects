# Shogun Projects: Comprehensive System & Functional Blueprint

**Last Updated:** 2026-12-01  
**Companion Addendum:** [SA_LOCALIZATION_SPEC.md](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/SA_LOCALIZATION_SPEC.md)  
**Target Stack:** React 19, TypeScript (strict), Vite, TanStack Query, `@xyflow/react`, Express, Prisma ORM, PostgreSQL 16+ (RLS + JSONB), Redis 7+ / BullMQ, Socket.io, MCP Gateway

---

## 1. Executive Summary & Core Mission

**Shogun Projects** is a **Modular Multi-Tenant Enterprise Operations Suite** (a modern open-architecture alternative to VTiger, Zoho One, and Salesforce) engineered with React 19, TypeScript, Express, Prisma, and PostgreSQL. It unifies the full commercial-to-operational delivery lifecycle across **13 canonical pluggable modules**—spanning CRM, Catalog & Quotes, SARS-compliant Tax Invoicing, Project Management 360 (WBS, Gantt, Kanban, Templates, AEC Studio Governance), Portfolio Governance (PPM), Public Booking & Scheduling, Social Listening, Web Forms, Accounting Sync, and E-Commerce Sync—augmented by a BullMQ event/workflow runtime, real-time Socket.io collaboration, POPIA-compliant AI/MCP orchestration, and South African localization.

---

## 2. Architectural Pillars & Core Subsystems

```mermaid
graph TD
    subgraph Client Experience
        SPA["React 19 / Vite SPA + TanStack Query"]
        PUB["Public Surfaces: Web Forms & Booking Pages"]
        PORTAL["External Client Portal API & Views"]
    end

    subgraph Core Commercial & Delivery Modules
        CRM["CRM Engine: Leads, Contacts, Accounts, Deals"]
        CAT["Catalog, Quotes & Tax Invoices: PriceBooks, Products, ZAR/FX"]
        PM["Project Management 360: WBS, Gantt, Kanban, Templates, AEC"]
        PPM["Portfolio Governance: Budgets, CapEx/OpEx, 5x5 Risks, Capacity"]
    end

    subgraph Engagement & External Sync Modules
        BOOK["Scheduler & Public Bookings"]
        SOC["Social Listening & Escalation Hub"]
        FORMS["Web Forms & Lead Routing"]
        ACCT["Accounting Sync: Sage Business Cloud SA & Xero"]
        ECOM["E-Commerce Sync: Shopify & WooCommerce"]
        PAY["Payments: Peach Payments V2 Webhooks & Checkout"]
    end

    subgraph Customization, Security & Compliance
        SCH["Dynamic Schema Engine: 13-Module JSONB Fields, Layouts & Picklists"]
        DAG["Visual Workflow DAG Engine via @xyflow/react + BullMQ"]
        SEC["Enterprise Security: Role Tree, Profile Matrix & Sharing Rules"]
        POPIA["SA Localization & POPIA: RLS, DSR, B-BBEE, SA Holidays"]
    end

    subgraph Real-Time, Queues & AI Layer
        WS["Socket.io Gateway: Live Kanban & Gantt Rooms"]
        BULL["BullMQ Workers: 9 Queues (Workflow, Email, Social, POPIA, B-BBEE, Accounting, E-Commerce)"]
        MCP["MCP Intelligence Gateway + PII Redactor: Sentinel, Worker, Auditor"]
    end

    subgraph Persistence & Infrastructure
        DB[("Authoritative PostgreSQL 16+ DB with Tenant RLS")]
        REDIS[("Redis 7+: Pub/Sub, BullMQ & Ephemeral PII Vault")]
    end

    SPA --> CRM & CAT & PM & PPM & BOOK & SOC & FORMS
    PUB --> FORMS & BOOK
    PORTAL --> PM & PAY
    CRM & CAT & PM & BOOK & SOC & ECOM --> DAG
    DAG --> BULL
    CRM & CAT & PM & PPM & BOOK & SOC & ACCT & ECOM --> SCH
    SCH --> DB
    SEC --> DB
    POPIA --> DB & BULL & MCP
    PM --> WS
    WS --> REDIS
    BULL --> REDIS & DB & ACCT & ECOM
    MCP --> PM & CRM & DB & REDIS
```

---

## 3. Subsystem Functional Breakdown

### 3.1. Pluggable 13-Module Architecture

Tenants activate or deactivate modules independently via the Settings Hub without creating data silos. The **13 canonical `SupportedModule`s** defined in [settings.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/src/types/settings.ts#L10-L23) are:
`leads`, `accounts`, `contacts`, `deals`, `projects`, `tasks`, `catalog`, `quotes`, `invoices`, `bookings`, `social`, `accounting`, and `ecommerce`.

- **CRM Module (`leads`, `accounts`, `contacts`, `deals`)**: [crmRoutes.tsx](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/src/routes/crmRoutes.tsx) & [crmRoutes.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/routes/crmRoutes.ts)
  - Lead qualification, conversion workflows (`ConvertLeadModal`), contact and account 360 firmographics (including SA CIPC, VAT, CSD, and B-BBEE fields), and activity logs (`EntityActivityLog`).
  - Deals Kanban pipeline with win-to-project conversion (`ConvertDealModal` / [dealService.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/services/dealService.ts)).
- **Catalog, Quoting & Tax Invoicing (`catalog`, `quotes`, `invoices`)**: [catalogRoutes.tsx](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/src/routes/catalogRoutes.tsx) & [catalogRoutes.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/routes/catalogRoutes.ts)
  - Multi-tier `PriceBook`s, `ProductOrService` records, reusable `LineItem`s, FX-to-ZAR margin protection, and `Quote`-to-`TaxInvoice` conversion (`InvoiceSystemView`).
  - SARS-compliant `TaxInvoice` generation with deterministic Banker's Rounding VAT calculations ([saTaxService.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/services/saTaxService.ts)).
- **Project Management 360 (`projects`, `tasks`)**: [projectManagementRoutes.tsx](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/src/routes/projectManagementRoutes.tsx), [projectRoutes.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/routes/projectRoutes.ts) & [projectManagementRoutes.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/routes/projectManagementRoutes.ts)
  - Multi-level Work Breakdown Structure (WBS), `ProjectMilestone` gates, finish-to-start Gantt timelines, drag-and-drop Kanban boards, `Task` / `SubTask` / `TimeLog` / `Timesheet` tracking, `ProjectDeliverable`, `ProjectDocument`, and `ProjectWikiPage`.
  - **Reusable Project Templates**: [projectTemplateController.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/controllers/projectTemplateController.ts), [projectTemplateService.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/services/projectTemplateService.ts), and `ProjectTemplate` model with UI editors (`ProjectTemplatesSection`, `ProjectTemplateEditorModal`).
  - **AEC / Architectural Studio Operations**: Phase-gated design tracking (`ProjectPhase`), drawing registers (`DrawingSheet`, `SheetVersion`), `Rfi` and `Submittal` logs, `SiteReport`s, and `SubConsultantLedger`.
- **Project Portfolio Management (PPM)**: [ppmRoutes.tsx](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/src/routes/ppmRoutes.tsx) & [ppmRoutes.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/routes/ppmRoutes.ts)
  - `Portfolio` strategic alignment, cross-project `ProjectBudget` rollups, `ExpenseEntry` CapEx/OpEx ceilings, 5x5 Probability-Impact `RiskItem` register, and `ResourceProfile` capacity heatmaps integrated with South African working calendars.
- **Scheduler & Public Bookings (`bookings`)**: `src/modules/scheduler`, [bookingRoutes.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/routes/bookingRoutes.ts) & [bookingSlotService.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/services/bookingSlotService.ts)
  - Configurable `BookingType`s, `UserAvailability` windows, authenticated management (`/api/bookings`), and unauthenticated public booking slots (`/api/public/bookings`) creating `Booking` records.
- **Social Listening & Engagement (`social`)**: `src/modules/social`, [socialRoutes.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/routes/socialRoutes.ts) & [socialWorker.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/workers/socialWorker.ts)
  - Multi-platform keyword/brand monitoring (`SocialListeningRule`, `SocialInteraction`), asynchronous sentiment/intent analysis via BullMQ, CRM contact linking, and one-click escalation to project tasks.
- **Web Forms & Lead Routing**: [formRoutes.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/routes/formRoutes.ts) & [formRoutingService.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/services/formRoutingService.ts)
  - Public embeddable lead/intake web forms with conditional routing rules into CRM entities and workflow triggers.
- **Accounting Sync (`accounting`)**: [accountingRoutes.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/routes/accountingRoutes.ts), [server/src/modules/accounting/index.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/modules/accounting/index.ts) & [accountingSyncWorker.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/workers/accountingSyncWorker.ts)
  - Encrypted per-tenant ledger connections (`TenantAccountingConnection`) with `SageSouthAfricaAdapter` and `XeroAdapter` for automated invoice, payment, and expense synchronization.
- **E-Commerce Sync (`ecommerce`)**: [server/src/modules/ecommerce/index.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/modules/ecommerce/index.ts), [ecommerceWebhookRoutes.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/routes/ecommerceWebhookRoutes.ts) & [ecommerceSyncWorker.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/workers/ecommerceSyncWorker.ts)
  - Bi-directional store integration via `ShopifyAdapter` and `WooCommerceAdapter`, HMAC-SHA256 verified inbound webhooks (`/api/v1/webhooks/ecommerce/shopify/:storeId` and `/woocommerce/:storeId`), scheduled reconciliation, and `EcommerceStoreConnection` / `EcommerceEntityMap` / `EcommerceSyncLog` persistence.

---

### 3.2. Dynamic Schema, Settings Hub & Visual Automation

- **Non-Destructive 13-Module Schema Extension**: Managed via [settingsRoutes.tsx](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/src/routes/settingsRoutes.tsx), [settingsRoutes.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/routes/settingsRoutes.ts), and [customizationService.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/services/customizationService.ts). Administrators customize standard fields, custom fields (Text, Picklist, Currency, Date, Relations, etc.), picklist values (`PicklistEditorModal`), and multi-column `LayoutBlock`s (`LayoutEditor`) across all 13 modules without database migrations, storing custom values in PostgreSQL JSONB.
- **Auto-Numbering Sequences**: Tenant-configurable prefixes, zero-padding, and atomic sequence counters per module (e.g., `PRJ-0001`, `DEAL-0042`, `INV-0001`).
- **Visual Workflow DAG Engine**: Built with `@xyflow/react` (`WorkflowCanvas`, `NodeConfigDrawer`, `TriggerNode`, `ActionNode`), evaluated by [evaluator.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/workflows/evaluator.ts) and [workflowRunner.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/workflows/workflowRunner.ts), and executed asynchronously via BullMQ (`workflowWorker.ts`). Supports module lifecycle events, inbound automation webhooks (`/api/v1/webhooks/automation/:id`), outbound webhooks, email templates, and scheduled cron jobs.

---

### 3.3. Enterprise Security, Hierarchy & Multi-Tenant Isolation

- **Profiles (Action & Field Privileges)**: `Profile` matrix (`ProfileMatrixTable`) governs module-level CRUD permissions and field-level visibility (Read-Only, Read-Write, Hidden).
- **Role Tree & Sharing Rules (Record Visibility)**: Hierarchical `Role` tree (`hierarchyRoutes.ts`) and per-module `SharingRulesConfig` (`private`, `public_read_only`, `public_read_write`, with optional hierarchy rollup) govern whose records a user can access.
- **Defense-in-Depth Tenant Isolation**: Enforced via JWT tenant authentication (`authenticateTenant`), transactional PostgreSQL Row-Level Security (`withTenantTx` / `withPopiaRlsTx`), strict `tenantId` scoping across Prisma queries and Socket.io rooms, and immutable `AuditTrailEntry` logging.

---

### 3.4. Hybrid Agentic AI & POPIA-Aware MCP Integration

- **Model Context Protocol (MCP)**: Implemented in [crmTools.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/mcp/crmTools.ts) and exposed via [mcpRoutes.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/routes/mcpRoutes.ts).
- **Zero-Trust PII Redaction**: Before any payload leaves the South African compute boundary for offshore LLM inference, [piiRedactor.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/mcp/piiRedactor.ts) replaces SA ID numbers (Luhn-validated), phone numbers, emails, CIPC numbers, SARS tax numbers, and bank accounts with ephemeral placeholder tokens backed by a 5-minute TTL Redis vault (`tenant:<tenantId>:mcp:redact:<requestId>`). Tenants can also toggle offshore AI processing via POPIA AI governance settings.
- **Dual AI Role**:
  1. **Copilot / Sidecar Assistant**: Interactive assistance for meeting task extraction, account summarization, risk evaluation, and quote drafting.
  2. **Autonomous Assignable Agents**: First-class actors (`Sentinel`, `Worker`, `Auditor`) assignable to tasks or WBS nodes for automated verification and status updates.

---

### 3.5. Financial Governance, Payments & Accounting Integration

- **Internal Cost & Margin Governance**: Tracks hourly timesheets, `ExpenseEntry` approvals, CapEx vs. OpEx budgets, FX-to-ZAR margin protection, and deliverable profitability.
- **SARS-Compliant Tax Invoicing & Payments**: Generates `TaxInvoice` records and integrates **Peach Payments V2** ([peachPaymentsService.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/services/peachPaymentsService.ts), [paymentRoutes.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/routes/paymentRoutes.ts)) supporting ZAR Card, PayShap, Capitec Pay, and PayByBank checkout sessions with HMAC-SHA256 verified webhooks.
- **External Ledger Synchronization**: Rather than replacing a full statutory general ledger, issued invoices, settled payments, and approved expenses are synchronized asynchronously to **Sage Business Cloud Accounting SA** and **Xero** via the `shogun-accounting-sync-queue` BullMQ worker.

---

### 3.6. External Stakeholder & Client Portal

- **Status**: **Implemented** (R0 external stakeholder seat model).
- **Magic-Link / 6-Digit OTP Auth & Strict Scope**: [portalAuthRoutes.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/routes/portalAuthRoutes.ts) issues account-scoped `EXTERNAL_CLIENT` JWTs (`accountId`, `contactId`, `tenantId`) that are denied `403 Forbidden` on internal CRM, PPM, and Settings routes while granting scoped access inside `withTenantTx`.
- **Backend Portal API**: [portalRoutes.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/routes/portalRoutes.ts) and [paymentRoutes.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/routes/paymentRoutes.ts) expose `/api/v1/portal/overview`, `/api/v1/portal/approvals`, `/api/v1/portal/documents`, `/api/v1/portal/invoices`, `/api/v1/portal/invoices/:id/checkout` (Peach Payments V2), and SARS Tax Invoice PDF downloads.
- **Unified Frontend Workspace**: [src/modules/portal/](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/src/modules/portal/ClientPortalLayout.tsx) provides a mobile-first 4-tab portal (**Overview & Milestones**, **Approvals**, **Invoices & Payments**, **Documents & Drawings**) with cryptographic `PopiaAuditLog` & `AuditTrailEntry` sign-off capture.

---

### 3.7. Real-Time Collaboration & Background Worker Runtime

- **Authoritative Backend**: Express + Prisma + PostgreSQL 16+ serves as the single source of truth, protected by Redis-backed `Idempotency-Key` middleware ([idempotencyMiddleware.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/middleware/idempotencyMiddleware.ts)) and paired with the client-side IndexedDB FIFO offline mutation queue ([src/lib/offlineSync/](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/src/lib/offlineSync/offlineMutationQueue.ts)).
- **Live Collaboration Gateway**: [socket.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/socket.ts) broadcasts real-time updates (`kanban:task_moved`, `gantt:task_rescheduled`, `portal:approval_updated`, `invoice:paid`) across tenant-isolated rooms with Redis pub/sub scaling.
- **BullMQ Asynchronous Queue Architecture**: Defined in [queues/index.ts](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/server/src/queues/index.ts) with 10+ dedicated queues:
  1. `shogun-workflow-queue` (DAG workflow execution)
  2. `shogun-email-queue` (transactional & alert emails)
  3. `shogun-scheduled-jobs-queue` (recurring tasks, digests, health checks)
  4. `shogun-social-analysis-queue` (social listening analysis)
  5. `shogun-popia-retention-queue` (POPIA retention sweeps)
  6. `shogun-bbbee-expiry-queue` (30-day B-BBEE certificate expiry alerts)
  7. `shogun-accounting-sync-queue` (Sage SA / Xero sync with 5-attempt exponential backoff)
  8. `shogun-ecommerce-inbound-queue` (Shopify / WooCommerce webhook ingestion)
  9. `shogun-ecommerce-reconcile-queue` (periodic store catalog/order reconciliation)
  10. `shogun-email-sync-queue` (bidirectional Gmail / MS Graph mailbox sync)
  11. `shogun-whatsapp-queue` (**Implemented** — Meta WhatsApp Business Cloud API POPIA-gated outbound templates, delivery status deduplication, and interactive approval replies)

---

### 3.8. South African Localization & Regulatory Sovereignty

South African statutory, tax, payments, POPIA, B-BBEE, and public holiday requirements are specified in full in the companion addendum: [SA_LOCALIZATION_SPEC.md](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/SA_LOCALIZATION_SPEC.md).

---

### 3.9. Deployment & Infrastructure Strategy

- **Dual-Target Hosting**:
  1. **cPanel / VPS Deployment**: Automated packaging via [package-cpanel.js](file:///c:/Users/User/OneDrive/Desktop/Shogunate%20Solutions/Shogun%20Projects/scripts/package-cpanel.js) with PM2 / Passenger execution, static Vite `dist` serving, and `X-Cron-Secret` guarded cron triggers (`/api/cron`).
  2. **Containerized Cloud Native (SA Region)**: Docker / Cloud Run / Kubernetes compatible targeting `af-south-1` (Cape Town) or Johannesburg data centers with TLS-enforced managed PostgreSQL (PgBouncer transaction pooling), TLS Redis, and tenant-scoped object storage.
