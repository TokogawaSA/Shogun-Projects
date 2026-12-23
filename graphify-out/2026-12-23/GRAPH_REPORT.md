# Graph Report - Shogun Projects  (2026-12-22)

## Corpus Check
- 324 files · ~340,162 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 2334 nodes · 6226 edges · 112 communities (100 shown, 12 thin omitted)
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
- index.ts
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
- paymentRoutes.ts
- ConvertDealModal.tsx
- ShopifyAdapter
- CustomizationViews.tsx
- BoundedTtlMap
- customizationService.ts
- mcpRoutes.ts
- NeedsReplyInboxDrawer.tsx
- SendViaWhatsAppButton.tsx
- .get
- EntityListView.tsx
- crmRoutes.tsx
- adapters.ts
- SocialPlatformsConfig.tsx
- Header.tsx
- Shogun Projects: South African Market Localization & Sovereignty Addendum (`SA_LOCALIZATION_SPEC.md`)
- ecommerceCrypto.ts
- @types/react
- socket.io-client
- WorkflowCanvas.tsx
- @tanstack/react-query-persist-client
- ioredis
- react-dom
- react-router-dom
- vite
- @prisma/client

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
- `EmailTemplateEditor()` --references--> `dompurify`  [EXTRACTED]
  src/modules/settings/communication/EmailTemplateEditor.tsx → package.json
- `PortalInvoicesView()` --references--> `dompurify`  [EXTRACTED]
  src/modules/portal/PortalInvoicesView.tsx → package.json
- `createApp()` --indirect_call--> `updateTask()`  [INFERRED]
  server/src/app.ts → server/src/controllers/projectController.ts
- `createApp()` --indirect_call--> `triggerInboundAutomationWebhook()`  [INFERRED]
  server/src/app.ts → server/src/controllers/settingsController.ts
- `RootRouter()` --calls--> `useAuth()`  [EXTRACTED]
  src/App.tsx → src/context/AuthContext.tsx

## Import Cycles
- None detected.

## Communities (112 total, 12 thin omitted)

### Community 0 - "AuthContext.tsx"
Cohesion: 0.07
Nodes (36): AuthContext, AuthContextType, AuthProvider(), AuthProviderProps, isExternalUnauthenticatedPath(), TenantInfo, useAuth(), purgeTenantBrowserCaches() (+28 more)

### Community 1 - "crm.ts"
Cohesion: 0.24
Nodes (12): createCorsMiddleware(), createCorsOptionsDelegate(), DEFAULT_DEV_ORIGINS, getAllowedOrigins(), getHeaderValue(), isSameOriginRequest(), normalizeOrigin(), AuthenticatedSocket (+4 more)

### Community 2 - "index.js"
Cohesion: 0.15
Nodes (39): bulkImportItemSchema, bulkImportProducts(), bulkImportRequestSchema, convertQuoteToTaxInvoice(), createPriceBook(), createProduct(), createTaxInvoice(), deleteProduct() (+31 more)

### Community 3 - "index.ts"
Cohesion: 0.13
Nodes (18): buildRedactionRedisKey(), isValidLuhn(), isValidSouthAfricanId(), loadVaultRecord(), localEphemeralVault, persistVaultRecord(), PiiRedactorOptions, PiiTokenCategory (+10 more)

### Community 4 - "devDependencies"
Cohesion: 0.11
Nodes (27): assertContactPopiaConsent(), buildInteractiveApprovalPayload(), BuildInteractiveTemplateInput, computeMetaWebhookSignature(), dispatchWhatsAppApproval(), DispatchWhatsAppApprovalInput, DispatchWhatsAppApprovalResult, getWhatsAppStatusForEntity() (+19 more)

### Community 5 - "scripts"
Cohesion: 0.08
Nodes (67): ModuleCustomFieldsSection(), useProject(), COLOR_OPTIONS, ColumnConfigModal(), ColumnConfigModalProps, CreateTaskModal(), CreateTaskModalProps, COLUMN_COLORS (+59 more)

