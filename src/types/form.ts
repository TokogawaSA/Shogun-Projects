/**
 * Web Forms & Workflow Routing Type Definitions
 * Antigravity 2.0 Operations Suite - Shogun Projects
 * Phase 1: forms.app-Style Form Schema, Conditional Logic/Calculator Engine & Public Renderer
 */

export type LegacyFormFieldType =
  | 'text'
  | 'email'
  | 'phone'
  | 'number'
  | 'select'
  | 'radio'
  | 'checkbox'
  | 'textarea'
  | 'date';

export type FormsAppFieldType =
  | 'short_text'
  | 'long_text'
  | 'email'
  | 'phone_za'
  | 'sa_id'
  | 'cipc_reg'
  | 'single_choice'
  | 'multi_choice'
  | 'image_choice'
  | 'dropdown'
  | 'nps_scale'
  | 'star_rating'
  | 'matrix'
  | 'date_slot'
  | 'file_upload'
  | 'signature'
  | 'calculator_display'
  | 'catalog_items'
  | 'statement';

export type FormFieldType = FormsAppFieldType | LegacyFormFieldType;

export type FormLayoutMode = 'STEP_BY_STEP' | 'CLASSIC_LIST';

export type WebFormStatus =
  | 'DRAFT'
  | 'PUBLISHED'
  | 'ARCHIVED'
  | 'draft'
  | 'published'
  | 'archived';

export interface FormFieldOption {
  label: string;
  value: string;
  imageUrl?: string;
  pricingOrScoreValue?: number;
  sku?: string;
  catalogItemId?: string;
}

export interface WebFormField {
  id: string;
  label: string;
  description?: string;
  type: FormFieldType;
  placeholder?: string;
  defaultValue?: any;
  options?: FormFieldOption[];
  required: boolean;
  helpText?: string;
  width?: 'half' | 'full';
  pricingOrScoreValue?: number;
  crmFieldMapping?: string;
  matrixRows?: string[];
  matrixColumns?: string[];
  maxRating?: number;
  acceptedFileTypes?: string[];
  catalogAllowMultiple?: boolean;
  catalogItemIds?: string[];
  schedulerBookingTypeId?: string;
  schedulerHostUserId?: string;
  schedulerBookingTypeTitle?: string;
  schedulerDurationMinutes?: number;
  validation?: {
    min?: number;
    max?: number;
    pattern?: string;
  };
}

export type ConditionOperator =
  | 'equals'
  | 'not_equals'
  | 'contains'
  | 'not_contains'
  | 'greater_than'
  | 'less_than'
  | 'is_empty'
  | 'is_not_empty'
  | 'in';

export interface FormConditionPredicate {
  fieldId: string;
  operator: ConditionOperator;
  value: any;
}

export type ConditionalActionType =
  | 'show'
  | 'hide'
  | 'require'
  | 'unrequire'
  | 'set_value';

export interface FormConditionalRule {
  id: string;
  targetFieldId: string;
  action: ConditionalActionType;
  setValue?: any;
  combinator: 'AND' | 'OR';
  conditions: FormConditionPredicate[];
}

export type FormLogicActionType =
  | 'SHOW_FIELD'
  | 'HIDE_FIELD'
  | 'JUMP_TO_STEP'
  | 'SET_TAG'
  | 'ROUTE_ENDING';

export interface FormLogicAction {
  type: FormLogicActionType;
  targetId: string;
}

export interface FormLogicRule {
  id: string;
  matchType: 'ALL' | 'ANY';
  conditions: FormConditionPredicate[];
  actions: FormLogicAction[];
}

export interface WebFormThemeConfig {
  primaryColor: string;
  backgroundColor: string;
  backgroundImageUrl?: string;
  fontFamily: string;
  buttonStyle: 'solid' | 'outline' | 'pill' | 'rounded' | 'square';
  logoUrl?: string;
  customCss?: string;
}

