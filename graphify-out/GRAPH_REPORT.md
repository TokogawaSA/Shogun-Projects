# Graph Report - Shogun Projects  (2026-12-24)

## Corpus Check
- 330 files · ~347,190 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 2372 nodes · 6316 edges · 116 communities (102 shown, 14 thin omitted)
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
- useSettings
- package.json
- SchedulerPage.tsx
- graphify.md
- SettingsContext.tsx
- server.js
- test-phase3.ts
- server.js
- ShopifyAdapter.ts
- package-cpanel.js
- apply-rls-payments.ts
- LineItemEditor.tsx
- piiRedactor.ts
- XeroAdapter
- aecProjectController.ts
- RiskDeliverablesView.tsx
- index.ts
- test-workflow-dag-engine.js
- WooCommerceAdapter.ts
- cron-trigger.sh
- migrate.js
- emailSyncWorker.ts
- WorkflowBuilderModal.tsx
- emailExchangeRoutes.ts
- bookingRoutes.ts
- formRoutingService.ts
- customizationService.ts
- socket.ts
- ConvertDealModal.tsx
- ShopifyAdapter
- emailSyncWorker.ts
- ShopifyAdapter
- WooCommerceAdapter
- mcpRoutes.ts
- NeedsReplyInboxDrawer.tsx
- scripts
- .get
- EntityListView.tsx
- crmRoutes.tsx
- adapters.ts
- BoundedTtlMap
- Header.tsx
- Shogun Projects: South African Market Localization & Sovereignty Addendum (`SA_LOCALIZATION_SPEC.md`)
- ecommerceWebhookRoutes.ts
- @types/react
- socket.io-client
- WorkflowCanvas.tsx
- @tanstack/react-query-persist-client
- ioredis
- AiGovernanceView.tsx
- SocialPlatformsConfig.tsx
- emailExchangeRoutes.ts
- @prisma/client
- package.json
- react-dom
- react-router-dom
- vite

## God Nodes (most connected - your core abstractions)
1. `withTenantTx()` - 155 edges
2. `useSettings()` - 79 edges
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
- `createApp()` --indirect_call--> `triggerInboundAutomationWebhook()`  [INFERRED]
  server/src/app.ts → server/src/controllers/settingsController.ts
- `createApp()` --indirect_call--> `authenticatePortalSession()`  [INFERRED]
  server/src/app.ts → server/src/middleware/auth.ts
- `createApp()` --indirect_call--> `authenticateTenant()`  [INFERRED]
  server/src/app.ts → server/src/middleware/auth.ts

## Import Cycles
- 3-file cycle: `server/src/services/dealService.ts -> server/src/workflows/workflowRunner.ts -> server/src/services/projectTemplateService.ts -> server/src/services/dealService.ts`

## Communities (116 total, 14 thin omitted)

### Community 0 - "AuthContext.tsx"
Cohesion: 0.06
Nodes (42): NuSuiteLogo(), NuSuiteLogoProps, SIZE_CLASSES, Sidebar(), SidebarNavItem, AuthContext, AuthContextType, AuthProvider() (+34 more)

### Community 1 - "crm.ts"
Cohesion: 0.23
Nodes (10): buildMcpRateLimitKey(), consumeLocalFallbackBucket(), consumeMcpRateLimitToken(), LocalBucketState, localFallbackBuckets, mcpRateLimiterMiddleware(), RateLimitRedisEvalClient, resetMcpRateLimitBucket() (+2 more)

### Community 2 - "index.js"
Cohesion: 0.13
Nodes (43): bulkImportItemSchema, bulkImportProducts(), bulkImportRequestSchema, convertQuoteToTaxInvoice(), createPriceBook(), createProduct(), createTaxInvoice(), deleteProduct() (+35 more)

### Community 3 - "index.ts"
Cohesion: 0.13
Nodes (18): buildRedactionRedisKey(), isValidLuhn(), isValidSouthAfricanId(), loadVaultRecord(), localEphemeralVault, persistVaultRecord(), PiiRedactorOptions, PiiTokenCategory (+10 more)