### Community 6 - "useFirestoreCRM.ts"
Cohesion: 0.10
Nodes (29): RawModuleRegistryDefinition, WorkflowBuilderModal(), WorkflowBuilderModalProps, NodeConfigDrawerProps, WorkflowCanvasProps, WORKFLOW_NODE_TYPES, SupportedModule, WorkflowCondition (+21 more)

### Community 7 - "compilerOptions"
Cohesion: 0.13
Nodes (22): createDefaultPersistOptions(), createIDBPersister(), IdbKeyvalLike, resolveTenantScopedCacheKey(), clearOfflineQueue(), defaultStore, emitQueueEvent(), enqueueOfflineMutation() (+14 more)

### Community 8 - "App.tsx"
Cohesion: 0.13
Nodes (15): decryptVaultJson(), withFetchTimeout(), AccountingAdapter, AccountingCustomerInput, AccountingInvoiceLineInput, AccountingPaymentInput, AccountingTaxInvoiceInput, VatTaxTypeMapping (+7 more)

### Community 9 - "settings.ts"
Cohesion: 0.14
Nodes (19): acquireInFlightLock(), buildIdempotencyLockKey(), buildIdempotencyRedisKey(), clearLocalIdempotencyStore(), createIdempotencyMiddleware(), IdempotencyCachedResponse, idempotencyMiddleware, IdempotencyMiddlewareOptions (+11 more)

### Community 10 - "dependencies"
Cohesion: 0.10
Nodes (37): useCurrency(), ConvertLeadModal(), ConvertLeadModalProps, EntityBlocksViewer(), EntityBlocksViewerProps, EntityHeader(), EntityHeaderProps, EntityLookupModal() (+29 more)

### Community 11 - "compilerOptions"
Cohesion: 0.28
Nodes (5): SettingsHeader(), SettingsHeaderProps, SETTINGS_CATEGORIES, SettingsCategory, SettingsSidebar()

### Community 12 - "useAuth"
Cohesion: 0.08
Nodes (25): AccountingIntegrationsView, AiGovernanceView, AuditTrailView, AutoNumberingConfigView, CompanyBrandingView, CurrencyFiscalView, DataSharingRulesView, EmailTemplateEditor (+17 more)

### Community 13 - "LayoutEditor.tsx"
Cohesion: 0.08
Nodes (43): BuilderStep, BuildInspectorTab, CHOICE_FIELD_TYPES, createTemplateForm(), DEFAULT_CALCULATOR_CONFIG, DEFAULT_ENDINGS, DEFAULT_POPIA_CONFIG, DEFAULT_THEME_CONFIG (+35 more)

### Community 14 - "settingsRoutes.tsx"
Cohesion: 0.09
Nodes (23): prisma, devDependencies, prisma, tsx, @types/bcryptjs, @types/compression, @types/cors, @types/express (+15 more)

### Community 15 - "settingsRoutes.tsx"
Cohesion: 0.05
Nodes (81): createForm(), deleteForm(), getFormById(), getForms(), getFormSubmissions(), getPublicForm(), getTenantId(), simulateFormRoute() (+73 more)

### Community 16 - "SettingsLayout.tsx"
Cohesion: 0.11
Nodes (19): autoprefixer, devDependencies, autoprefixer, postcss, tailwindcss, @types/node, @types/react, @types/react-dom (+11 more)

### Community 17 - "serve-dist.js"
Cohesion: 0.22
Nodes (9): scripts, build, build:all, dev, package:cpanel, preview, start:prod, test (+1 more)

### Community 18 - "AutoNumberingConfig.tsx"
Cohesion: 0.11
Nodes (26): ALL_SUPPORTED_MODULES, buildDefaultActiveModules(), buildDefaultAutoNumbering(), buildDefaultCronJobs(), buildDefaultNotifications(), buildDefaultSharingRules(), buildDefaultWebhooks(), EffectiveStandardFieldMeta (+18 more)

### Community 19 - "helmet"
Cohesion: 0.08
Nodes (25): DOM, DOM.Iterable, vite/client, compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib (+17 more)

### Community 20 - "CommunicationViews.tsx"
Cohesion: 0.09
Nodes (23): bcryptjs, bullmq, compression, cors, express, express-rate-limit, helmet, nodemailer (+15 more)