export interface FormCalculatorConfig {
  enabled: boolean;
  currency: 'ZAR';
  includeVat15: boolean;
  variables: Record<string, string>;
  formula: string;
}

export interface FormEndingConfig {
  id: string;
  isDefault: boolean;
  title: string;
  body: string;
  redirectUrl?: string;
  triggerPeachCheckout: boolean;
}

export interface FormPopiaConsentConfig {
  required: boolean;
  purposeText: string;
  privacyPolicyUrl: string;
}

export type TargetModuleType =
  | 'leads'
  | 'deals'
  | 'projects'
  | 'tasks'
  | 'accounts'
  | 'contacts';

export interface FormRoutingRuleAction {
  targetModule: TargetModuleType;
  fieldMappings: Record<string, string>; // e.g. { title: "{{project_title}}", email: "{{email}}", budget: "{{budget}}" }
  autoAssignUserId?: string;
  defaultStatus?: string;
  tags?: string[];
  triggerWorkflowId?: string; // Links to existing DAG/Linear WorkflowRule
  createSecondaryProject?: boolean; // When routing to deal, also auto-spin project workspace
  secondaryProjectName?: string;
}

export interface FormRoutingRule {
  id: string;
  name: string;
  description?: string;
  priority: number;
  combinator: 'AND' | 'OR';
  conditions: FormConditionPredicate[];
  action: FormRoutingRuleAction;
}

export interface FormRoutingConfig {
  defaultRoute: {
    targetModule: TargetModuleType;
    fieldMappings: Record<string, string>;
    triggerWorkflowId?: string;
    autoAssignUserId?: string;
    defaultStatus?: string;
    createSecondaryProject?: boolean;
    secondaryProjectName?: string;
  };
  conditionalRoutes: FormRoutingRule[];
}

export interface WebFormStyleConfig {
  primaryColor?: string;
  theme?: 'dark' | 'light';
  layout?: 'card' | 'minimal' | 'bordered';
  bannerUrl?: string;
}

export interface WebForm {
  id: string;
  tenantId: string;
  title: string;
  description: string;
  slug: string;
  status: WebFormStatus;
  layoutMode?: FormLayoutMode;
  themeConfig?: WebFormThemeConfig;
  fields: WebFormField[];
  fieldsSchema?: WebFormField[];
  conditionalRules: FormConditionalRule[];
  logicRules?: FormLogicRule[];
  calculatorConfig?: FormCalculatorConfig;
  endings?: FormEndingConfig[];
  popiaConsentConfig?: FormPopiaConsentConfig;
  routing: FormRoutingConfig;
  styling?: WebFormStyleConfig;
  submitButtonText: string;
  successMessage: string;
  redirectUrl?: string;
  viewCount?: number;
  submissionCount?: number;
  submissionsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface FormSubmissionRecord {
  id: string;
  formId: string;
  formTitle?: string;
  tenantId: string;
  data: Record<string, any>;
  routedModule: TargetModuleType;
  createdEntityIds: Array<{
    module: string;
    id: string;
    title: string;
    viewUrl?: string;
  }>;
  workflowExecuted?: boolean;
  workflowId?: string;
  workflowResult?: any;
  matchedRuleId?: string;
  matchedRuleName?: string;
  calculatedTotalZar?: number | null;
  scoreTotal?: number | null;
  signatureUrl?: string | null;
  matchedEndingId?: string | null;
  partialProgressToken?: string | null;
  status: 'success' | 'warning' | 'failed';
  ip?: string;
  createdAt: string;
}

export interface FormEvaluationResult {
  visibility: Record<string, boolean>;
  required: Record<string, boolean>;
  values: Record<string, any>;
  activeRuleIds: string[];
  visibleFieldIds?: string[];
  skippedStepIds?: string[];
  calculatedSubtotalZar?: number;
  vatAmountZar?: number;
  calculatedTotalZar?: number;
  scoreTotal?: number;
  appliedTags?: string[];
  matchedEndingId?: string | null;
  matchedEnding?: FormEndingConfig | null;
}