### Community 4 - "devDependencies"
Cohesion: 0.12
Nodes (25): assertContactPopiaConsent(), buildInteractiveApprovalPayload(), BuildInteractiveTemplateInput, computeMetaWebhookSignature(), dispatchWhatsAppApproval(), DispatchWhatsAppApprovalInput, DispatchWhatsAppApprovalResult, normalizeToE164() (+17 more)

### Community 5 - "scripts"
Cohesion: 0.10
Nodes (48): COLOR_OPTIONS, ColumnConfigModal(), ColumnConfigModalProps, CreateTaskModal(), CreateTaskModalProps, formatAccountName(), formatContactName(), COLUMN_COLORS (+40 more)

### Community 6 - "useFirestoreCRM.ts"
Cohesion: 0.09
Nodes (31): ModuleCustomFieldsSectionProps, RawModuleRegistryDefinition, WorkflowBuilderModal(), WorkflowBuilderModalProps, PicklistEditorModalProps, PicklistTarget, WorkflowCanvasProps, WORKFLOW_NODE_TYPES (+23 more)

### Community 7 - "compilerOptions"
Cohesion: 0.11
Nodes (31): Header(), OfflineSyncIndicator(), createDefaultPersistOptions(), createIDBPersister(), IdbKeyvalLike, resolveTenantScopedCacheKey(), bindOnlineAutoFlush(), clearOfflineQueue() (+23 more)

### Community 9 - "settings.ts"
Cohesion: 0.15
Nodes (17): acquireInFlightLock(), buildIdempotencyLockKey(), buildIdempotencyRedisKey(), clearLocalIdempotencyStore(), createIdempotencyMiddleware(), IdempotencyCachedResponse, idempotencyMiddleware, IdempotencyMiddlewareOptions (+9 more)

### Community 10 - "dependencies"
Cohesion: 0.14
Nodes (24): DynamicFieldRendererProps, EntityHeader(), EntityLookupModal(), MassEditModal(), MassEditModalProps, BBBEE_RECOGNITION_MAP, SaComplianceBadgeBar(), SaComplianceBadgeBarProps (+16 more)

### Community 11 - "compilerOptions"
Cohesion: 0.28
Nodes (5): SettingsHeader(), SettingsHeaderProps, SETTINGS_CATEGORIES, SettingsCategory, SettingsSidebar()

### Community 12 - "useAuth"
Cohesion: 0.07
Nodes (26): AccountingIntegrationsView, AiGovernanceView, AppearanceView, AuditTrailView, AutoNumberingConfigView, CompanyBrandingView, CurrencyFiscalView, DataSharingRulesView (+18 more)

### Community 13 - "LayoutEditor.tsx"
Cohesion: 0.06
Nodes (56): FormSubmissionsModalProps, BuilderStep, BuildInspectorTab, CHOICE_FIELD_TYPES, createTemplateForm(), DEFAULT_CALCULATOR_CONFIG, DEFAULT_ENDINGS, DEFAULT_POPIA_CONFIG (+48 more)

### Community 14 - "settingsRoutes.tsx"
Cohesion: 0.09
Nodes (23): prisma, devDependencies, prisma, tsx, @types/bcryptjs, @types/compression, @types/cors, @types/express (+15 more)

### Community 15 - "settingsRoutes.tsx"
Cohesion: 0.10
Nodes (46): assertStrongProductionSecret(), CRON_SECRET_PLACEHOLDERS, runRecurringTasksCron(), createOrUpdateEmailTemplate(), createOrUpdateProfile(), createOrUpdateRole(), createOrUpdateUser(), createWorkflowRule() (+38 more)

### Community 16 - "SettingsLayout.tsx"
Cohesion: 0.11
Nodes (19): autoprefixer, devDependencies, autoprefixer, postcss, tailwindcss, @types/node, @types/react, @types/react-dom (+11 more)

### Community 17 - "serve-dist.js"
Cohesion: 0.15
Nodes (21): dompurify, dompurify, ClientPortalLayout(), PortalTab, resolveTabFromPath(), clearPortalToken(), formatZar(), getPortalToken() (+13 more)