### Community 21 - "ProfileMatrixTable.tsx"
Cohesion: 0.17
Nodes (12): scripts, build, dev, migrate, passenger, prisma:generate, prisma:push, prisma:validate (+4 more)

### Community 22 - "express-rate-limit"
Cohesion: 0.07
Nodes (47): dompurify, dompurify, ClientPortalLayout(), PortalTab, resolveTabFromPath(), baseURL, clearPortalToken(), formatZar() (+39 more)

### Community 23 - "nodemailer"
Cohesion: 0.16
Nodes (26): bumpVersionString(), createCrmDocument(), createCrmDocumentRevision(), createDocumentSchema, CRM_DOCUMENT_STATUSES, CRM_DOCUMENT_TYPES, deleteCrmDocument(), DOCUMENT_INCLUDE (+18 more)

### Community 24 - "postcss.config.js"
Cohesion: 0.09
Nodes (22): node, compilerOptions, declaration, esModuleInterop, forceConsistentCasingInFileNames, lib, module, moduleResolution (+14 more)

### Community 25 - "vite-env.d.ts"
Cohesion: 0.13
Nodes (32): createDrawingSheet(), createRfi(), createSiteReport(), getDrawingSheets(), getProjectPhases(), getRfiLog(), getSiteReports(), getStudioCapacityHeatmap() (+24 more)

### Community 26 - "tailwind.config.js"
Cohesion: 0.14
Nodes (25): EscalateToTaskModal(), EscalateToTaskModalProps, formatHandle(), formatHandle(), LinkContactModal(), LinkContactModalProps, formatPlatformLabel(), ListeningRulesModal() (+17 more)

### Community 27 - "vite.config.ts"
Cohesion: 0.06
Nodes (62): getPopiaRetentionQueue(), consentMutationSchema, dsrEraseSchema, dsrExportSchema, INFORMATION_OFFICER_ROLES, popiaRouter, putPoliciesBodySchema, requireInformationOfficerOrAdmin() (+54 more)

### Community 28 - "zod"
Cohesion: 0.15
Nodes (18): AccountingSyncJobPayload, computePeachWebhookSignature(), createCheckoutSession(), CreatePeachCheckoutOptions, generateMerchantTransactionId(), getPeachEndpoints(), getPeachOAuthToken(), handlePeachWebhook() (+10 more)

### Community 29 - "useAuth"
Cohesion: 0.09
Nodes (18): backendStaging, backendZip, clientDist, __dirname, __filename, frontendZip, htaccessPath, publicHtaccess (+10 more)

### Community 30 - "WorkflowCanvas.tsx"
Cohesion: 0.09
Nodes (31): AccountContextSummary, ExternalLlmInvokeFn, GeneratedTasksResult, generateTasksFromMeetingNotes(), setExternalLlmProvider(), summarizeAccountContext(), ByokProvider, calculateCreditsForTokens() (+23 more)

### Community 31 - "EntityDetailView.tsx"
Cohesion: 0.17
Nodes (33): convertLead(), createAccount(), createContact(), createDeal(), createLead(), deleteAccount(), deleteContact(), deleteDeal() (+25 more)

### Community 32 - "dependencies"
Cohesion: 0.08
Nodes (44): RFC-1918, applyPoolingAndSslParams(), DatabasePoolConfig, DatabaseSslConfig, dbPoolConfig, getDatabasePoolConfig(), getDatabaseUrl(), APPROVED_SA_S3_REGIONS (+36 more)

### Community 33 - "devDependencies"
Cohesion: 0.23
Nodes (10): buildMcpRateLimitKey(), consumeLocalFallbackBucket(), consumeMcpRateLimitToken(), LocalBucketState, localFallbackBuckets, mcpRateLimiterMiddleware(), RateLimitRedisEvalClient, resetMcpRateLimitBucket() (+2 more)

### Community 34 - "inventoryService.ts"
Cohesion: 0.13
Nodes (30): RFC-4180, BulkImportResult, CatalogCsvImportModal(), CatalogCsvImportModalProps, CatalogListView(), CatalogStats, useCatalog(), UseCatalogReturn (+22 more)

