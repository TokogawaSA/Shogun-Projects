/**
 * Unified Multi-Module Settings, Customization & Governance Type Definitions
 * Shogun Projects 2.0 - Multi-Tenant PostgreSQL JSONB Architecture
 */

// ==========================================
// 1. Canonical 13 Application & Server Modules
// ==========================================

export type SupportedModule =
  | 'leads'
  | 'accounts'
  | 'contacts'
  | 'deals'
  | 'documentation'
  | 'projects'
  | 'tasks'
  | 'catalog'
  | 'quotes'
  | 'invoices'
  | 'bookings'
  | 'social'
  | 'accounting'
  | 'ecommerce';

export type ModuleName = SupportedModule | (string & {});
export type FieldName = string;

// ==========================================
// 2. System Configuration & Governance
// ==========================================

export interface CompanyDetails {
  name: string;
  domain: string;
  logoUrl?: string;
  timezone: string;
  currency: string;
  fiscalYearStart: string;
}

export type ActiveModules = Record<SupportedModule, boolean> & Record<string, boolean>;

export interface AutoNumberingRule {
  prefix: string;
  nextNumber: number;
  padZeroes: number;
}

export type AutoNumberingConfig = Record<SupportedModule, AutoNumberingRule> &
  Record<string, AutoNumberingRule>;

export type SharingAccessMode = 'private' | 'public_read_only' | 'public_read_write';
export type SharingAccessLevel = SharingAccessMode;

export interface DataSharingRule {
  module: SupportedModule;
  defaultAccess: SharingAccessMode;
  allowHierarchyRollup?: boolean;
  allowHierarchyOverride?: boolean;
  updatedAt?: string;
}

export type SharingRulesConfig = Record<SupportedModule, DataSharingRule> &
  Record<string, DataSharingRule>;

export interface NotificationChannelPref {
  id: string;
  label?: string;
  event?: string;
  description?: string;
  module?: SupportedModule | 'system';
  targetModule?: SupportedModule | 'system';
  inAppRealtime: boolean;
  emailAlert: boolean;
  webhookDispatch: boolean;
}

export interface ScheduledCronJobConfig {
  id: string;
  name: string;
  description?: string;
  cronExpression: string;
  targetModule: SupportedModule;
  actionType: 'run_workflow' | 'health_check' | 'recurring_tasks' | 'overdue_digest' | 'popia_sweep';
  workflowId?: string;
  isActive: boolean;
  lastRunAt?: string | null;
  lastStatus?: 'idle' | 'success' | 'failed';
}

export interface WebhookEndpointConfig {
  id: string;
  name: string;
  direction: 'inbound' | 'outbound';
  targetModule: SupportedModule;
  events: WorkflowTriggerType[];
  url: string;
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH';
  secretToken?: string;
  isActive: boolean;
  createdAt?: string;
  lastTriggeredAt?: string | null;
}

export type SystemPicklistsMap = Record<
  string, // `${module}.${fieldName}`
  string[]
>;

export interface StandardFieldOverride {
  label?: string;
  isRequired?: boolean;
  isHidden?: boolean;
  isReadOnly?: boolean;
  placeholder?: string;
  tooltip?: string;
  defaultValue?: any;
  sortOrder?: number;
  blockId?: string;
}

export type StandardFieldOverridesMap = Record<
  string, // moduleName
  Record<string, StandardFieldOverride> // fieldKey -> override
>;

export interface ModuleCustomizationOverride {
  label?: string;
  singularLabel?: string;
  shortLabel?: string;
  description?: string;
}

export type ModuleOverridesMap = Record<string, ModuleCustomizationOverride>;

export interface SocialPlatformConfig {
  id: string;
  label: string;
  enabled: boolean;
  handle?: string;
  accountId?: string;
  webhookUrl?: string;
  apiKeyMasked?: string;
  autoReplyEnabled?: boolean;
  pollingIntervalMinutes?: number;
  connectionStatus: 'connected' | 'disconnected' | 'needs_attention';
  lastSyncedAt?: string;
}

export type ThemeMode = 'dark' | 'light' | 'system';

export interface AppearanceConfig {
  themeMode: ThemeMode;
}

export interface SystemConfig {
  tenantId?: string;
  companyDetails: CompanyDetails;
  activeModules: ActiveModules;
  autoNumbering: AutoNumberingConfig;
  sharingRules?: SharingRulesConfig;
  notifications?: NotificationChannelPref[];
  cronJobs?: ScheduledCronJobConfig[];
  webhooks?: WebhookEndpointConfig[];
  systemPicklists?: SystemPicklistsMap;
  standardFieldOverrides?: StandardFieldOverridesMap;
  moduleOverrides?: ModuleOverridesMap;
  socialPlatforms?: SocialPlatformConfig[];
  appearance?: AppearanceConfig;
  updatedAt?: string;
  updatedBy?: string;
}

// ==========================================
// 3. RBAC Roles & Profiles
// ==========================================

export interface ModuleCrudPermissions {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
}