### Community 18 - "AutoNumberingConfig.tsx"
Cohesion: 0.09
Nodes (32): AccountContextSummary, ExternalLlmInvokeFn, GeneratedTasksResult, generateTasksFromMeetingNotes(), setExternalLlmProvider(), summarizeAccountContext(), ByokProvider, calculateCreditsForTokens() (+24 more)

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
Cohesion: 0.09
Nodes (23): baseURL, PeachCheckoutSessionResponse, PeachPaymentMethod, PortalAccountInfo, PortalApprovalsResponse, PortalContactInfo, PortalDocument, PortalDocumentsResponse (+15 more)

### Community 23 - "nodemailer"
Cohesion: 0.17
Nodes (24): bumpVersionString(), createCrmDocument(), createCrmDocumentRevision(), createDocumentSchema, CRM_DOCUMENT_STATUSES, CRM_DOCUMENT_TYPES, DOCUMENT_INCLUDE, downloadCrmDocument() (+16 more)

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
Cohesion: 0.06
Nodes (62): CacheEntry, getWhatsAppStatusForEntity(), getPopiaRetentionQueue(), consentMutationSchema, dsrEraseSchema, dsrExportSchema, INFORMATION_OFFICER_ROLES, popiaRouter (+54 more)

### Community 28 - "zod"
Cohesion: 0.13
Nodes (20): withFetchTimeout(), AccountingSyncJobPayload, computePeachWebhookSignature(), createCheckoutSession(), CreatePeachCheckoutOptions, generateMerchantTransactionId(), getPeachEndpoints(), getPeachOAuthToken() (+12 more)

### Community 29 - "useAuth"
Cohesion: 0.09
Nodes (18): backendStaging, backendZip, clientDist, __dirname, __filename, frontendZip, htaccessPath, publicHtaccess (+10 more)

### Community 30 - "WorkflowCanvas.tsx"
Cohesion: 0.10
Nodes (30): createAccount(), createContact(), createLead(), resolveAssignedUserId(), appendTenantFormSubmission(), DEFAULT_ALL_ACTIVE_MODULES, DEFAULT_ALL_AUTO_NUMBERING, DEFAULT_COMPANY_DETAILS (+22 more)

### Community 31 - "EntityDetailView.tsx"
Cohesion: 0.15
Nodes (29): convertLead(), createDeal(), deleteAccount(), deleteContact(), deleteDeal(), deleteLead(), getAccountById(), getAccounts() (+21 more)

### Community 32 - "dependencies"
Cohesion: 0.09
Nodes (41): RFC-1918, applyPoolingAndSslParams(), DatabasePoolConfig, DatabaseSslConfig, dbPoolConfig, getDatabasePoolConfig(), getDatabaseUrl(), APPROVED_SA_S3_REGIONS (+33 more)

### Community 33 - "devDependencies"
Cohesion: 0.12
Nodes (20): EntityBlocksViewer(), EntityBlocksViewerProps, EntityHeaderProps, EntityLookupModalProps, ActivityItem, EntitySummaryWidget(), EntitySummaryWidgetProps, RelatedListsNav() (+12 more)

### Community 34 - "inventoryService.ts"
Cohesion: 0.12
Nodes (32): RFC-4180, BulkImportResult, CatalogCsvImportModal(), CatalogCsvImportModalProps, CatalogListView(), CatalogStats, UseCatalogReturn, ProductModal() (+24 more)

### Community 35 - "useCatalog.ts"
Cohesion: 0.29
Nodes (9): formatFileSize(), PortalDocumentsView(), PortalDocumentsViewProps, BookingDetailModal(), ContextualBookingsPanel(), ContextualBookingsPanelProps, ALLOWED_PEACH_REDIRECT_HOST_SUFFIXES, isAllowedCheckoutRedirectUrl() (+1 more)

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
Cohesion: 0.14
Nodes (23): getRedisClient(), computeSyncHash(), createEcommerceAdapter(), probeRedisHealth(), buildEcommerceEchoKey(), clearLocalEchoFallback(), createEcommerceReconcileWorker(), EcommerceReconcileSweepReport (+15 more)

### Community 40 - "AuthContext.tsx"
Cohesion: 0.28
Nodes (21): CpmNodeResponse, ProjectGanttTimeline(), ProjectGanttTimelineProps, ProjectTimesheetGrid(), ProjectTimesheetGridProps, addSaWorkingDays(), addUtcDays(), buildHolidayMapForYears() (+13 more)