### Community 35 - "useCatalog.ts"
Cohesion: 0.13
Nodes (22): BookingDetailModal(), BookingDetailModalProps, BookingsTable(), BookingsTableProps, BookingTypeManager(), BookingTypeManagerProps, CalendarDisplayMode, CalendarView() (+14 more)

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
Cohesion: 0.11
Nodes (25): EcommerceEntityType, EcommercePlatform, EcommerceStoreContext, EcommerceSyncDirection, getHeaderIgnoreCase(), IncrementalSyncResult, NormalizedAddress, NormalizedCustomer (+17 more)

### Community 40 - "AuthContext.tsx"
Cohesion: 0.40
Nodes (4): name, private, type, version

### Community 41 - "EntityModuleName"
Cohesion: 0.20
Nodes (23): ContextualDocumentationPanel(), ContextualDocumentationPanelProps, getStatusBadgeClasses(), AccountOption, DealOption, DocumentModal(), DocumentModalProps, suggestNextVersion() (+15 more)

### Community 42 - "LineItemEditor.tsx"
Cohesion: 0.25
Nodes (6): AGENT_META, AgentMetrics, ByokProvider, McpAgentActor, McpExecutionRow, McpUsagePayload

### Community 43 - "scripts"
Cohesion: 0.18
Nodes (26): LineItemEditor(), formatStatusLabel(), getStatusPillClass(), isQuoteExpired(), QuoteBuilder(), QuoteBuilderProps, addDaysToIsoDate(), computeFinancialRollup() (+18 more)

### Community 44 - "index.ts"
Cohesion: 0.13
Nodes (10): AvailabilitySettings(), AvailabilitySettingsProps, DAYS_OF_WEEK, BookingService, DEFAULT_WEEKLY_SCHEDULE, BookingFilters, BookingType, TimeSlot (+2 more)

### Community 45 - "GanttChart.tsx"
Cohesion: 0.11
Nodes (19): axios, clsx, idb-keyval, lucide-react, dependencies, axios, clsx, idb-keyval (+11 more)

### Community 46 - "inspect-db.ts"
Cohesion: 0.33
Nodes (9): createPortfolio(), createRisk(), getPortfolios(), getResourceProfiles(), getRisks(), recalculateFinancials(), updateRisk(), upsertResourceProfile() (+1 more)

### Community 47 - "test-crm-conversion.js"
Cohesion: 0.12
Nodes (18): ModuleMetadata, AutoNumberingConfigView(), MODULE_ICONS, ModuleManagerView(), ActiveModules, AutoNumberingConfig, AutoNumberingRule, ConditionOperator (+10 more)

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
Cohesion: 0.13
Nodes (24): getSharedQueueProducerRedis(), accountingSyncQueue, defaultJobOptions, ecommerceInboundQueue, ecommerceReconcileQueue, enqueueAccountingSyncJob(), enqueueEmailJob(), enqueueScheduledJob() (+16 more)

### Community 52 - "package.json"
Cohesion: 0.23
Nodes (10): isSupportedModule(), MODULE_LIST, MODULE_REGISTRY, WorkflowBuilderModal, WorkflowListView(), EmailTemplateEditor(), NodeConfigDrawer(), EmailTemplate (+2 more)

### Community 53 - "graphify.md"
Cohesion: 0.23
Nodes (14): buildDefaultSystemPicklists(), ModuleRegistryDefinition, DEFAULT_SYSTEM_CONFIG, normalizeSystemPicklists(), SettingsContext, SettingsContextValue, FieldPermissionLevel, LayoutBlock (+6 more)

### Community 54 - "graphify.md"
Cohesion: 0.33
Nodes (5): __dirname, __filename, localPrismaBin, safeTarget, serverDir

### Community 55 - "SettingsContext.tsx"
Cohesion: 0.27
Nodes (22): ContextualBillingPanel(), DocumentPreviewCard(), InvoiceStatusFilter, InvoiceSystemView(), InvoiceSystemViewProps, PAYMENT_METHODS, RecordPaymentModal(), RecordPaymentModalProps (+14 more)

