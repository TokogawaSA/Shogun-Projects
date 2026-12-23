# Graph Report - Shogun Projects  (2026-12-21)

## Corpus Check
- 311 files · ~325,770 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 2247 nodes · 5871 edges · 102 communities (93 shown, 9 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 75 edges (avg confidence: 0.51)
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
- ShopifyAdapter.ts
- test-workflow-dag-engine.js
- ContextualBookingsPanel.tsx
- cron-trigger.sh
- migrate.js
- formService.ts
- WorkflowBuilderModal.tsx
- mcpRateLimiter.ts
- bookingRoutes.ts
- EntityListView.tsx
- main.tsx
- SocialPlatformsConfig.tsx
- ConvertDealModal.tsx
- ShopifyAdapter
- NeedsReplyInboxDrawer.tsx
- EcommercePlatformAdapter
- customizationService.ts
- mcpRoutes.ts
- formRoutingService.ts
- .get
- EntityListView.tsx
- socket.io-client
- Header.tsx
- Shogun Projects: South African Market Localization & Sovereignty Addendum (`SA_LOCALIZATION_SPEC.md`)
- WorkflowCanvas.tsx
- react-dom
- react-router-dom

## God Nodes (most connected - your core abstractions)
1. `withTenantTx()` - 83 edges
2. `useSettings()` - 75 edges
3. `useAuth()` - 58 edges
4. `apiClient` - 44 edges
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
- `RootRouter()` --calls--> `useAuth()`  [EXTRACTED]
  src/App.tsx → src/context/AuthContext.tsx
- `SidebarNavItem` --references--> `SupportedModule`  [EXTRACTED]
  src/components/Sidebar.tsx → src/types/settings.ts
- `SchedulerPage()` --calls--> `useAuth()`  [EXTRACTED]
  src/modules/scheduler/pages/SchedulerPage.tsx → src/context/AuthContext.tsx

## Import Cycles
- None detected.

## Communities (102 total, 9 thin omitted)

### Community 0 - "AuthContext.tsx"
Cohesion: 0.06
Nodes (36): AuthContext, AuthContextType, AuthProvider(), AuthProviderProps, isExternalUnauthenticatedPath(), TenantInfo, purgeTenantBrowserCaches(), UseEntityRecordResult (+28 more)

### Community 1 - "crm.ts"
Cohesion: 0.11
Nodes (20): ModuleMetadata, RoleHierarchyTree(), AutoNumberingConfigView(), MODULE_ICONS, ModuleManagerView(), ActiveModules, AutoNumberingConfig, AutoNumberingRule (+12 more)

### Community 2 - "index.js"
Cohesion: 0.13
Nodes (40): bulkImportItemSchema, bulkImportProducts(), bulkImportRequestSchema, convertQuoteToTaxInvoice(), createPriceBook(), createProduct(), createTaxInvoice(), deleteProduct() (+32 more)

### Community 3 - "index.ts"
Cohesion: 0.23
Nodes (4): BoundedTtlMap, clearLocalIdempotencyStore(), clearWhatsAppStatusDedupCache(), PicklistManagerView()

### Community 4 - "devDependencies"
Cohesion: 0.09
Nodes (32): assertContactPopiaConsent(), buildInteractiveApprovalPayload(), BuildInteractiveTemplateInput, computeMetaWebhookSignature(), dispatchWhatsAppApproval(), DispatchWhatsAppApprovalInput, DispatchWhatsAppApprovalResult, getWhatsAppStatusForEntity() (+24 more)

### Community 5 - "scripts"
Cohesion: 0.11
Nodes (43): COLOR_OPTIONS, ColumnConfigModal(), ColumnConfigModalProps, CreateTaskModal(), CreateTaskModalProps, COLUMN_COLORS, PRIORITY_META, ProjectBoard() (+35 more)

### Community 6 - "useFirestoreCRM.ts"
Cohesion: 0.09
Nodes (33): ModuleCustomFieldsSectionProps, RawModuleRegistryDefinition, WorkflowBuilderModal(), WorkflowBuilderModalProps, WorkflowBuilderModal, WorkflowListView(), PicklistEditorModalProps, PicklistTarget (+25 more)

### Community 7 - "compilerOptions"
Cohesion: 0.12
Nodes (21): createDefaultPersistOptions(), createIDBPersister(), IdbKeyvalLike, resolveTenantScopedCacheKey(), clearOfflineQueue(), defaultStore, emitQueueEvent(), enqueueOfflineMutation() (+13 more)

### Community 8 - "App.tsx"
Cohesion: 0.11
Nodes (18): AccountingAdapter, AccountingCustomerInput, AccountingInvoiceLineInput, AccountingPaymentInput, AccountingTaxInvoiceInput, resolveProviderVatTaxTypeId(), SageZaCredentials, VatTaxTypeMapping (+10 more)

### Community 9 - "settings.ts"
Cohesion: 0.20
Nodes (15): acquireInFlightLock(), buildIdempotencyLockKey(), buildIdempotencyRedisKey(), createIdempotencyMiddleware(), IdempotencyCachedResponse, idempotencyMiddleware, IdempotencyMiddlewareOptions, IdempotencyRedisStore (+7 more)

### Community 10 - "dependencies"
Cohesion: 0.11
Nodes (35): useCurrency(), ConvertLeadModal(), ConvertLeadModalProps, EntityHeader(), EntityHeaderProps, EntityLookupModal(), EntityLookupModalProps, ActivityItem (+27 more)

### Community 11 - "compilerOptions"
Cohesion: 0.29
Nodes (16): createForm(), deleteForm(), getFormById(), getForms(), getFormSubmissions(), getPublicForm(), getTenantId(), simulateFormRoute() (+8 more)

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
Cohesion: 0.11
Nodes (45): runRecurringTasksCron(), createOrUpdateEmailTemplate(), createOrUpdateProfile(), createOrUpdateRole(), createOrUpdateUser(), createWorkflowRule(), decryptEmailSecret(), deleteEmailTemplate() (+37 more)

### Community 16 - "SettingsLayout.tsx"
Cohesion: 0.11
Nodes (19): autoprefixer, devDependencies, autoprefixer, postcss, tailwindcss, @types/node, @types/react, @types/react-dom (+11 more)

### Community 17 - "serve-dist.js"
Cohesion: 0.25
Nodes (8): scripts, build, build:all, dev, package:cpanel, preview, test, typecheck

### Community 18 - "AutoNumberingConfig.tsx"
Cohesion: 0.13
Nodes (21): ALL_SUPPORTED_MODULES, buildDefaultCronJobs(), buildDefaultSharingRules(), buildDefaultWebhooks(), EffectiveStandardFieldMeta, ModuleSystemPicklistMeta, PRIMARY_DISPLAY_FIELDS, RAW_MODULE_REGISTRY (+13 more)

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
Cohesion: 0.14
Nodes (23): ClientPortalLayout(), PortalTab, resolveTabFromPath(), clearPortalToken(), formatZar(), getPortalToken(), PeachPaymentMethod, portalApi (+15 more)

### Community 23 - "nodemailer"
Cohesion: 0.11
Nodes (34): RFC-1918, APPROVED_SA_S3_REGIONS, bootResidencyAudit, DataResidencyRegion, EnvConfig, envSchema, evaluateDataResidency(), extractHostname() (+26 more)

### Community 24 - "postcss.config.js"
Cohesion: 0.09
Nodes (22): node, compilerOptions, declaration, esModuleInterop, forceConsistentCasingInFileNames, lib, module, moduleResolution (+14 more)

### Community 25 - "vite-env.d.ts"
Cohesion: 0.14
Nodes (30): createDrawingSheet(), createRfi(), createSiteReport(), getDrawingSheets(), getProjectPhases(), getRfiLog(), getSiteReports(), getStudioCapacityHeatmap() (+22 more)

### Community 26 - "tailwind.config.js"
Cohesion: 0.14
Nodes (25): EscalateToTaskModal(), EscalateToTaskModalProps, formatHandle(), formatHandle(), LinkContactModal(), LinkContactModalProps, formatPlatformLabel(), ListeningRulesModal() (+17 more)

### Community 27 - "vite.config.ts"
Cohesion: 0.18
Nodes (22): extractClientIp(), approvalDecisionSchema, getPortalScope(), handleChangeRequestDecision(), handleQuoteDecision(), portalRouter, PortalScope, AuditChainVerificationResult (+14 more)

### Community 28 - "zod"
Cohesion: 0.10
Nodes (26): AccountingSyncJobPayload, createCheckoutBodySchema, peachWebhookRouter, portalPaymentRouter, clearPeachLocalTokenCache(), computePeachWebhookSignature(), createCheckoutSession(), CreatePeachCheckoutOptions (+18 more)

### Community 29 - "useAuth"
Cohesion: 0.10
Nodes (18): backendStaging, backendZip, clientDist, __dirname, __filename, frontendZip, htaccessPath, publicHtaccess (+10 more)

### Community 30 - "WorkflowCanvas.tsx"
Cohesion: 0.06
Nodes (95): SendViaWhatsAppButton(), SendViaWhatsAppButtonProps, WhatsAppStatusLog, useAuth(), ContextualBillingPanel(), ContextualBillingPanelProps, DocumentPartiesAndDatesSection(), DocumentPartiesAndDatesSectionProps (+87 more)

### Community 31 - "EntityDetailView.tsx"
Cohesion: 0.17
Nodes (28): convertLead(), createAccount(), createContact(), createDeal(), createLead(), deleteAccount(), deleteContact(), deleteDeal() (+20 more)

### Community 32 - "dependencies"
Cohesion: 0.13
Nodes (24): app, applyPoolingAndSslParams(), DatabasePoolConfig, DatabaseSslConfig, dbPoolConfig, disconnectDatabase(), getDatabasePoolConfig(), getDatabaseUrl() (+16 more)

### Community 33 - "devDependencies"
Cohesion: 0.14
Nodes (24): ByokProvider, calculateCreditsForTokens(), computeCurrentBillingWindow(), decryptByokApiKey(), encryptByokApiKey(), estimateTokenCount(), Express, getOrInitTenantAiQuota() (+16 more)

### Community 34 - "inventoryService.ts"
Cohesion: 0.12
Nodes (31): RFC-4180, BulkImportResult, CatalogCsvImportModal(), CatalogCsvImportModalProps, CatalogListView(), CatalogStats, UseCatalogReturn, ProductModalProps (+23 more)

### Community 35 - "useCatalog.ts"
Cohesion: 0.14
Nodes (16): AvailabilitySettings(), AvailabilitySettingsProps, DAYS_OF_WEEK, BookingDetailModalProps, BookingsTable(), BookingsTableProps, BookingTypeManager(), BookingTypeManagerProps (+8 more)

### Community 36 - "Project"
Cohesion: 0.14
Nodes (13): 1. Executive Summary & Core Mission, 2. Architectural Pillars & Core Subsystems, 3.1. Pluggable 13-Module Architecture, 3.2. Dynamic Schema, Settings Hub & Visual Automation, 3.3. Enterprise Security, Hierarchy & Multi-Tenant Isolation, 3.4. Hybrid Agentic AI & POPIA-Aware MCP Integration, 3.5. Financial Governance, Payments & Accounting Integration, 3.6. External Stakeholder & Client Portal (+5 more)

### Community 37 - "test-phase3-api-socket-mcp.js"
Cohesion: 0.17
Nodes (24): applyProjectTemplate(), createProjectTemplate(), deleteProjectTemplate(), getProjectTemplate(), getProjectTemplates(), instantiateProjectTemplate(), updateProjectTemplate(), applyProjectTemplateToProject() (+16 more)

### Community 38 - "DynamicFieldRenderer.tsx"
Cohesion: 0.14
Nodes (22): socialRouter, EscalateTaskPayload, InboundSocialPayload, LinkContactPayload, OutboundReplyPayload, SocialIntent, SocialInteractionModel, SocialInteractionStatus (+14 more)

### Community 39 - "settingsController.ts"
Cohesion: 0.10
Nodes (19): baseURL, PeachCheckoutSessionResponse, PortalAccountInfo, PortalApprovalsResponse, PortalContactInfo, PortalDocument, PortalDocumentsResponse, PortalDrawingSheet (+11 more)

### Community 40 - "AuthContext.tsx"
Cohesion: 0.40
Nodes (4): name, private, type, version

### Community 41 - "EntityModuleName"
Cohesion: 0.16
Nodes (20): buildDefaultActiveModules(), buildDefaultAutoNumbering(), buildDefaultNotifications(), buildDefaultSystemPicklists(), ModuleRegistryDefinition, DEFAULT_SYSTEM_CONFIG, mergeStandardFields(), normalizeSystemPicklists() (+12 more)

### Community 42 - "LineItemEditor.tsx"
Cohesion: 0.19
Nodes (16): isSupportedModule(), MODULE_LIST, MODULE_REGISTRY, ActivePicklistTarget, LayoutEditor(), OPTION_PRESETS, PicklistEditorModal(), PicklistEditorResult (+8 more)

### Community 43 - "scripts"
Cohesion: 0.15
Nodes (19): generateToken(), getMe(), inviteUser(), inviteUserSchema, login(), loginSchema, register(), registerSchema (+11 more)

### Community 44 - "index.ts"
Cohesion: 0.24
Nodes (23): CpmNodeResponse, ProjectGanttTimeline(), ProjectGanttTimelineProps, ProjectTimesheetGrid(), ProjectTimesheetGridProps, WEEKDAY_OPTIONS, WorkingCalendarView(), addSaWorkingDays() (+15 more)

### Community 45 - "GanttChart.tsx"
Cohesion: 0.11
Nodes (19): axios, clsx, idb-keyval, lucide-react, dependencies, axios, clsx, idb-keyval (+11 more)

### Community 46 - "inspect-db.ts"
Cohesion: 0.33
Nodes (9): createPortfolio(), createRisk(), getPortfolios(), getResourceProfiles(), getRisks(), recalculateFinancials(), updateRisk(), upsertResourceProfile() (+1 more)

### Community 47 - "test-crm-conversion.js"
Cohesion: 0.05
Nodes (59): getRedisClient(), encryptVaultJson(), computeSyncHash(), EcommerceEntityType, EcommercePlatform, EcommercePlatformAdapter, EcommerceStoreContext, EcommerceSyncDirection (+51 more)

### Community 48 - "accountingRoutes.ts"
Cohesion: 0.08
Nodes (25): allowedOriginSet, authLimiter, defaultDevOrigins, envOrigins, inboundWebhookLimiter, webhookJsonParser, calendarRouter, catalogRouter (+17 more)

### Community 49 - "ecosystem.config.cjs"
Cohesion: 0.40
Nodes (4): Antigravity 2.0 & Antigravity IDE Development Context: cPanel Full-Stack Edition, Architectural Stack Matrix (Consolidated PostgreSQL Edition), Multi-Tenancy & Security Directives, Operational Control Model

### Community 50 - "package.json"
Cohesion: 0.40
Nodes (4): name, private, type, version

### Community 51 - "test-crm-conversion.js"
Cohesion: 0.14
Nodes (14): AppendPopiaAuditParams, buildSubjectExportCsv(), DEFAULT_POPIA_RETENTION_POLICIES, escapeCsvCell(), PopiaActorAgent, PopiaAuditAction, PopiaConsentPurpose, popiaDsrService (+6 more)

### Community 52 - "package.json"
Cohesion: 0.16
Nodes (14): dompurify, dompurify, ModuleCustomFieldsSection(), Sidebar(), SidebarNavItem, useProject(), useSettings(), ProductModal() (+6 more)

### Community 53 - "graphify.md"
Cohesion: 0.15
Nodes (7): CalendarViewProps, CreateBookingModalProps, BookingService, Booking, BookingFilters, BookingType, TimeSlot

### Community 54 - "graphify.md"
Cohesion: 0.25
Nodes (8): @prisma/client, @prisma/client, applyRlsMigrations(), __dirname, __filename, safeTarget, serverDir, splitSqlStatements()

### Community 55 - "SettingsContext.tsx"
Cohesion: 0.23
Nodes (13): AccountingProvider, maskAccountingCredentials(), createAccountingAdapter(), AccountingDomainEventName, accountingRouter, retrySyncSchema, upsertConnectionSchema, AccountingSyncExecutionRecord (+5 more)

### Community 56 - "server.js"
Cohesion: 0.40
Nodes (3): __dirname, __filename, server

### Community 59 - "socket.ts"
Cohesion: 0.20
Nodes (9): CacheEntry, POPIA_TENANT_NAMESPACE_BYTES, PopiaRlsTxOptions, resolveCachedCanonicalTenantId(), RFC-4122, uuidToCanonicalTenantId, TenantTransactionCallback, RFC-4122 (+1 more)

### Community 60 - "package-cpanel.js"
Cohesion: 0.17
Nodes (14): CurrencyContext, CurrencyContextType, CurrencyOption, CurrencyProvider(), CurrencyProviderProps, formatCurrencyAmount(), FormatCurrencyOptions, parseCurrency() (+6 more)

### Community 61 - "apply-rls-payments.ts"
Cohesion: 0.07
Nodes (51): buildRfcMessageId(), createEmailExchangeAdapter(), EmailExchangeAdapter, GoogleGmailAdapter, ImapSmtpAdapter, MicrosoftGraphAdapter, NormalizedInboundEmail, OutboundEmailRequest (+43 more)

### Community 62 - "LineItemEditor.tsx"
Cohesion: 0.07
Nodes (31): AccountEntity, AccountEntityType, AccountRating, BaseCRMEntity, ContactEntity, CRMEntity, CRMFieldType, DealEntity (+23 more)

### Community 63 - "piiRedactor.ts"
Cohesion: 0.13
Nodes (18): buildRedactionRedisKey(), isValidLuhn(), isValidSouthAfricanId(), loadVaultRecord(), localEphemeralVault, persistVaultRecord(), PiiRedactorOptions, PiiTokenCategory (+10 more)

### Community 64 - "XeroAdapter"
Cohesion: 0.31
Nodes (8): createFolder(), createList(), createSpace(), DEFAULT_CLICK_APPS, DEFAULT_SPACE_STATUSES, getHierarchyTree(), nestTask(), hierarchyRouter

### Community 65 - "aecProjectController.ts"
Cohesion: 0.22
Nodes (7): AccountContextSummary, ExternalLlmInvokeFn, GeneratedTasksResult, generateTasksFromMeetingNotes(), setExternalLlmProvider(), summarizeAccountContext(), piiRedactor

### Community 67 - "ShopifyAdapter.ts"
Cohesion: 0.52
Nodes (6): bindOnlineAutoFlush(), flushOfflineQueue(), registerOfflineMutationDefaults(), CacheLifecycleBridge(), persistOptions, queryClient

### Community 68 - "test-workflow-dag-engine.js"
Cohesion: 0.24
Nodes (13): enqueueWorkflowEvent(), getWorkflowQueue(), UpdateTaskInput, updateTaskWithEvents(), ConditionData, evaluateCondition(), getNestedProperty(), resolveMergeTags() (+5 more)

### Community 69 - "ContextualBookingsPanel.tsx"
Cohesion: 0.25
Nodes (10): formatFileSize(), PortalDocumentsView(), PortalDocumentsViewProps, BookingDetailModal(), CalendarDisplayMode, ContextualBookingsPanel(), ContextualBookingsPanelProps, ALLOWED_PEACH_REDIRECT_HOST_SUFFIXES (+2 more)

### Community 74 - "formService.ts"
Cohesion: 0.17
Nodes (14): DynamicFieldRenderer(), DynamicFieldRendererProps, formatDate(), getBadgeClasses(), toInputDate(), EntityBlocksViewer(), EntityBlocksViewerProps, InlineEditWrapper() (+6 more)

### Community 81 - "mcpRateLimiter.ts"
Cohesion: 0.23
Nodes (10): buildMcpRateLimitKey(), consumeLocalFallbackBucket(), consumeMcpRateLimitToken(), LocalBucketState, localFallbackBuckets, mcpRateLimiterMiddleware(), RateLimitRedisEvalClient, resetMcpRateLimitBucket() (+2 more)

### Community 82 - "bookingRoutes.ts"
Cohesion: 0.13
Nodes (23): createBooking(), createBookingType(), createPublicBooking(), deleteBooking(), deleteBookingType(), getAvailability(), getBookingById(), getPublicBookingTypeMeta() (+15 more)

### Community 83 - "EntityListView.tsx"
Cohesion: 0.53
Nodes (4): Header(), OfflineSyncIndicator(), getQueuedMutations(), subscribeOfflineQueue()

### Community 84 - "main.tsx"
Cohesion: 0.22
Nodes (13): validateAndExtractSaFirmographics(), calculateZarMarginProtection(), DEFAULT_EXCHANGE_RATES_TO_ZAR, formatZarCurrency(), SA_STANDARD_VAT_RATE, saTaxService, SaVatCalculationResult, SupportedQuoteCurrency (+5 more)

### Community 85 - "SocialPlatformsConfig.tsx"
Cohesion: 0.40
Nodes (4): ProjectContext, ProjectContextType, ProjectProvider(), ProjectProviderProps

### Community 86 - "ConvertDealModal.tsx"
Cohesion: 0.17
Nodes (11): tests/**/*, ./tsconfig.json, compilerOptions, noEmit, rootDir, exclude, extends, include (+3 more)

### Community 87 - "ShopifyAdapter"
Cohesion: 0.67
Nodes (3): CsvFieldDescriptor, downloadSafeCrmCsv(), escapeCsvCell()

### Community 88 - "NeedsReplyInboxDrawer.tsx"
Cohesion: 0.36
Nodes (7): EmailTimelinePanel(), EmailTimelinePanelProps, NeedsReplyInboxDrawer(), EmailMessageRecord, EmailThreadRecord, formatWaitDuration(), MxDiscoveryResult

### Community 90 - "customizationService.ts"
Cohesion: 0.13
Nodes (14): DEFAULT_ALL_ACTIVE_MODULES, DEFAULT_ALL_AUTO_NUMBERING, DEFAULT_COMPANY_DETAILS, DEFAULT_CRON_JOBS, DEFAULT_NOTIFICATIONS, DEFAULT_SHARING_RULES, DEFAULT_SYSTEM_PICKLISTS, DEFAULT_WEBHOOKS (+6 more)

### Community 91 - "mcpRoutes.ts"
Cohesion: 0.09
Nodes (64): cascadeProjectSchedule(), createChangeRequest(), createDocument(), generateInvoice(), getAnalyticsMetrics(), getClientPortalData(), getCriticalPath(), getDashboardSummary() (+56 more)

### Community 92 - "formRoutingService.ts"
Cohesion: 0.27
Nodes (11): appendTenantFormSubmission(), routeFormSubmission(), RouteSubmissionOptions, RoutingExecutionResult, saveFormSubmissionToStore(), evaluateConditionPredicate(), findMatchingRoutingRule(), FormConditionPredicate (+3 more)

### Community 94 - ".get"
Cohesion: 0.18
Nodes (12): deleteChallenge(), getActiveRedis(), loadChallengeByEmail(), localChallengeByEmail, localChallengeByTokenHash, PortalAuthChallenge, portalAuthRouter, requestLinkSchema (+4 more)

### Community 96 - "EntityListView.tsx"
Cohesion: 0.06
Nodes (58): getSharedQueueProducerRedis(), getSharedWorkerBaseRedis(), accountingSyncQueue, DealStageUpdatedPayload, defaultJobOptions, EcommerceInboundJobPayload, ecommerceInboundQueue, ecommerceReconcileQueue (+50 more)

### Community 99 - "socket.io-client"
Cohesion: 0.43
Nodes (7): DEFAULT_PLATFORM_IDS, DEFAULT_SOCIAL_PLATFORMS, DefaultPlatformSpec, formatPlatformLabel(), PlatformBadgeIcon(), SocialPlatformsConfig(), SocialPlatformConfig

### Community 100 - "Header.tsx"
Cohesion: 0.07
Nodes (28): ClientPortalLayout, DashboardPage, LoginPage, McpServersPage, ProjectsPage, ProjectWorkspace, PublicBookingPage, PublicWebFormPage (+20 more)

### Community 101 - "Shogun Projects: South African Market Localization & Sovereignty Addendum (`SA_LOCALIZATION_SPEC.md`)"
Cohesion: 0.14
Nodes (13): 1. Architectural Overview & Localization Topology, 2. Data Residency, Encryption & POPIA Infrastructure Controls, 3.1. Governance API & Role Guard, 3.2. Zero-Trust MCP PII Redaction Vault, 3. POPIA Governance, Data Subject Rights (DSR) & AI PII Redaction, 4.1. SARS VAT & Entity Validation, 4.2. B-BBEE Certificate Expiry Monitoring, 4. SARS Tax Invoicing, Multi-Currency ZAR Margin Protection & B-BBEE Compliance (+5 more)

### Community 105 - "WorkflowCanvas.tsx"
Cohesion: 0.13
Nodes (11): ActionNode, ConditionNode, DelayNode, TriggerNode, CallWebhookNode, CreateRecordNode, CreateTaskNode, SendEmailNode (+3 more)

## Knowledge Gaps
- **634 isolated node(s):** `name`, `private`, `version`, `type`, `dev` (+629 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `BoundedTtlMap` connect `index.ts` to `devDependencies`, `settings.ts`, `test-crm-conversion.js`, `customizationService.ts`, `socket.ts`, `zod`, `.get`?**
  _High betweenness centrality (0.323) - this node is a cross-community bridge._
- **Why does `useSettings()` connect `package.json` to `crm.ts`, `inventoryService.ts`, `socket.io-client`, `Header.tsx`, `scripts`, `useFirestoreCRM.ts`, `index.ts`, `EntityModuleName`, `dependencies`, `LineItemEditor.tsx`, `LayoutEditor.tsx`, `AutoNumberingConfig.tsx`, `tailwind.config.js`, `package-cpanel.js`, `WorkflowCanvas.tsx`?**
  _High betweenness centrality (0.283) - this node is a cross-community bridge._
- **Why does `LayoutEditor()` connect `LineItemEditor.tsx` to `dependencies`, `index.ts`, `package.json`?**
  _High betweenness centrality (0.249) - this node is a cross-community bridge._
- **What connects `name`, `private`, `version` to the rest of the system?**
  _634 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `AuthContext.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.057624113475177305 - nodes in this community are weakly interconnected._
- **Should `crm.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10507246376811594 - nodes in this community are weakly interconnected._
- **Should `index.js` be split into smaller, more focused modules?**
  _Cohesion score 0.13356562137049943 - nodes in this community are weakly interconnected._