### Community 41 - "EntityModuleName"
Cohesion: 0.20
Nodes (23): ContextualDocumentationPanel(), ContextualDocumentationPanelProps, getStatusBadgeClasses(), AccountOption, DealOption, DocumentModal(), DocumentModalProps, suggestNextVersion() (+15 more)

### Community 42 - "LineItemEditor.tsx"
Cohesion: 0.13
Nodes (22): getSharedQueueProducerRedis(), accountingSyncQueue, defaultJobOptions, EcommerceInboundJobPayload, ecommerceInboundQueue, ecommerceReconcileQueue, enqueueAccountingSyncJob(), enqueueScheduledJob() (+14 more)

### Community 43 - "scripts"
Cohesion: 0.11
Nodes (20): createApp(), CreateAppOptions, DEFAULT_CLIENT_DIST_PATH, __dirname, __filename, NO_CACHE_FILES, addTimeLog(), rollupParentHours() (+12 more)

### Community 44 - "index.ts"
Cohesion: 0.12
Nodes (10): BookingTypeManagerProps, CalendarDisplayMode, CalendarView(), CalendarViewProps, CreateBookingModalProps, BookingService, Booking, BookingFilters (+2 more)

### Community 45 - "GanttChart.tsx"
Cohesion: 0.11
Nodes (19): axios, clsx, idb-keyval, lucide-react, dependencies, axios, clsx, idb-keyval (+11 more)

### Community 46 - "inspect-db.ts"
Cohesion: 0.33
Nodes (9): createPortfolio(), createRisk(), getPortfolios(), getResourceProfiles(), getRisks(), recalculateFinancials(), updateRisk(), upsertResourceProfile() (+1 more)

### Community 47 - "test-crm-conversion.js"
Cohesion: 0.06
Nodes (72): ALL_SUPPORTED_MODULES, buildDefaultActiveModules(), buildDefaultAutoNumbering(), buildDefaultCronJobs(), buildDefaultNotifications(), buildDefaultSharingRules(), buildDefaultSystemPicklists(), buildDefaultWebhooks() (+64 more)

### Community 48 - "accountingRoutes.ts"
Cohesion: 0.33
Nodes (9): applyThemeToDocument(), getSystemTheme(), isValidThemeMode(), readStoredThemeMode(), ResolvedTheme, resolveTheme(), ThemeContext, ThemeContextValue (+1 more)

### Community 49 - "ecosystem.config.cjs"
Cohesion: 0.40
Nodes (4): Antigravity 2.0 & Antigravity IDE Development Context: HOSTAFRICA HCode Unified Edition, Architectural Stack Matrix (Unified Single-Service HCode Edition), Multi-Tenancy & Security Directives, Operational Control Model

### Community 50 - "package.json"
Cohesion: 0.40
Nodes (4): name, private, type, version

### Community 51 - "useSettings"
Cohesion: 0.16
Nodes (15): ModuleCustomFieldsSection(), isSupportedModule(), useProject(), useSettings(), ProjectWorkspace(), CreateBookingModal(), ProfileMatrixTable(), LayoutEditor() (+7 more)

### Community 53 - "SchedulerPage.tsx"
Cohesion: 0.16
Nodes (14): AvailabilitySettings(), AvailabilitySettingsProps, DAYS_OF_WEEK, BookingDetailModalProps, BookingsTable(), BookingsTableProps, BookingTypeManager(), SchedulerPage() (+6 more)

### Community 54 - "graphify.md"
Cohesion: 0.33
Nodes (5): __dirname, __filename, localPrismaBin, safeTarget, serverDir

### Community 55 - "SettingsContext.tsx"
Cohesion: 0.07
Nodes (91): SendViaWhatsAppButton(), SendViaWhatsAppButtonProps, WhatsAppStatusLog, ProjectContext, ProjectContextType, ProjectProvider(), ProjectProviderProps, ContextualBillingPanel() (+83 more)

### Community 56 - "server.js"
Cohesion: 0.33
Nodes (4): __dirname, __filename, server, workerConcurrency

### Community 59 - "ShopifyAdapter.ts"
Cohesion: 0.13
Nodes (10): EcommerceEntityType, EcommercePlatformAdapter, EcommerceSyncDirection, IncrementalSyncResult, NormalizedAddress, NormalizedOrderLineItem, ShopifyAdapterOptions, WooBatchInventoryItem (+2 more)