### Community 56 - "server.js"
Cohesion: 0.33
Nodes (4): __dirname, __filename, server, workerConcurrency

### Community 59 - "socket.ts"
Cohesion: 0.60
Nodes (5): bindOnlineAutoFlush(), registerOfflineMutationDefaults(), CacheLifecycleBridge(), persistOptions, queryClient

### Community 60 - "package-cpanel.js"
Cohesion: 0.12
Nodes (20): CurrencyContext, CurrencyContextType, CurrencyOption, CurrencyProvider(), CurrencyProviderProps, formatCurrencyAmount(), FormatCurrencyOptions, parseCurrency() (+12 more)

### Community 61 - "apply-rls-payments.ts"
Cohesion: 0.07
Nodes (48): buildRfcMessageId(), createEmailExchangeAdapter(), EmailExchangeAdapter, GoogleGmailAdapter, ImapSmtpAdapter, MicrosoftGraphAdapter, NormalizedInboundEmail, OutboundEmailRequest (+40 more)

### Community 62 - "LineItemEditor.tsx"
Cohesion: 0.06
Nodes (34): AccountEntity, AccountEntityType, AccountRating, BaseCRMEntity, ContactEntity, CrmDocumentRevisionSummary, CrmDocumentStatus, CrmDocumentType (+26 more)

### Community 63 - "piiRedactor.ts"
Cohesion: 0.07
Nodes (41): createApp(), CreateAppOptions, DEFAULT_CLIENT_DIST_PATH, __dirname, __filename, NO_CACHE_FILES, assertStrongProductionSecret(), generateToken() (+33 more)

### Community 64 - "XeroAdapter"
Cohesion: 0.31
Nodes (8): createFolder(), createList(), createSpace(), DEFAULT_CLICK_APPS, DEFAULT_SPACE_STATUSES, getHierarchyTree(), nestTask(), hierarchyRouter

### Community 65 - "aecProjectController.ts"
Cohesion: 0.15
Nodes (20): computeSyncHash(), EcommerceInboundJobPayload, getEcommerceReconcileQueue(), buildEcommerceEchoKey(), EcommerceReconcileSweepReport, hasOutboundEchoGuard(), localEchoFallback, markOutboundEchoGuard() (+12 more)

### Community 67 - "index.ts"
Cohesion: 0.16
Nodes (17): BillingFrequency, MilestoneStatus, ProductOrServiceType, ProjectDeliverable, ProjectMilestone, QuoteStatus, RecurrenceRule, SupportedQuoteCurrency (+9 more)

### Community 68 - "test-workflow-dag-engine.js"
Cohesion: 0.30
Nodes (11): emailQueue, getWorkflowQueue(), ConditionData, evaluateCondition(), getNestedProperty(), resolveMergeTags(), RulePredicate, computeDelayMs() (+3 more)

### Community 69 - "ContextualBookingsPanel.tsx"
Cohesion: 0.22
Nodes (10): DynamicFieldRendererProps, MassEditModal(), MassEditModalProps, MODULE_SCHEMAS, SEGMENT_COLUMN_FIELD, CsvFieldDescriptor, downloadSafeCrmCsv(), FieldDefinition (+2 more)

### Community 71 - "migrate.js"
Cohesion: 0.23
Nodes (14): validateAndExtractSaFirmographics(), bankersRound(), calculateZarMarginProtection(), DEFAULT_EXCHANGE_RATES_TO_ZAR, formatZarCurrency(), SA_STANDARD_VAT_RATE, saTaxService, SaVatCalculationResult (+6 more)

### Community 74 - "emailSyncWorker.ts"
Cohesion: 0.22
Nodes (14): AccountingProvider, maskAccountingCredentials(), createAccountingAdapter(), AccountingDomainEventName, accountingRouter, retrySyncSchema, upsertConnectionSchema, AccountingSyncExecutionRecord (+6 more)