export type FieldPermissionLevel = 'read_write' | 'read_only' | 'hidden';

export interface Profile {
  id: string;
  name: string;
  description?: string;
  modulePermissions: Record<string, ModuleCrudPermissions>;
  fieldPermissions: Record<string, Record<FieldName, FieldPermissionLevel>>;
  createdAt?: string;
  updatedAt?: string;
}

export interface Role {
  id: string;
  name: string;
  parentRoleId: string | null;
  assignedProfileId: string;
  description?: string;
  createdAt?: string;
  updatedAt?: string;
}

// ==========================================
// 4. Module Custom Fields & Block Layouts
// ==========================================

export type FieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'currency'
  | 'picklist'
  | 'date'
  | 'boolean'
  | 'email'
  | 'phone'
  | 'url'
  | 'user';

export interface LayoutBlock {
  blockId: string;
  label: string;
  sortOrder: number;
  isCollapsible: boolean;
}

export interface CustomField {
  fieldId: string;
  blockId: string;
  label: string;
  type: FieldType;
  isRequired: boolean;
  isUnique: boolean;
  picklistValues?: string[];
  defaultValue?: any;
  placeholder?: string;
  sortOrder: number;
}

export interface ModuleSchema {
  id?: string;
  moduleName: ModuleName;
  blocks: LayoutBlock[];
  fields: CustomField[];
  standardFieldOverrides?: Record<string, StandardFieldOverride>;
  updatedAt?: string;
}

// ==========================================
// 5. Workflow Rules & Execution Telemetry
// ==========================================

export type WorkflowConditionOperator =
  | 'equals'
  | 'not_equals'
  | 'greater_than'
  | 'less_than'
  | 'contains'
  | 'not_contains'
  | 'starts_with'
  | 'in'
  | 'is_empty'
  | 'is_not_empty';

export type ConditionOperator = WorkflowConditionOperator;

export interface WorkflowCondition {
  field: string;
  operator: WorkflowConditionOperator;
  value: any;
}

export type WorkflowTriggerType =
  | 'on_create'
  | 'on_update'
  | 'on_stage_change'
  | 'on_delete'
  | 'on_form_submit'
  | 'on_inbound_webhook'
  | 'time_based_cron';

export interface WorkflowAction {
  type:
  | 'send_email'
  | 'create_task'
  | 'update_field'
  | 'create_record'
  | 'trigger_project_template'
  | 'send_notification'
  | 'call_webhook';
  config?: Record<string, any>;
  [key: string]: any;
}

export interface WorkflowRule {
  id: string;
  title: string;
  name?: string;
  description?: string;
  targetModule: SupportedModule;
  triggerType: WorkflowTriggerType;
  conditions: WorkflowCondition[];
  actions: WorkflowAction[];
  isActive: boolean;
  graphData?: {
    id?: string;
    trigger?: {
      id: string;
      type: 'event_trigger';
      module: SupportedModule;
      event: WorkflowTriggerType;
      fromStage?: string;
      targetStage?: string;
      cronExpression?: string;
      label?: string;
    };
    nodes: any[];
    edges: any[];
  } | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface WorkflowExecutionLog {
  id: string;
  workflowId: string;
  workflowTitle: string;
  workflowName?: string;
  targetModule: string;
  triggerType: string;
  entityId?: string;
  status: 'success' | 'failed' | 'skipped';
  executedNodeIds: string[];
  actionsPerformed: Array<{
    nodeId: string;
    type: string;
    details: any;
  }>;
  durationMs?: number;
  isSimulation?: boolean;
  error?: string;
  timestamp: string;
  executedAt?: string;
}

// ==========================================
// 6. Email Gateway & Templates
// ==========================================

export type EmailProvider = 'smtp' | 'sendgrid' | 'mailgun';

export interface SmtpSettings {
  host: string;
  port: number;
  secure?: boolean;
  username: string;
  password?: string;
  encryption?: 'tls' | 'ssl' | 'none';
}

export interface EmailConfig {
  provider: EmailProvider;
  senderName: string;
  senderEmail: string;
  apiKey?: string;
  domain?: string;
  smtp?: SmtpSettings;
  updatedAt?: string;
  updatedBy?: string;
}

export interface EmailTemplate {
  id: string;
  name: string;
  targetModule: SupportedModule;
  module?: SupportedModule;
  subject: string;
  htmlBody: string;
  bodyHtml?: string;
  createdAt?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface TenantUser {
  id: string;
  uid?: string;
  email: string;
  displayName?: string;
  name?: string;
  role?: string;
  profileId?: string;
  isActive?: boolean;
}

export interface UnifiedAuditRecord {
  id: string;
  source: 'system_audit' | 'audit_trail' | 'entity_activity' | 'workflow_run';
  actor: string;
  action: string;
  module: string;
  entityType?: string;
  entityId: string;
  description: string;
  status: 'success' | 'failed' | 'info';
  metadata?: any;
  timestamp: string;
}