### Community 60 - "package-cpanel.js"
Cohesion: 0.12
Nodes (23): CurrencyContext, CurrencyContextType, CurrencyOption, CurrencyProvider(), CurrencyProviderProps, formatCurrencyAmount(), FormatCurrencyOptions, parseCurrency() (+15 more)

### Community 61 - "apply-rls-payments.ts"
Cohesion: 0.22
Nodes (17): createEmailExchangeAdapter(), NormalizedInboundEmail, decryptEmailCredentials(), extractPureEmailAddress(), generateAiDraftReplyForThread(), ingestInboundEmailMessage(), IngestInboundEmailParams, IngestInboundEmailResult (+9 more)

### Community 62 - "LineItemEditor.tsx"
Cohesion: 0.06
Nodes (34): AccountEntity, AccountEntityType, AccountRating, BaseCRMEntity, ContactEntity, CrmDocumentRevisionSummary, CrmDocumentStatus, CrmDocumentType (+26 more)

### Community 63 - "piiRedactor.ts"
Cohesion: 0.12
Nodes (22): generateToken(), getMe(), inviteUser(), inviteUserSchema, login(), loginSchema, register(), registerSchema (+14 more)

### Community 64 - "XeroAdapter"
Cohesion: 0.31
Nodes (8): createFolder(), createList(), createSpace(), DEFAULT_CLICK_APPS, DEFAULT_SPACE_STATUSES, getHierarchyTree(), nestTask(), hierarchyRouter

### Community 65 - "aecProjectController.ts"
Cohesion: 0.32
Nodes (6): ThemeMode, useTheme(), AppearanceView(), BRAND_SWATCHES, THEME_OPTIONS, ThemeOptionCard

### Community 67 - "index.ts"
Cohesion: 0.29
Nodes (16): createForm(), deleteForm(), getFormById(), getForms(), getFormSubmissions(), getPublicForm(), getTenantId(), simulateFormRoute() (+8 more)

### Community 68 - "test-workflow-dag-engine.js"
Cohesion: 0.14
Nodes (23): DealStageUpdatedPayload, emailQueue, enqueueWorkflowEvent(), getWorkflowQueue(), TaskStatusChangedPayload, UpdateTaskInput, updateTaskWithEvents(), createWorkflowWorker() (+15 more)

### Community 69 - "WooCommerceAdapter.ts"
Cohesion: 0.18
Nodes (12): encryptVaultJson(), NormalizedCustomer, NormalizedOrder, NormalizedProduct, ensureHttpsWooBaseUrl(), findMetaValue(), toNumber(), trimOrUndefined() (+4 more)

### Community 71 - "migrate.js"
Cohesion: 0.23
Nodes (14): validateAndExtractSaFirmographics(), bankersRound(), calculateZarMarginProtection(), DEFAULT_EXCHANGE_RATES_TO_ZAR, formatZarCurrency(), SA_STANDARD_VAT_RATE, saTaxService, SaVatCalculationResult (+6 more)

### Community 74 - "emailSyncWorker.ts"
Cohesion: 0.20
Nodes (16): decryptVaultJson(), AccountingProvider, decryptAccountingCredentials(), encryptAccountingCredentials(), maskAccountingCredentials(), createAccountingAdapter(), AccountingDomainEventName, accountingRouter (+8 more)

### Community 81 - "emailExchangeRoutes.ts"
Cohesion: 0.20
Nodes (8): buildRfcMessageId(), EmailExchangeAdapter, GoogleGmailAdapter, ImapSmtpAdapter, MicrosoftGraphAdapter, EmailAccountCredentials, SendThreadedReplyParams, EmailExchangeProvider

### Community 82 - "bookingRoutes.ts"
Cohesion: 0.13
Nodes (23): createBooking(), createBookingType(), createPublicBooking(), deleteBooking(), deleteBookingType(), getAvailability(), getBookingById(), getPublicBookingTypeMeta() (+15 more)

