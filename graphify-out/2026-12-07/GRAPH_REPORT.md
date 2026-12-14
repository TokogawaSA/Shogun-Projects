# Graph Report - Shogun Projects  (2026-12-07)

## Corpus Check
- 307 files · ~312,963 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 2198 nodes · 5662 edges · 100 communities (90 shown, 10 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 73 edges (avg confidence: 0.51)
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
- auditIntegrityService.ts
- RiskDeliverablesView.tsx
- NodeConfigDrawer.tsx
- test-workflow-dag-engine.js
- workflowRunner.ts
- cron-trigger.sh
- migrate.js
- EntityEditView.tsx
- WorkflowBuilderModal.tsx
- popiaRoutes.ts
- bookingRoutes.ts
- EntityListView.tsx
- catalogRoutes.tsx
- SocialPlatformsConfig.tsx
- ConvertDealModal.tsx
- ppmRoutes.tsx
- react
- ecommerceWebhookRoutes.ts
- react-dom
- mcpRoutes.ts
- formController.ts
- vite
- EntityListView.tsx
- apply-rls-social.ts
- Shogun Projects: South African Market Localization & Sovereignty Addendum (`SA_LOCALIZATION_SPEC.md`)
- WorkflowCanvas.tsx
- SettingsLayout.tsx

## God Nodes (most connected - your core abstractions)
1. `withTenantTx()` - 76 edges
2. `useSettings()` - 67 edges
3. `useAuth()` - 56 edges
4. `withPopiaRlsTx()` - 43 edges
5. `apiClient` - 43 edges
6. `dispatchModuleWorkflowEvent()` - 37 edges
7. `SupportedModule` - 37 edges
8. `getTenantId()` - 27 edges
9. `useCurrency()` - 26 edges
10. `getSharedWorkerBaseRedis()` - 23 edges

## Surprising Connections (you probably didn't know these)
- `PortalInvoicesView()` --references--> `dompurify`  [EXTRACTED]
  src/modules/portal/PortalInvoicesView.tsx → package.json
- `EmailTemplateEditor()` --references--> `dompurify`  [EXTRACTED]
  src/modules/settings/communication/EmailTemplateEditor.tsx → package.json
- `SidebarNavItem` --references--> `SupportedModule`  [EXTRACTED]
  src/components/Sidebar.tsx → src/types/settings.ts
- `SchedulerPage()` --calls--> `useAuth()`  [EXTRACTED]
  src/modules/scheduler/pages/SchedulerPage.tsx → src/context/AuthContext.tsx
- `AutoNumberingConfigView()` --calls--> `useSettings()`  [EXTRACTED]
  src/modules/settings/customization/AutoNumberingConfig.tsx → src/context/SettingsContext.tsx

## Import Cycles
- None detected.

## Communities (100 total, 10 thin omitted)

### Community 0 - "AuthContext.tsx"
Cohesion: 0.06
Nodes (45): RootRouter(), AuthContext, AuthContextType, AuthProvider(), AuthProviderProps, isExternalUnauthenticatedPath(), TenantInfo, useAuth() (+37 more)

### Community 2 - "index.js"
Cohesion: 0.20
Nodes (31): convertQuoteToTaxInvoice(), createPriceBook(), createProduct(), createTaxInvoice(), deleteProduct(), deleteQuote(), deleteTaxInvoice(), extractInvoiceMetaPayload() (+23 more)

### Community 3 - "index.ts"
Cohesion: 0.18
Nodes (12): deleteChallenge(), getActiveRedis(), loadChallengeByEmail(), localChallengeByEmail, localChallengeByTokenHash, PortalAuthChallenge, portalAuthRouter, requestLinkSchema (+4 more)

### Community 4 - "devDependencies"
Cohesion: 0.11
Nodes (28): assertContactPopiaConsent(), buildInteractiveApprovalPayload(), BuildInteractiveTemplateInput, computeMetaWebhookSignature(), dispatchWhatsAppApproval(), DispatchWhatsAppApprovalInput, DispatchWhatsAppApprovalResult, normalizeToE164() (+20 more)

### Community 5 - "scripts"
Cohesion: 0.08
Nodes (66): ModuleCustomFieldsSection(), useProject(), COLOR_OPTIONS, ColumnConfigModal(), ColumnConfigModalProps, CreateTaskModal(), CreateTaskModalProps, COLUMN_COLORS (+58 more)

### Community 6 - "useFirestoreCRM.ts"
Cohesion: 0.08
Nodes (34): ModuleCustomFieldsSectionProps, RawModuleRegistryDefinition, WorkflowBuilderModal(), WorkflowBuilderModalProps, WorkflowBuilderModal, WorkflowListView(), PicklistEditorModalProps, PicklistTarget (+26 more)

### Community 7 - "compilerOptions"
Cohesion: 0.11
Nodes (31): Header(), OfflineSyncIndicator(), createDefaultPersistOptions(), createIDBPersister(), IdbKeyvalLike, resolveTenantScopedCacheKey(), bindOnlineAutoFlush(), clearOfflineQueue() (+23 more)

### Community 8 - "App.tsx"
Cohesion: 0.06
Nodes (46): validateAndExtractSaFirmographics(), AccountingAdapter, AccountingCustomerInput, AccountingInvoiceLineInput, AccountingPaymentInput, AccountingProvider, AccountingTaxInvoiceInput, resolveProviderVatTaxTypeId() (+38 more)

### Community 9 - "settings.ts"
Cohesion: 0.13
Nodes (18): buildRedactionRedisKey(), isValidLuhn(), isValidSouthAfricanId(), loadVaultRecord(), localEphemeralVault, persistVaultRecord(), PiiRedactorOptions, PiiTokenCategory (+10 more)

### Community 10 - "dependencies"
Cohesion: 0.14
Nodes (24): ConvertLeadModal(), ConvertLeadModalProps, EntityHeader(), EntityHeaderProps, EntityLookupModal(), EntityLookupModalProps, ActivityItem, EntitySummaryWidget() (+16 more)

### Community 11 - "compilerOptions"
Cohesion: 0.11
Nodes (26): getSharedQueueProducerRedis(), accountingSyncQueue, defaultJobOptions, EcommerceInboundJobPayload, ecommerceInboundQueue, ecommerceReconcileQueue, emailQueue, enqueueEmailJob() (+18 more)

### Community 12 - "useAuth"
Cohesion: 0.08
Nodes (25): AccountingIntegrationsView, AiGovernanceView, AuditTrailView, AutoNumberingConfigView, CompanyBrandingView, CurrencyFiscalView, DataSharingRulesView, EmailTemplateEditor (+17 more)

### Community 13 - "LayoutEditor.tsx"
Cohesion: 0.08
Nodes (43): BuilderStep, BuildInspectorTab, CHOICE_FIELD_TYPES, createTemplateForm(), CRM_MAPPING_PRESETS, DEFAULT_CALCULATOR_CONFIG, DEFAULT_ENDINGS, DEFAULT_POPIA_CONFIG (+35 more)

### Community 14 - "settingsRoutes.tsx"
Cohesion: 0.09
Nodes (23): prisma, devDependencies, prisma, tsx, @types/bcryptjs, @types/compression, @types/cors, @types/express (+15 more)

### Community 15 - "settingsRoutes.tsx"
Cohesion: 0.19
Nodes (13): EcommerceEntityType, EcommerceSyncDirection, getHeaderIgnoreCase(), IncrementalSyncResult, NormalizedAddress, NormalizedCustomer, NormalizedOrderLineItem, NormalizedProduct (+5 more)

### Community 16 - "SettingsLayout.tsx"
Cohesion: 0.10
Nodes (21): autoprefixer, devDependencies, autoprefixer, postcss, tailwindcss, @types/node, @types/react, @types/react-dom (+13 more)

### Community 17 - "serve-dist.js"
Cohesion: 0.25
Nodes (8): scripts, build, build:all, dev, package:cpanel, preview, test, typecheck

### Community 18 - "AutoNumberingConfig.tsx"
Cohesion: 0.06
Nodes (67): ALL_SUPPORTED_MODULES, buildDefaultActiveModules(), buildDefaultAutoNumbering(), buildDefaultCronJobs(), buildDefaultNotifications(), buildDefaultSharingRules(), buildDefaultSystemPicklists(), buildDefaultWebhooks() (+59 more)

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
Cohesion: 0.07
Nodes (45): ClientPortalLayout(), PortalTab, resolveTabFromPath(), baseURL, clearPortalToken(), formatZar(), getPortalToken(), PeachCheckoutSessionResponse (+37 more)

### Community 23 - "nodemailer"
Cohesion: 0.13
Nodes (22): BookingDetailModal(), BookingDetailModalProps, BookingsTable(), BookingsTableProps, BookingTypeManager(), BookingTypeManagerProps, CalendarDisplayMode, CalendarView() (+14 more)

### Community 24 - "postcss.config.js"
Cohesion: 0.09
Nodes (22): node, compilerOptions, declaration, esModuleInterop, forceConsistentCasingInFileNames, lib, module, moduleResolution (+14 more)

### Community 25 - "vite-env.d.ts"
Cohesion: 0.22
Nodes (17): addTimeLog(), createMilestone(), createTask(), deleteMilestone(), deleteProject(), deleteTask(), getMilestones(), getProjectById() (+9 more)

### Community 26 - "tailwind.config.js"
Cohesion: 0.14
Nodes (25): EscalateToTaskModal(), EscalateToTaskModalProps, formatHandle(), formatHandle(), LinkContactModal(), LinkContactModalProps, formatPlatformLabel(), ListeningRulesModal() (+17 more)

### Community 27 - "vite.config.ts"
Cohesion: 0.20
Nodes (15): acquireInFlightLock(), buildIdempotencyLockKey(), buildIdempotencyRedisKey(), createIdempotencyMiddleware(), IdempotencyCachedResponse, idempotencyMiddleware, IdempotencyMiddlewareOptions, IdempotencyRedisStore (+7 more)

### Community 28 - "zod"
Cohesion: 0.13
Nodes (19): AccountingSyncJobPayload, computePeachWebhookSignature(), createCheckoutSession(), CreatePeachCheckoutOptions, generateMerchantTransactionId(), getPeachEndpoints(), getPeachOAuthToken(), handlePeachWebhook() (+11 more)

### Community 29 - "useAuth"
Cohesion: 0.10
Nodes (18): backendStaging, backendZip, clientDist, __dirname, __filename, frontendZip, htaccessPath, publicHtaccess (+10 more)

### Community 30 - "WorkflowCanvas.tsx"
Cohesion: 0.07
Nodes (93): SendViaWhatsAppButton(), SendViaWhatsAppButtonProps, WhatsAppStatusLog, ProjectContext, ProjectContextType, ProjectProvider(), ProjectProviderProps, ContextualBillingPanel() (+85 more)

### Community 31 - "EntityDetailView.tsx"
Cohesion: 0.19
Nodes (26): convertLead(), createAccount(), createContact(), createDeal(), createLead(), deleteAccount(), deleteContact(), deleteDeal() (+18 more)

### Community 32 - "dependencies"
Cohesion: 0.07
Nodes (29): ClientPortalLayout, DashboardPage, LoginPage, McpServersPage, ProjectsPage, ProjectWorkspace, PublicBookingPage, PublicWebFormPage (+21 more)

### Community 33 - "devDependencies"
Cohesion: 0.11
Nodes (29): decryptVaultJson(), decryptVaultString(), DOMAIN_ENV_KEYS, EncryptionDomain, encryptVaultString(), resolveDomainVaultKey(), ByokProvider, calculateCreditsForTokens() (+21 more)

### Community 34 - "inventoryService.ts"
Cohesion: 0.16
Nodes (20): getRedisClient(), computeSyncHash(), createEcommerceAdapter(), buildEcommerceEchoKey(), clearLocalEchoFallback(), EcommerceReconcileSweepReport, hasOutboundEchoGuard(), localEchoFallback (+12 more)

### Community 35 - "useCatalog.ts"
Cohesion: 0.09
Nodes (41): RFC-1918, applyPoolingAndSslParams(), DatabasePoolConfig, DatabaseSslConfig, dbPoolConfig, getDatabasePoolConfig(), getDatabaseUrl(), APPROVED_SA_S3_REGIONS (+33 more)

### Community 36 - "Project"
Cohesion: 0.14
Nodes (13): 1. Executive Summary & Core Mission, 2. Architectural Pillars & Core Subsystems, 3.1. Pluggable 13-Module Architecture, 3.2. Dynamic Schema, Settings Hub & Visual Automation, 3.3. Enterprise Security, Hierarchy & Multi-Tenant Isolation, 3.4. Hybrid Agentic AI & POPIA-Aware MCP Integration, 3.5. Financial Governance, Payments & Accounting Integration, 3.6. External Stakeholder & Client Portal (+5 more)

### Community 37 - "test-phase3-api-socket-mcp.js"
Cohesion: 0.19
Nodes (21): createProjectTemplate(), deleteProjectTemplate(), getProjectTemplate(), getProjectTemplates(), instantiateProjectTemplate(), updateProjectTemplate(), createProjectTemplate(), deleteProjectTemplate() (+13 more)

### Community 38 - "DynamicFieldRenderer.tsx"
Cohesion: 0.14
Nodes (22): socialRouter, EscalateTaskPayload, InboundSocialPayload, LinkContactPayload, OutboundReplyPayload, SocialIntent, SocialInteractionModel, SocialInteractionStatus (+14 more)

### Community 39 - "settingsController.ts"
Cohesion: 0.22
Nodes (11): EntityBlocksViewer(), MassEditModal(), MassEditModalProps, EntityListView(), MODULE_SCHEMAS, SEGMENT_COLUMN_FIELD, CsvFieldDescriptor, downloadSafeCrmCsv() (+3 more)

### Community 40 - "AuthContext.tsx"
Cohesion: 0.40
Nodes (4): name, private, type, version

### Community 41 - "EntityModuleName"
Cohesion: 0.26
Nodes (9): DynamicFieldRenderer(), DynamicFieldRendererProps, formatDate(), getBadgeClasses(), toInputDate(), EntityBlocksViewerProps, InlineEditWrapper(), InlineEditWrapperProps (+1 more)

### Community 42 - "LineItemEditor.tsx"
Cohesion: 0.11
Nodes (16): AccountContextSummary, ExternalLlmInvokeFn, GeneratedTasksResult, generateTasksFromMeetingNotes(), setExternalLlmProvider(), summarizeAccountContext(), piiRedactor, POPIA_TENANT_NAMESPACE_BYTES (+8 more)

### Community 43 - "scripts"
Cohesion: 0.09
Nodes (24): allowedOriginSet, authLimiter, defaultDevOrigins, envOrigins, inboundWebhookLimiter, webhookJsonParser, runRecurringTasksCron(), timingSafeStringEqual() (+16 more)

### Community 44 - "Antigravity 2.0 & Antigravity IDE Development Context: cPanel Full-Stack Edition"
Cohesion: 0.26
Nodes (14): createDrawingSheet(), createRfi(), createSiteReport(), getDrawingSheets(), getProjectPhases(), getRfiLog(), getSiteReports(), getStudioCapacityHeatmap() (+6 more)

### Community 45 - "GanttChart.tsx"
Cohesion: 0.11
Nodes (19): axios, clsx, idb-keyval, lucide-react, dependencies, axios, clsx, idb-keyval (+11 more)

### Community 46 - "inspect-db.ts"
Cohesion: 0.33
Nodes (9): createPortfolio(), createRisk(), getPortfolios(), getResourceProfiles(), getRisks(), recalculateFinancials(), updateRisk(), upsertResourceProfile() (+1 more)

### Community 47 - "test-crm-conversion.js"
Cohesion: 0.33
Nodes (8): EcommercePlatform, enqueueEcommerceInboundJob(), getEcommerceInboundQueue(), ecommerceWebhookRouter, extractRawBodyBuffer(), handlePlatformWebhook(), normalizeHeaders(), parseJsonBody()

### Community 48 - "seed-and-test-crm.ts"
Cohesion: 0.27
Nodes (9): authenticatePortalSession(), authenticateTenant(), decodeBearerClaims(), requireRoles(), requireTenantAdmin(), Express, EXTERNAL_CLIENT_ROLE, Request (+1 more)

### Community 49 - "ecosystem.config.cjs"
Cohesion: 0.40
Nodes (4): Antigravity 2.0 & Antigravity IDE Development Context: cPanel Full-Stack Edition, Architectural Stack Matrix (Consolidated PostgreSQL Edition), Multi-Tenancy & Security Directives, Operational Control Model

### Community 50 - "package.json"
Cohesion: 0.40
Nodes (4): name, private, type, version

### Community 51 - "test-crm-conversion.js"
Cohesion: 0.32
Nodes (5): normalizeShopifyDomain(), ShopifyAdapter, toNumber(), trimOrUndefined(), decryptEcommerceCredentials()

### Community 52 - "package.json"
Cohesion: 0.33
Nodes (5): encryptVaultJson(), EcommerceCredentials, encryptEcommerceCredentials(), ShopifyCredentials, WooCommerceCredentials

### Community 53 - "graphify.md"
Cohesion: 0.13
Nodes (10): AvailabilitySettings(), AvailabilitySettingsProps, DAYS_OF_WEEK, BookingService, DEFAULT_WEEKLY_SCHEDULE, BookingFilters, BookingType, TimeSlot (+2 more)

### Community 54 - "graphify.md"
Cohesion: 0.25
Nodes (8): @prisma/client, @prisma/client, applyRlsMigrations(), __dirname, __filename, safeTarget, serverDir, splitSqlStatements()

### Community 55 - "seed-and-test-crm.ts"
Cohesion: 0.21
Nodes (9): FormSubmissionsModalProps, WebFormBuilderModalProps, FormSubmissionsModal, WebFormBuilderModal, formService, FormRoutingRule, FormSubmissionRecord, TargetModuleType (+1 more)

### Community 56 - "server.js"
Cohesion: 0.40
Nodes (3): __dirname, __filename, server

### Community 59 - "bcryptjs"
Cohesion: 0.36
Nodes (7): EmailTimelinePanel(), EmailTimelinePanelProps, NeedsReplyInboxDrawer(), EmailMessageRecord, EmailThreadRecord, formatWaitDuration(), MxDiscoveryResult

### Community 60 - "package-cpanel.js"
Cohesion: 0.17
Nodes (17): CurrencyContext, CurrencyContextType, CurrencyOption, CurrencyProvider(), CurrencyProviderProps, formatCurrencyAmount(), FormatCurrencyOptions, parseCurrency() (+9 more)

### Community 61 - "apply-rls-payments.ts"
Cohesion: 0.07
Nodes (49): buildRfcMessageId(), createEmailExchangeAdapter(), EmailExchangeAdapter, GoogleGmailAdapter, ImapSmtpAdapter, MicrosoftGraphAdapter, NormalizedInboundEmail, OutboundEmailRequest (+41 more)

### Community 62 - "LineItemEditor.tsx"
Cohesion: 0.07
Nodes (31): AccountEntity, AccountEntityType, AccountRating, BaseCRMEntity, ContactEntity, CRMEntity, CRMFieldType, DealEntity (+23 more)

### Community 63 - "zod"
Cohesion: 0.21
Nodes (4): BoundedTtlMap, CacheEntry, clearLocalIdempotencyStore(), clearPeachLocalTokenCache()

### Community 64 - "XeroAdapter"
Cohesion: 0.31
Nodes (8): createFolder(), createList(), createSpace(), DEFAULT_CLICK_APPS, DEFAULT_SPACE_STATUSES, getHierarchyTree(), nestTask(), hierarchyRouter

### Community 65 - "auditIntegrityService.ts"
Cohesion: 0.24
Nodes (11): AuditChainVerificationResult, AuditHashInput, BrokenAuditLink, buildSystemAuditPayload(), canonicalJsonStringify(), computeAuditRowHash(), CreateAuditTrailEntryInput, CreatePopiaAuditLogInput (+3 more)

### Community 67 - "NodeConfigDrawer.tsx"
Cohesion: 0.19
Nodes (10): isSupportedModule(), useSettings(), LayoutEditor(), HubCardProps, SettingsHub(), PicklistManagerView(), NodeConfigDrawer(), NodeConfigDrawerProps (+2 more)

### Community 68 - "test-workflow-dag-engine.js"
Cohesion: 0.40
Nodes (4): enqueueWorkflowEvent(), UpdateDealInput, updateDealWithEvents(), UpdateTaskInput

### Community 69 - "workflowRunner.ts"
Cohesion: 0.26
Nodes (10): generateToken(), getMe(), inviteUser(), inviteUserSchema, login(), loginSchema, register(), registerSchema (+2 more)

### Community 74 - "EntityEditView.tsx"
Cohesion: 0.26
Nodes (8): EntityEditView(), filterBlocksBySegment(), setEntityFieldValue(), buildCustomizedModuleLayout(), DEFAULT_MODULE_LAYOUTS, getModuleLayoutForSegment(), LEAD_SOURCE_OPTIONS, PicklistOption

### Community 81 - "popiaRoutes.ts"
Cohesion: 0.20
Nodes (9): consentMutationSchema, dsrEraseSchema, dsrExportSchema, INFORMATION_OFFICER_ROLES, popiaRouter, putPoliciesBodySchema, requireInformationOfficerOrAdmin(), retentionPolicyItemSchema (+1 more)

### Community 82 - "bookingRoutes.ts"
Cohesion: 0.13
Nodes (23): createBooking(), createBookingType(), createPublicBooking(), deleteBooking(), deleteBookingType(), getAvailability(), getBookingById(), getPublicBookingTypeMeta() (+15 more)

### Community 83 - "EntityListView.tsx"
Cohesion: 0.10
Nodes (34): getWhatsAppStatusForEntity(), getPopiaRetentionQueue(), extractClientIp(), approvalDecisionSchema, getPortalScope(), handleChangeRequestDecision(), handleQuoteDecision(), portalRouter (+26 more)

### Community 85 - "SocialPlatformsConfig.tsx"
Cohesion: 0.43
Nodes (7): DEFAULT_PLATFORM_IDS, DEFAULT_SOCIAL_PLATFORMS, DefaultPlatformSpec, formatPlatformLabel(), PlatformBadgeIcon(), SocialPlatformsConfig(), SocialPlatformConfig

### Community 86 - "ConvertDealModal.tsx"
Cohesion: 0.17
Nodes (11): tests/**/*, ./tsconfig.json, compilerOptions, noEmit, rootDir, exclude, extends, include (+3 more)

### Community 87 - "ppmRoutes.tsx"
Cohesion: 0.43
Nodes (4): evaluatePublicFormState(), getNumericValueForField(), parseSafeArithmetic(), PublicWebFormPage()

### Community 89 - "ecommerceWebhookRoutes.ts"
Cohesion: 0.14
Nodes (21): app, disconnectDatabase(), bootResidencyAudit, env, createRedisConnection(), disconnectRedis(), instantiateRedis(), redisConnectionOptions (+13 more)

### Community 91 - "mcpRoutes.ts"
Cohesion: 0.09
Nodes (64): cascadeProjectSchedule(), createChangeRequest(), createDocument(), generateInvoice(), getAnalyticsMetrics(), getClientPortalData(), getCriticalPath(), getDashboardSummary() (+56 more)

### Community 93 - "formController.ts"
Cohesion: 0.05
Nodes (90): createForm(), deleteForm(), getFormById(), getForms(), getFormSubmissions(), getPublicForm(), getTenantId(), simulateFormRoute() (+82 more)

### Community 94 - "vite"
Cohesion: 0.30
Nodes (6): EcommerceStoreContext, NormalizedOrder, findMetaValue(), toNumber(), trimOrUndefined(), WooCommerceAdapter

### Community 96 - "EntityListView.tsx"
Cohesion: 0.20
Nodes (18): getSharedWorkerBaseRedis(), EmailJobPayload, QUEUE_NAMES, ScheduledJobPayload, createAccountingSyncWorker(), createEcommerceReconcileWorker(), createEcommerceSyncWorker(), createEmailWorker() (+10 more)

### Community 98 - "apply-rls-social.ts"
Cohesion: 0.23
Nodes (10): buildMcpRateLimitKey(), consumeLocalFallbackBucket(), consumeMcpRateLimitToken(), LocalBucketState, localFallbackBuckets, mcpRateLimiterMiddleware(), RateLimitRedisEvalClient, resetMcpRateLimitBucket() (+2 more)

### Community 101 - "Shogun Projects: South African Market Localization & Sovereignty Addendum (`SA_LOCALIZATION_SPEC.md`)"
Cohesion: 0.14
Nodes (13): 1. Architectural Overview & Localization Topology, 2. Data Residency, Encryption & POPIA Infrastructure Controls, 3.1. Governance API & Role Guard, 3.2. Zero-Trust MCP PII Redaction Vault, 3. POPIA Governance, Data Subject Rights (DSR) & AI PII Redaction, 4.1. SARS VAT & Entity Validation, 4.2. B-BBEE Certificate Expiry Monitoring, 4. SARS Tax Invoicing, Multi-Currency ZAR Margin Protection & B-BBEE Compliance (+5 more)

### Community 105 - "WorkflowCanvas.tsx"
Cohesion: 0.13
Nodes (11): ActionNode, ConditionNode, DelayNode, TriggerNode, CallWebhookNode, CreateRecordNode, CreateTaskNode, SendEmailNode (+3 more)

### Community 109 - "SettingsLayout.tsx"
Cohesion: 0.28
Nodes (5): SettingsHeader(), SettingsHeaderProps, SETTINGS_CATEGORIES, SettingsCategory, SettingsSidebar()

## Knowledge Gaps
- **624 isolated node(s):** `name`, `private`, `version`, `type`, `dev` (+619 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `BoundedTtlMap` connect `zod` to `inventoryService.ts`, `index.ts`, `devDependencies`, `LineItemEditor.tsx`, `vite.config.ts`, `zod`, `formController.ts`?**
  _High betweenness centrality (0.331) - this node is a cross-community bridge._
- **Why does `LayoutEditor()` connect `NodeConfigDrawer.tsx` to `AutoNumberingConfig.tsx`, `package-cpanel.js`, `zod`?**
  _High betweenness centrality (0.271) - this node is a cross-community bridge._
- **Why does `useSettings()` connect `NodeConfigDrawer.tsx` to `dependencies`, `AuthContext.tsx`, `scripts`, `useFirestoreCRM.ts`, `settingsController.ts`, `dependencies`, `EntityEditView.tsx`, `AutoNumberingConfig.tsx`, `SocialPlatformsConfig.tsx`, `nodemailer`, `tailwind.config.js`, `package-cpanel.js`, `WorkflowCanvas.tsx`?**
  _High betweenness centrality (0.255) - this node is a cross-community bridge._
- **What connects `name`, `private`, `version` to the rest of the system?**
  _624 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `AuthContext.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05536723163841808 - nodes in this community are weakly interconnected._
- **Should `devDependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.10695187165775401 - nodes in this community are weakly interconnected._
- **Should `scripts` be split into smaller, more focused modules?**
  _Cohesion score 0.07802639127940333 - nodes in this community are weakly interconnected._