### Community 81 - "emailExchangeRoutes.ts"
Cohesion: 0.22
Nodes (14): ProjectContext, ProjectContextType, ProjectProvider(), ProjectProviderProps, DocumentPartiesAndDatesSection(), DocumentPartiesAndDatesSectionProps, computeDueDateFromPreset(), CrmBillingDirectory (+6 more)

### Community 82 - "bookingRoutes.ts"
Cohesion: 0.13
Nodes (23): createBooking(), createBookingType(), createPublicBooking(), deleteBooking(), deleteBookingType(), getAvailability(), getBookingById(), getPublicBookingTypeMeta() (+15 more)

### Community 83 - "formRoutingService.ts"
Cohesion: 0.21
Nodes (9): FormSubmissionsModalProps, WebFormBuilderModalProps, FormSubmissionsModal, WebFormBuilderModal, formService, FormRoutingRule, FormSubmissionRecord, TargetModuleType (+1 more)

### Community 84 - "customizationService.ts"
Cohesion: 0.31
Nodes (3): resolveProviderVatTaxTypeId(), SageZaCredentials, SageSouthAfricaAdapter

### Community 85 - "paymentRoutes.ts"
Cohesion: 0.27
Nodes (7): createCheckoutBodySchema, peachWebhookRouter, portalPaymentRouter, PeachWebhookSignatureError, escapeHtml(), formatZar(), renderSarsTaxInvoiceHtml()

### Community 86 - "ConvertDealModal.tsx"
Cohesion: 0.17
Nodes (11): tests/**/*, ./tsconfig.json, compilerOptions, noEmit, rootDir, exclude, extends, include (+3 more)

### Community 87 - "ShopifyAdapter"
Cohesion: 0.12
Nodes (14): BoundedTtlMap, CacheEntry, deleteChallenge(), getActiveRedis(), loadChallengeByEmail(), localChallengeByEmail, localChallengeByTokenHash, PortalAuthChallenge (+6 more)

### Community 88 - "CustomizationViews.tsx"
Cohesion: 0.13
Nodes (19): ModuleCustomFieldsSectionProps, Sidebar(), SidebarNavItem, useSettings(), ProductModal(), ProfileMatrixTable(), ActivePicklistTarget, LayoutEditor() (+11 more)

### Community 90 - "customizationService.ts"
Cohesion: 0.43
Nodes (7): createEcommerceAdapter(), enqueueEcommerceInboundJob(), ecommerceWebhookRouter, extractRawBodyBuffer(), handlePlatformWebhook(), normalizeHeaders(), parseJsonBody()

### Community 91 - "mcpRoutes.ts"
Cohesion: 0.09
Nodes (64): cascadeProjectSchedule(), createChangeRequest(), createDocument(), generateInvoice(), getAnalyticsMetrics(), getClientPortalData(), getCriticalPath(), getDashboardSummary() (+56 more)

### Community 92 - "NeedsReplyInboxDrawer.tsx"
Cohesion: 0.36
Nodes (7): EmailTimelinePanel(), EmailTimelinePanelProps, NeedsReplyInboxDrawer(), EmailMessageRecord, EmailThreadRecord, formatWaitDuration(), MxDiscoveryResult

### Community 93 - "SendViaWhatsAppButton.tsx"
Cohesion: 0.25
Nodes (6): SendViaWhatsAppButton(), SendViaWhatsAppButtonProps, WhatsAppStatusLog, SendDocumentEmailModal(), SendDocumentEmailModalProps, api

### Community 94 - ".get"
Cohesion: 0.17
Nodes (18): app, disconnectDatabase(), bootResidencyAudit, env, disconnectRedis(), gracefulShutdown(), server, emit() (+10 more)

### Community 96 - "EntityListView.tsx"
Cohesion: 0.14
Nodes (24): getSharedWorkerBaseRedis(), decryptVaultString(), DealStageUpdatedPayload, EmailJobPayload, QUEUE_NAMES, ScheduledJobPayload, TaskStatusChangedPayload, createEcommerceReconcileWorker() (+16 more)

### Community 97 - "crmRoutes.tsx"
Cohesion: 0.33
Nodes (5): DocumentationListView, EntityDetailView, EntityEditView, EntityListView, renderCrmRoutes()