### Community 83 - "formRoutingService.ts"
Cohesion: 0.26
Nodes (10): AccountingCustomerInput, AccountingInvoiceLineInput, AccountingPaymentInput, AccountingTaxInvoiceInput, resolveProviderVatTaxTypeId(), VatTaxTypeMapping, XeroCredentials, SageAdapterOptions (+2 more)

### Community 84 - "customizationService.ts"
Cohesion: 0.40
Nodes (4): CatalogListView, InvoiceSystemView, QuoteBuilder, renderCatalogRoutes()

### Community 85 - "socket.ts"
Cohesion: 0.24
Nodes (12): createCorsMiddleware(), createCorsOptionsDelegate(), DEFAULT_DEV_ORIGINS, getAllowedOrigins(), getHeaderValue(), isSameOriginRequest(), normalizeOrigin(), AuthenticatedSocket (+4 more)

### Community 86 - "ConvertDealModal.tsx"
Cohesion: 0.17
Nodes (11): tests/**/*, ./tsconfig.json, compilerOptions, noEmit, rootDir, exclude, extends, include (+3 more)

### Community 87 - "ShopifyAdapter"
Cohesion: 0.16
Nodes (13): deleteChallenge(), getActiveRedis(), loadChallengeByEmail(), localChallengeByEmail, localChallengeByTokenHash, PortalAuthChallenge, portalAuthRouter, requestLinkSchema (+5 more)

### Community 88 - "emailSyncWorker.ts"
Cohesion: 0.29
Nodes (11): emit(), logError(), logInfo(), LogLevel, logWarn(), redactValue(), encryptEmailCredentials(), getEmailSyncQueue() (+3 more)

### Community 89 - "ShopifyAdapter"
Cohesion: 0.29
Nodes (5): getHeaderIgnoreCase(), verifyHmacSha256Base64(), ShopifyAdapter, toNumber(), trimOrUndefined()

### Community 90 - "WooCommerceAdapter"
Cohesion: 0.36
Nodes (4): EcommerceStoreContext, normalizeShopifyDomain(), WooCommerceAdapter, decryptEcommerceCredentials()

### Community 91 - "mcpRoutes.ts"
Cohesion: 0.09
Nodes (64): cascadeProjectSchedule(), createChangeRequest(), createDocument(), generateInvoice(), getAnalyticsMetrics(), getClientPortalData(), getCriticalPath(), getDashboardSummary() (+56 more)

### Community 92 - "NeedsReplyInboxDrawer.tsx"
Cohesion: 0.36
Nodes (7): EmailTimelinePanel(), EmailTimelinePanelProps, NeedsReplyInboxDrawer(), EmailMessageRecord, EmailThreadRecord, formatWaitDuration(), MxDiscoveryResult

### Community 93 - "scripts"
Cohesion: 0.22
Nodes (9): scripts, build, build:all, dev, package:cpanel, preview, start:prod, test (+1 more)

### Community 94 - ".get"
Cohesion: 0.23
Nodes (11): app, disconnectDatabase(), bootResidencyAudit, env, disconnectRedis(), gracefulShutdown(), server, closeQueues() (+3 more)

### Community 96 - "EntityListView.tsx"
Cohesion: 0.16
Nodes (23): getSharedWorkerBaseRedis(), EmailJobPayload, getBbbeeExpiryQueue(), QUEUE_NAMES, ScheduledJobPayload, createAccountingSyncWorker(), BbbeeExpirySweepReport, createBbbeeExpiryWorker() (+15 more)

### Community 97 - "crmRoutes.tsx"
Cohesion: 0.33
Nodes (5): DocumentationListView, EntityDetailView, EntityEditView, EntityListView, renderCrmRoutes()

### Community 98 - "adapters.ts"
Cohesion: 0.33
Nodes (6): OutboundEmailRequest, OutboundEmailResult, SyncBatchResult, GoogleOAuthCredentials, ImapSmtpCredentials, MicrosoftOAuthCredentials

### Community 100 - "Header.tsx"
Cohesion: 0.10
Nodes (20): ClientPortalLayout, DashboardPage, LoginPage, McpServersPage, ProjectsPage, ProjectWorkspace, PublicBookingPage, PublicWebFormPage (+12 more)

