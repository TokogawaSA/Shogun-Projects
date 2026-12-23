# Graph Report - Shogun Projects  (2026-12-22)

## Corpus Check
- 323 files · ~339,672 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 2327 nodes · 6222 edges · 103 communities (94 shown, 9 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 80 edges (avg confidence: 0.53)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `b7e97d38`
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
- index.ts
- GanttChart.tsx
- inspect-db.ts
- test-crm-conversion.js
- accountingRoutes.ts
- ecosystem.config.cjs
- package.json
- test-crm-conversion.js
- package.json
- graphify.md
- graphify.md
- SettingsContext.tsx
- server.js
- test-phase3.ts
- server.js
- socket.ts
- package-cpanel.js
- apply-rls-payments.ts
- LineItemEditor.tsx
- piiRedactor.ts
- XeroAdapter
- aecProjectController.ts
- RiskDeliverablesView.tsx
- test-workflow-dag-engine.js
- ContextualBookingsPanel.tsx
- cron-trigger.sh
- migrate.js
- emailSyncWorker.ts
- WorkflowBuilderModal.tsx
- emailExchangeRoutes.ts
- bookingRoutes.ts
- formRoutingService.ts
- customizationService.ts
- ConvertDealModal.tsx
- ShopifyAdapter
- CustomizationViews.tsx
- BoundedTtlMap
- customizationService.ts
- mcpRoutes.ts
- NeedsReplyInboxDrawer.tsx
- .get
- EntityListView.tsx
- crmRoutes.tsx
- adapters.ts
- SocialPlatformsConfig.tsx
- Header.tsx
- Shogun Projects: South African Market Localization & Sovereignty Addendum (`SA_LOCALIZATION_SPEC.md`)
- @types/react
- socket.io-client
- WorkflowCanvas.tsx
- @tanstack/react-query-persist-client

## God Nodes (most connected - your core abstractions)
1. `withTenantTx()` - 153 edges
2. `useSettings()` - 77 edges
3. `useAuth()` - 58 edges
4. `apiClient` - 46 edges
5. `withPopiaRlsTx()` - 43 edges
6. `SupportedModule` - 38 edges
7. `dispatchModuleWorkflowEvent()` - 37 edges
8. `useCurrency()` - 30 edges
9. `getTenantId()` - 27 edges
10. `getSharedWorkerBaseRedis()` - 23 edges

## Surprising Connections (you probably didn't know these)
- `PortalInvoicesView()` --references--> `dompurify`  [EXTRACTED]
  src/modules/portal/PortalInvoicesView.tsx → package.json
- `EmailTemplateEditor()` --references--> `dompurify`  [EXTRACTED]
  src/modules/settings/communication/EmailTemplateEditor.tsx → package.json
- `createApp()` --indirect_call--> `updateTask()`  [INFERRED]
  server/src/app.ts → server/src/controllers/projectController.ts
- `createApp()` --indirect_call--> `triggerInboundAutomationWebhook()`  [INFERRED]
  server/src/app.ts → server/src/controllers/settingsController.ts
- `createApp()` --indirect_call--> `authenticatePortalSession()`  [INFERRED]
  server/src/app.ts → server/src/middleware/auth.ts

## Import Cycles
- None detected.

## Communities (103 total, 9 thin omitted)

### Community 0 - "AuthContext.tsx"
Cohesion: 0.07
Nodes (36): AuthContext, AuthContextType, AuthProvider(), AuthProviderProps, isExternalUnauthenticatedPath(), TenantInfo, useAuth(), purgeTenantBrowserCaches() (+28 more)

### Community 1 - "crm.ts"
Cohesion: 0.24
Nodes (12): createCorsMiddleware(), createCorsOptionsDelegate(), DEFAULT_DEV_ORIGINS, getAllowedOrigins(), getHeaderValue(), isSameOriginRequest(), normalizeOrigin(), AuthenticatedSocket (+4 more)

### Community 2 - "index.js"
Cohesion: 0.15
Nodes (40): bulkImportItemSchema, bulkImportProducts(), bulkImportRequestSchema, convertQuoteToTaxInvoice(), createPriceBook(), createProduct(), createTaxInvoice(), deleteProduct() (+32 more)

### Community 3 - "index.ts"
Cohesion: 0.13
Nodes (18): buildRedactionRedisKey(), isValidLuhn(), isValidSouthAfricanId(), loadVaultRecord(), localEphemeralVault, persistVaultRecord(), PiiRedactorOptions, PiiTokenCategory (+10 more)

### Community 4 - "devDependencies"
Cohesion: 0.10
Nodes (29): assertContactPopiaConsent(), buildInteractiveApprovalPayload(), BuildInteractiveTemplateInput, computeMetaWebhookSignature(), dispatchWhatsAppApproval(), DispatchWhatsAppApprovalInput, DispatchWhatsAppApprovalResult, getWhatsAppStatusForEntity() (+21 more)

### Community 5 - "scripts"
Cohesion: 0.07
Nodes (73): ModuleCustomFieldsSection(), ModuleCustomFieldsSectionProps, ProjectContext, ProjectContextType, ProjectProvider(), ProjectProviderProps, useProject(), COLOR_OPTIONS (+65 more)

### Community 6 - "useFirestoreCRM.ts"
Cohesion: 0.10
Nodes (28): RawModuleRegistryDefinition, WorkflowBuilderModal(), WorkflowBuilderModalProps, WorkflowCanvasProps, WORKFLOW_NODE_TYPES, SupportedModule, WorkflowCondition, WorkflowRule (+20 more)

### Community 7 - "compilerOptions"
Cohesion: 0.13
Nodes (22): createDefaultPersistOptions(), createIDBPersister(), IdbKeyvalLike, resolveTenantScopedCacheKey(), clearOfflineQueue(), defaultStore, emitQueueEvent(), enqueueOfflineMutation() (+14 more)

### Community 8 - "App.tsx"
Cohesion: 0.06
Nodes (45): validateAndExtractSaFirmographics(), decryptVaultJson(), withFetchTimeout(), AccountingAdapter, AccountingCustomerInput, AccountingInvoiceLineInput, AccountingPaymentInput, AccountingProvider (+37 more)

### Community 9 - "settings.ts"
Cohesion: 0.18
Nodes (15): acquireInFlightLock(), buildIdempotencyLockKey(), buildIdempotencyRedisKey(), createIdempotencyMiddleware(), IdempotencyCachedResponse, idempotencyMiddleware, IdempotencyMiddlewareOptions, IdempotencyRedisStore (+7 more)

### Community 10 - "dependencies"
Cohesion: 0.11
Nodes (32): ConvertLeadModal(), ConvertLeadModalProps, EntityBlocksViewer(), EntityBlocksViewerProps, EntityHeader(), EntityHeaderProps, EntityLookupModal(), EntityLookupModalProps (+24 more)

### Community 11 - "compilerOptions"
Cohesion: 0.28
Nodes (5): SettingsHeader(), SettingsHeaderProps, SETTINGS_CATEGORIES, SettingsCategory, SettingsSidebar()

### Community 12 - "useAuth"
Cohesion: 0.08
Nodes (25): AccountingIntegrationsView, AiGovernanceView, AuditTrailView, AutoNumberingConfigView, CompanyBrandingView, CurrencyFiscalView, DataSharingRulesView, EmailTemplateEditor (+17 more)

### Community 13 - "LayoutEditor.tsx"
Cohesion: 0.06
Nodes (56): FormSubmissionsModalProps, BuilderStep, BuildInspectorTab, CHOICE_FIELD_TYPES, createTemplateForm(), DEFAULT_CALCULATOR_CONFIG, DEFAULT_ENDINGS, DEFAULT_POPIA_CONFIG (+48 more)

### Community 14 - "settingsRoutes.tsx"
Cohesion: 0.09
Nodes (23): prisma, devDependencies, prisma, tsx, @types/bcryptjs, @types/compression, @types/cors, @types/express (+15 more)

### Community 15 - "settingsRoutes.tsx"
Cohesion: 0.06
Nodes (72): createOrUpdateEmailTemplate(), createOrUpdateProfile(), createOrUpdateRole(), createOrUpdateUser(), createWorkflowRule(), decryptEmailSecret(), deleteEmailTemplate(), deleteRole() (+64 more)

### Community 16 - "SettingsLayout.tsx"
Cohesion: 0.10
Nodes (21): autoprefixer, devDependencies, autoprefixer, postcss, tailwindcss, @types/node, @types/react, @types/react-dom (+13 more)

### Community 17 - "serve-dist.js"
Cohesion: 0.22
Nodes (9): scripts, build, build:all, dev, package:cpanel, preview, start:prod, test (+1 more)

### Community 18 - "AutoNumberingConfig.tsx"
Cohesion: 0.11
Nodes (25): ALL_SUPPORTED_MODULES, buildDefaultActiveModules(), buildDefaultAutoNumbering(), buildDefaultCronJobs(), buildDefaultNotifications(), buildDefaultSharingRules(), buildDefaultWebhooks(), ModuleSystemPicklistMeta (+17 more)

### Community 19 - "helmet"
Cohesion: 0.08
Nodes (25): DOM, DOM.Iterable, vite/client, compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib (+17 more)

### Community 20 - "CommunicationViews.tsx"
Cohesion: 0.08
Nodes (25): bcryptjs, bullmq, compression, cors, dotenv, express, express-rate-limit, helmet (+17 more)

### Community 21 - "ProfileMatrixTable.tsx"
Cohesion: 0.17
Nodes (12): scripts, build, dev, migrate, passenger, prisma:generate, prisma:push, prisma:validate (+4 more)

### Community 22 - "express-rate-limit"
Cohesion: 0.12
Nodes (26): ClientPortalLayout(), PortalTab, resolveTabFromPath(), clearPortalToken(), formatZar(), getPortalToken(), PeachPaymentMethod, portalApi (+18 more)

### Community 23 - "nodemailer"
Cohesion: 0.11
Nodes (35): bumpVersionString(), createCrmDocumentRevision(), createDocumentSchema, CRM_DOCUMENT_STATUSES, CRM_DOCUMENT_TYPES, DOCUMENT_INCLUDE, downloadCrmDocument(), hasConfiguredS3() (+27 more)

### Community 24 - "postcss.config.js"
Cohesion: 0.09
Nodes (22): node, compilerOptions, declaration, esModuleInterop, forceConsistentCasingInFileNames, lib, module, moduleResolution (+14 more)

### Community 25 - "vite-env.d.ts"
Cohesion: 0.12
Nodes (33): createDrawingSheet(), createRfi(), createSiteReport(), getDrawingSheets(), getProjectPhases(), getRfiLog(), getSiteReports(), getStudioCapacityHeatmap() (+25 more)

### Community 26 - "tailwind.config.js"
Cohesion: 0.14
Nodes (25): EscalateToTaskModal(), EscalateToTaskModalProps, formatHandle(), formatHandle(), LinkContactModal(), LinkContactModalProps, formatPlatformLabel(), ListeningRulesModal() (+17 more)

### Community 27 - "vite.config.ts"
Cohesion: 0.06
Nodes (63): CacheEntry, getPopiaRetentionQueue(), consentMutationSchema, dsrEraseSchema, dsrExportSchema, INFORMATION_OFFICER_ROLES, popiaRouter, putPoliciesBodySchema (+55 more)

### Community 28 - "zod"
Cohesion: 0.11
Nodes (25): AccountingSyncJobPayload, createCheckoutBodySchema, peachWebhookRouter, portalPaymentRouter, computePeachWebhookSignature(), createCheckoutSession(), CreatePeachCheckoutOptions, generateMerchantTransactionId() (+17 more)

### Community 29 - "useAuth"
Cohesion: 0.10
Nodes (18): backendStaging, backendZip, clientDist, __dirname, __filename, frontendZip, htaccessPath, publicHtaccess (+10 more)

### Community 30 - "WorkflowCanvas.tsx"
Cohesion: 0.10
Nodes (19): baseURL, PeachCheckoutSessionResponse, PortalAccountInfo, PortalApprovalsResponse, PortalContactInfo, PortalDocument, PortalDocumentsResponse, PortalDrawingSheet (+11 more)

### Community 31 - "EntityDetailView.tsx"
Cohesion: 0.16
Nodes (34): convertLead(), createAccount(), createContact(), createDeal(), createLead(), deleteAccount(), deleteContact(), deleteDeal() (+26 more)

### Community 32 - "dependencies"
Cohesion: 0.11
Nodes (33): RFC-1918, applyPoolingAndSslParams(), DatabasePoolConfig, DatabaseSslConfig, dbPoolConfig, getDatabasePoolConfig(), getDatabaseUrl(), APPROVED_SA_S3_REGIONS (+25 more)

### Community 33 - "devDependencies"
Cohesion: 0.23
Nodes (10): buildMcpRateLimitKey(), consumeLocalFallbackBucket(), consumeMcpRateLimitToken(), LocalBucketState, localFallbackBuckets, mcpRateLimiterMiddleware(), RateLimitRedisEvalClient, resetMcpRateLimitBucket() (+2 more)

### Community 34 - "inventoryService.ts"
Cohesion: 0.05
Nodes (117): RFC-4180, SendViaWhatsAppButton(), SendViaWhatsAppButtonProps, WhatsAppStatusLog, BulkImportResult, CatalogCsvImportModal(), CatalogCsvImportModalProps, CatalogListView() (+109 more)

### Community 35 - "useCatalog.ts"
Cohesion: 0.25
Nodes (11): BookingDetailModal(), BookingDetailModalProps, CalendarDisplayMode, CalendarView(), CalendarViewProps, ContextualBookingsPanel(), ContextualBookingsPanelProps, BookingStatus (+3 more)

### Community 36 - "Project"
Cohesion: 0.14
Nodes (13): 1. Executive Summary & Core Mission, 2. Architectural Pillars & Core Subsystems, 3.1. Pluggable 13-Module Architecture, 3.2. Dynamic Schema, Settings Hub & Visual Automation, 3.3. Enterprise Security, Hierarchy & Multi-Tenant Isolation, 3.4. Hybrid Agentic AI & POPIA-Aware MCP Integration, 3.5. Financial Governance, Payments & Accounting Integration, 3.6. External Stakeholder & Client Portal (+5 more)

### Community 37 - "test-phase3-api-socket-mcp.js"
Cohesion: 0.17
Nodes (24): applyProjectTemplate(), createProjectTemplate(), deleteProjectTemplate(), getProjectTemplate(), getProjectTemplates(), instantiateProjectTemplate(), updateProjectTemplate(), applyProjectTemplateToProject() (+16 more)

### Community 38 - "DynamicFieldRenderer.tsx"
Cohesion: 0.14
Nodes (21): socialRouter, EscalateTaskPayload, InboundSocialPayload, LinkContactPayload, OutboundReplyPayload, SocialIntent, SocialInteractionModel, SocialInteractionStatus (+13 more)

### Community 39 - "settingsController.ts"
Cohesion: 0.05
Nodes (57): encryptVaultJson(), computeSyncHash(), EcommerceEntityType, EcommercePlatform, EcommercePlatformAdapter, EcommerceStoreContext, EcommerceSyncDirection, getHeaderIgnoreCase() (+49 more)

### Community 40 - "AuthContext.tsx"
Cohesion: 0.40
Nodes (4): name, private, type, version

### Community 41 - "EntityModuleName"
Cohesion: 0.17
Nodes (25): ContextualDocumentationPanel(), ContextualDocumentationPanelProps, getStatusBadgeClasses(), AccountOption, DealOption, DocumentModal(), DocumentModalProps, suggestNextVersion() (+17 more)

### Community 42 - "LineItemEditor.tsx"
Cohesion: 0.25
Nodes (6): AGENT_META, AgentMetrics, ByokProvider, McpAgentActor, McpExecutionRow, McpUsagePayload

### Community 43 - "scripts"
Cohesion: 0.33
Nodes (5): connectAccountSchema, emailExchangeRouter, replySchema, RFC-5322, visibilitySchema

### Community 44 - "index.ts"
Cohesion: 0.10
Nodes (21): AvailabilitySettings(), AvailabilitySettingsProps, DAYS_OF_WEEK, BookingsTable(), BookingsTableProps, BookingTypeManager(), BookingTypeManagerProps, CreateBookingModal() (+13 more)

### Community 45 - "GanttChart.tsx"
Cohesion: 0.11
Nodes (19): axios, clsx, idb-keyval, lucide-react, dependencies, axios, clsx, idb-keyval (+11 more)

### Community 46 - "inspect-db.ts"
Cohesion: 0.33
Nodes (9): createPortfolio(), createRisk(), getPortfolios(), getResourceProfiles(), getRisks(), recalculateFinancials(), updateRisk(), upsertResourceProfile() (+1 more)

### Community 47 - "test-crm-conversion.js"
Cohesion: 0.11
Nodes (18): ModuleMetadata, sampleCustomFields, AutoNumberingConfigView(), MODULE_ICONS, ModuleManagerView(), ActiveModules, AutoNumberingConfig, AutoNumberingRule (+10 more)

### Community 48 - "accountingRoutes.ts"
Cohesion: 0.53
Nodes (4): Header(), OfflineSyncIndicator(), getQueuedMutations(), subscribeOfflineQueue()

### Community 49 - "ecosystem.config.cjs"
Cohesion: 0.40
Nodes (4): Antigravity 2.0 & Antigravity IDE Development Context: HOSTAFRICA HCode Unified Edition, Architectural Stack Matrix (Unified Single-Service HCode Edition), Multi-Tenancy & Security Directives, Operational Control Model

### Community 50 - "package.json"
Cohesion: 0.40
Nodes (4): name, private, type, version

### Community 51 - "test-crm-conversion.js"
Cohesion: 0.12
Nodes (25): getSharedQueueProducerRedis(), accountingSyncQueue, defaultJobOptions, EcommerceInboundJobPayload, ecommerceInboundQueue, ecommerceReconcileQueue, EmailJobPayload, enqueueAccountingSyncJob() (+17 more)

### Community 52 - "package.json"
Cohesion: 0.12
Nodes (19): Sidebar(), SidebarNavItem, isSupportedModule(), MODULE_LIST, MODULE_REGISTRY, useSettings(), ProductModal(), ProfileMatrixTable() (+11 more)

### Community 53 - "graphify.md"
Cohesion: 0.21
Nodes (17): buildDefaultSystemPicklists(), EffectiveStandardFieldMeta, ModuleRegistryDefinition, StandardModuleFieldMeta, DEFAULT_SYSTEM_CONFIG, normalizeSystemPicklists(), SettingsContext, SettingsContextValue (+9 more)

### Community 54 - "graphify.md"
Cohesion: 0.25
Nodes (8): @prisma/client, @prisma/client, applyRlsMigrations(), __dirname, __filename, safeTarget, serverDir, splitSqlStatements()

### Community 55 - "SettingsContext.tsx"
Cohesion: 0.38
Nodes (5): assertStrongProductionSecret(), CRON_SECRET_PLACEHOLDERS, runRecurringTasksCron(), timingSafeStringEqual(), cronRouter

### Community 56 - "server.js"
Cohesion: 0.40
Nodes (3): __dirname, __filename, server

### Community 59 - "socket.ts"
Cohesion: 0.60
Nodes (5): bindOnlineAutoFlush(), registerOfflineMutationDefaults(), CacheLifecycleBridge(), persistOptions, queryClient

### Community 60 - "package-cpanel.js"
Cohesion: 0.14
Nodes (21): CurrencyContext, CurrencyContextType, CurrencyOption, CurrencyProvider(), CurrencyProviderProps, formatCurrencyAmount(), FormatCurrencyOptions, parseCurrency() (+13 more)

### Community 61 - "apply-rls-payments.ts"
Cohesion: 0.20
Nodes (8): buildRfcMessageId(), EmailExchangeAdapter, GoogleGmailAdapter, ImapSmtpAdapter, MicrosoftGraphAdapter, EmailAccountCredentials, SendThreadedReplyParams, EmailExchangeProvider

### Community 62 - "LineItemEditor.tsx"
Cohesion: 0.06
Nodes (34): AccountEntity, AccountEntityType, AccountRating, BaseCRMEntity, ContactEntity, CrmDocumentRevisionSummary, CrmDocumentStatus, CrmDocumentType (+26 more)

### Community 63 - "piiRedactor.ts"
Cohesion: 0.10
Nodes (25): generateToken(), getMe(), inviteUser(), inviteUserSchema, login(), loginSchema, register(), registerSchema (+17 more)

### Community 64 - "XeroAdapter"
Cohesion: 0.31
Nodes (8): createFolder(), createList(), createSpace(), DEFAULT_CLICK_APPS, DEFAULT_SPACE_STATUSES, getHierarchyTree(), nestTask(), hierarchyRouter

### Community 65 - "aecProjectController.ts"
Cohesion: 0.27
Nodes (14): NormalizedInboundEmail, extractPureEmailAddress(), generateAiDraftReplyForThread(), ingestInboundEmailMessage(), IngestInboundEmailParams, IngestInboundEmailResult, isInternalOnlyEmail(), normalizeEmailSubject() (+6 more)

### Community 68 - "test-workflow-dag-engine.js"
Cohesion: 0.18
Nodes (19): DealStageUpdatedPayload, emailQueue, getWorkflowQueue(), TaskStatusChangedPayload, createWorkflowWorker(), evaluateCustomWorkflows(), processDealStageUpdated(), processTaskStatusChanged() (+11 more)

### Community 69 - "ContextualBookingsPanel.tsx"
Cohesion: 0.21
Nodes (11): DynamicFieldRendererProps, MassEditModal(), MassEditModalProps, EntityListView(), MODULE_SCHEMAS, SEGMENT_COLUMN_FIELD, CsvFieldDescriptor, downloadSafeCrmCsv() (+3 more)

### Community 74 - "emailSyncWorker.ts"
Cohesion: 0.46
Nodes (7): createEmailExchangeAdapter(), decryptEmailCredentials(), encryptEmailCredentials(), createEmailSyncWorker(), EmailSyncJobPayload, processMailboxSync(), renewMicrosoftGraphSubscriptions()

### Community 81 - "emailExchangeRoutes.ts"
Cohesion: 0.36
Nodes (7): discoverEmailProvider(), EmailProviderDiscoveryResult, extractEmailDomain(), GOOGLE_CONSUMER_DOMAINS, MICROSOFT_CONSUMER_DOMAINS, MxRecordLike, MxResolverFn

### Community 82 - "bookingRoutes.ts"
Cohesion: 0.13
Nodes (23): createBooking(), createBookingType(), createPublicBooking(), deleteBooking(), deleteBookingType(), getAvailability(), getBookingById(), getPublicBookingTypeMeta() (+15 more)

### Community 83 - "formRoutingService.ts"
Cohesion: 0.21
Nodes (14): appendTenantFormSubmission(), loadTenantFormSubmissions(), SupportedModuleKey, getFormSubmissionsFromStore(), routeFormSubmission(), RouteSubmissionOptions, RoutingExecutionResult, saveFormSubmissionToStore() (+6 more)

### Community 84 - "customizationService.ts"
Cohesion: 0.15
Nodes (12): DEFAULT_ALL_ACTIVE_MODULES, DEFAULT_ALL_AUTO_NUMBERING, DEFAULT_COMPANY_DETAILS, DEFAULT_CRON_JOBS, DEFAULT_NOTIFICATIONS, DEFAULT_SHARING_RULES, DEFAULT_SYSTEM_PICKLISTS, DEFAULT_WEBHOOKS (+4 more)

### Community 86 - "ConvertDealModal.tsx"
Cohesion: 0.17
Nodes (11): tests/**/*, ./tsconfig.json, compilerOptions, noEmit, rootDir, exclude, extends, include (+3 more)

### Community 87 - "ShopifyAdapter"
Cohesion: 0.43
Nodes (6): deleteChallenge(), getActiveRedis(), loadChallengeByEmail(), resolveEmailKeyByTokenHash(), saveChallenge(), withShortTimeout()

### Community 88 - "CustomizationViews.tsx"
Cohesion: 0.25
Nodes (9): ActivePicklistTarget, OPTION_PRESETS, PicklistEditorModal(), PicklistEditorModalProps, PicklistEditorResult, PicklistMetadata, slugifyFieldKey(), PicklistManagerView() (+1 more)

### Community 89 - "BoundedTtlMap"
Cohesion: 0.29
Nodes (3): BoundedTtlMap, clearLocalIdempotencyStore(), clearPeachLocalTokenCache()

### Community 90 - "customizationService.ts"
Cohesion: 0.31
Nodes (15): createForm(), deleteForm(), getFormById(), getForms(), getFormSubmissions(), getPublicForm(), getTenantId(), simulateFormRoute() (+7 more)

### Community 91 - "mcpRoutes.ts"
Cohesion: 0.09
Nodes (64): cascadeProjectSchedule(), createChangeRequest(), createDocument(), generateInvoice(), getAnalyticsMetrics(), getClientPortalData(), getCriticalPath(), getDashboardSummary() (+56 more)

### Community 92 - "NeedsReplyInboxDrawer.tsx"
Cohesion: 0.36
Nodes (7): EmailTimelinePanel(), EmailTimelinePanelProps, NeedsReplyInboxDrawer(), EmailMessageRecord, EmailThreadRecord, formatWaitDuration(), MxDiscoveryResult

### Community 94 - ".get"
Cohesion: 0.09
Nodes (31): app, createApp(), CreateAppOptions, DEFAULT_CLIENT_DIST_PATH, __dirname, __filename, NO_CACHE_FILES, disconnectDatabase() (+23 more)

### Community 96 - "EntityListView.tsx"
Cohesion: 0.17
Nodes (22): getSharedWorkerBaseRedis(), getBbbeeExpiryQueue(), QUEUE_NAMES, ScheduledJobPayload, createAccountingSyncWorker(), BbbeeExpirySweepReport, createBbbeeExpiryWorker(), runBbbeeExpiryAlertSweep() (+14 more)

### Community 97 - "crmRoutes.tsx"
Cohesion: 0.33
Nodes (5): DocumentationListView, EntityDetailView, EntityEditView, EntityListView, renderCrmRoutes()

### Community 98 - "adapters.ts"
Cohesion: 0.33
Nodes (6): OutboundEmailRequest, OutboundEmailResult, SyncBatchResult, GoogleOAuthCredentials, ImapSmtpCredentials, MicrosoftOAuthCredentials

### Community 99 - "SocialPlatformsConfig.tsx"
Cohesion: 0.43
Nodes (7): DEFAULT_PLATFORM_IDS, DEFAULT_SOCIAL_PLATFORMS, DefaultPlatformSpec, formatPlatformLabel(), PlatformBadgeIcon(), SocialPlatformsConfig(), SocialPlatformConfig

### Community 100 - "Header.tsx"
Cohesion: 0.09
Nodes (24): ClientPortalLayout, DashboardPage, LoginPage, McpServersPage, ProjectsPage, ProjectWorkspace, PublicBookingPage, PublicWebFormPage (+16 more)

### Community 101 - "Shogun Projects: South African Market Localization & Sovereignty Addendum (`SA_LOCALIZATION_SPEC.md`)"
Cohesion: 0.14
Nodes (13): 1. Architectural Overview & Localization Topology, 2. Data Residency, Encryption & POPIA Infrastructure Controls, 3.1. Governance API & Role Guard, 3.2. Zero-Trust MCP PII Redaction Vault, 3. POPIA Governance, Data Subject Rights (DSR) & AI PII Redaction, 4.1. SARS VAT & Entity Validation, 4.2. B-BBEE Certificate Expiry Monitoring, 4. SARS Tax Invoicing, Multi-Currency ZAR Margin Protection & B-BBEE Compliance (+5 more)

### Community 105 - "WorkflowCanvas.tsx"
Cohesion: 0.13
Nodes (11): ActionNode, ConditionNode, DelayNode, TriggerNode, CallWebhookNode, CreateRecordNode, CreateTaskNode, SendEmailNode (+3 more)

## Knowledge Gaps
- **653 isolated node(s):** `name`, `private`, `version`, `type`, `dev` (+648 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `BoundedTtlMap` connect `BoundedTtlMap` to `devDependencies`, `settingsController.ts`, `settings.ts`, `customizationService.ts`, `ShopifyAdapter`, `vite.config.ts`, `zod`, `piiRedactor.ts`?**
  _High betweenness centrality (0.322) - this node is a cross-community bridge._
- **Why does `useSettings()` connect `package.json` to `inventoryService.ts`, `SocialPlatformsConfig.tsx`, `Header.tsx`, `scripts`, `useFirestoreCRM.ts`, `ContextualBookingsPanel.tsx`, `EntityModuleName`, `dependencies`, `index.ts`, `LayoutEditor.tsx`, `test-crm-conversion.js`, `AutoNumberingConfig.tsx`, `graphify.md`, `CustomizationViews.tsx`, `tailwind.config.js`, `package-cpanel.js`?**
  _High betweenness centrality (0.298) - this node is a cross-community bridge._
- **Why does `LayoutEditor()` connect `package.json` to `BoundedTtlMap`, `package-cpanel.js`, `graphify.md`?**
  _High betweenness centrality (0.246) - this node is a cross-community bridge._
- **What connects `name`, `private`, `version` to the rest of the system?**
  _653 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `AuthContext.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.070578231292517 - nodes in this community are weakly interconnected._
- **Should `index.js` be split into smaller, more focused modules?**
  _Cohesion score 0.14634146341463414 - nodes in this community are weakly interconnected._
- **Should `index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.13333333333333333 - nodes in this community are weakly interconnected._