### Community 98 - "adapters.ts"
Cohesion: 0.39
Nodes (7): ContextualBillingPanelProps, DocumentPreviewCardProps, LineItemEditorProps, BusinessDetails, ClientBillingDetails, LineItem, SaTaxMode

### Community 99 - "SocialPlatformsConfig.tsx"
Cohesion: 0.43
Nodes (7): DEFAULT_PLATFORM_IDS, DEFAULT_SOCIAL_PLATFORMS, DefaultPlatformSpec, formatPlatformLabel(), PlatformBadgeIcon(), SocialPlatformsConfig(), SocialPlatformConfig

### Community 100 - "Header.tsx"
Cohesion: 0.09
Nodes (24): ClientPortalLayout, DashboardPage, LoginPage, McpServersPage, ProjectsPage, ProjectWorkspace, PublicBookingPage, PublicWebFormPage (+16 more)

### Community 101 - "Shogun Projects: South African Market Localization & Sovereignty Addendum (`SA_LOCALIZATION_SPEC.md`)"
Cohesion: 0.14
Nodes (13): 1. Architectural Overview & Localization Topology, 2. Data Residency, Encryption & POPIA Infrastructure Controls, 3.1. Governance API & Role Guard, 3.2. Zero-Trust MCP PII Redaction Vault, 3. POPIA Governance, Data Subject Rights (DSR) & AI PII Redaction, 4.1. SARS VAT & Entity Validation, 4.2. B-BBEE Certificate Expiry Monitoring, 4. SARS Tax Invoicing, Multi-Currency ZAR Margin Protection & B-BBEE Compliance (+5 more)

### Community 102 - "ecommerceCrypto.ts"
Cohesion: 0.33
Nodes (5): encryptVaultJson(), EcommerceCredentials, encryptEcommerceCredentials(), ShopifyCredentials, WooCommerceCredentials

### Community 103 - "@types/react"
Cohesion: 0.43
Nodes (4): evaluatePublicFormState(), getNumericValueForField(), parseSafeArithmetic(), PublicWebFormPage()

### Community 104 - "socket.io-client"
Cohesion: 0.33
Nodes (4): __dirname, __filename, rootDir, serverDir

### Community 105 - "WorkflowCanvas.tsx"
Cohesion: 0.13
Nodes (11): ActionNode, ConditionNode, DelayNode, TriggerNode, CallWebhookNode, CreateRecordNode, CreateTaskNode, SendEmailNode (+3 more)

## Knowledge Gaps
- **659 isolated node(s):** `name`, `private`, `version`, `type`, `dev` (+654 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **12 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `BoundedTtlMap` connect `ShopifyAdapter` to `aecProjectController.ts`, `devDependencies`, `settings.ts`, `settingsRoutes.tsx`, `vite.config.ts`, `zod`?**
  _High betweenness centrality (0.332) - this node is a cross-community bridge._
- **Why does `useSettings()` connect `CustomizationViews.tsx` to `AuthContext.tsx`, `scripts`, `useFirestoreCRM.ts`, `dependencies`, `LayoutEditor.tsx`, `AutoNumberingConfig.tsx`, `tailwind.config.js`, `inventoryService.ts`, `useCatalog.ts`, `EntityModuleName`, `scripts`, `test-crm-conversion.js`, `package.json`, `graphify.md`, `SettingsContext.tsx`, `package-cpanel.js`, `ContextualBookingsPanel.tsx`, `SocialPlatformsConfig.tsx`, `Header.tsx`?**
  _High betweenness centrality (0.272) - this node is a cross-community bridge._
- **Why does `LayoutEditor()` connect `CustomizationViews.tsx` to `dependencies`, `package.json`, `ShopifyAdapter`?**
  _High betweenness centrality (0.251) - this node is a cross-community bridge._
- **What connects `name`, `private`, `version` to the rest of the system?**
  _659 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `AuthContext.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07312925170068027 - nodes in this community are weakly interconnected._
- **Should `index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.13333333333333333 - nodes in this community are weakly interconnected._
- **Should `devDependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.11363636363636363 - nodes in this community are weakly interconnected._