### Community 101 - "Shogun Projects: South African Market Localization & Sovereignty Addendum (`SA_LOCALIZATION_SPEC.md`)"
Cohesion: 0.14
Nodes (13): 1. Architectural Overview & Localization Topology, 2. Data Residency, Encryption & POPIA Infrastructure Controls, 3.1. Governance API & Role Guard, 3.2. Zero-Trust MCP PII Redaction Vault, 3. POPIA Governance, Data Subject Rights (DSR) & AI PII Redaction, 4.1. SARS VAT & Entity Validation, 4.2. B-BBEE Certificate Expiry Monitoring, 4. SARS Tax Invoicing, Multi-Currency ZAR Margin Protection & B-BBEE Compliance (+5 more)

### Community 102 - "ecommerceWebhookRoutes.ts"
Cohesion: 0.39
Nodes (7): EcommercePlatform, enqueueEcommerceInboundJob(), ecommerceWebhookRouter, extractRawBodyBuffer(), handlePlatformWebhook(), normalizeHeaders(), parseJsonBody()

### Community 103 - "@types/react"
Cohesion: 0.36
Nodes (7): discoverEmailProvider(), EmailProviderDiscoveryResult, extractEmailDomain(), GOOGLE_CONSUMER_DOMAINS, MICROSOFT_CONSUMER_DOMAINS, MxRecordLike, MxResolverFn

### Community 104 - "socket.io-client"
Cohesion: 0.33
Nodes (4): __dirname, __filename, rootDir, serverDir

### Community 105 - "WorkflowCanvas.tsx"
Cohesion: 0.13
Nodes (11): ActionNode, ConditionNode, DelayNode, TriggerNode, CallWebhookNode, CreateRecordNode, CreateTaskNode, SendEmailNode (+3 more)

### Community 108 - "AiGovernanceView.tsx"
Cohesion: 0.25
Nodes (6): AGENT_META, AgentMetrics, ByokProvider, McpAgentActor, McpExecutionRow, McpUsagePayload

### Community 109 - "SocialPlatformsConfig.tsx"
Cohesion: 0.43
Nodes (7): DEFAULT_PLATFORM_IDS, DEFAULT_SOCIAL_PLATFORMS, DefaultPlatformSpec, formatPlatformLabel(), PlatformBadgeIcon(), SocialPlatformsConfig(), SocialPlatformConfig

### Community 110 - "emailExchangeRoutes.ts"
Cohesion: 0.29
Nodes (6): enqueueEmailSyncJob(), connectAccountSchema, emailExchangeRouter, replySchema, RFC-5322, visibilitySchema

### Community 112 - "package.json"
Cohesion: 0.40
Nodes (4): name, private, type, version

## Knowledge Gaps
- **671 isolated node(s):** `name`, `private`, `version`, `type`, `dev` (+666 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **14 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `BoundedTtlMap` connect `BoundedTtlMap` to `devDependencies`, `settingsController.ts`, `settings.ts`, `ShopifyAdapter`, `vite.config.ts`, `zod`, `WorkflowCanvas.tsx`?**
  _High betweenness centrality (0.337) - this node is a cross-community bridge._
- **Why does `useSettings()` connect `useSettings` to `AuthContext.tsx`, `devDependencies`, `inventoryService.ts`, `aecProjectController.ts`, `Header.tsx`, `scripts`, `useFirestoreCRM.ts`, `BoundedTtlMap`, `EntityModuleName`, `dependencies`, `SocialPlatformsConfig.tsx`, `LayoutEditor.tsx`, `test-crm-conversion.js`, `SettingsContext.tsx`, `tailwind.config.js`, `package-cpanel.js`?**
  _High betweenness centrality (0.281) - this node is a cross-community bridge._
- **Why does `LayoutEditor()` connect `useSettings` to `BoundedTtlMap`, `package-cpanel.js`, `test-crm-conversion.js`?**
  _High betweenness centrality (0.262) - this node is a cross-community bridge._
- **What connects `name`, `private`, `version` to the rest of the system?**
  _671 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `AuthContext.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06312098188194039 - nodes in this community are weakly interconnected._
- **Should `index.js` be split into smaller, more focused modules?**
  _Cohesion score 0.1294685990338164 - nodes in this community are weakly interconnected._
- **Should `index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.13333333333333333 - nodes in this community are weakly interconnected._