# Graph Report - Shogun Projects  (2026-11-30)

## Corpus Check
- 293 files · ~274,124 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1983 nodes · 4814 edges · 95 communities (84 shown, 11 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 60 edges (avg confidence: 0.5)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `cd36e88c`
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
- catalogController.ts
- ConvertDealModal.tsx
- projectManagementService.ts
- ecommerceWebhookRoutes.ts
- mcpRoutes.ts
- DealKanbanBoard.tsx
- SettingsLayout.tsx
- EntityListView.tsx
- EntityEditView.tsx
- Shogun Projects: South African Market Localization & Sovereignty Addendum (`SA_LOCALIZATION_SPEC.md`)

## God Nodes (most connected - your core abstractions)
1. `useSettings()` - 59 edges
2. `withTenantTx()` - 56 edges
3. `useAuth()` - 56 edges
4. `apiClient` - 44 edges
5. `dispatchModuleWorkflowEvent()` - 37 edges
6. `SupportedModule` - 34 edges
7. `createRedisConnection()` - 32 edges
8. `getTenantId()` - 27 edges
9. `useCurrency()` - 26 edges
10. `InvoiceSystemView()` - 23 edges

## Surprising Connections (you probably didn't know these)
- `SidebarNavItem` --references--> `SupportedModule`  [EXTRACTED]
  src/components/Sidebar.tsx → src/types/settings.ts
- `ProjectContextType` --references--> `Project`  [EXTRACTED]
  src/context/ProjectContext.tsx → src/types/index.ts
- `PicklistTarget` --references--> `SupportedModule`  [EXTRACTED]
  src/modules/settings/views/CustomizationViews.tsx → src/types/settings.ts
- `NodeConfigDrawerProps` --references--> `SupportedModule`  [EXTRACTED]
  src/modules/settings/workflow-builder/NodeConfigDrawer.tsx → src/types/settings.ts
- `WorkflowCanvasProps` --references--> `SupportedModule`  [EXTRACTED]
  src/modules/settings/workflow-builder/WorkflowCanvas.tsx → src/types/settings.ts

## Import Cycles
- None detected.

## Communities (95 total, 11 thin omitted)

### Community 0 - "AuthContext.tsx"
Cohesion: 0.08
Nodes (35): AppLayout(), resolveGuardedModule(), Header(), AuthContext, AuthContextType, AuthProvider(), AuthProviderProps, TenantInfo (+27 more)

### Community 1 - "crm.ts"
Cohesion: 0.14
Nodes (16): Sidebar(), SidebarNavItem, isSupportedModule(), MODULE_LIST, useSettings(), EmailTemplateEditor(), AutoNumberingConfigView(), LayoutEditor() (+8 more)

### Community 2 - "index.js"
Cohesion: 0.15
Nodes (29): convertLead(), createAccount(), createContact(), createDeal(), createLead(), deleteAccount(), deleteContact(), deleteDeal() (+21 more)

### Community 3 - "index.ts"
Cohesion: 0.13
Nodes (22): runTests(), generateToken(), getMe(), inviteUser(), inviteUserSchema, login(), loginSchema, register() (+14 more)

### Community 4 - "devDependencies"
Cohesion: 0.07
Nodes (33): useEntityRecord(), UseEntityRecordResult, AccountEntity, AccountEntityType, AccountRating, BaseCRMEntity, ContactEntity, CRMEntity (+25 more)

### Community 5 - "scripts"
Cohesion: 0.08
Nodes (66): ModuleCustomFieldsSection(), COLOR_OPTIONS, ColumnConfigModal(), ColumnConfigModalProps, CreateTaskModal(), CreateTaskModalProps, COLUMN_COLORS, PRIORITY_META (+58 more)

### Community 6 - "useFirestoreCRM.ts"
Cohesion: 0.11
Nodes (29): ModuleCustomFieldsSectionProps, RawModuleRegistryDefinition, WorkflowBuilderModal(), WorkflowBuilderModalProps, WorkflowListView(), SupportedModule, WorkflowCondition, WorkflowExecutionLog (+21 more)

### Community 7 - "compilerOptions"
Cohesion: 0.09
Nodes (35): RFC-4122, consentMutationSchema, dsrEraseSchema, dsrExportSchema, INFORMATION_OFFICER_ROLES, popiaRouter, putPoliciesBodySchema, requireInformationOfficerOrAdmin() (+27 more)

### Community 8 - "App.tsx"
Cohesion: 0.06
Nodes (63): convertQuoteToTaxInvoice(), createPriceBook(), createProduct(), createTaxInvoice(), deleteProduct(), deleteQuote(), deleteTaxInvoice(), extractInvoiceMetaPayload() (+55 more)

### Community 9 - "settings.ts"
Cohesion: 0.12
Nodes (7): groupTasksBy(), hierarchicalSample, mockSpaces, mockTasks, PRIORITY_BUCKET_DEFS, PRIORITY_ORDER, STATUS_BUCKET_DEFS

### Community 10 - "dependencies"
Cohesion: 0.19
Nodes (18): EntityHeader(), EntityHeaderProps, EntityLookupModal(), EntityLookupModalProps, ActivityItem, EntitySummaryWidget(), EntitySummaryWidgetProps, RelatedListsNav() (+10 more)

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
Cohesion: 0.06
Nodes (62): ALL_SUPPORTED_MODULES, buildDefaultActiveModules(), buildDefaultAutoNumbering(), buildDefaultCronJobs(), buildDefaultNotifications(), buildDefaultSharingRules(), buildDefaultSystemPicklists(), buildDefaultWebhooks() (+54 more)

### Community 16 - "SettingsLayout.tsx"
Cohesion: 0.12
Nodes (17): autoprefixer, devDependencies, autoprefixer, postcss, tailwindcss, @types/node, @types/react, typescript (+9 more)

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
Cohesion: 0.13
Nodes (33): createDrawingSheet(), createRfi(), createSiteReport(), getDrawingSheets(), getProjectPhases(), getRfiLog(), getSiteReports(), getStudioCapacityHeatmap() (+25 more)

### Community 26 - "tailwind.config.js"
Cohesion: 0.17
Nodes (20): EscalateToTaskModal(), EscalateToTaskModalProps, LinkContactModal(), LinkContactModalProps, AVAILABLE_PLATFORMS, ListeningRulesModal(), ListeningRulesModalProps, SocialListeningHub() (+12 more)

### Community 27 - "vite.config.ts"
Cohesion: 0.09
Nodes (27): EcommerceEntityType, EcommercePlatform, EcommercePlatformAdapter, EcommerceStoreContext, EcommerceSyncDirection, getHeaderIgnoreCase(), IncrementalSyncResult, NormalizedAddress (+19 more)

### Community 28 - "zod"
Cohesion: 0.14
Nodes (20): disconnectRedis(), AccountingSyncJobPayload, clearPeachLocalTokenCache(), computePeachWebhookSignature(), createCheckoutSession(), CreatePeachCheckoutOptions, generateMerchantTransactionId(), getPeachEndpoints() (+12 more)

### Community 29 - "useAuth"
Cohesion: 0.10
Nodes (17): backendStaging, backendZip, clientDist, __dirname, __filename, frontendZip, htaccessPath, publicHtaccess (+9 more)

### Community 30 - "WorkflowCanvas.tsx"
Cohesion: 0.07
Nodes (90): CatalogListView(), ContextualBillingPanel(), ContextualBillingPanelProps, DocumentPartiesAndDatesSection(), DocumentPartiesAndDatesSectionProps, DocumentPreviewCard(), DocumentPreviewCardProps, CatalogStats (+82 more)

### Community 31 - "EntityDetailView.tsx"
Cohesion: 0.07
Nodes (70): createForm(), deleteForm(), getFormById(), getForms(), getFormSubmissions(), getPublicForm(), getTenantId(), simulateFormRoute() (+62 more)

### Community 32 - "dependencies"
Cohesion: 0.09
Nodes (25): Account360Summary, RoleHierarchyTree(), TenantUserRecord, UserManagementView(), AccountingProvider, VatCodeMap, OutgoingEmailConfig(), MODULE_LABELS (+17 more)

### Community 33 - "devDependencies"
Cohesion: 0.18
Nodes (7): builtTree, contextMap, evaluateAllConditions(), evaluateCondition(), flatRolesSample, resolvedOutput, sampleDeal

### Community 34 - "inventoryService.ts"
Cohesion: 0.17
Nodes (3): gateway, mockAccountData, MockSocketGateway

### Community 35 - "useCatalog.ts"
Cohesion: 0.16
Nodes (20): getRedisClient(), computeSyncHash(), createEcommerceAdapter(), buildEcommerceEchoKey(), clearLocalEchoFallback(), EcommerceReconcileSweepReport, hasOutboundEchoGuard(), localEchoFallback (+12 more)

### Community 36 - "Project"
Cohesion: 0.15
Nodes (12): 1. Executive Summary & Core Mission, 2. Architectural Pillars & Core Subsystems, 3.1. Pluggable Module Architecture, 3.2. Dynamic Schema & Layout Customization, 3.3. Enterprise Security & Hierarchy (VTiger / Salesforce Model), 3.4. Hybrid Agentic AI & MCP Integration, 3.5. Financial Scope & Cost/Margin Governance, 3.6. External Stakeholder & Client Portal (+4 more)

### Community 38 - "DynamicFieldRenderer.tsx"
Cohesion: 0.13
Nodes (22): socialRouter, EscalateTaskPayload, InboundSocialPayload, LinkContactPayload, OutboundReplyPayload, SocialIntent, SocialInteractionModel, SocialInteractionStatus (+14 more)

### Community 39 - "settingsController.ts"
Cohesion: 0.14
Nodes (19): handleGenerateTasks(), handleSummarizeAccount(), AccountContextSummary, ExternalLlmInvokeFn, GeneratedTasksResult, generateTasksFromMeetingNotes(), setExternalLlmProvider(), summarizeAccountContext() (+11 more)

### Community 40 - "AuthContext.tsx"
Cohesion: 0.40
Nodes (4): name, private, type, version

### Community 41 - "EntityModuleName"
Cohesion: 0.20
Nodes (9): BackgroundProps, Connection, ControlsProps, Edge, HandleProps, Node, Position, ReactFlowProps (+1 more)

### Community 43 - "scripts"
Cohesion: 0.09
Nodes (19): app, authLimiter, defaultDevOrigins, envOrigins, runRecurringTasksCron(), publicBookingRouter, calendarRouter, catalogRouter (+11 more)

### Community 44 - "Antigravity 2.0 & Antigravity IDE Development Context: cPanel Full-Stack Edition"
Cohesion: 0.27
Nodes (7): extractCustomFields(), IdMapper, loadSourceDataset(), normalizeTimestamp(), prisma, runETLMigration(), SourceDataset

### Community 45 - "GanttChart.tsx"
Cohesion: 0.12
Nodes (17): axios, clsx, dependencies, axios, clsx, react, react-dom, react-router-dom (+9 more)

### Community 47 - "test-crm-conversion.js"
Cohesion: 0.33
Nodes (5): __dirname, distDir, __filename, MIME_TYPES, server

### Community 48 - "seed-and-test-crm.ts"
Cohesion: 0.21
Nodes (14): createAccountingAdapter(), AccountingDomainEventName, enqueueAccountingSyncJob(), getAccountingSyncQueue(), accountingRouter, retrySyncSchema, upsertConnectionSchema, AccountingSyncExecutionRecord (+6 more)

### Community 49 - "ecosystem.config.cjs"
Cohesion: 0.40
Nodes (4): Antigravity 2.0 & Antigravity IDE Development Context: cPanel Full-Stack Edition, Architectural Stack Matrix (Consolidated PostgreSQL Edition), Multi-Tenancy & Security Directives, Operational Control Model

### Community 50 - "package.json"
Cohesion: 0.14
Nodes (20): CurrencyContext, CurrencyContextType, CurrencyOption, CurrencyProvider(), CurrencyProviderProps, formatCurrencyAmount(), FormatCurrencyOptions, parseCurrency() (+12 more)

### Community 52 - "package.json"
Cohesion: 0.13
Nodes (18): buildRedactionRedisKey(), isValidLuhn(), isValidSouthAfricanId(), loadVaultRecord(), localEphemeralVault, persistVaultRecord(), PiiRedactorOptions, PiiTokenCategory (+10 more)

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
Cohesion: 0.18
Nodes (5): ActionNode, ConditionNode, DelayNode, TriggerNode, WorkflowCanvasProps

### Community 60 - "package-cpanel.js"
Cohesion: 0.10
Nodes (39): RFC-1918, getDatabasePoolConfig(), getDatabaseUrl(), APPROVED_SA_S3_REGIONS, DataResidencyRegion, EnvConfig, envSchema, evaluateDataResidency() (+31 more)

### Community 61 - "apply-rls-payments.ts"
Cohesion: 0.11
Nodes (22): accountingSyncQueue, DealStageUpdatedPayload, defaultJobOptions, EcommerceInboundJobPayload, ecommerceInboundQueue, ecommerceReconcileQueue, emailQueue, enqueueEcommerceInboundJob() (+14 more)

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
Cohesion: 0.19
Nodes (21): createProjectTemplate(), deleteProjectTemplate(), getProjectTemplate(), getProjectTemplates(), instantiateProjectTemplate(), updateProjectTemplate(), createProjectTemplate(), deleteProjectTemplate() (+13 more)

### Community 69 - "workflowRunner.ts"
Cohesion: 0.19
Nodes (19): AuditReport, runCrmAudit(), getWorkflowQueue(), broadcastToTenant(), createWorkflowWorker(), evaluateCustomWorkflows(), processDealStageUpdated(), processTaskStatusChanged() (+11 more)

### Community 74 - "formController.ts"
Cohesion: 0.32
Nodes (5): normalizeShopifyDomain(), ShopifyAdapter, toNumber(), trimOrUndefined(), decryptEcommerceCredentials()

### Community 79 - "popiaDsrService.ts"
Cohesion: 0.47
Nodes (5): EntityBlocksViewer(), EntityBlocksViewerProps, EntityListView(), getEntityFieldValue(), BlockLayout

### Community 81 - "settings.ts"
Cohesion: 0.07
Nodes (16): __dirname, __filename, __dirname, __filename, __dirname, __filename, __dirname, __filename (+8 more)

### Community 82 - "bookingRoutes.ts"
Cohesion: 0.13
Nodes (22): createBooking(), createBookingType(), createPublicBooking(), deleteBooking(), deleteBookingType(), getAvailability(), getBookingById(), getPublicBookingTypeMeta() (+14 more)

### Community 83 - "EntityListView.tsx"
Cohesion: 0.24
Nodes (10): disconnectDatabase(), bootResidencyAudit, env, app, handleShutdown(), server, handleShutdown(), server (+2 more)

### Community 85 - "catalogController.ts"
Cohesion: 0.15
Nodes (25): createRedisConnection(), EmailJobPayload, enqueueEmailJob(), getEcommerceReconcileQueue(), getEmailQueue(), QUEUE_NAMES, ScheduledJobPayload, BbbeeExpirySweepReport (+17 more)

### Community 86 - "ConvertDealModal.tsx"
Cohesion: 0.17
Nodes (11): tests/**/*, ./tsconfig.json, compilerOptions, noEmit, rootDir, exclude, extends, include (+3 more)

### Community 87 - "projectManagementService.ts"
Cohesion: 0.26
Nodes (10): projectManagementService, ClientChangeRequestItem, CriticalPathData, PmAnalyticsMetrics, ProjectDocumentItem, ProjectInvoiceItem, ResourceWorkloadItem, TimesheetItem (+2 more)

### Community 89 - "ecommerceWebhookRoutes.ts"
Cohesion: 0.33
Nodes (9): createPortfolio(), createRisk(), getPortfolios(), getResourceProfiles(), getRisks(), recalculateFinancials(), updateRisk(), upsertResourceProfile() (+1 more)

### Community 91 - "mcpRoutes.ts"
Cohesion: 0.09
Nodes (63): cascadeProjectSchedule(), createChangeRequest(), createDocument(), generateInvoice(), getAnalyticsMetrics(), getClientPortalData(), getCriticalPath(), getDocuments() (+55 more)

### Community 92 - "DealKanbanBoard.tsx"
Cohesion: 0.17
Nodes (11): AuditTrailEntry, ExpenseCategory, ExpenseEntry, ExpenseStatus, Portfolio, ProjectBudget, ResourceProfile, RiskCategory (+3 more)

### Community 93 - "SettingsLayout.tsx"
Cohesion: 0.28
Nodes (6): SettingsHeader(), SettingsHeaderProps, SETTINGS_CATEGORIES, SettingsCategory, SettingsSidebar(), SettingsLayout()

### Community 96 - "EntityListView.tsx"
Cohesion: 0.31
Nodes (7): DynamicFieldRendererProps, MassEditModal(), MassEditModalProps, MODULE_SCHEMAS, SEGMENT_COLUMN_FIELD, FieldDefinition, PicklistOption

### Community 97 - "EntityEditView.tsx"
Cohesion: 0.26
Nodes (8): EntityDetailView(), EntityEditView(), filterBlocksBySegment(), setEntityFieldValue(), buildCustomizedModuleLayout(), DEFAULT_MODULE_LAYOUTS, getModuleLayoutForSegment(), LEAD_SOURCE_OPTIONS

## Knowledge Gaps
- **566 isolated node(s):** `name`, `private`, `version`, `type`, `dev` (+561 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **11 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `apiClient` connect `dependencies` to `AuthContext.tsx`, `EntityListView.tsx`, `EntityEditView.tsx`, `crm.ts`, `devDependencies`, `scripts`, `useFirestoreCRM.ts`, `dependencies`, `compilerOptions`, `LayoutEditor.tsx`, `settingsRoutes.tsx`, `package.json`, `projectManagementService.ts`, `nodemailer`, `tailwind.config.js`, `WorkflowCanvas.tsx`?**
  _High betweenness centrality (0.016) - this node is a cross-community bridge._
- **Why does `withTenantTx()` connect `App.tsx` to `index.js`, `useCatalog.ts`, `workflowRunner.ts`, `DynamicFieldRenderer.tsx`, `settingsController.ts`, `compilerOptions`, `scripts`, `seed-and-test-crm.ts`, `catalogController.ts`, `vite-env.d.ts`, `mcpRoutes.ts`, `zod`?**
  _High betweenness centrality (0.016) - this node is a cross-community bridge._
- **Why does `useAuth()` connect `AuthContext.tsx` to `EntityListView.tsx`, `crm.ts`, `EntityEditView.tsx`, `dependencies`, `scripts`, `useFirestoreCRM.ts`, `dependencies`, `settingsRoutes.tsx`, `popiaDsrService.ts`, `nodemailer`, `tailwind.config.js`, `SettingsLayout.tsx`, `WorkflowCanvas.tsx`?**
  _High betweenness centrality (0.012) - this node is a cross-community bridge._
- **What connects `name`, `private`, `version` to the rest of the system?**
  _566 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `AuthContext.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07568027210884354 - nodes in this community are weakly interconnected._
- **Should `crm.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.13852813852813853 - nodes in this community are weakly interconnected._
- **Should `index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.12807881773399016 - nodes in this community are weakly interconnected._