# Graph Report - Shogun Projects  (2026-12-01)

## Corpus Check
- 336 files · ~322,902 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 2322 nodes · 5720 edges · 104 communities (93 shown, 11 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 71 edges (avg confidence: 0.5)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `25a00b29`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- AuthContext.tsx
- crm.ts
- index.js
- index.ts
- devDependencies
- scripts
- useFirestoreCRM.ts
- compilerOptions
- App.tsx
- settings.ts
- dependencies
- compilerOptions
- useAuth
- LayoutEditor.tsx
- settingsRoutes.tsx
- settingsRoutes.tsx
- SettingsLayout.tsx
- serve-dist.js
- AutoNumberingConfig.tsx
- helmet
- CommunicationViews.tsx
- ProfileMatrixTable.tsx
- express-rate-limit
- nodemailer
- postcss.config.js
- vite-env.d.ts
- tailwind.config.js
- vite.config.ts
- zod
- useAuth
- WorkflowCanvas.tsx
- EntityDetailView.tsx
- dependencies
- devDependencies
- inventoryService.ts
- useCatalog.ts
- Project
- test-phase3-api-socket-mcp.js
- DynamicFieldRenderer.tsx
- settingsController.ts
- AuthContext.tsx
- EntityModuleName
- LineItemEditor.tsx
- scripts
- Antigravity 2.0 & Antigravity IDE Development Context: cPanel Full-Stack Edition
- GanttChart.tsx
- inspect-db.ts
- test-crm-conversion.js
- seed-and-test-crm.ts
- ecosystem.config.cjs
- package.json
- test-crm-conversion.js
- package.json
- graphify.md
- graphify.md
- seed-and-test-crm.ts
- server.js
- test-phase3.ts
- server.js
- bcryptjs
- package-cpanel.js
- apply-rls-payments.ts
- LineItemEditor.tsx
- zod
- XeroAdapter
- AdminWorkflowView.tsx
- RiskDeliverablesView.tsx
- NodeConfigDrawer.tsx
- workflowRunner.ts
- cron-trigger.sh
- formController.ts
- popiaDsrService.ts
- WorkflowBuilderModal.tsx
- settings.ts
- bookingRoutes.ts
- EntityListView.tsx
- CustomizationViews.tsx
- catalogController.ts
- ConvertDealModal.tsx
- projectManagementService.ts
- mcpRoutes.ts
- ecommerceWebhookRoutes.ts
- EcommercePlatformAdapter
- mcpRoutes.ts
- DealKanbanBoard.tsx
- formController.ts
- formRoutingService.ts
- EntityListView.tsx
- mcpRoutes.ts
- apply-rls-social.ts
- customizationService.ts
- isValidSouthAfricanId
- Shogun Projects: South African Market Localization & Sovereignty Addendum (`SA_LOCALIZATION_SPEC.md`)
- ecommerceWebhookRoutes.ts
- bbbeeExpiryWorker.ts

## God Nodes (most connected - your core abstractions)
1. `withTenantTx()` - 73 edges
2. `useSettings()` - 65 edges
3. `useAuth()` - 58 edges
4. `apiClient` - 46 edges
5. `withPopiaRlsTx()` - 43 edges
6. `createRedisConnection()` - 38 edges
7. `dispatchModuleWorkflowEvent()` - 37 edges
8. `SupportedModule` - 37 edges
9. `getTenantId()` - 27 edges
10. `useCurrency()` - 26 edges

## Surprising Connections (you probably didn't know these)
- `SidebarNavItem` --references--> `SupportedModule`  [EXTRACTED]
  src/components/Sidebar.tsx → src/types/settings.ts
- `ModuleCustomFieldsSectionProps` --references--> `SupportedModule`  [EXTRACTED]
  src/components/common/ModuleCustomFieldsSection.tsx → src/types/settings.ts
- `PicklistEditorModalProps` --references--> `SupportedModule`  [EXTRACTED]
  src/modules/settings/customization/PicklistEditorModal.tsx → src/types/settings.ts
- `PicklistTarget` --references--> `SupportedModule`  [EXTRACTED]
  src/modules/settings/views/CustomizationViews.tsx → src/types/settings.ts
- `runETLMigration()` --references--> `@prisma/client`  [EXTRACTED]
  server/scripts/migrateData.ts → server/package.json

## Import Cycles
- None detected.

## Communities (104 total, 11 thin omitted)

### Community 0 - "AuthContext.tsx"
Cohesion: 0.05
Nodes (51): AuthContext, AuthContextType, AuthProvider(), AuthProviderProps, TenantInfo, useAuth(), RealtimeRoomOptions, useRealtimeRoom() (+43 more)

### Community 1 - "crm.ts"
Cohesion: 0.08
Nodes (43): ClientPortalLayout(), PortalTab, resolveTabFromPath(), clearPortalToken(), formatZar(), getPortalToken(), PeachCheckoutSessionResponse, PeachPaymentMethod (+35 more)

### Community 2 - "index.js"
Cohesion: 0.17
Nodes (28): convertLead(), createAccount(), createContact(), createDeal(), createLead(), deleteAccount(), deleteContact(), deleteDeal() (+20 more)

### Community 3 - "index.ts"
Cohesion: 0.09
Nodes (32): runTests(), generateToken(), getMe(), inviteUser(), inviteUserSchema, login(), loginSchema, register() (+24 more)

### Community 4 - "devDependencies"
Cohesion: 0.11
Nodes (27): assertContactPopiaConsent(), buildInteractiveApprovalPayload(), BuildInteractiveTemplateInput, computeMetaWebhookSignature(), dispatchWhatsAppApproval(), DispatchWhatsAppApprovalInput, DispatchWhatsAppApprovalResult, getWhatsAppStatusForEntity() (+19 more)

### Community 5 - "scripts"
Cohesion: 0.08
Nodes (63): COLOR_OPTIONS, ColumnConfigModal(), ColumnConfigModalProps, CreateTaskModal(), CreateTaskModalProps, COLUMN_COLORS, PRIORITY_META, ProjectBoard() (+55 more)

### Community 6 - "useFirestoreCRM.ts"
Cohesion: 0.07
Nodes (37): isSupportedModule(), RawModuleRegistryDefinition, WorkflowBuilderModal(), WorkflowBuilderModalProps, WorkflowListView(), LayoutEditor(), NodeConfigDrawer(), NodeConfigDrawerProps (+29 more)

### Community 7 - "compilerOptions"
Cohesion: 0.08
Nodes (35): Header(), OfflineSyncIndicator(), createDefaultPersistOptions(), createIDBPersister(), IdbKeyvalLike, bindOnlineAutoFlush(), clearOfflineQueue(), defaultStore (+27 more)

### Community 8 - "App.tsx"
Cohesion: 0.06
Nodes (44): validateAndExtractSaFirmographics(), AccountingAdapter, AccountingCustomerInput, AccountingInvoiceLineInput, AccountingPaymentInput, AccountingProvider, AccountingTaxInvoiceInput, resolveProviderVatTaxTypeId() (+36 more)

### Community 9 - "settings.ts"
Cohesion: 0.12
Nodes (7): groupTasksBy(), hierarchicalSample, mockSpaces, mockTasks, PRIORITY_BUCKET_DEFS, PRIORITY_ORDER, STATUS_BUCKET_DEFS

### Community 10 - "dependencies"
Cohesion: 0.06
Nodes (64): CurrencyContext, CurrencyContextType, CurrencyOption, CurrencyProvider(), CurrencyProviderProps, formatCurrencyAmount(), FormatCurrencyOptions, parseCurrency() (+56 more)

### Community 11 - "compilerOptions"
Cohesion: 0.13
Nodes (19): aecService, AecDiscipline, AecPhase, AecStaffRole, AecTask, DrawingSheet, FeeModel, NetMultiplierReport (+11 more)

### Community 12 - "useAuth"
Cohesion: 0.07
Nodes (22): circularChain, cycleRes, enterprisePriceBook, enterprisePricing, evaluateLowStockStatus(), inv1, inv2, inv3 (+14 more)

### Community 13 - "LayoutEditor.tsx"
Cohesion: 0.15
Nodes (26): FormSubmissionsModal(), FormSubmissionsModalProps, WebFormBuilderModal(), WebFormBuilderModalProps, WebFormsManagementView(), PublicWebFormPage(), formService, ConditionalActionType (+18 more)

### Community 14 - "settingsRoutes.tsx"
Cohesion: 0.11
Nodes (19): prisma, devDependencies, prisma, tsx, @types/bcryptjs, @types/cors, @types/express, @types/jsonwebtoken (+11 more)

### Community 15 - "settingsRoutes.tsx"
Cohesion: 0.05
Nodes (59): getRedisClient(), computeSyncHash(), EcommerceEntityType, EcommercePlatform, EcommercePlatformAdapter, EcommerceStoreContext, EcommerceSyncDirection, getHeaderIgnoreCase() (+51 more)

### Community 16 - "SettingsLayout.tsx"
Cohesion: 0.11
Nodes (19): autoprefixer, devDependencies, autoprefixer, postcss, tailwindcss, @types/node, @types/react, @types/react-dom (+11 more)

### Community 17 - "serve-dist.js"
Cohesion: 0.25
Nodes (8): scripts, build, build:all, dev, package:cpanel, preview, test, typecheck

### Community 18 - "AutoNumberingConfig.tsx"
Cohesion: 0.09
Nodes (16): bottleneckMap, engineerProfile, finSummary, mockPortfolio, mockProjectRisks, mockProjectSummaries, portSnapshot, riskEvaluation1 (+8 more)

### Community 19 - "helmet"
Cohesion: 0.09
Nodes (21): DOM, DOM.Iterable, compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module (+13 more)

### Community 20 - "CommunicationViews.tsx"
Cohesion: 0.07
Nodes (27): bcryptjs, bullmq, cors, dotenv, express, express-rate-limit, helmet, ioredis (+19 more)

### Community 21 - "ProfileMatrixTable.tsx"
Cohesion: 0.10
Nodes (19): name, private, scripts, build, dev, migrate, migrate:data, passenger (+11 more)

### Community 22 - "express-rate-limit"
Cohesion: 0.15
Nodes (10): @prisma/client, @prisma/client, __dirname, __filename, testConnections(), prisma, runAuditVerification(), prisma (+2 more)

### Community 23 - "nodemailer"
Cohesion: 0.09
Nodes (28): AvailabilitySettings(), AvailabilitySettingsProps, DAYS_OF_WEEK, BookingDetailModal(), BookingDetailModalProps, BookingsTable(), BookingsTableProps, BookingTypeManager() (+20 more)

### Community 24 - "postcss.config.js"
Cohesion: 0.10
Nodes (20): src/**/__tests__/*, compilerOptions, declaration, esModuleInterop, forceConsistentCasingInFileNames, lib, module, moduleResolution (+12 more)

### Community 25 - "vite-env.d.ts"
Cohesion: 0.12
Nodes (33): createDrawingSheet(), createRfi(), createSiteReport(), getDrawingSheets(), getProjectPhases(), getRfiLog(), getSiteReports(), getStudioCapacityHeatmap() (+25 more)

### Community 26 - "tailwind.config.js"
Cohesion: 0.14
Nodes (25): EscalateToTaskModal(), EscalateToTaskModalProps, formatHandle(), formatHandle(), LinkContactModal(), LinkContactModalProps, formatPlatformLabel(), ListeningRulesModal() (+17 more)

### Community 27 - "vite.config.ts"
Cohesion: 0.13
Nodes (21): BillingFrequency, MilestoneStatus, ProductOrServiceType, ProjectDeliverable, ProjectMilestone, QuoteStatus, RecurrenceRule, SupportedQuoteCurrency (+13 more)

### Community 28 - "zod"
Cohesion: 0.12
Nodes (24): AccountingSyncJobPayload, clearPeachLocalTokenCache(), computePeachWebhookSignature(), createCheckoutSession(), CreatePeachCheckoutOptions, generateMerchantTransactionId(), getPeachEndpoints(), getPeachOAuthToken() (+16 more)

### Community 29 - "useAuth"
Cohesion: 0.10
Nodes (17): backendStaging, backendZip, clientDist, __dirname, __filename, frontendZip, htaccessPath, publicHtaccess (+9 more)

### Community 30 - "WorkflowCanvas.tsx"
Cohesion: 0.23
Nodes (26): ContextualBillingPanel(), InvoiceSystemView(), PAYMENT_METHODS, RecordPaymentModal(), RecordPaymentModalProps, QuoteToInvoiceModal(), QuoteToInvoiceModalProps, bankersRound2() (+18 more)

### Community 31 - "EntityDetailView.tsx"
Cohesion: 0.18
Nodes (31): createOrUpdateEmailTemplate(), createOrUpdateProfile(), createOrUpdateRole(), createOrUpdateUser(), createWorkflowRule(), deleteEmailTemplate(), deleteRole(), deleteWorkflowRule() (+23 more)

### Community 32 - "dependencies"
Cohesion: 0.11
Nodes (23): AppLayout(), resolveGuardedModule(), ModuleCustomFieldsSection(), ModuleCustomFieldsSectionProps, Sidebar(), SidebarNavItem, useProject(), useSettings() (+15 more)

### Community 33 - "devDependencies"
Cohesion: 0.18
Nodes (7): builtTree, contextMap, evaluateAllConditions(), evaluateCondition(), flatRolesSample, resolvedOutput, sampleDeal

### Community 34 - "inventoryService.ts"
Cohesion: 0.17
Nodes (3): gateway, mockAccountData, MockSocketGateway

### Community 35 - "useCatalog.ts"
Cohesion: 0.10
Nodes (39): RFC-1918, getDatabasePoolConfig(), getDatabaseUrl(), APPROVED_SA_S3_REGIONS, DataResidencyRegion, EnvConfig, envSchema, evaluateDataResidency() (+31 more)

### Community 36 - "Project"
Cohesion: 0.14
Nodes (13): 1. Executive Summary & Core Mission, 2. Architectural Pillars & Core Subsystems, 3.1. Pluggable 13-Module Architecture, 3.2. Dynamic Schema, Settings Hub & Visual Automation, 3.3. Enterprise Security, Hierarchy & Multi-Tenant Isolation, 3.4. Hybrid Agentic AI & POPIA-Aware MCP Integration, 3.5. Financial Governance, Payments & Accounting Integration, 3.6. External Stakeholder & Client Portal (+5 more)

### Community 38 - "DynamicFieldRenderer.tsx"
Cohesion: 0.13
Nodes (22): socialRouter, EscalateTaskPayload, InboundSocialPayload, LinkContactPayload, OutboundReplyPayload, SocialIntent, SocialInteractionModel, SocialInteractionStatus (+14 more)

### Community 39 - "settingsController.ts"
Cohesion: 0.22
Nodes (16): ProjectContext, ProjectContextType, ProjectProvider(), ProjectProviderProps, DocumentPartiesAndDatesSection(), DocumentPartiesAndDatesSectionProps, computeDueDateFromPreset(), CrmBillingDirectory (+8 more)

### Community 40 - "AuthContext.tsx"
Cohesion: 0.40
Nodes (4): name, private, type, version

### Community 41 - "EntityModuleName"
Cohesion: 0.20
Nodes (9): BackgroundProps, Connection, ControlsProps, Edge, HandleProps, Node, Position, ReactFlowProps (+1 more)

### Community 43 - "scripts"
Cohesion: 0.08
Nodes (21): authLimiter, defaultDevOrigins, envOrigins, runRecurringTasksCron(), calendarRouter, catalogRouter, crmRouter, cronRouter (+13 more)

### Community 44 - "Antigravity 2.0 & Antigravity IDE Development Context: cPanel Full-Stack Edition"
Cohesion: 0.27
Nodes (7): extractCustomFields(), IdMapper, loadSourceDataset(), normalizeTimestamp(), prisma, runETLMigration(), SourceDataset

### Community 45 - "GanttChart.tsx"
Cohesion: 0.11
Nodes (19): axios, clsx, idb-keyval, lucide-react, dependencies, axios, clsx, idb-keyval (+11 more)

### Community 47 - "test-crm-conversion.js"
Cohesion: 0.33
Nodes (5): __dirname, distDir, __filename, MIME_TYPES, server

### Community 48 - "seed-and-test-crm.ts"
Cohesion: 0.19
Nodes (16): acquireInFlightLock(), buildIdempotencyLockKey(), buildIdempotencyRedisKey(), clearLocalIdempotencyStore(), createIdempotencyMiddleware(), IdempotencyCachedResponse, idempotencyMiddleware, IdempotencyMiddlewareOptions (+8 more)

### Community 49 - "ecosystem.config.cjs"
Cohesion: 0.40
Nodes (4): Antigravity 2.0 & Antigravity IDE Development Context: cPanel Full-Stack Edition, Architectural Stack Matrix (Consolidated PostgreSQL Edition), Multi-Tenancy & Security Directives, Operational Control Model

### Community 50 - "package.json"
Cohesion: 0.48
Nodes (6): extractClientIp(), approvalDecisionSchema, getPortalScope(), handleChangeRequestDecision(), handleQuoteDecision(), PortalScope

### Community 52 - "package.json"
Cohesion: 0.17
Nodes (15): buildRedactionRedisKey(), loadVaultRecord(), localEphemeralVault, persistVaultRecord(), PiiRedactorOptions, PiiTokenCategory, pruneExpiredLocalEntries(), RedactionRedisStore (+7 more)

### Community 53 - "graphify.md"
Cohesion: 0.40
Nodes (3): __dirname, __filename, prisma

### Community 54 - "graphify.md"
Cohesion: 0.40
Nodes (4): __dirname, __filename, safeTarget, serverDir

### Community 55 - "seed-and-test-crm.ts"
Cohesion: 0.40
Nodes (3): __dirname, __filename, prisma

### Community 56 - "server.js"
Cohesion: 0.40
Nodes (3): __dirname, __filename, server

### Community 59 - "bcryptjs"
Cohesion: 0.19
Nodes (21): createProjectTemplate(), deleteProjectTemplate(), getProjectTemplate(), getProjectTemplates(), instantiateProjectTemplate(), updateProjectTemplate(), createProjectTemplate(), deleteProjectTemplate() (+13 more)

### Community 60 - "package-cpanel.js"
Cohesion: 0.25
Nodes (8): handleGenerateTasks(), handleSummarizeAccount(), AccountContextSummary, ExternalLlmInvokeFn, GeneratedTasksResult, generateTasksFromMeetingNotes(), setExternalLlmProvider(), summarizeAccountContext()

### Community 61 - "apply-rls-payments.ts"
Cohesion: 0.11
Nodes (21): buildRfcMessageId(), EmailExchangeAdapter, GoogleGmailAdapter, ImapSmtpAdapter, MicrosoftGraphAdapter, OutboundEmailRequest, OutboundEmailResult, SyncBatchResult (+13 more)

### Community 62 - "LineItemEditor.tsx"
Cohesion: 0.07
Nodes (31): AccountEntity, AccountEntityType, AccountRating, BaseCRMEntity, ContactEntity, CRMEntity, CRMFieldType, DealEntity (+23 more)

### Community 63 - "zod"
Cohesion: 0.33
Nodes (9): createPortfolio(), createRisk(), getPortfolios(), getResourceProfiles(), getRisks(), recalculateFinancials(), updateRisk(), upsertResourceProfile() (+1 more)

### Community 64 - "XeroAdapter"
Cohesion: 0.31
Nodes (8): createFolder(), createList(), createSpace(), DEFAULT_CLICK_APPS, DEFAULT_SPACE_STATUSES, getHierarchyTree(), nestTask(), hierarchyRouter

### Community 65 - "AdminWorkflowView.tsx"
Cohesion: 0.33
Nodes (4): __dirname, __filename, prisma, TEST_LOGINS

### Community 66 - "RiskDeliverablesView.tsx"
Cohesion: 0.18
Nodes (8): analyzeSentimentAndIntent(), mockDatabase, NEGATIVE_KEYWORDS, POSITIVE_KEYWORDS, PRAISE_KEYWORDS, PURCHASE_KEYWORDS, simulateInboundIngestion(), SUPPORT_KEYWORDS

### Community 67 - "NodeConfigDrawer.tsx"
Cohesion: 0.21
Nodes (20): ContextualBillingPanelProps, DocumentPreviewCard(), DocumentPreviewCardProps, InvoiceStatusFilter, InvoiceSystemViewProps, LineItemEditor(), addDaysToIsoDate(), computeFinancialRollup() (+12 more)

### Community 69 - "workflowRunner.ts"
Cohesion: 0.16
Nodes (21): AuditReport, runCrmAudit(), DealStageUpdatedPayload, emailQueue, getWorkflowQueue(), TaskStatusChangedPayload, createWorkflowWorker(), evaluateCustomWorkflows() (+13 more)

### Community 74 - "formController.ts"
Cohesion: 0.06
Nodes (72): ALL_SUPPORTED_MODULES, buildDefaultActiveModules(), buildDefaultAutoNumbering(), buildDefaultCronJobs(), buildDefaultNotifications(), buildDefaultSharingRules(), buildDefaultSystemPicklists(), buildDefaultWebhooks() (+64 more)

### Community 79 - "popiaDsrService.ts"
Cohesion: 0.40
Nodes (4): SendViaWhatsAppButton(), SendViaWhatsAppButtonProps, WhatsAppStatusLog, api

### Community 81 - "settings.ts"
Cohesion: 0.05
Nodes (30): __dirname, __filename, __dirname, __filename, __dirname, __filename, __dirname, __filename (+22 more)

### Community 82 - "bookingRoutes.ts"
Cohesion: 0.13
Nodes (23): createBooking(), createBookingType(), createPublicBooking(), deleteBooking(), deleteBookingType(), getAvailability(), getBookingById(), getPublicBookingTypeMeta() (+15 more)

### Community 83 - "EntityListView.tsx"
Cohesion: 0.08
Nodes (47): RFC-4122, consentMutationSchema, dsrEraseSchema, dsrExportSchema, INFORMATION_OFFICER_ROLES, putPoliciesBodySchema, requireInformationOfficerOrAdmin(), retentionPolicyItemSchema (+39 more)

### Community 84 - "CustomizationViews.tsx"
Cohesion: 0.22
Nodes (10): CatalogListView(), CatalogStats, useCatalog(), UseCatalogReturn, LineItemEditorProps, ProductModalProps, QuoteBuilder(), QuoteBuilderProps (+2 more)

### Community 85 - "catalogController.ts"
Cohesion: 0.19
Nodes (32): convertQuoteToTaxInvoice(), createPriceBook(), createProduct(), createTaxInvoice(), deleteProduct(), deleteQuote(), deleteTaxInvoice(), extractInvoiceMetaPayload() (+24 more)

### Community 86 - "ConvertDealModal.tsx"
Cohesion: 0.17
Nodes (11): tests/**/*, ./tsconfig.json, compilerOptions, noEmit, rootDir, exclude, extends, include (+3 more)

### Community 87 - "projectManagementService.ts"
Cohesion: 0.26
Nodes (10): projectManagementService, ClientChangeRequestItem, CriticalPathData, PmAnalyticsMetrics, ProjectDocumentItem, ProjectInvoiceItem, ResourceWorkloadItem, TimesheetItem (+2 more)

### Community 88 - "mcpRoutes.ts"
Cohesion: 0.17
Nodes (15): ByokProvider, calculateCreditsForTokens(), computeCurrentBillingWindow(), decryptByokApiKey(), encryptByokApiKey(), Express, getOrInitTenantAiQuota(), maskByokApiKey() (+7 more)

### Community 89 - "ecommerceWebhookRoutes.ts"
Cohesion: 0.17
Nodes (21): createEmailExchangeAdapter(), NormalizedInboundEmail, decryptEmailCredentials(), encryptEmailCredentials(), resolveEmailEncryptionKey(), extractPureEmailAddress(), generateAiDraftReplyForThread(), ingestInboundEmailMessage() (+13 more)

### Community 91 - "mcpRoutes.ts"
Cohesion: 0.10
Nodes (62): cascadeProjectSchedule(), createChangeRequest(), createDocument(), generateInvoice(), getAnalyticsMetrics(), getClientPortalData(), getCriticalPath(), getDocuments() (+54 more)

### Community 92 - "DealKanbanBoard.tsx"
Cohesion: 0.17
Nodes (11): AuditTrailEntry, ExpenseCategory, ExpenseEntry, ExpenseStatus, Portfolio, ProjectBudget, ResourceProfile, RiskCategory (+3 more)

### Community 93 - "formController.ts"
Cohesion: 0.33
Nodes (14): createForm(), deleteForm(), getFormById(), getForms(), getFormSubmissions(), getPublicForm(), getTenantId(), simulateFormRoute() (+6 more)

### Community 94 - "formRoutingService.ts"
Cohesion: 0.21
Nodes (14): appendTenantFormSubmission(), loadTenantFormSubmissions(), SupportedModuleKey, getFormSubmissionsFromStore(), routeFormSubmission(), RouteSubmissionOptions, RoutingExecutionResult, saveFormSubmissionToStore() (+6 more)

### Community 96 - "EntityListView.tsx"
Cohesion: 0.07
Nodes (53): createRedisConnection(), accountingSyncQueue, defaultJobOptions, EcommerceInboundJobPayload, ecommerceInboundQueue, ecommerceReconcileQueue, EmailJobPayload, enqueueAccountingSyncJob() (+45 more)

### Community 97 - "mcpRoutes.ts"
Cohesion: 0.26
Nodes (11): estimateTokenCount(), ALLOWED_LEDGER_AGENTS, enforceOffshoreAiConsentGuard(), executeGuardedMcpTool(), mcpRouter, resolveClientIp(), resolveMcpAgentActor(), toPopiaActorAgent() (+3 more)

### Community 98 - "apply-rls-social.ts"
Cohesion: 0.23
Nodes (10): buildMcpRateLimitKey(), consumeLocalFallbackBucket(), consumeMcpRateLimitToken(), LocalBucketState, localFallbackBuckets, mcpRateLimiterMiddleware(), RateLimitRedisEvalClient, resetMcpRateLimitBucket() (+2 more)

### Community 99 - "customizationService.ts"
Cohesion: 0.17
Nodes (11): DEFAULT_ALL_ACTIVE_MODULES, DEFAULT_ALL_AUTO_NUMBERING, DEFAULT_COMPANY_DETAILS, DEFAULT_CRON_JOBS, DEFAULT_NOTIFICATIONS, DEFAULT_SHARING_RULES, DEFAULT_SYSTEM_PICKLISTS, DEFAULT_WEBHOOKS (+3 more)

### Community 100 - "isValidSouthAfricanId"
Cohesion: 0.47
Nodes (3): isValidLuhn(), isValidSouthAfricanId(), RedactionSession

### Community 101 - "Shogun Projects: South African Market Localization & Sovereignty Addendum (`SA_LOCALIZATION_SPEC.md`)"
Cohesion: 0.14
Nodes (13): 1. Architectural Overview & Localization Topology, 2. Data Residency, Encryption & POPIA Infrastructure Controls, 3.1. Governance API & Role Guard, 3.2. Zero-Trust MCP PII Redaction Vault, 3. POPIA Governance, Data Subject Rights (DSR) & AI PII Redaction, 4.1. SARS VAT & Entity Validation, 4.2. B-BBEE Certificate Expiry Monitoring, 4. SARS Tax Invoicing, Multi-Currency ZAR Margin Protection & B-BBEE Compliance (+5 more)

## Knowledge Gaps
- **671 isolated node(s):** `name`, `private`, `version`, `type`, `dev` (+666 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **11 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `withTenantTx()` connect `catalogController.ts` to `index.js`, `index.ts`, `devDependencies`, `App.tsx`, `settingsRoutes.tsx`, `vite-env.d.ts`, `zod`, `EntityDetailView.tsx`, `DynamicFieldRenderer.tsx`, `scripts`, `package.json`, `package-cpanel.js`, `workflowRunner.ts`, `settings.ts`, `EntityListView.tsx`, `ecommerceWebhookRoutes.ts`, `mcpRoutes.ts`, `EntityListView.tsx`, `customizationService.ts`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._
- **Why does `apiClient` connect `dependencies` to `AuthContext.tsx`, `dependencies`, `scripts`, `useFirestoreCRM.ts`, `compilerOptions`, `settingsController.ts`, `formController.ts`, `compilerOptions`, `LayoutEditor.tsx`, `CustomizationViews.tsx`, `projectManagementService.ts`, `nodemailer`, `tailwind.config.js`?**
  _High betweenness centrality (0.008) - this node is a cross-community bridge._
- **Why does `useAuth()` connect `AuthContext.tsx` to `dependencies`, `NodeConfigDrawer.tsx`, `scripts`, `useFirestoreCRM.ts`, `compilerOptions`, `formController.ts`, `dependencies`, `nodemailer`, `tailwind.config.js`, `WorkflowCanvas.tsx`?**
  _High betweenness centrality (0.008) - this node is a cross-community bridge._
- **What connects `name`, `private`, `version` to the rest of the system?**
  _671 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `AuthContext.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.04784899034240562 - nodes in this community are weakly interconnected._
- **Should `crm.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07607843137254902 - nodes in this community are weakly interconnected._
- **Should `index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09024390243902439 - nodes in this community are weakly interconnected._