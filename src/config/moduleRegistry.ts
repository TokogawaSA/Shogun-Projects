import {
  ActiveModules,
  AutoNumberingConfig,
  DataSharingRule,
  FieldType,
  NotificationChannelPref,
  ScheduledCronJobConfig,
  SharingRulesConfig,
  SupportedModule,
  SystemPicklistsMap,
  WebhookEndpointConfig,
  WorkflowTriggerType,
} from '../types/settings';

export interface RawStandardModuleFieldMeta {
  name: string;
  label: string;
  type: FieldType | 'reference';
  isRequired?: boolean;
  isReadOnly?: boolean;
  isStageOrStatus?: boolean;
  picklistKey?: string; // `${module}.${field}`
  placeholder?: string;
  tooltip?: string;
  defaultValue?: any;
}

export interface StandardModuleFieldMeta extends RawStandardModuleFieldMeta {
  key: string;
}

export interface EffectiveStandardFieldMeta extends StandardModuleFieldMeta {
  defaultLabel: string;
  defaultIsRequired: boolean;
  defaultIsReadOnly: boolean;
  isHidden: boolean;
  sortOrder: number;
  isCustomized: boolean;
}

export interface ModuleSystemPicklistMeta {
  key: string; // `${module}.${field}`
  field: string;
  label: string;
  description: string;
  defaultValues: string[];
}

export interface RawModuleRegistryDefinition {
  id: SupportedModule;
  label: string;
  singularLabel: string;
  shortLabel: string;
  category: 'crm' | 'delivery' | 'commerce' | 'engagement' | 'integrations';
  sourceScope?: 'frontend' | 'server' | 'fullstack';
  description: string;
  routePath: string;
  accentColor: string;
  stageField?: string;
  numberField: string;
  primaryDisplayField?: string;
  defaultAutoNumbering: {
    prefix: string;
    nextNumber: number;
    padZeroes: number;
  };
  supportedTriggers: WorkflowTriggerType[];
  standardFields: RawStandardModuleFieldMeta[];
  systemPicklists: ModuleSystemPicklistMeta[];
  samplePayload: Record<string, any>;
}

export interface ModuleRegistryDefinition extends Omit<RawModuleRegistryDefinition, 'standardFields' | 'primaryDisplayField'> {
  primaryDisplayField: string;
  standardFields: StandardModuleFieldMeta[];
  defaultPicklists: Record<string, string[]>;
}

export type ModuleMetadata = ModuleRegistryDefinition;

export const ALL_SUPPORTED_MODULES: SupportedModule[] = [
  'leads',
  'accounts',
  'contacts',
  'deals',
  'documentation',
  'projects',
  'tasks',
  'catalog',
  'quotes',
  'invoices',
  'bookings',
  'social',
  'accounting',
  'ecommerce',
];

export function isSupportedModule(value: string | null | undefined): value is SupportedModule {
  return Boolean(value && (ALL_SUPPORTED_MODULES as string[]).includes(value));
}

const RAW_MODULE_REGISTRY: Record<SupportedModule, RawModuleRegistryDefinition> = {
  leads: {
    id: 'leads',
    label: 'Leads & Prospects',
    singularLabel: 'Lead',
    shortLabel: 'Leads',
    category: 'crm',
    description: 'Inbound B2B/B2C prospect capture, qualification scoring, and atomic CRM conversion.',
    routePath: '/crm/leads',
    accentColor: 'text-rose-400 bg-rose-500/10 border-rose-500/25',
    stageField: 'leadStatus',
    numberField: 'leadNumber',
    defaultAutoNumbering: { prefix: 'LEA-', nextNumber: 1001, padZeroes: 5 },
    supportedTriggers: ['on_create', 'on_update', 'on_stage_change', 'on_delete', 'on_form_submit', 'on_inbound_webhook', 'time_based_cron'],
    standardFields: [
      { name: 'leadNumber', label: 'Lead Number', type: 'text' },
      { name: 'firstName', label: 'First Name', type: 'text', isRequired: true },
      { name: 'lastName', label: 'Last Name', type: 'text', isRequired: true },
      { name: 'company', label: 'Company', type: 'text', isRequired: true },
      { name: 'title', label: 'Job Title', type: 'text' },
      { name: 'email', label: 'Email', type: 'email', isRequired: true },
      { name: 'phone', label: 'Phone', type: 'phone' },
      { name: 'mobile', label: 'Mobile', type: 'phone' },
      { name: 'leadStatus', label: 'Lead Status', type: 'picklist', isStageOrStatus: true, picklistKey: 'leads.leadStatus' },
      { name: 'leadSource', label: 'Lead Source', type: 'picklist', picklistKey: 'leads.leadSource' },
      { name: 'rating', label: 'Rating', type: 'picklist', picklistKey: 'leads.rating' },
      { name: 'industry', label: 'Industry', type: 'text' },
      { name: 'annualRevenue', label: 'Annual Revenue', type: 'currency' },
      { name: 'city', label: 'City', type: 'text' },
      { name: 'country', label: 'Country', type: 'text' },
      { name: 'assignedUserId', label: 'Assigned User', type: 'user' },
    ],
    systemPicklists: [
      {
        key: 'leads.leadStatus',
        field: 'leadStatus',
        label: 'Lead Qualification Statuses',
        description: 'Lifecycle qualification states for inbound leads.',
        defaultValues: ['unqualified', 'contacted', 'pre_qualified', 'attempted_contact', 'converted', 'lost'],
      },
      {
        key: 'leads.leadSource',
        field: 'leadSource',
        label: 'Lead Acquisition Sources',
        description: 'Attribution channels for leads and deals.',
        defaultValues: ['web_site', 'cold_call', 'existing_customer', 'self_generated', 'partner', 'social_media', 'whatsapp', 'referral', 'other'],
      },
      {
        key: 'leads.rating',
        field: 'rating',
        label: 'Lead Temperature Rating',
        description: 'Urgency and qualification temperature.',
        defaultValues: ['hot', 'warm', 'cold'],
      },
    ],
    samplePayload: {
      leadNumber: 'LEA-01001',
      firstName: 'Thabo',
      lastName: 'Mokoena',
      company: 'Kalahari Logistics (Pty) Ltd',
      email: 'thabo@kalaharilogistics.co.za',
      leadStatus: 'pre_qualified',
      leadSource: 'web_site',
      rating: 'hot',
      annualRevenue: 450000,
    },
  },

  accounts: {
    id: 'accounts',
    label: 'Client Accounts (CRM 360)',
    singularLabel: 'Account',
    shortLabel: 'Accounts',
    category: 'crm',
    description: 'Corporate & B2C client accounts, SA statutory CIPC/VAT/B-BBEE compliance, and Account 360 rollups.',
    routePath: '/crm/accounts',
    accentColor: 'text-purple-400 bg-purple-500/10 border-purple-500/25',
    stageField: 'accountType',
    numberField: 'accountNumber',
    defaultAutoNumbering: { prefix: 'ACC-', nextNumber: 5001, padZeroes: 4 },
    supportedTriggers: ['on_create', 'on_update', 'on_stage_change', 'on_delete', 'on_form_submit', 'on_inbound_webhook', 'time_based_cron'],
    standardFields: [
      { name: 'accountNumber', label: 'Account Number', type: 'text' },
      { name: 'accountName', label: 'Account Name', type: 'text', isRequired: true },
      { name: 'domain', label: 'Domain', type: 'text' },
      { name: 'email', label: 'Primary Email', type: 'email' },
      { name: 'primaryPhone', label: 'Primary Phone', type: 'phone' },
      { name: 'industry', label: 'Industry', type: 'picklist', picklistKey: 'accounts.industry' },
      { name: 'accountType', label: 'Account Type', type: 'picklist', isStageOrStatus: true, picklistKey: 'accounts.accountType' },
      { name: 'rating', label: 'Account Rating', type: 'picklist', picklistKey: 'accounts.rating' },
      { name: 'annualRevenue', label: 'Annual Revenue', type: 'currency' },
      { name: 'vatRegistrationNumber', label: 'SARS VAT Number', type: 'text' },
      { name: 'cipcRegistrationNumber', label: 'CIPC Registration', type: 'text' },
      { name: 'bbbeeLevel', label: 'B-BBEE Level', type: 'number' },
      { name: 'billingCity', label: 'Billing City', type: 'text' },
      { name: 'billingCountry', label: 'Billing Country', type: 'text' },
      { name: 'assignedUserId', label: 'Account Owner', type: 'user' },
    ],
    systemPicklists: [
      {
        key: 'accounts.accountType',
        field: 'accountType',
        label: 'Account Relationship Types',
        description: 'Classification of juristic or individual accounts.',
        defaultValues: ['prospect', 'customer', 'partner', 'vendor', 'reseller', 'individual', 'consumer'],
      },
      {
        key: 'accounts.industry',
        field: 'industry',
        label: 'Account Industries',
        description: 'Standard sector classifications.',
        defaultValues: ['Architecture & Engineering', 'Construction', 'Financial Services', 'Technology', 'Manufacturing', 'Retail', 'Public Sector', 'Other'],
      },
      {
        key: 'accounts.rating',
        field: 'rating',
        label: 'Account Health / Rating',
        description: 'Engagement tier rating.',
        defaultValues: ['hot', 'warm', 'cold'],
      },
    ],
    samplePayload: {
      accountNumber: 'ACC-5001',
      accountName: 'Apex Structural Holdings',
      domain: 'apexstructural.co.za',
      email: 'procurement@apexstructural.co.za',
      industry: 'Architecture & Engineering',
      accountType: 'customer',
      rating: 'hot',
      annualRevenue: 2400000,
      bbbeeLevel: 1,
    },
  },

  contacts: {
    id: 'contacts',
    label: 'Contacts & Stakeholders',
    singularLabel: 'Contact',
    shortLabel: 'Contacts',
    category: 'crm',
    description: 'Stakeholder directory, reporting hierarchies, POPIA consent linkage, and communication history.',
    routePath: '/crm/contacts',
    accentColor: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
    numberField: 'contactNumber',
    defaultAutoNumbering: { prefix: 'CON-', nextNumber: 8001, padZeroes: 4 },
    supportedTriggers: ['on_create', 'on_update', 'on_delete', 'on_form_submit', 'on_inbound_webhook', 'time_based_cron'],
    standardFields: [
      { name: 'contactNumber', label: 'Contact Number', type: 'text' },
      { name: 'salutation', label: 'Salutation', type: 'picklist', picklistKey: 'contacts.salutation' },
      { name: 'firstName', label: 'First Name', type: 'text', isRequired: true },
      { name: 'lastName', label: 'Last Name', type: 'text', isRequired: true },
      { name: 'accountId', label: 'Account ID', type: 'reference' },
      { name: 'email', label: 'Email', type: 'email', isRequired: true },
      { name: 'phone', label: 'Phone', type: 'phone' },
      { name: 'mobile', label: 'Mobile', type: 'phone' },
      { name: 'jobTitle', label: 'Job Title', type: 'text' },
      { name: 'department', label: 'Department', type: 'picklist', picklistKey: 'contacts.department' },
      { name: 'isPrimaryContact', label: 'Primary Contact', type: 'boolean' },
      { name: 'mailingCity', label: 'City', type: 'text' },
      { name: 'mailingCountry', label: 'Country', type: 'text' },
      { name: 'assignedUserId', label: 'Assigned User', type: 'user' },
    ],
    systemPicklists: [
      {
        key: 'contacts.department',
        field: 'department',
        label: 'Contact Departments',
        description: 'Functional departments for client stakeholders.',
        defaultValues: ['Executive', 'Procurement', 'Finance', 'Engineering', 'Operations', 'Legal', 'IT'],
      },
      {
        key: 'contacts.salutation',
        field: 'salutation',
        label: 'Salutations',
        description: 'Honorific prefixes.',
        defaultValues: ['Mr.', 'Ms.', 'Mrs.', 'Dr.', 'Prof.', 'Adv.'],
      },
    ],
    samplePayload: {
      contactNumber: 'CON-8001',
      firstName: 'Naledi',
      lastName: 'Dlamini',
      email: 'naledi@apexstructural.co.za',
      jobTitle: 'Head of Capital Projects',
      department: 'Executive',
      isPrimaryContact: true,
    },
  },

  deals: {
    id: 'deals',
    label: 'Deals & Revenue Pipeline',
    singularLabel: 'Deal',
    shortLabel: 'Deals',
    category: 'crm',
    description: 'Multi-stage commercial opportunities, weighted revenue forecasting, and Closed-Won project provisioning.',
    routePath: '/crm/deals',
    accentColor: 'text-amber-400 bg-amber-500/10 border-amber-500/25',
    stageField: 'stage',
    numberField: 'dealNumber',
    defaultAutoNumbering: { prefix: 'DEAL-', nextNumber: 1001, padZeroes: 5 },
    supportedTriggers: ['on_create', 'on_update', 'on_stage_change', 'on_delete', 'on_form_submit', 'on_inbound_webhook', 'time_based_cron'],
    standardFields: [
      { name: 'dealNumber', label: 'Deal Number', type: 'text' },
      { name: 'dealName', label: 'Deal Name', type: 'text', isRequired: true },
      { name: 'accountId', label: 'Account ID', type: 'reference', isRequired: true },
      { name: 'contactId', label: 'Primary Contact ID', type: 'reference' },
      { name: 'amount', label: 'Deal Value', type: 'currency', isRequired: true },
      { name: 'stage', label: 'Pipeline Stage', type: 'picklist', isStageOrStatus: true, picklistKey: 'deals.stage' },
      { name: 'probability', label: 'Win Probability (%)', type: 'number' },
      { name: 'dealType', label: 'Deal Type', type: 'picklist', picklistKey: 'deals.dealType' },
      { name: 'closingDate', label: 'Expected Close Date', type: 'date', isRequired: true },
      { name: 'leadSource', label: 'Lead Source', type: 'picklist', picklistKey: 'leads.leadSource' },
      { name: 'lostReason', label: 'Lost Reason', type: 'text' },
      { name: 'assignedUserId', label: 'Deal Owner', type: 'user' },
    ],
    systemPicklists: [
      {
        key: 'deals.stage',
        field: 'stage',
        label: 'Sales Pipeline Stages',
        description: 'Ordered deal progression stages across Kanban and CRM views.',
        defaultValues: [
          'prospecting',
          'qualification',
          'needs_analysis',
          'value_proposition',
          'proposal_price_quote',
          'negotiation_review',
          'closed_won',
          'closed_lost',
        ],
      },
      {
        key: 'deals.dealType',
        field: 'dealType',
        label: 'Commercial Deal Types',
        description: 'Revenue classification for opportunities.',
        defaultValues: ['new_business', 'existing_business', 'retainer_renewal', 'b2c_direct'],
      },
    ],
    samplePayload: {
      dealNumber: 'DEAL-01001',
      dealName: 'Sandton Mixed-Use Precinct Phase 2',
      amount: 350000,
      stage: 'closed_won',
      probability: 100,
      dealType: 'new_business',
      contact: { email: 'naledi@apexstructural.co.za' },
    },
  },

  documentation: {
    id: 'documentation',
    label: 'Documentation & Agreements',
    singularLabel: 'Document',
    shortLabel: 'Documentation',
    category: 'crm',
    description: 'Contractual agreements, NDAs, Terms & Conditions, MSAs, SLAs, SOWs, and POPIA DPAs linked to Accounts and Deals.',
    routePath: '/crm/documentation',
    accentColor: 'text-sky-400 bg-sky-500/10 border-sky-500/25',
    stageField: 'status',
    numberField: 'documentNumber',
    primaryDisplayField: 'title',
    defaultAutoNumbering: { prefix: 'DOC-', nextNumber: 1001, padZeroes: 4 },
    supportedTriggers: ['on_create', 'on_update', 'on_stage_change', 'on_delete'],
    standardFields: [
      { name: 'documentNumber', label: 'Document Number', type: 'text' },
      { name: 'title', label: 'Document Title', type: 'text', isRequired: true },
      { name: 'documentType', label: 'Document Type', type: 'picklist', isRequired: true, picklistKey: 'documentation.documentType' },
      { name: 'status', label: 'Lifecycle Status', type: 'picklist', isStageOrStatus: true, picklistKey: 'documentation.status' },
      { name: 'version', label: 'Version', type: 'text' },
      { name: 'accountId', label: 'Account', type: 'reference' },
      { name: 'dealId', label: 'Deal', type: 'reference' },
      { name: 'effectiveDate', label: 'Effective Date', type: 'date' },
      { name: 'expiryDate', label: 'Expiry / Renewal Date', type: 'date' },
      { name: 'signedDate', label: 'Signed Date', type: 'date' },
      { name: 'signatoryName', label: 'Client Signatory', type: 'text' },
      { name: 'signatoryEmail', label: 'Signatory Email', type: 'email' },
      { name: 'internalSignatory', label: 'Internal Signatory', type: 'text' },
    ],
    systemPicklists: [
      {
        key: 'documentation.documentType',
        field: 'documentType',
        label: 'Agreement & Document Types',
        description: 'Categories for legal and commercial CRM documentation.',
        defaultValues: [
          'contractual_agreement',
          'nda',
          'terms_and_conditions',
          'msa',
          'sla',
          'sow',
          'popia_dpa',
          'addendum',
          'other',
        ],
      },
      {
        key: 'documentation.status',
        field: 'status',
        label: 'Document Lifecycle Statuses',
        description: 'Execution and validity states for contracts and agreements.',
        defaultValues: [
          'draft',
          'pending_review',
          'sent_for_signature',
          'signed',
          'expired',
          'superseded',
          'terminated',
        ],
      },
    ],
    samplePayload: {
      documentNumber: 'DOC-1001',
      title: 'Mutual Non-Disclosure Agreement (NDA)',
      documentType: 'nda',
      status: 'signed',
      version: '1.0',
      signatoryName: 'Naledi Dlamini',
      signatoryEmail: 'naledi@apexstructural.co.za',
    },
  },

  projects: {
    id: 'projects',
    label: 'Projects & Workspaces',
    singularLabel: 'Project',
    shortLabel: 'Projects',
    category: 'delivery',
    description: 'Phase-gated project delivery workspaces, Gantt CPM timelines, SAST timesheets, and budgets.',
    routePath: '/projects',
    accentColor: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/25',
    stageField: 'status',
    numberField: 'code',
    defaultAutoNumbering: { prefix: 'PRJ-', nextNumber: 2001, padZeroes: 4 },
    supportedTriggers: ['on_create', 'on_update', 'on_stage_change', 'on_delete', 'on_form_submit', 'on_inbound_webhook', 'time_based_cron'],
    standardFields: [
      { name: 'code', label: 'Project Code', type: 'text' },
      { name: 'title', label: 'Project Title', type: 'text', isRequired: true },
      { name: 'description', label: 'Scope Description', type: 'textarea' },
      { name: 'ownerId', label: 'Project Lead', type: 'user', isRequired: true },
      { name: 'accountId', label: 'Client Account', type: 'reference' },
      { name: 'dealId', label: 'Originating Deal', type: 'reference' },
      { name: 'estimatedCost', label: 'Estimated Cost', type: 'currency' },
      { name: 'targetMultiplier', label: 'Target Net Multiplier', type: 'number' },
    ],
    systemPicklists: [
      {
        key: 'projects.phase',
        field: 'phase',
        label: 'Delivery Lifecycle Phases',
        description: 'Standard delivery phases / milestone gates.',
        defaultValues: ['Kickoff & Discovery', 'Schematic Design (SD)', 'Design Development (DD)', 'Construction Docs (CD)', 'QA & Handover'],
      },
      {
        key: 'projects.templateCategory',
        field: 'templateCategory',
        label: 'Template Categories',
        description: 'Categories for organizing reusable project templates and blueprints.',
        defaultValues: ['Delivery', 'Software', 'Onboarding', 'Marketing', 'AEC / Construction', 'Consulting', 'General'],
      },
    ],
    samplePayload: {
      code: 'PRJ-2001',
      title: 'Sandton Precinct Delivery',
      description: 'Full multidisciplinary architectural & engineering workspace',
      estimatedCost: 180000,
      targetMultiplier: 3.0,
    },
  },

  tasks: {
    id: 'tasks',
    label: 'Tasks & Milestones',
    singularLabel: 'Task',
    shortLabel: 'Tasks',
    category: 'delivery',
    description: 'Kanban execution boards, WBS dependencies, checklists, SAST billable time logs, and AI agent assignments.',
    routePath: '/pm',
    accentColor: 'text-sky-400 bg-sky-500/10 border-sky-500/25',
    stageField: 'status',
    numberField: 'taskNumber',
    defaultAutoNumbering: { prefix: 'TSK-', nextNumber: 9001, padZeroes: 5 },
    supportedTriggers: ['on_create', 'on_update', 'on_stage_change', 'on_delete', 'on_form_submit', 'on_inbound_webhook', 'time_based_cron'],
    standardFields: [
      { name: 'title', label: 'Task Title', type: 'text', isRequired: true },
      { name: 'description', label: 'Description', type: 'textarea' },
      { name: 'status', label: 'Board Status', type: 'picklist', isStageOrStatus: true, picklistKey: 'tasks.status' },
      { name: 'priority', label: 'Priority', type: 'picklist', picklistKey: 'tasks.priority' },
      { name: 'category', label: 'Category', type: 'picklist', picklistKey: 'tasks.category' },
      { name: 'assignedAgent', label: 'Assigned Agent', type: 'picklist', picklistKey: 'tasks.assignedAgent' },
      { name: 'assigneeId', label: 'Assignee', type: 'user' },
      { name: 'dueDate', label: 'Due Date', type: 'date' },
      { name: 'estimatedHours', label: 'Estimated Hours', type: 'number' },
      { name: 'actualHours', label: 'Actual Hours', type: 'number' },
      { name: 'progress', label: 'Completion (%)', type: 'number' },
      { name: 'accountId', label: 'CRM Account', type: 'reference' },
      { name: 'contactId', label: 'CRM Contact', type: 'reference' },
    ],
    systemPicklists: [
      {
        key: 'tasks.status',
        field: 'status',
        label: 'Task Board Columns / Statuses',
        description: 'Default workflow columns for project task boards.',
        defaultValues: ['todo', 'in_progress', 'review', 'done'],
      },
      {
        key: 'tasks.priority',
        field: 'priority',
        label: 'Task Priority Levels',
        description: 'Execution urgency tiers.',
        defaultValues: ['low', 'medium', 'high', 'urgent'],
      },
      {
        key: 'tasks.category',
        field: 'category',
        label: 'Task Workstream Categories',
        description: 'Classification tags for tasks.',
        defaultValues: ['Architecture', 'Engineering', 'Client Interface', 'QA & Audit', 'Operations', 'Social Escalation'],
      },
      {
        key: 'tasks.assignedAgent',
        field: 'assignedAgent',
        label: 'Autonomous Subagent Roles',
        description: 'Available human or MCP subagent assignees.',
        defaultValues: ['Human', 'Sentinel', 'Worker', 'Auditor', 'None'],
      },
    ],
    samplePayload: {
      title: 'Finalize Structural Engineering Sign-Off',
      status: 'review',
      priority: 'high',
      estimatedHours: 12,
      progress: 80,
    },
  },

  catalog: {
    id: 'catalog',
    label: 'Products & Services Catalog',
    singularLabel: 'Catalog Item',
    shortLabel: 'Catalog',
    category: 'commerce',
    description: 'Billable service rates, physical hardware SKUs, reorder thresholds, and recurring SLA tiers.',
    routePath: '/catalog',
    accentColor: 'text-violet-400 bg-violet-500/10 border-violet-500/25',
    stageField: 'category',
    numberField: 'sku',
    defaultAutoNumbering: { prefix: 'SKU-', nextNumber: 3001, padZeroes: 4 },
    supportedTriggers: ['on_create', 'on_update', 'on_delete', 'on_inbound_webhook', 'time_based_cron'],
    standardFields: [
      { name: 'sku', label: 'SKU / Service Code', type: 'text', isRequired: true },
      { name: 'name', label: 'Item Name', type: 'text', isRequired: true },
      { name: 'type', label: 'Item Type', type: 'picklist', picklistKey: 'catalog.type' },
      { name: 'category', label: 'Catalog Category', type: 'picklist', isStageOrStatus: true, picklistKey: 'catalog.category' },
      { name: 'unitPrice', label: 'Unit Price', type: 'currency', isRequired: true },
      { name: 'costPrice', label: 'Unit Cost', type: 'currency' },
      { name: 'taxRatePercent', label: 'Tax / VAT (%)', type: 'number' },
      { name: 'inventoryQty', label: 'Stock Quantity', type: 'number' },
      { name: 'reorderLevel', label: 'Reorder Threshold', type: 'number' },
      { name: 'billingFrequency', label: 'Billing Frequency', type: 'picklist', picklistKey: 'catalog.billingFrequency' },
      { name: 'isActive', label: 'Active in Catalog', type: 'boolean' },
    ],
    systemPicklists: [
      {
        key: 'catalog.category',
        field: 'category',
        label: 'Catalog Item Categories',
        description: 'Grouping categories in Products & Services and Quote Builder.',
        defaultValues: ['General', 'Consulting & Advisory', 'Architectural Design', 'Software & SaaS', 'Hardware & Equipment', 'Managed SLA'],
      },
      {
        key: 'catalog.type',
        field: 'type',
        label: 'Catalog Item Types',
        description: 'Physical stock vs service deliverable.',
        defaultValues: ['product', 'service'],
      },
      {
        key: 'catalog.billingFrequency',
        field: 'billingFrequency',
        label: 'Billing Frequencies',
        description: 'Recurrence cadence for services and subscriptions.',
        defaultValues: ['one_time', 'monthly', 'quarterly', 'annual'],
      },
    ],
    samplePayload: {
      sku: 'SKU-3001',
      name: 'Principal Architectural Advisory (Hourly)',
      type: 'service',
      category: 'Consulting & Advisory',
      unitPrice: 2250,
      costPrice: 850,
      taxRatePercent: 15,
      isActive: true,
    },
  },

  quotes: {
    id: 'quotes',
    label: 'Quotes & Proposals',
    singularLabel: 'Quote',
    shortLabel: 'Quotes',
    category: 'commerce',
    description: 'Itemized commercial quotations, 15% SARS VAT modes, margin governance, and quote-to-invoice conversion.',
    routePath: '/catalog/quotes',
    accentColor: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/25',
    stageField: 'status',
    numberField: 'quoteNumber',
    defaultAutoNumbering: { prefix: 'QUO-', nextNumber: 1001, padZeroes: 4 },
    supportedTriggers: ['on_create', 'on_update', 'on_stage_change', 'on_delete', 'on_inbound_webhook', 'time_based_cron'],
    standardFields: [
      { name: 'quoteNumber', label: 'Quote Number', type: 'text' },
      { name: 'title', label: 'Quote Title', type: 'text', isRequired: true },
      { name: 'status', label: 'Quote Status', type: 'picklist', isStageOrStatus: true, picklistKey: 'quotes.status' },
      { name: 'accountId', label: 'Client Account', type: 'reference' },
      { name: 'dealId', label: 'Linked Deal', type: 'reference' },
      { name: 'projectId', label: 'Linked Project', type: 'reference' },
      { name: 'currency', label: 'Currency', type: 'text' },
      { name: 'taxMode', label: 'SARS VAT Mode', type: 'picklist', picklistKey: 'quotes.taxMode' },
      { name: 'subtotalExclVat', label: 'Subtotal (Excl VAT)', type: 'currency' },
      { name: 'vatAmount', label: 'VAT Amount', type: 'currency' },
      { name: 'totalInclVat', label: 'Grand Total (Incl VAT)', type: 'currency' },
      { name: 'marginPercent', label: 'Profit Margin (%)', type: 'number' },
      { name: 'validUntil', label: 'Valid Until', type: 'date' },
    ],
    systemPicklists: [
      {
        key: 'quotes.status',
        field: 'status',
        label: 'Quotation Lifecycle Statuses',
        description: 'Approval states for commercial quotations.',
        defaultValues: ['draft', 'presented', 'approved', 'rejected', 'converted'],
      },
      {
        key: 'quotes.taxMode',
        field: 'taxMode',
        label: 'SARS VAT Tax Modes',
        description: 'Tax calculation modes for quotes and invoices.',
        defaultValues: ['EXCLUSIVE', 'INCLUSIVE', 'ZERO_RATED', 'EXEMPT'],
      },
    ],
    samplePayload: {
      quoteNumber: 'QUO-1001',
      title: 'Phase 1 Architectural Scope Quotation',
      status: 'approved',
      currency: 'ZAR',
      subtotalExclVat: 120000,
      vatAmount: 18000,
      totalInclVat: 138000,
      marginPercent: 42,
    },
  },

  invoices: {
    id: 'invoices',
    label: 'Tax Invoices & Billing',
    singularLabel: 'Tax Invoice',
    shortLabel: 'Invoices',
    category: 'commerce',
    description: 'SARS s20 compliant Tax Invoices, Peach Payments V2 settlements, and Sage SA / Xero GL sync.',
    routePath: '/catalog/invoices',
    accentColor: 'text-teal-400 bg-teal-500/10 border-teal-500/25',
    stageField: 'status',
    numberField: 'invoiceNumber',
    defaultAutoNumbering: { prefix: 'INV-', nextNumber: 1001, padZeroes: 4 },
    supportedTriggers: ['on_create', 'on_update', 'on_stage_change', 'on_delete', 'on_inbound_webhook', 'time_based_cron'],
    standardFields: [
      { name: 'invoiceNumber', label: 'Invoice Number', type: 'text' },
      { name: 'status', label: 'Invoice Status', type: 'picklist', isStageOrStatus: true, picklistKey: 'invoices.status' },
      { name: 'accountId', label: 'Client Account', type: 'reference' },
      { name: 'projectId', label: 'Linked Project', type: 'reference' },
      { name: 'quoteId', label: 'Source Quote', type: 'reference' },
      { name: 'currency', label: 'Currency', type: 'text' },
      { name: 'subtotalExclVat', label: 'Subtotal (Excl VAT)', type: 'currency' },
      { name: 'vatAmount', label: 'VAT Amount', type: 'currency' },
      { name: 'totalInclVat', label: 'Total (Incl VAT)', type: 'currency' },
      { name: 'amountPaid', label: 'Amount Paid', type: 'currency' },
      { name: 'dueDate', label: 'Due Date', type: 'date', isRequired: true },
    ],
    systemPicklists: [
      {
        key: 'invoices.status',
        field: 'status',
        label: 'Tax Invoice Statuses',
        description: 'Lifecycle states for SARS Tax Invoices.',
        defaultValues: ['DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'VOID'],
      },
      {
        key: 'invoices.paymentMethod',
        field: 'paymentMethod',
        label: 'Accepted Payment Methods',
        description: 'Supported settlement methods when recording invoice payments.',
        defaultValues: ['EFT', 'CARD', 'PAYSHAP', 'CAPITECPAY', 'CASH', 'OTHER'],
      },
    ],
    samplePayload: {
      invoiceNumber: 'INV-1001',
      status: 'ISSUED',
      currency: 'ZAR',
      subtotalExclVat: 120000,
      vatAmount: 18000,
      totalInclVat: 138000,
      amountPaid: 0,
    },
  },

  bookings: {
    id: 'bookings',
    label: 'Scheduler & Bookings',
    singularLabel: 'Booking',
    shortLabel: 'Bookings',
    category: 'engagement',
    description: 'Team availability slots, public client booking pages, meeting links, and CRM/Project activity linkage.',
    routePath: '/scheduler',
    accentColor: 'text-pink-400 bg-pink-500/10 border-pink-500/25',
    stageField: 'status',
    numberField: 'bookingNumber',
    defaultAutoNumbering: { prefix: 'BKG-', nextNumber: 1001, padZeroes: 4 },
    supportedTriggers: ['on_create', 'on_update', 'on_stage_change', 'on_delete', 'on_inbound_webhook', 'time_based_cron'],
    standardFields: [
      { name: 'title', label: 'Session Title', type: 'text', isRequired: true },
      { name: 'status', label: 'Booking Status', type: 'picklist', isStageOrStatus: true, picklistKey: 'bookings.status' },
      { name: 'guestName', label: 'Guest Name', type: 'text', isRequired: true },
      { name: 'guestEmail', label: 'Guest Email', type: 'email', isRequired: true },
      { name: 'guestPhone', label: 'Guest Phone', type: 'phone' },
      { name: 'startTime', label: 'Start Time', type: 'date', isRequired: true },
      { name: 'durationMinutes', label: 'Duration (Min)', type: 'number' },
      { name: 'locationType', label: 'Meeting Channel', type: 'picklist', picklistKey: 'bookings.locationType' },
      { name: 'hostUserId', label: 'Host User', type: 'user' },
      { name: 'projectId', label: 'Linked Project', type: 'reference' },
      { name: 'accountId', label: 'Linked Account', type: 'reference' },
    ],
    systemPicklists: [
      {
        key: 'bookings.status',
        field: 'status',
        label: 'Booking Session Statuses',
        description: 'Appointment lifecycle states.',
        defaultValues: ['scheduled', 'confirmed', 'completed', 'rescheduled', 'cancelled', 'no_show'],
      },
      {
        key: 'bookings.locationType',
        field: 'locationType',
        label: 'Meeting Location Channels',
        description: 'Conferencing or physical location options.',
        defaultValues: ['google_meet', 'zoom', 'teams', 'phone', 'in_person'],
      },
    ],
    samplePayload: {
      title: 'Executive Architecture Review',
      status: 'confirmed',
      guestName: 'Naledi Dlamini',
      guestEmail: 'naledi@apexstructural.co.za',
      durationMinutes: 45,
      locationType: 'google_meet',
    },
  },

  social: {
    id: 'social',
    label: 'Social Listening & Engagement',
    singularLabel: 'Social Mention',
    shortLabel: 'Social',
    category: 'engagement',
    description: 'Multi-platform brand mention ingestion, sentiment & intent scoring, thread replies, and task/CRM escalation.',
    routePath: '/social',
    accentColor: 'text-orange-400 bg-orange-500/10 border-orange-500/25',
    stageField: 'status',
    numberField: 'interactionNumber',
    defaultAutoNumbering: { prefix: 'SOC-', nextNumber: 1001, padZeroes: 5 },
    supportedTriggers: ['on_create', 'on_update', 'on_stage_change', 'on_inbound_webhook', 'time_based_cron'],
    standardFields: [
      { name: 'platform', label: 'Social Platform', type: 'picklist', picklistKey: 'social.platform' },
      { name: 'authorName', label: 'Author Name', type: 'text' },
      { name: 'authorHandle', label: 'Author Handle', type: 'text' },
      { name: 'content', label: 'Post Content', type: 'textarea' },
      { name: 'sentiment', label: 'Sentiment', type: 'picklist', picklistKey: 'social.sentiment' },
      { name: 'intent', label: 'Detected Intent', type: 'picklist', picklistKey: 'social.intent' },
      { name: 'urgency', label: 'Urgency Tier', type: 'picklist', picklistKey: 'social.urgency' },
      { name: 'status', label: 'Triage Status', type: 'picklist', isStageOrStatus: true, picklistKey: 'social.status' },
      { name: 'linkedContactId', label: 'Linked Contact', type: 'reference' },
      { name: 'escalatedTaskId', label: 'Escalated Task', type: 'reference' },
    ],
    systemPicklists: [
      {
        key: 'social.status',
        field: 'status',
        label: 'Social Triage Statuses',
        description: 'Triage workflow states for inbound social interactions.',
        defaultValues: ['new', 'in_progress', 'replied', 'escalated', 'resolved', 'ignored'],
      },
      {
        key: 'social.urgency',
        field: 'urgency',
        label: 'Social Urgency Levels',
        description: 'Response SLA urgency tiers.',
        defaultValues: ['low', 'medium', 'high', 'critical'],
      },
      {
        key: 'social.platform',
        field: 'platform',
        label: 'Monitored Social Platforms',
        description: 'Enabled social channels.',
        defaultValues: ['twitter', 'linkedin', 'facebook', 'instagram', 'reddit', 'youtube', 'whatsapp'],
      },
      {
        key: 'social.intent',
        field: 'intent',
        label: 'Detected Intent Classifications',
        description: 'NLP intent buckets for mentions.',
        defaultValues: ['support_issue', 'purchase_intent', 'praise', 'general'],
      },
      {
        key: 'social.sentiment',
        field: 'sentiment',
        label: 'Sentiment Classifications',
        description: 'Polarity labels.',
        defaultValues: ['positive', 'neutral', 'negative'],
      },
    ],
    samplePayload: {
      platform: 'linkedin',
      authorName: 'Sipho Nkosi',
      authorHandle: '@siphonkosi',
      content: 'Urgent issue accessing our project milestone invoice portal — need support!',
      sentiment: 'negative',
      intent: 'support_issue',
      urgency: 'critical',
      status: 'new',
    },
  },

  accounting: {
    id: 'accounting',
    label: 'Accounting Sync (Sage SA & Xero)',
    singularLabel: 'Accounting Connection',
    shortLabel: 'Accounting',
    category: 'integrations',
    sourceScope: 'server',
    description: 'Outbound general ledger sync for Sage Business Cloud SA and Xero, SARS 15% VAT tax-type mapping, and settlement reconciliation.',
    routePath: '/settings/system/accounting',
    accentColor: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
    stageField: 'syncStatus',
    numberField: 'externalAccountingId',
    defaultAutoNumbering: { prefix: 'GL-', nextNumber: 1001, padZeroes: 5 },
    supportedTriggers: ['on_create', 'on_update', 'on_stage_change', 'on_inbound_webhook', 'time_based_cron'],
    standardFields: [
      { name: 'provider', label: 'Accounting Provider', type: 'picklist', isRequired: true, picklistKey: 'accounting.provider' },
      { name: 'isActive', label: 'Sync Active', type: 'boolean' },
      { name: 'defaultSalesAccountCode', label: 'Default Sales GL Code', type: 'text', isRequired: true, placeholder: '200' },
      { name: 'defaultVatTaxTypeId', label: 'Default SARS VAT Tax Code', type: 'picklist', picklistKey: 'accounting.vatTaxCode' },
      { name: 'syncEvent', label: 'Trigger Domain Event', type: 'picklist', picklistKey: 'accounting.syncEvent' },
      { name: 'syncStatus', label: 'Last Sync Status', type: 'picklist', isStageOrStatus: true, picklistKey: 'accounting.syncStatus' },
      { name: 'externalAccountingId', label: 'External Ledger ID', type: 'text' },
      { name: 'companyName', label: 'Connected Ledger Organization', type: 'text' },
      { name: 'taxMode', label: 'Default Tax Mode', type: 'picklist', picklistKey: 'quotes.taxMode' },
      { name: 'lastSyncedAt', label: 'Last Synced At', type: 'date' },
    ],
    systemPicklists: [
      {
        key: 'accounting.provider',
        field: 'provider',
        label: 'Accounting GL Providers',
        description: 'Supported outbound accounting adapters in server/src/modules/accounting.',
        defaultValues: ['SAGE_ZA', 'XERO'],
      },
      {
        key: 'accounting.vatTaxCode',
        field: 'defaultVatTaxTypeId',
        label: 'SARS VAT Tax Type Codes',
        description: 'Mapped provider VAT tax codes for standard 15%, zero-rated, and exempt lines.',
        defaultValues: ['OUTPUT3', 'ZERORATEDOUTPUT', 'EXEMPTOUTPUT', '1', '2', '3'],
      },
      {
        key: 'accounting.syncEvent',
        field: 'syncEvent',
        label: 'Accounting Sync Events',
        description: 'Domain events dispatched to the accounting BullMQ worker.',
        defaultValues: ['invoice.issued', 'invoice.paid', 'expense.approved'],
      },
      {
        key: 'accounting.syncStatus',
        field: 'syncStatus',
        label: 'Accounting Sync Statuses',
        description: 'Execution statuses for outbound ledger sync jobs.',
        defaultValues: ['idle', 'queued', 'synced', 'retrying', 'failed'],
      },
    ],
    samplePayload: {
      provider: 'SAGE_ZA',
      isActive: true,
      defaultSalesAccountCode: '200',
      defaultVatTaxTypeId: 'OUTPUT3',
      syncEvent: 'invoice.issued',
      syncStatus: 'synced',
      externalAccountingId: 'GL-01001',
    },
  },

  ecommerce: {
    id: 'ecommerce',
    label: 'E-Commerce Sync (Shopify & WooCommerce)',
    singularLabel: 'Store Connection',
    shortLabel: 'E-Commerce',
    category: 'integrations',
    sourceScope: 'server',
    description: 'Bi-directional Shopify & WooCommerce order ingestion, customer normalization, 2-way inventory push, and fulfillment project provisioning.',
    routePath: '/settings/customization/modules',
    accentColor: 'text-fuchsia-400 bg-fuchsia-500/10 border-fuchsia-500/25',
    stageField: 'fulfillmentStatus',
    numberField: 'orderNumber',
    defaultAutoNumbering: { prefix: 'ORD-', nextNumber: 1001, padZeroes: 5 },
    supportedTriggers: ['on_create', 'on_update', 'on_stage_change', 'on_inbound_webhook', 'time_based_cron'],
    standardFields: [
      { name: 'platform', label: 'E-Commerce Platform', type: 'picklist', isRequired: true, picklistKey: 'ecommerce.platform' },
      { name: 'storeName', label: 'Store Name', type: 'text', isRequired: true },
      { name: 'storeUrl', label: 'Store URL', type: 'url', isRequired: true },
      { name: 'syncDirection', label: 'Sync Direction', type: 'picklist', picklistKey: 'ecommerce.syncDirection' },
      { name: 'autoCreateInvoices', label: 'Auto-Create SARS Tax Invoices', type: 'boolean' },
      { name: 'fulfillmentProjectTemplateId', label: 'Fulfillment Project Template', type: 'reference' },
      { name: 'orderNumber', label: 'External Order Number', type: 'text' },
      { name: 'financialStatus', label: 'Financial Status', type: 'picklist', picklistKey: 'ecommerce.financialStatus' },
      { name: 'fulfillmentStatus', label: 'Fulfillment Status', type: 'picklist', isStageOrStatus: true, picklistKey: 'ecommerce.fulfillmentStatus' },
      { name: 'currency', label: 'Store Currency', type: 'text' },
      { name: 'totalAmount', label: 'Order Total', type: 'currency' },
      { name: 'isActive', label: 'Store Sync Active', type: 'boolean' },
    ],
    systemPicklists: [
      {
        key: 'ecommerce.platform',
        field: 'platform',
        label: 'E-Commerce Store Platforms',
        description: 'Supported storefront adapters in server/src/modules/ecommerce.',
        defaultValues: ['SHOPIFY', 'WOOCOMMERCE'],
      },
      {
        key: 'ecommerce.syncDirection',
        field: 'syncDirection',
        label: 'Inventory Sync Modes',
        description: 'Inbound order capture vs bi-directional stock sync.',
        defaultValues: ['ONE_WAY_TO_CRM', 'TWO_WAY_INVENTORY'],
      },
      {
        key: 'ecommerce.financialStatus',
        field: 'financialStatus',
        label: 'Order Financial Statuses',
        description: 'Normalized payment states for inbound storefront orders.',
        defaultValues: ['paid', 'pending', 'partially_paid', 'refunded', 'voided'],
      },
      {
        key: 'ecommerce.fulfillmentStatus',
        field: 'fulfillmentStatus',
        label: 'Order Fulfillment Statuses',
        description: 'Delivery and service fulfillment states for e-commerce orders.',
        defaultValues: ['unfulfilled', 'partial', 'fulfilled', 'restocked'],
      },
    ],
    samplePayload: {
      platform: 'SHOPIFY',
      storeName: 'Shogunate Flagship Store',
      storeUrl: 'https://shogunate-store.myshopify.com',
      syncDirection: 'TWO_WAY_INVENTORY',
      autoCreateInvoices: true,
      orderNumber: 'ORD-01001',
      financialStatus: 'paid',
      fulfillmentStatus: 'unfulfilled',
      currency: 'ZAR',
      totalAmount: 18500,
      isActive: true,
    },
  },
};

const PRIMARY_DISPLAY_FIELDS: Record<SupportedModule, string> = {
  leads: 'lastName',
  accounts: 'accountName',
  contacts: 'lastName',
  deals: 'dealName',
  documentation: 'title',
  projects: 'title',
  tasks: 'title',
  catalog: 'name',
  quotes: 'title',
  invoices: 'invoiceNumber',
  bookings: 'title',
  social: 'authorHandle',
  accounting: 'provider',
  ecommerce: 'storeName',
};

export const MODULE_REGISTRY: Record<SupportedModule, ModuleRegistryDefinition> = Object.fromEntries(
  ALL_SUPPORTED_MODULES.map((mod) => {
    const raw = RAW_MODULE_REGISTRY[mod];
    const defaultPicklists: Record<string, string[]> = {};
    for (const pl of raw.systemPicklists) {
      defaultPicklists[pl.field] = [...pl.defaultValues];
    }
    const enriched: ModuleRegistryDefinition = {
      ...raw,
      primaryDisplayField: raw.primaryDisplayField || PRIMARY_DISPLAY_FIELDS[mod],
      standardFields: raw.standardFields.map((sf) => ({
        ...sf,
        key: sf.name,
      })),
      defaultPicklists,
    };
    return [mod, enriched];
  })
) as Record<SupportedModule, ModuleRegistryDefinition>;

export const MODULE_LIST: ModuleRegistryDefinition[] = ALL_SUPPORTED_MODULES.map(
  (mod) => MODULE_REGISTRY[mod]
);

export function buildDefaultActiveModules(): ActiveModules {
  const map: Record<string, boolean> = {};
  for (const mod of ALL_SUPPORTED_MODULES) {
    map[mod] = true;
  }
  return map as ActiveModules;
}

export function buildDefaultAutoNumbering(): AutoNumberingConfig {
  const map: Record<string, any> = {};
  for (const mod of ALL_SUPPORTED_MODULES) {
    map[mod] = { ...MODULE_REGISTRY[mod].defaultAutoNumbering };
  }
  return map as AutoNumberingConfig;
}

export function buildDefaultSharingRules(): SharingRulesConfig {
  const map: Record<string, DataSharingRule> = {};
  for (const mod of ALL_SUPPORTED_MODULES) {
    const def = MODULE_REGISTRY[mod];
    map[mod] = {
      module: mod,
      defaultAccess: def.category === 'crm' ? 'private' : 'public_read_write',
      allowHierarchyRollup: true,
      allowHierarchyOverride: true,
    };
  }
  return map as SharingRulesConfig;
}

export function buildDefaultSystemPicklists(): SystemPicklistsMap {
  const map: SystemPicklistsMap = {};
  for (const mod of ALL_SUPPORTED_MODULES) {
    for (const pl of MODULE_REGISTRY[mod].systemPicklists) {
      map[pl.key] = [...pl.defaultValues];
    }
  }
  return map;
}

export function buildDefaultNotifications(): NotificationChannelPref[] {
  return [
    {
      id: 'notif_lead_capture',
      label: 'Inbound Lead & Web Form Routing',
      event: 'Inbound Lead & Web Form Routing',
      description: 'Notify assigned reps when new leads or web form submissions arrive.',
      module: 'leads',
      targetModule: 'leads',
      inAppRealtime: true,
      emailAlert: true,
      webhookDispatch: false,
    },
    {
      id: 'notif_deal_won',
      label: 'Deal Stage & Closed-Won Handover',
      event: 'Deal Stage & Closed-Won Handover',
      description: 'Broadcast pipeline stage wins and automatic project workspace provisioning.',
      module: 'deals',
      targetModule: 'deals',
      inAppRealtime: true,
      emailAlert: true,
      webhookDispatch: true,
    },
    {
      id: 'notif_task_assignment',
      label: 'Task Assignment & Milestone Gates',
      event: 'Task Assignment & Milestone Gates',
      description: 'Alert assignees on task creation, status changes, and overdue milestones.',
      module: 'tasks',
      targetModule: 'tasks',
      inAppRealtime: true,
      emailAlert: false,
      webhookDispatch: false,
    },
    {
      id: 'notif_quote_invoice',
      label: 'Quote Approval & Tax Invoice Settlement',
      event: 'Quote Approval & Tax Invoice Settlement',
      description: 'Alert finance & account owners when quotes are approved or invoices paid.',
      module: 'invoices',
      targetModule: 'invoices',
      inAppRealtime: true,
      emailAlert: true,
      webhookDispatch: true,
    },
    {
      id: 'notif_booking_confirmed',
      label: 'Client Scheduler & Booking Confirmations',
      event: 'Client Scheduler & Booking Confirmations',
      description: 'Send calendar session alerts for new, rescheduled, or cancelled bookings.',
      module: 'bookings',
      targetModule: 'bookings',
      inAppRealtime: true,
      emailAlert: true,
      webhookDispatch: false,
    },
    {
      id: 'notif_social_crisis',
      label: 'Critical Social Mention Escalations',
      event: 'Critical Social Mention Escalations',
      description: 'Real-time alert when negative or critical-urgency social mentions are ingested.',
      module: 'social',
      targetModule: 'social',
      inAppRealtime: true,
      emailAlert: true,
      webhookDispatch: true,
    },
    {
      id: 'notif_accounting_sync_failure',
      label: 'Accounting GL Sync Failures (Sage SA / Xero)',
      event: 'Accounting GL Sync Failures (Sage SA / Xero)',
      description: 'Notify finance admins if an outbound Tax Invoice or Expense sync fails.',
      module: 'accounting',
      targetModule: 'accounting',
      inAppRealtime: true,
      emailAlert: true,
      webhookDispatch: true,
    },
    {
      id: 'notif_ecommerce_order',
      label: 'E-Commerce Order & Inventory Sync Alerts',
      event: 'E-Commerce Order & Inventory Sync Alerts',
      description: 'Alert operations when Shopify or WooCommerce orders trigger fulfillment.',
      module: 'ecommerce',
      targetModule: 'ecommerce',
      inAppRealtime: true,
      emailAlert: false,
      webhookDispatch: true,
    },
  ];
}

export function buildDefaultCronJobs(): ScheduledCronJobConfig[] {
  return [
    {
      id: 'cron_daily_client_health',
      name: 'Daily Account Health & B-BBEE Expiry Check',
      cronExpression: '0 2 * * *',
      targetModule: 'accounts',
      actionType: 'health_check',
      isActive: true,
      lastStatus: 'idle',
    },
    {
      id: 'cron_recurring_tasks',
      name: 'Recurring Sprint & Maintenance Task Generator',
      cronExpression: '0 6 * * *',
      targetModule: 'tasks',
      actionType: 'recurring_tasks',
      isActive: true,
      lastStatus: 'idle',
    },
    {
      id: 'cron_overdue_invoices',
      name: 'Overdue Tax Invoice & Quote Expiry Digest',
      cronExpression: '0 8 * * 1-5',
      targetModule: 'invoices',
      actionType: 'overdue_digest',
      isActive: true,
      lastStatus: 'idle',
    },
  ];
}

export function buildDefaultWebhooks(): WebhookEndpointConfig[] {
  return [
    {
      id: 'wh_inbound_leads',
      name: 'Inbound Lead & Campaign Receiver',
      direction: 'inbound',
      targetModule: 'leads',
      events: ['on_inbound_webhook'],
      url: '/api/v1/webhooks/automation/wh_inbound_leads',
      secretToken: 'shg_wh_live_default_token',
      isActive: true,
      createdAt: new Date().toISOString(),
    },
  ];
}
