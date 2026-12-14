import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Layers,
  GitBranch,
  Play,
  Code,
  Plus,
  Trash2,
  Check,
  Copy,
  Sparkles,
  Calculator,
  Palette,
  ShieldCheck,
  CreditCard,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Star,
  PenTool,
  Upload,
  CheckCircle2,
  Tag,
  Eye,
  Share2,
  Wand2,
  FileText,
  Briefcase,
  Building2,
  LayoutList,
  MessageSquare,
  Package,
  Calendar,
  Clock,
} from 'lucide-react';
import { useCatalog } from '../../catalog/hooks/useCatalog';
import { bookingService } from '../../scheduler/services/bookingService';
import { BookingType } from '../../scheduler/types';
import { useSettings } from '../../../context/SettingsContext';
import { SupportedModule } from '../../../types/settings';
import {
  WebForm,
  WebFormField,
  FormFieldType,
  FormRoutingRule,
  TargetModuleType,
  FormLogicRule,
  FormLogicAction,
  FormLogicActionType,
  FormCalculatorConfig,
  FormEndingConfig,
  FormPopiaConsentConfig,
  WebFormThemeConfig,
  WebFormStatus,
} from '../../../types/form';
import { formService } from '../../../services/formService';
import {
  evaluateConditionPredicate,
  evaluateFormConditionalLogic,
  findMatchingRoutingRule,
  resolveFormMergeTags,
} from '../../../utils/formConditionalEngine';

interface WebFormBuilderModalProps {
  form: WebForm | null;
  onClose: () => void;
  onSave: (savedForm: WebForm) => void;
}

type BuilderStep = 'build' | 'automate' | 'share';
type BuildInspectorTab = 'question' | 'design';

const DEFAULT_THEME_CONFIG: WebFormThemeConfig = {
  primaryColor: '#6366f1',
  backgroundColor: '#0f172a',
  backgroundImageUrl: '',
  fontFamily: 'Inter, system-ui, sans-serif',
  buttonStyle: 'rounded',
  logoUrl: '',
  customCss: '',
};

const DEFAULT_CALCULATOR_CONFIG: FormCalculatorConfig = {
  enabled: false,
  currency: 'ZAR',
  includeVat15: true,
  variables: {},
  formula: '',
};

const DEFAULT_POPIA_CONFIG: FormPopiaConsentConfig = {
  required: true,
  purposeText:
    'I consent to the processing of my personal information in accordance with POPIA for the purpose of responding to this inquiry.',
  privacyPolicyUrl: '/privacy-policy',
};

const DEFAULT_ENDINGS: FormEndingConfig[] = [
  {
    id: 'ending_default',
    isDefault: true,
    title: 'Thank you for your submission!',
    body: 'Your response has been received and our team will be in touch shortly.',
    redirectUrl: '',
    triggerPeachCheckout: false,
  },
];

const CHOICE_FIELD_TYPES: FormFieldType[] = [
  'select',
  'radio',
  'checkbox',
  'dropdown',
  'single_choice',
  'multi_choice',
  'image_choice',
];

const LEGACY_FIELD_TYPES: FormFieldType[] = [
  'text',
  'phone',
  'number',
  'select',
  'radio',
  'checkbox',
  'textarea',
  'date',
];

const FIELD_CATEGORIES: Array<{
  name: string;
  items: Array<{ type: FormFieldType; label: string }>;
}> = [
  {
    name: 'Contact & Text',
    items: [
      { type: 'short_text', label: 'Short Answer' },
      { type: 'long_text', label: 'Long Answer' },
      { type: 'email', label: 'Email Address' },
      { type: 'phone_za', label: 'Phone Number (SA)' },
    ],
  },
  {
    name: 'Choices & Ratings',
    items: [
      { type: 'single_choice', label: 'Single Choice' },
      { type: 'multi_choice', label: 'Multiple Choice' },
      { type: 'dropdown', label: 'Dropdown' },
      { type: 'image_choice', label: 'Image Cards' },
      { type: 'star_rating', label: 'Star Rating' },
      { type: 'nps_scale', label: '0–10 Scale (NPS)' },
      { type: 'matrix', label: 'Matrix Grid' },
    ],
  },
  {
    name: 'SA Compliance',
    items: [
      { type: 'sa_id', label: 'SA ID Number' },
      { type: 'cipc_reg', label: 'CIPC Registration' },
    ],
  },
  {
    name: 'Files, Dates & Quotes',
    items: [
      { type: 'catalog_items', label: 'Catalog Items' },
      { type: 'date_slot', label: 'Date & Time Slot' },
      { type: 'file_upload', label: 'File Upload' },
      { type: 'signature', label: 'E-Signature' },
      { type: 'calculator_display', label: 'Live ZAR Total' },
      { type: 'statement', label: 'Info / Statement' },
    ],
  },
];

const STANDARD_MODULE_FIELDS: Record<
  TargetModuleType,
  Array<{ key: string; label: string }>
> = {
  leads: [
    { key: 'firstName', label: 'First Name' },
    { key: 'lastName', label: 'Last Name' },
    { key: 'company', label: 'Company' },
    { key: 'title', label: 'Job Title' },
    { key: 'email', label: 'Email' },
    { key: 'secondaryEmail', label: 'Secondary Email' },
    { key: 'phone', label: 'Phone' },
    { key: 'mobile', label: 'Mobile' },
    { key: 'website', label: 'Website' },
    { key: 'leadStatus', label: 'Lead Status' },
    { key: 'rating', label: 'Rating (Hot / Warm / Cold)' },
    { key: 'industry', label: 'Industry' },
    { key: 'annualRevenue', label: 'Annual Revenue' },
    { key: 'street', label: 'Street Address' },
    { key: 'city', label: 'City' },
    { key: 'state', label: 'Province / State' },
    { key: 'postalCode', label: 'Postal Code' },
    { key: 'country', label: 'Country' },
    { key: 'description', label: 'Description / Notes' },
  ],
  deals: [
    { key: 'dealName', label: 'Deal Name' },
    { key: 'amount', label: 'Deal Amount' },
    { key: 'currency', label: 'Currency' },
    { key: 'stage', label: 'Pipeline Stage' },
    { key: 'probability', label: 'Probability (%)' },
    { key: 'dealType', label: 'Deal Type' },
    { key: 'closingDate', label: 'Expected Close Date' },
    { key: 'description', label: 'Description / Scope' },
  ],
  accounts: [
    { key: 'accountName', label: 'Account / Company Name' },
    { key: 'domain', label: 'Company Domain' },
    { key: 'primaryPhone', label: 'Primary Phone' },
    { key: 'secondaryPhone', label: 'Secondary Phone' },
    { key: 'email', label: 'Company Email' },
    { key: 'website', label: 'Website' },
    { key: 'industry', label: 'Industry' },
    { key: 'accountType', label: 'Account Type' },
    { key: 'rating', label: 'Rating' },
    { key: 'annualRevenue', label: 'Annual Revenue' },
    { key: 'billingStreet', label: 'Billing Street' },
    { key: 'billingCity', label: 'Billing City' },
    { key: 'billingState', label: 'Billing Province / State' },
    { key: 'billingPostalCode', label: 'Billing Postal Code' },
    { key: 'billingCountry', label: 'Billing Country' },
    { key: 'description', label: 'Description / Notes' },
  ],
  contacts: [
    { key: 'salutation', label: 'Salutation' },
    { key: 'firstName', label: 'First Name' },
    { key: 'lastName', label: 'Last Name' },
    { key: 'email', label: 'Email' },
    { key: 'secondaryEmail', label: 'Secondary Email' },
    { key: 'phone', label: 'Phone' },
    { key: 'mobile', label: 'Mobile' },
    { key: 'jobTitle', label: 'Job Title' },
    { key: 'department', label: 'Department' },
    { key: 'mailingStreet', label: 'Mailing Street' },
    { key: 'mailingCity', label: 'Mailing City' },
    { key: 'mailingState', label: 'Mailing Province / State' },
    { key: 'mailingPostalCode', label: 'Mailing Postal Code' },
    { key: 'mailingCountry', label: 'Mailing Country' },
    { key: 'description', label: 'Description / Notes' },
  ],
  projects: [
    { key: 'title', label: 'Project Title' },
    { key: 'code', label: 'Project Code' },
    { key: 'description', label: 'Project Description' },
  ],
  tasks: [
    { key: 'title', label: 'Task Title' },
    { key: 'description', label: 'Task Description' },
    { key: 'priority', label: 'Priority (low / medium / high / urgent)' },
    { key: 'status', label: 'Status' },
    { key: 'category', label: 'Category' },
    { key: 'dueDate', label: 'Due Date' },
    { key: 'estimatedHours', label: 'Estimated Hours' },
  ],
};

function getFieldTypeLabel(type: FormFieldType): string {
  for (const cat of FIELD_CATEGORIES) {
    const found = cat.items.find((i) => i.type === type);
    if (found) return found.label;
  }
  return type.replace(/_/g, ' ');
}

/**
 * Safe recursive-descent arithmetic evaluator (no eval / no Function).
 */
function parseSafeArithmetic(expression: string): number {
  const tokens = expression.match(/(\d+(?:\.\d+)?|[+\-*/()])/g);
  if (!tokens || tokens.length === 0) return 0;

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpression = (): number => {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parseFactor();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parseFactor();
      if (op === '/') {
        left = right === 0 ? 0 : left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  };

  const parseFactor = (): number => {
    if (peek() === '-') {
      consume();
      return -parseFactor();
    }
    if (peek() === '+') {
      consume();
      return parseFactor();
    }
    if (peek() === '(') {
      consume();
      const val = parseExpression();
      if (peek() === ')') consume();
      return val;
    }
    const tok = consume();
    const num = Number(tok);
    return Number.isFinite(num) ? num : 0;
  };

  const result = parseExpression();
  return Number.isFinite(result) ? Math.round(result * 100) / 100 : 0;
}

function getNumericValueForField(field: WebFormField, rawValue: any): number {
  if (rawValue === undefined || rawValue === null || rawValue === '') return 0;

  if (Array.isArray(rawValue)) {
    return rawValue.reduce((sum, item) => {
      const matchedOpt = (field.options || []).find((o) => o.value === item);
      if (matchedOpt && typeof matchedOpt.pricingOrScoreValue === 'number') {
        return sum + matchedOpt.pricingOrScoreValue;
      }
      const parsed = Number(item);
      return sum + (Number.isFinite(parsed) ? parsed : 0);
    }, 0);
  }

  if (field.options && field.options.length > 0) {
    const matchedOpt = field.options.find((o) => o.value === String(rawValue));
    if (matchedOpt && typeof matchedOpt.pricingOrScoreValue === 'number') {
      return matchedOpt.pricingOrScoreValue;
    }
  }

  const parsed = Number(rawValue);
  if (Number.isFinite(parsed)) {
    return field.pricingOrScoreValue ? parsed * field.pricingOrScoreValue : parsed;
  }

  return field.pricingOrScoreValue || 0;
}

function evaluatePhase1Preview(formData: WebForm, answers: Record<string, any>) {
  const legacyEval = evaluateFormConditionalLogic(
    formData.fields,
    answers,
    formData.conditionalRules || []
  );

  const visibility: Record<string, boolean> = { ...legacyEval.visibility };
  const required: Record<string, boolean> = { ...legacyEval.required };
  const activeRuleIds = [...legacyEval.activeRuleIds];
  const skippedStepIds = new Set<string>();
  const appliedTags = new Set<string>();
  let matchedEndingId: string | null = null;

  const logicRules = formData.logicRules || [];

  logicRules.forEach((rule) => {
    rule.actions.forEach((action) => {
      if (action.type === 'SHOW_FIELD' && action.targetId) {
        visibility[action.targetId] = false;
      }
    });
  });

  logicRules.forEach((rule) => {
    if (!rule.conditions || rule.conditions.length === 0) return;
    const isMatch =
      rule.matchType === 'ANY'
        ? rule.conditions.some((c) => evaluateConditionPredicate(c, answers))
        : rule.conditions.every((c) => evaluateConditionPredicate(c, answers));

    if (!isMatch) return;
    if (!activeRuleIds.includes(rule.id)) activeRuleIds.push(rule.id);

    rule.actions.forEach((action) => {
      switch (action.type) {
        case 'SHOW_FIELD':
          if (action.targetId) visibility[action.targetId] = true;
          break;
        case 'HIDE_FIELD':
          if (action.targetId) {
            visibility[action.targetId] = false;
            required[action.targetId] = false;
          }
          break;
        case 'JUMP_TO_STEP':
          if (action.targetId) skippedStepIds.add(action.targetId);
          break;
        case 'SET_TAG':
          if (action.targetId) appliedTags.add(action.targetId);
          break;
        case 'ROUTE_ENDING':
          if (action.targetId) matchedEndingId = action.targetId;
          break;
      }
    });
  });

  const visibleFieldIds = formData.fields
    .filter((f) => visibility[f.id] !== false)
    .map((f) => f.id);

  const scoreTotal = formData.fields.reduce((acc, field) => {
    if (visibility[field.id] === false) return acc;
    return acc + getNumericValueForField(field, answers[field.id]);
  }, 0);

  const calc = formData.calculatorConfig || DEFAULT_CALCULATOR_CONFIG;
  let calculatedSubtotalZar = 0;
  let vatAmountZar = 0;
  let calculatedTotalZar = 0;

  if (calc.enabled) {
    const formulaSource = (calc.formula || '').trim();
    if (formulaSource) {
      const substituted = formulaSource.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_, key) => {
        if (calc.variables && calc.variables[key] !== undefined) {
          const varNum = Number(calc.variables[key]);
          return Number.isFinite(varNum) ? String(varNum) : '0';
        }
        const field = formData.fields.find((f) => f.id === key);
        if (!field || visibility[field.id] === false) return '0';
        return String(getNumericValueForField(field, answers[field.id]));
      });
      calculatedSubtotalZar = parseSafeArithmetic(substituted);
    } else {
      calculatedSubtotalZar = Math.round(scoreTotal * 100) / 100;
    }

    vatAmountZar = calc.includeVat15
      ? Math.round(calculatedSubtotalZar * 0.15 * 100) / 100
      : 0;
    calculatedTotalZar = Math.round((calculatedSubtotalZar + vatAmountZar) * 100) / 100;
  }

  const endings =
    formData.endings && formData.endings.length > 0 ? formData.endings : DEFAULT_ENDINGS;
  const matchedEnding =
    (matchedEndingId ? endings.find((e) => e.id === matchedEndingId) : null) ||
    endings.find((e) => e.isDefault) ||
    endings[0] ||
    null;

  return {
    visibility,
    required,
    visibleFieldIds,
    skippedStepIds: Array.from(skippedStepIds),
    activeRuleIds,
    appliedTags: Array.from(appliedTags),
    scoreTotal: Math.round(scoreTotal),
    calculatedSubtotalZar,
    vatAmountZar,
    calculatedTotalZar,
    matchedEndingId: matchedEnding?.id || null,
    matchedEnding,
  };
}

function createTemplateForm(templateId: 'lead' | 'quote' | 'onboarding' | 'blank'): WebForm {
  const ts = Date.now();
  const base: WebForm = {
    id: `form_${ts}`,
    tenantId: 'tenant-default',
    title: 'New Web Form',
    description: 'Tell us how we can help and we will get back to you promptly.',
    slug: `form-${ts}`,
    status: 'published',
    layoutMode: 'STEP_BY_STEP',
    themeConfig: { ...DEFAULT_THEME_CONFIG },
    fields: [],
    fieldsSchema: [],
    conditionalRules: [],
    logicRules: [],
    calculatorConfig: { ...DEFAULT_CALCULATOR_CONFIG },
    endings: [...DEFAULT_ENDINGS],
    popiaConsentConfig: { ...DEFAULT_POPIA_CONFIG },
    routing: {
      defaultRoute: {
        targetModule: 'leads',
        fieldMappings: {
          firstName: '{{client_name}}',
          email: '{{email}}',
          phone: '{{phone_za}}',
          description: '{{project_scope}}',
        },
      },
      conditionalRoutes: [],
    },
    styling: { primaryColor: '#6366f1', theme: 'dark', layout: 'card' },
    submitButtonText: 'Submit',
    successMessage: DEFAULT_ENDINGS[0].body,
    submissionsCount: 0,
    submissionCount: 0,
    viewCount: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  if (templateId === 'lead') {
    const fields: WebFormField[] = [
      {
        id: 'client_name',
        label: 'Your Name',
        type: 'short_text',
        placeholder: 'Thabo Mokoena',
        required: true,
        width: 'half',
        crmFieldMapping: 'lead.firstName',
      },
      {
        id: 'email',
        label: 'Email Address',
        type: 'email',
        placeholder: 'thabo@company.co.za',
        required: true,
        width: 'half',
        crmFieldMapping: 'lead.email',
      },
      {
        id: 'phone_za',
        label: 'Phone Number',
        type: 'phone_za',
        placeholder: '+27 82 123 4567',
        required: false,
        width: 'full',
        crmFieldMapping: 'lead.phone',
      },
      {
        id: 'project_scope',
        label: 'How can we help?',
        type: 'long_text',
        placeholder: 'Share a brief summary of your project or inquiry...',
        required: true,
        width: 'full',
        crmFieldMapping: 'lead.description',
      },
    ];
    return {
      ...base,
      title: 'Lead Inquiry Form',
      slug: `lead-inquiry-${ts.toString().slice(-4)}`,
      fields,
      fieldsSchema: fields,
    };
  }

  if (templateId === 'quote') {
    const fields: WebFormField[] = [
      {
        id: 'client_name',
        label: 'Full Name',
        type: 'short_text',
        placeholder: 'Naledi Khumalo',
        required: true,
        width: 'half',
        crmFieldMapping: 'deal.dealName',
      },
      {
        id: 'email',
        label: 'Work Email',
        type: 'email',
        placeholder: 'naledi@business.co.za',
        required: true,
        width: 'half',
        crmFieldMapping: 'contact.email',
      },
      {
        id: 'service_package',
        label: 'Choose a Package',
        type: 'single_choice',
        required: true,
        width: 'full',
        options: [
          { label: 'Starter Package', value: 'starter', pricingOrScoreValue: 2500 },
          { label: 'Growth Package', value: 'growth', pricingOrScoreValue: 6500 },
          { label: 'Enterprise Suite', value: 'enterprise', pricingOrScoreValue: 14500 },
        ],
      },
      {
        id: 'addons',
        label: 'Optional Add-ons',
        type: 'multi_choice',
        required: false,
        width: 'full',
        options: [
          { label: 'Priority Onboarding', value: 'priority', pricingOrScoreValue: 1200 },
          { label: 'Dedicated Support', value: 'support', pricingOrScoreValue: 950 },
        ],
      },
      {
        id: 'quote_total',
        label: 'Your Instant Estimate',
        type: 'calculator_display',
        required: false,
        width: 'full',
      },
    ];
    return {
      ...base,
      title: 'Instant ZAR Quote & Checkout',
      description: 'Select your options below to see your live estimate (incl. 15% VAT).',
      slug: `instant-quote-${ts.toString().slice(-4)}`,
      fields,
      fieldsSchema: fields,
      calculatorConfig: {
        enabled: true,
        currency: 'ZAR',
        includeVat15: true,
        variables: {},
        formula: '',
      },
      endings: [
        {
          id: 'ending_default',
          isDefault: true,
          title: 'Quote Confirmed — Proceed to Payment',
          body: 'Your estimate is locked in. Complete your secure Peach Payments checkout below.',
          redirectUrl: '',
          triggerPeachCheckout: true,
        },
      ],
      routing: {
        defaultRoute: {
          targetModule: 'deals',
          fieldMappings: {
            title: '{{client_name}} - Instant Quote',
            email: '{{email}}',
            description: 'Package: {{service_package}}',
          },
        },
        conditionalRoutes: [],
      },
    };
  }

  if (templateId === 'onboarding') {
    const fields: WebFormField[] = [
      {
        id: 'company_name',
        label: 'Company Name',
        type: 'short_text',
        placeholder: 'Acme Holdings (Pty) Ltd',
        required: true,
        width: 'half',
        crmFieldMapping: 'account.accountName',
      },
      {
        id: 'cipc_reg',
        label: 'CIPC Registration Number',
        type: 'cipc_reg',
        placeholder: '2021/123456/07',
        required: true,
        width: 'half',
        crmFieldMapping: 'account.cipcReg',
      },
      {
        id: 'client_name',
        label: 'Authorized Representative',
        type: 'short_text',
        placeholder: 'Full legal name',
        required: true,
        width: 'half',
        crmFieldMapping: 'contact.firstName',
      },
      {
        id: 'sa_id',
        label: 'South African ID Number',
        type: 'sa_id',
        placeholder: '9001015009087',
        required: true,
        width: 'half',
      },
      {
        id: 'email',
        label: 'Primary Email',
        type: 'email',
        placeholder: 'director@acme.co.za',
        required: true,
        width: 'full',
        crmFieldMapping: 'contact.email',
      },
      {
        id: 'client_signature',
        label: 'Authorized Signature',
        type: 'signature',
        required: true,
        width: 'full',
      },
    ];
    return {
      ...base,
      title: 'Client Onboarding (SA Compliance)',
      description: 'Complete your company details, verification, and e-signature to get started.',
      slug: `client-onboarding-${ts.toString().slice(-4)}`,
      layoutMode: 'CLASSIC_LIST',
      fields,
      fieldsSchema: fields,
      routing: {
        defaultRoute: {
          targetModule: 'accounts',
          fieldMappings: {
            title: '{{company_name}}',
            email: '{{email}}',
            description: 'CIPC: {{cipc_reg}}',
          },
        },
        conditionalRoutes: [],
      },
    };
  }

  // Blank template
  const blankFields: WebFormField[] = [
    {
      id: 'client_name',
      label: 'What is your name?',
      type: 'short_text',
      placeholder: 'Type your answer...',
      required: true,
      width: 'full',
      crmFieldMapping: 'lead.firstName',
    },
  ];
  return {
    ...base,
    title: 'Untitled Form',
    description: '',
    fields: blankFields,
    fieldsSchema: blankFields,
  };
}

function normalizeExistingForm(initialForm: WebForm): WebForm {
  const fields = initialForm.fieldsSchema?.length
    ? initialForm.fieldsSchema
    : initialForm.fields || [];
  return {
    ...initialForm,
    fields,
    fieldsSchema: fields,
    layoutMode: initialForm.layoutMode || 'STEP_BY_STEP',
    themeConfig: {
      ...DEFAULT_THEME_CONFIG,
      primaryColor:
        initialForm.themeConfig?.primaryColor ||
        initialForm.styling?.primaryColor ||
        DEFAULT_THEME_CONFIG.primaryColor,
      ...initialForm.themeConfig,
    },
    logicRules: initialForm.logicRules || [],
    calculatorConfig: {
      ...DEFAULT_CALCULATOR_CONFIG,
      ...initialForm.calculatorConfig,
      variables: { ...(initialForm.calculatorConfig?.variables || {}) },
    },
    endings:
      initialForm.endings && initialForm.endings.length > 0
        ? initialForm.endings
        : [
            {
              id: 'ending_default',
              isDefault: true,
              title: 'Submission Received',
              body:
                initialForm.successMessage ||
                'Thank you! Your submission has been received.',
              redirectUrl: initialForm.redirectUrl || '',
              triggerPeachCheckout: false,
            },
          ],
    popiaConsentConfig: {
      ...DEFAULT_POPIA_CONFIG,
      ...initialForm.popiaConsentConfig,
    },
    viewCount: initialForm.viewCount ?? 0,
    submissionCount: initialForm.submissionCount ?? initialForm.submissionsCount ?? 0,
  };
}

export const WebFormBuilderModal: React.FC<WebFormBuilderModalProps> = ({
  form: initialForm,
  onClose,
  onSave,
}) => {
  const [showTemplatePicker, setShowTemplatePicker] = useState<boolean>(!initialForm);
  const [activeStep, setActiveStep] = useState<BuilderStep>('build');
  const [inspectorTab, setInspectorTab] = useState<BuildInspectorTab>('question');
  const [showAddPicker, setShowAddPicker] = useState(false);

  // Progressive disclosure toggles
  const [showAdvancedField, setShowAdvancedField] = useState(false);
  const [showAdvancedDesign, setShowAdvancedDesign] = useState(false);
  const [showAdvancedRouting, setShowAdvancedRouting] = useState(false);
  const [showCustomFormula, setShowCustomFormula] = useState(false);
  const [showDeveloperApi, setShowDeveloperApi] = useState(false);

  // Preview mode
  const [previewOpen, setPreviewOpen] = useState(false);
  const [showDebugTrace, setShowDebugTrace] = useState(false);
  const [previewValues, setPreviewValues] = useState<Record<string, any>>({});
  const [previewPopiaChecked, setPreviewPopiaChecked] = useState(false);
  const [previewStepIdx, setPreviewStepIdx] = useState(0);

  const [saving, setSaving] = useState(false);
  const [copiedType, setCopiedType] = useState<string | null>(null);
  const [newVarKey, setNewVarKey] = useState('');
  const [newVarVal, setNewVarVal] = useState('');

  const [formData, setFormData] = useState<WebForm>(() =>
    initialForm ? normalizeExistingForm(initialForm) : createTemplateForm('lead')
  );

  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(
    formData.fields[0]?.id || null
  );

  // Live Settings & Custom Fields per target module
  const { getModuleSchema } = useSettings();
  const activeTargetModule = formData.routing.defaultRoute.targetModule;

  const getModuleFieldGroups = (mod: TargetModuleType) => {
    const standard = STANDARD_MODULE_FIELDS[mod] || [];
    const schema = getModuleSchema(mod as SupportedModule);
    const custom = (schema?.fields || []).map((f) => ({
      key: `customFields.${f.fieldId}`,
      label: `${f.label} (Custom)`,
    }));
    return { standard, custom };
  };

  const activeModuleFieldGroups = useMemo(
    () => getModuleFieldGroups(activeTargetModule),
    [activeTargetModule, getModuleSchema]
  );

  // Live Products & Services Catalog link
  const { items: catalogItems, loading: catalogLoading } = useCatalog();
  const activeCatalogItems = useMemo(
    () => catalogItems.filter((item) => item.isActive !== false),
    [catalogItems]
  );
  const hasCatalogItems = activeCatalogItems.length > 0;

  // Live Scheduler Booking Types link
  const [bookingTypes, setBookingTypes] = useState<BookingType[]>([]);
  useEffect(() => {
    let active = true;
    bookingService
      .getBookingTypes()
      .then((types) => {
        if (active) setBookingTypes(types.filter((t) => t.isActive !== false));
      })
      .catch(() => {
        if (active) setBookingTypes([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const buildCatalogOptions = (selectedIds?: string[]) => {
    const source =
      selectedIds && selectedIds.length > 0
        ? activeCatalogItems.filter((item) => selectedIds.includes(item.id))
        : activeCatalogItems;
    return source.map((item) => ({
      label: item.name,
      value: item.id,
      pricingOrScoreValue: Number(item.unitPrice) || 0,
      sku: item.sku,
      catalogItemId: item.id,
    }));
  };

  const selectedField = formData.fields.find((f) => f.id === selectedFieldId) || null;
  const themeConfig = formData.themeConfig || DEFAULT_THEME_CONFIG;
  const calcConfig = formData.calculatorConfig || DEFAULT_CALCULATOR_CONFIG;
  const popiaConfig = formData.popiaConsentConfig || DEFAULT_POPIA_CONFIG;
  const endings =
    formData.endings && formData.endings.length > 0 ? formData.endings : DEFAULT_ENDINGS;
  const defaultEnding = endings.find((e) => e.isDefault) || endings[0];
  const logicRules = formData.logicRules || [];

  const handleSelectTemplate = (templateId: 'lead' | 'quote' | 'onboarding' | 'blank') => {
    const next = createTemplateForm(templateId);
    setFormData(next);
    setSelectedFieldId(next.fields[0]?.id || null);
    setShowTemplatePicker(false);
    setActiveStep('build');
  };

  // =========================================================================
  // FIELD HANDLERS
  // =========================================================================
  const updateFields = (updater: (fields: WebFormField[]) => WebFormField[]) => {
    setFormData((prev) => {
      const nextFields = updater(prev.fields);
      return { ...prev, fields: nextFields, fieldsSchema: nextFields };
    });
  };

  const addField = (type: FormFieldType) => {
    if (type === 'catalog_items' && !hasCatalogItems) {
      return;
    }
    const newFieldId = `field_${Date.now()}`;
    const needsOptions = CHOICE_FIELD_TYPES.includes(type);
    const catalogOptions = type === 'catalog_items' ? buildCatalogOptions() : undefined;
    const newField: WebFormField = {
      id: newFieldId,
      label: type === 'catalog_items' ? 'Select Products / Services' : getFieldTypeLabel(type),
      description:
        type === 'catalog_items'
          ? 'Choose from our available products and services.'
          : '',
      type,
      placeholder:
        type === 'sa_id'
          ? '9001015009087'
          : type === 'cipc_reg'
          ? '2021/123456/07'
          : type === 'phone_za'
          ? '+27 82 000 0000'
          : 'Type your answer...',
      required: type !== 'statement' && type !== 'calculator_display',
      width: 'full',
      options:
        type === 'catalog_items'
          ? catalogOptions
          : needsOptions
          ? [
              { label: 'Option 1', value: 'option_1', pricingOrScoreValue: 0 },
              { label: 'Option 2', value: 'option_2', pricingOrScoreValue: 0 },
            ]
          : undefined,
      catalogAllowMultiple: type === 'catalog_items' ? true : undefined,
      catalogItemIds:
        type === 'catalog_items' ? activeCatalogItems.map((c) => c.id) : undefined,
      schedulerBookingTypeId:
        type === 'date_slot' ? bookingTypes[0]?.id : undefined,
      schedulerHostUserId:
        type === 'date_slot' ? bookingTypes[0]?.userId : undefined,
      schedulerBookingTypeTitle:
        type === 'date_slot' ? bookingTypes[0]?.title : undefined,
      schedulerDurationMinutes:
        type === 'date_slot' ? bookingTypes[0]?.durationMinutes : undefined,
      matrixRows: type === 'matrix' ? ['Quality', 'Timeliness'] : undefined,
      matrixColumns: type === 'matrix' ? ['Poor', 'Good', 'Excellent'] : undefined,
      maxRating: type === 'star_rating' ? 5 : type === 'nps_scale' ? 10 : undefined,
    };
    updateFields((fields) => [...fields, newField]);
    setSelectedFieldId(newFieldId);
    setInspectorTab('question');
    setShowAddPicker(false);
  };

  const removeField = (fieldId: string) => {
    setFormData((prev) => {
      const nextFields = prev.fields.filter((f) => f.id !== fieldId);
      return {
        ...prev,
        fields: nextFields,
        fieldsSchema: nextFields,
        conditionalRules: prev.conditionalRules.filter(
          (r) =>
            r.targetFieldId !== fieldId && !r.conditions.some((c) => c.fieldId === fieldId)
        ),
        logicRules: (prev.logicRules || []).filter(
          (r) => !r.conditions.some((c) => c.fieldId === fieldId)
        ),
      };
    });
    if (selectedFieldId === fieldId) {
      setSelectedFieldId(formData.fields.find((f) => f.id !== fieldId)?.id || null);
    }
  };

  const moveField = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= formData.fields.length) return;
    updateFields((fields) => {
      const next = [...fields];
      const [moved] = next.splice(index, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
  };

  const updateSelectedField = (updates: Partial<WebFormField>) => {
    if (!selectedFieldId) return;
    if (updates.type === 'catalog_items' && !hasCatalogItems) return;
    updateFields((fields) =>
      fields.map((f) => {
        if (f.id !== selectedFieldId) return f;
        const merged = { ...f, ...updates };
        if (updates.type === 'catalog_items') {
          merged.catalogAllowMultiple = merged.catalogAllowMultiple ?? true;
          merged.catalogItemIds =
            merged.catalogItemIds && merged.catalogItemIds.length > 0
              ? merged.catalogItemIds
              : activeCatalogItems.map((c) => c.id);
          merged.options = buildCatalogOptions(merged.catalogItemIds);
        }
        if (updates.type === 'date_slot' && !merged.schedulerBookingTypeId && bookingTypes[0]) {
          merged.schedulerBookingTypeId = bookingTypes[0].id;
          merged.schedulerHostUserId = bookingTypes[0].userId;
          merged.schedulerBookingTypeTitle = bookingTypes[0].title;
          merged.schedulerDurationMinutes = bookingTypes[0].durationMinutes;
        }
        if (
          updates.type &&
          CHOICE_FIELD_TYPES.includes(updates.type) &&
          (!merged.options || merged.options.length === 0)
        ) {
          merged.options = [
            { label: 'Option 1', value: 'option_1', pricingOrScoreValue: 0 },
            { label: 'Option 2', value: 'option_2', pricingOrScoreValue: 0 },
          ];
        }
        if (updates.type === 'matrix' && (!merged.matrixRows || !merged.matrixColumns)) {
          merged.matrixRows = merged.matrixRows || ['Criteria 1', 'Criteria 2'];
          merged.matrixColumns = merged.matrixColumns || ['Low', 'Medium', 'High'];
        }
        return merged;
      })
    );
  };

  // =========================================================================
  // DESIGN, POPIA & ENDINGS HANDLERS
  // =========================================================================
  const updateTheme = (updates: Partial<WebFormThemeConfig>) => {
    setFormData((prev) => ({
      ...prev,
      themeConfig: { ...DEFAULT_THEME_CONFIG, ...prev.themeConfig, ...updates },
      styling: {
        ...prev.styling,
        ...(updates.primaryColor ? { primaryColor: updates.primaryColor } : {}),
      },
    }));
  };

  const updatePopia = (updates: Partial<FormPopiaConsentConfig>) => {
    setFormData((prev) => ({
      ...prev,
      popiaConsentConfig: { ...DEFAULT_POPIA_CONFIG, ...prev.popiaConsentConfig, ...updates },
    }));
  };

  const addEnding = () => {
    const newEnding: FormEndingConfig = {
      id: `ending_${Date.now()}`,
      isDefault: endings.length === 0,
      title: 'Custom Thank-You Screen',
      body: 'Thank you for completing this form.',
      redirectUrl: '',
      triggerPeachCheckout: false,
    };
    setFormData((prev) => ({
      ...prev,
      endings: [...(prev.endings || DEFAULT_ENDINGS), newEnding],
    }));
  };

  const updateEnding = (endingId: string, updates: Partial<FormEndingConfig>) => {
    setFormData((prev) => {
      const current = prev.endings || DEFAULT_ENDINGS;
      const next = current.map((e) => {
        if (updates.isDefault && e.id !== endingId) return { ...e, isDefault: false };
        return e.id === endingId ? { ...e, ...updates } : e;
      });
      const def = next.find((e) => e.isDefault) || next[0];
      return {
        ...prev,
        endings: next,
        successMessage: def?.body || prev.successMessage,
        redirectUrl: def?.redirectUrl || prev.redirectUrl,
      };
    });
  };

  const removeEnding = (endingId: string) => {
    if (endings.length <= 1) return;
    setFormData((prev) => {
      const filtered = (prev.endings || DEFAULT_ENDINGS).filter((e) => e.id !== endingId);
      if (!filtered.some((e) => e.isDefault) && filtered.length > 0) {
        filtered[0] = { ...filtered[0], isDefault: true };
      }
      return { ...prev, endings: filtered };
    });
  };

  // =========================================================================
  // LOGIC, CALCULATOR & ROUTING HANDLERS
  // =========================================================================
  const addLogicRule = () => {
    const newRule: FormLogicRule = {
      id: `logic_${Date.now()}`,
      matchType: 'ALL',
      conditions: [
        { fieldId: formData.fields[0]?.id || '', operator: 'equals', value: '' },
      ],
      actions: [
        {
          type: 'SHOW_FIELD',
          targetId: formData.fields[1]?.id || formData.fields[0]?.id || '',
        },
      ],
    };
    setFormData((prev) => ({ ...prev, logicRules: [...(prev.logicRules || []), newRule] }));
  };

  const updateLogicRule = (ruleId: string, updates: Partial<FormLogicRule>) => {
    setFormData((prev) => ({
      ...prev,
      logicRules: (prev.logicRules || []).map((r) =>
        r.id === ruleId ? { ...r, ...updates } : r
      ),
    }));
  };

  const removeLogicRule = (ruleId: string) => {
    setFormData((prev) => ({
      ...prev,
      logicRules: (prev.logicRules || []).filter((r) => r.id !== ruleId),
    }));
  };

  const updateCalculator = (updates: Partial<FormCalculatorConfig>) => {
    setFormData((prev) => ({
      ...prev,
      calculatorConfig: { ...DEFAULT_CALCULATOR_CONFIG, ...prev.calculatorConfig, ...updates },
    }));
  };

  const addCalculatorVariable = () => {
    const cleanKey = newVarKey.trim().replace(/[^a-zA-Z0-9_]/g, '_');
    if (!cleanKey) return;
    updateCalculator({
      variables: { ...calcConfig.variables, [cleanKey]: newVarVal.trim() || '0' },
    });
    setNewVarKey('');
    setNewVarVal('');
  };

  const removeCalculatorVariable = (key: string) => {
    const next = { ...calcConfig.variables };
    delete next[key];
    updateCalculator({ variables: next });
  };

  const addRoutingRule = () => {
    const newRule: FormRoutingRule = {
      id: `route_${Date.now()}`,
      name: 'Conditional Branch',
      priority: (formData.routing.conditionalRoutes.length + 1) * 10,
      combinator: 'AND',
      conditions: [
        { fieldId: formData.fields[0]?.id || '', operator: 'equals', value: '' },
      ],
      action: {
        targetModule: 'projects',
        fieldMappings: { title: '{{client_name}} - New Project' },
        createSecondaryProject: false,
      },
    };
    setFormData((prev) => ({
      ...prev,
      routing: {
        ...prev.routing,
        conditionalRoutes: [...prev.routing.conditionalRoutes, newRule],
      },
    }));
  };

  const updateRoutingRule = (ruleId: string, updates: Partial<FormRoutingRule>) => {
    setFormData((prev) => ({
      ...prev,
      routing: {
        ...prev.routing,
        conditionalRoutes: prev.routing.conditionalRoutes.map((r) =>
          r.id === ruleId ? { ...r, ...updates } : r
        ),
      },
    }));
  };

  const removeRoutingRule = (ruleId: string) => {
    setFormData((prev) => ({
      ...prev,
      routing: {
        ...prev.routing,
        conditionalRoutes: prev.routing.conditionalRoutes.filter((r) => r.id !== ruleId),
      },
    }));
  };

  // =========================================================================
  // SAVE & SHARE
  // =========================================================================
  const handleSave = async () => {
    setSaving(true);
    try {
      const payload: WebForm = {
        ...formData,
        status: String(formData.status || 'published').toLowerCase() as WebFormStatus,
        fieldsSchema: formData.fields,
        updatedAt: new Date().toISOString(),
      };
      const saved = initialForm?.id
        ? await formService.updateForm(initialForm.id, payload)
        : await formService.createForm(payload);
      onSave(saved);
      onClose();
    } catch (err: any) {
      alert(`Save error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const copyToClipboard = (text: string, type: string) => {
    navigator.clipboard.writeText(text);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2000);
  };

  const publicUrl = `${window.location.origin}/forms/${formData.slug || formData.id}`;
  const iframeSnippet = `<iframe src="${publicUrl}" width="100%" height="700" frameborder="0" style="border:none; border-radius:12px; max-width:800px;"></iframe>`;

  // =========================================================================
  // LIVE PREVIEW EVALUATION
  // =========================================================================
  const previewEval = useMemo(
    () => evaluatePhase1Preview(formData, previewValues),
    [formData, previewValues]
  );

  const visiblePreviewFields = useMemo(
    () => formData.fields.filter((f) => previewEval.visibility[f.id] !== false),
    [formData.fields, previewEval.visibility]
  );

  const safeStepIdx = Math.min(previewStepIdx, Math.max(visiblePreviewFields.length - 1, 0));
  const activePreviewField = visiblePreviewFields[safeStepIdx] || null;

  const matchedRoutingRule = useMemo(
    () => findMatchingRoutingRule(formData.routing, previewValues),
    [formData.routing, previewValues]
  );

  const renderFieldInput = (field: WebFormField, interactive: boolean) => {
    const val = interactive ? previewValues[field.id] : undefined;
    const setVal = (nextVal: any) => {
      if (!interactive) return;
      setPreviewValues((prev) => ({ ...prev, [field.id]: nextVal }));
    };

    switch (field.type) {
      case 'statement':
        return (
          <div className="p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-xs text-slate-200 leading-relaxed">
            {field.description || field.helpText || 'Informational note displayed to respondents.'}
          </div>
        );

      case 'catalog_items': {
        const allowMulti = field.catalogAllowMultiple !== false;
        const selectedArr: string[] = Array.isArray(val) ? val : val ? [String(val)] : [];
        const catalogOpts = field.options || [];
        return (
          <div className="space-y-1.5">
            {catalogOpts.length === 0 ? (
              <div className="p-3 rounded-lg bg-slate-900/70 border border-dashed border-slate-700 text-[11px] text-slate-400">
                No catalog items linked yet.
              </div>
            ) : (
              catalogOpts.map((opt) => {
                const isPicked = selectedArr.includes(opt.value);
                return (
                  <button
                    type="button"
                    key={opt.value}
                    onClick={() => {
                      if (!interactive) return;
                      if (allowMulti) {
                        const next = isPicked
                          ? selectedArr.filter((v) => v !== opt.value)
                          : [...selectedArr, opt.value];
                        setVal(next);
                      } else {
                        setVal(isPicked ? '' : opt.value);
                      }
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg border text-xs flex items-center justify-between gap-2 transition-all ${
                      isPicked
                        ? 'bg-indigo-600/20 border-indigo-500 text-white'
                        : 'bg-slate-800/60 border-slate-700 text-slate-200 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Package className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                      <div className="min-w-0">
                        <span className="font-medium block truncate">{opt.label}</span>
                        {opt.sku && (
                          <span className="text-[10px] font-mono text-slate-500">{opt.sku}</span>
                        )}
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-emerald-400 shrink-0">
                      R {(opt.pricingOrScoreValue || 0).toLocaleString('en-ZA', { minimumFractionDigits: 2 })}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        );
      }

      case 'calculator_display':
        return (
          <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/30 flex items-center justify-between">
            <div>
              <span className="text-[10px] uppercase font-mono text-emerald-400 block">
                Estimated Total {calcConfig.includeVat15 ? '(Incl. 15% VAT)' : '(Excl. VAT)'}
              </span>
              <span className="text-xl font-extrabold text-white font-mono">
                R {previewEval.calculatedTotalZar.toLocaleString('en-ZA', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <Calculator className="w-6 h-6 text-emerald-400" />
          </div>
        );

      case 'select':
      case 'dropdown':
        return (
          <select
            value={val || ''}
            onChange={(e) => setVal(e.target.value)}
            disabled={!interactive}
            className="w-full px-3 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
          >
            <option value="">Choose an option...</option>
            {(field.options || []).map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
                {opt.pricingOrScoreValue ? ` (+R ${opt.pricingOrScoreValue})` : ''}
              </option>
            ))}
          </select>
        );

      case 'single_choice':
      case 'radio':
        return (
          <div className="space-y-1.5">
            {(field.options || []).map((opt) => {
              const selected = val === opt.value;
              return (
                <button
                  type="button"
                  key={opt.value}
                  onClick={() => setVal(opt.value)}
                  className={`w-full text-left px-3 py-2 rounded-lg border text-xs flex items-center justify-between transition-all ${
                    selected
                      ? 'bg-indigo-600/20 border-indigo-500 text-white'
                      : 'bg-slate-800/60 border-slate-700 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <span>{opt.label}</span>
                  {opt.pricingOrScoreValue ? (
                    <span className="text-[10px] font-mono text-emerald-400">
                      +R {opt.pricingOrScoreValue}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        );

      case 'multi_choice':
      case 'checkbox': {
        const arr: string[] = Array.isArray(val) ? val : [];
        return (
          <div className="space-y-1.5">
            {(field.options || []).map((opt) => {
              const checked = arr.includes(opt.value);
              return (
                <label
                  key={opt.value}
                  className={`px-3 py-2 rounded-lg border text-xs flex items-center justify-between cursor-pointer ${
                    checked
                      ? 'bg-indigo-600/20 border-indigo-500 text-white'
                      : 'bg-slate-800/60 border-slate-700 text-slate-300'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!interactive}
                      onChange={() => {
                        const next = checked
                          ? arr.filter((v) => v !== opt.value)
                          : [...arr, opt.value];
                        setVal(next);
                      }}
                      className="rounded bg-slate-800 border-slate-600 text-indigo-500"
                    />
                    {opt.label}
                  </span>
                  {opt.pricingOrScoreValue ? (
                    <span className="text-[10px] font-mono text-emerald-400">
                      +R {opt.pricingOrScoreValue}
                    </span>
                  ) : null}
                </label>
              );
            })}
          </div>
        );
      }

      case 'image_choice':
        return (
          <div className="grid grid-cols-2 gap-2">
            {(field.options || []).map((opt) => {
              const selected = val === opt.value;
              return (
                <button
                  type="button"
                  key={opt.value}
                  onClick={() => setVal(opt.value)}
                  className={`p-2 rounded-xl border text-left transition-all ${
                    selected
                      ? 'bg-indigo-600/20 border-indigo-500 text-white'
                      : 'bg-slate-800/60 border-slate-700 text-slate-300'
                  }`}
                >
                  <div className="h-14 rounded-lg bg-slate-900 border border-slate-800 mb-1.5 overflow-hidden flex items-center justify-center text-[10px] text-slate-500">
                    {opt.imageUrl ? (
                      <img src={opt.imageUrl} alt={opt.label} className="w-full h-full object-cover" />
                    ) : (
                      'Image'
                    )}
                  </div>
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="truncate">{opt.label}</span>
                    {opt.pricingOrScoreValue ? (
                      <span className="text-[10px] font-mono text-emerald-400">
                        R {opt.pricingOrScoreValue}
                      </span>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        );

      case 'star_rating': {
        const max = field.maxRating || 5;
        const current = Number(val) || 0;
        return (
          <div className="flex items-center gap-1.5">
            {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
              <button
                type="button"
                key={n}
                onClick={() => setVal(n)}
                className={`p-1.5 rounded-lg border ${
                  n <= current
                    ? 'bg-amber-500/20 border-amber-500 text-amber-400'
                    : 'bg-slate-800 border-slate-700 text-slate-500'
                }`}
              >
                <Star className="w-4 h-4 fill-current" />
              </button>
            ))}
          </div>
        );
      }

      case 'nps_scale':
        return (
          <div className="grid grid-cols-11 gap-1">
            {Array.from({ length: 11 }, (_, i) => i).map((n) => (
              <button
                type="button"
                key={n}
                onClick={() => setVal(n)}
                className={`py-1.5 rounded text-[11px] font-mono font-bold border ${
                  Number(val) === n && val !== undefined && val !== ''
                    ? 'bg-indigo-600 border-indigo-400 text-white'
                    : 'bg-slate-800 border-slate-700 text-slate-300'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        );

      case 'matrix': {
        const rows = field.matrixRows || ['Criteria 1', 'Criteria 2'];
        const cols = field.matrixColumns || ['Low', 'Medium', 'High'];
        const matrixVal: Record<string, string> = typeof val === 'object' && val ? val : {};
        return (
          <div className="overflow-x-auto border border-slate-800 rounded-lg">
            <table className="w-full text-[11px]">
              <thead className="bg-slate-800/80 text-slate-400">
                <tr>
                  <th className="p-2 text-left">Item</th>
                  {cols.map((c) => (
                    <th key={c} className="p-2 text-center">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {rows.map((r) => (
                  <tr key={r}>
                    <td className="p-2 text-slate-200 font-medium">{r}</td>
                    {cols.map((c) => (
                      <td key={c} className="p-2 text-center">
                        <input
                          type="radio"
                          disabled={!interactive}
                          name={`${field.id}_${r}`}
                          checked={matrixVal[r] === c}
                          onChange={() => setVal({ ...matrixVal, [r]: c })}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }

      case 'signature':
        return (
          <div className="p-3 rounded-xl bg-slate-950 border border-dashed border-slate-700 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <PenTool className="w-4 h-4 text-indigo-400" />
              <span>{val ? 'Signed' : 'E-Signature Pad'}</span>
            </div>
            {interactive && (
              <button
                type="button"
                onClick={() => setVal(val ? '' : `sig_${Date.now()}`)}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-indigo-300 font-semibold"
              >
                {val ? 'Clear' : 'Test Sign'}
              </button>
            )}
          </div>
        );

      case 'file_upload':
        return (
          <div className="p-3 rounded-xl bg-slate-950 border border-dashed border-slate-700 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Upload className="w-4 h-4 text-indigo-400" />
              <span>{val ? `Uploaded: ${val}` : 'Drop files here or click to upload'}</span>
            </div>
            {interactive && (
              <button
                type="button"
                onClick={() => setVal(val ? '' : 'document.pdf')}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-indigo-300 font-semibold"
              >
                {val ? 'Remove' : 'Test File'}
              </button>
            )}
          </div>
        );

      case 'textarea':
      case 'long_text':
        return (
          <textarea
            rows={2}
            disabled={!interactive}
            placeholder={field.placeholder || 'Type your answer...'}
            value={val || ''}
            onChange={(e) => setVal(e.target.value)}
            className="w-full px-3 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
          />
        );

      case 'date':
        return (
          <input
            type="date"
            disabled={!interactive}
            value={val || ''}
            onChange={(e) => setVal(e.target.value)}
            className="w-full px-3 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
          />
        );

      case 'date_slot':
        if (field.schedulerBookingTypeId) {
          return (
            <div className="p-3 rounded-xl bg-slate-900/80 border border-indigo-500/30 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-indigo-300 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  {field.schedulerBookingTypeTitle || 'Scheduler Booking'}
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 flex items-center gap-1">
                  <Clock className="w-2.5 h-2.5" />
                  {field.schedulerDurationMinutes || 30} min
                </span>
              </div>
              <input
                type="date"
                disabled={!interactive}
                value={typeof val === 'string' ? val.slice(0, 10) : ''}
                onChange={(e) => setVal(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100"
              />
              <div className="flex flex-wrap gap-1.5">
                {['09:00', '10:30', '14:00'].map((slot) => (
                  <span
                    key={slot}
                    className="px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-[10px] font-mono text-slate-300"
                  >
                    {slot}
                  </span>
                ))}
                <span className="text-[10px] text-slate-500 self-center">
                  Live slots loaded on public form
                </span>
              </div>
            </div>
          );
        }
        return (
          <input
            type="datetime-local"
            disabled={!interactive}
            value={val || ''}
            onChange={(e) => setVal(e.target.value)}
            className="w-full px-3 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
          />
        );

      default:
        return (
          <input
            type={
              field.type === 'email'
                ? 'email'
                : field.type === 'number'
                ? 'number'
                : field.type === 'phone' || field.type === 'phone_za'
                ? 'tel'
                : 'text'
            }
            disabled={!interactive}
            placeholder={field.placeholder || 'Type your answer...'}
            value={val || ''}
            onChange={(e) => setVal(e.target.value)}
            className="w-full px-3 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
          />
        );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 md:p-5 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-7xl h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* ================================================================= */}
        {/* CLEAN HEADER: Title + 3-Step Stepper + Preview & Save             */}
        {/* ================================================================= */}
        <div className="px-5 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-900/90">
          {/* Left: Form Name & Status */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
              <Layers className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="text-sm font-bold text-slate-100 bg-transparent border-b border-transparent hover:border-slate-700 focus:border-indigo-500 focus:outline-none px-1 max-w-[230px]"
                  placeholder="Form title..."
                />
                <span
                  className={`text-[10px] uppercase font-mono px-2 py-0.5 rounded-full border ${
                    String(formData.status).toUpperCase() === 'PUBLISHED'
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                      : 'bg-slate-800 text-slate-400 border-slate-700'
                  }`}
                >
                  {String(formData.status).toUpperCase()}
                </span>
              </div>
            </div>
          </div>

          {/* Center: 3-Step Linear Stepper */}
          {!showTemplatePicker && !previewOpen && (
            <div className="flex items-center gap-1 bg-slate-800/70 p-1 rounded-xl border border-slate-700/60 text-xs">
              {[
                { id: 'build' as BuilderStep, num: '1', label: 'Build', icon: FileText },
                { id: 'automate' as BuilderStep, num: '2', label: 'Automate', icon: Wand2 },
                { id: 'share' as BuilderStep, num: '3', label: 'Share', icon: Share2 },
              ].map((step, idx) => {
                const active = activeStep === step.id;
                return (
                  <React.Fragment key={step.id}>
                    <button
                      onClick={() => setActiveStep(step.id)}
                      className={`px-3.5 py-1.5 rounded-lg font-semibold transition-all flex items-center gap-2 ${
                        active
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full text-[10px] font-mono flex items-center justify-center ${
                          active ? 'bg-white/20 text-white' : 'bg-slate-700 text-slate-300'
                        }`}
                      >
                        {step.num}
                      </span>
                      {step.label}
                    </button>
                    {idx < 2 && <ChevronRight className="w-3.5 h-3.5 text-slate-600" />}
                  </React.Fragment>
                );
              })}
            </div>
          )}

          {/* Right: Preview + Save + Close */}
          <div className="flex items-center gap-2">
            {!showTemplatePicker && (
              <button
                onClick={() => {
                  setPreviewStepIdx(0);
                  setPreviewOpen((v) => !v);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all flex items-center gap-1.5 ${
                  previewOpen
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                    : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                {previewOpen ? 'Back to Editor' : 'Preview'}
              </button>
            )}
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 transition-all disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Form'}
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ================================================================= */}
        {/* MAIN BODY                                                         */}
        {/* ================================================================= */}
        <div className="flex-1 min-h-0 overflow-y-auto bg-slate-950/40">
          {/* --------------------------------------------------------------- */}
          {/* QUICK-START TEMPLATE PICKER (New Forms Only)                    */}
          {/* --------------------------------------------------------------- */}
          {showTemplatePicker ? (
            <div className="max-w-4xl mx-auto py-12 px-6 space-y-8">
              <div className="text-center space-y-2">
                <span className="text-[11px] font-mono uppercase tracking-wider px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                  Quick Start
                </span>
                <h2 className="text-xl font-bold text-slate-100">
                  What kind of form would you like to create?
                </h2>
                <p className="text-xs text-slate-400 max-w-lg mx-auto">
                  Pick a ready-made template to start in seconds, or build from scratch. You can customize every question, color, and automation afterwards.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  {
                    id: 'lead' as const,
                    title: 'Lead Inquiry Form',
                    desc: 'Capture name, email, SA phone, and project details. Automatically creates a CRM Lead with POPIA consent.',
                    badge: 'Most Popular',
                    icon: Briefcase,
                  },
                  {
                    id: 'quote' as const,
                    title: 'Instant ZAR Quote & Checkout',
                    desc: 'Let clients pick packages & add-ons with live 15% VAT calculation and optional Peach Payments checkout.',
                    badge: 'ZAR Calculator',
                    icon: Calculator,
                  },
                  {
                    id: 'onboarding' as const,
                    title: 'SA Client Onboarding',
                    desc: 'Collect CIPC registration, South African ID, company info, and an authorized e-signature.',
                    badge: 'SA Compliance',
                    icon: Building2,
                  },
                  {
                    id: 'blank' as const,
                    title: 'Start from Scratch',
                    desc: 'Begin with a clean canvas and add only the questions you need.',
                    badge: 'Blank',
                    icon: Plus,
                  },
                ].map((tpl) => {
                  const Icon = tpl.icon;
                  return (
                    <button
                      key={tpl.id}
                      onClick={() => handleSelectTemplate(tpl.id)}
                      className="p-5 rounded-2xl bg-slate-900/70 hover:bg-slate-900 border border-slate-800 hover:border-indigo-500/60 text-left transition-all group space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                          {tpl.badge}
                        </span>
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-100 group-hover:text-indigo-300 transition-colors">
                          {tpl.title}
                        </h3>
                        <p className="text-xs text-slate-400 mt-1 leading-relaxed">{tpl.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : previewOpen ? (
            /* --------------------------------------------------------------- */
            /* FULL INTERACTIVE PREVIEW MODE (With Optional Debug Trace)       */
            /* --------------------------------------------------------------- */
            <div className="p-6 h-full flex flex-col gap-4 max-w-6xl mx-auto">
              <div className="flex items-center justify-between bg-slate-900/80 border border-slate-800 rounded-xl px-4 py-2.5">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                    <Play className="w-3.5 h-3.5 text-emerald-400" />
                    Interactive Preview
                  </span>
                  <div className="flex items-center gap-1 bg-slate-800 p-0.5 rounded-lg text-[11px]">
                    <button
                      onClick={() => setFormData({ ...formData, layoutMode: 'STEP_BY_STEP' })}
                      className={`px-2.5 py-1 rounded-md font-medium ${
                        formData.layoutMode !== 'CLASSIC_LIST'
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Step-by-Step
                    </button>
                    <button
                      onClick={() => setFormData({ ...formData, layoutMode: 'CLASSIC_LIST' })}
                      className={`px-2.5 py-1 rounded-md font-medium ${
                        formData.layoutMode === 'CLASSIC_LIST'
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Classic List
                    </button>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showDebugTrace}
                    onChange={(e) => setShowDebugTrace(e.target.checked)}
                    className="rounded bg-slate-800 border-slate-600 text-indigo-500"
                  />
                  <span>Show Routing & Quote Trace</span>
                </label>
              </div>

              <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 gap-6">
                <div
                  className={`${
                    showDebugTrace ? 'md:col-span-7' : 'md:col-span-12 max-w-2xl mx-auto w-full'
                  } border border-slate-800 rounded-2xl p-6 flex flex-col space-y-4 overflow-y-auto`}
                  style={{
                    backgroundColor: themeConfig.backgroundColor || '#0f172a',
                    fontFamily: themeConfig.fontFamily || undefined,
                  }}
                >
                  <div className="border-b border-slate-800 pb-3 flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-slate-100">{formData.title}</h3>
                      {formData.description && (
                        <p className="text-xs text-slate-400 mt-1">{formData.description}</p>
                      )}
                    </div>
                    {calcConfig.enabled && (
                      <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-mono font-bold shrink-0">
                        R {previewEval.calculatedTotalZar.toFixed(2)}
                      </span>
                    )}
                  </div>

                  {formData.layoutMode !== 'CLASSIC_LIST' ? (
                    <div className="flex-1 flex flex-col justify-between space-y-5">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span>
                            Question {visiblePreviewFields.length ? safeStepIdx + 1 : 0} of{' '}
                            {visiblePreviewFields.length}
                          </span>
                          <span>
                            {visiblePreviewFields.length
                              ? Math.round(((safeStepIdx + 1) / visiblePreviewFields.length) * 100)
                              : 0}
                            %
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full transition-all duration-300 rounded-full"
                            style={{
                              width: `${
                                visiblePreviewFields.length
                                  ? ((safeStepIdx + 1) / visiblePreviewFields.length) * 100
                                  : 0
                              }%`,
                              backgroundColor: themeConfig.primaryColor || '#6366f1',
                            }}
                          />
                        </div>
                      </div>

                      {activePreviewField ? (
                        <div className="py-4 space-y-3">
                          <div className="flex items-center gap-2 text-xs font-mono text-indigo-400 font-bold">
                            <span>{safeStepIdx + 1}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                            <span className="text-slate-100 text-sm font-sans font-bold">
                              {activePreviewField.label}
                              {previewEval.required[activePreviewField.id] && (
                                <span className="text-rose-400 ml-1">*</span>
                              )}
                            </span>
                          </div>
                          {activePreviewField.description && (
                            <p className="text-xs text-slate-400">{activePreviewField.description}</p>
                          )}
                          {renderFieldInput(activePreviewField, true)}
                        </div>
                      ) : (
                        <div className="py-12 text-center text-xs text-slate-500">
                          No visible questions.
                        </div>
                      )}

                      {popiaConfig.required && safeStepIdx === visiblePreviewFields.length - 1 && (
                        <label className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={previewPopiaChecked}
                            onChange={(e) => setPreviewPopiaChecked(e.target.checked)}
                            className="mt-0.5 rounded bg-slate-800 border-slate-600 text-emerald-500"
                          />
                          <span>{popiaConfig.purposeText}</span>
                        </label>
                      )}

                      <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
                        <button
                          type="button"
                          disabled={safeStepIdx === 0}
                          onClick={() => setPreviewStepIdx((i) => Math.max(0, i - 1))}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1 disabled:opacity-40"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" /> Back
                        </button>
                        {safeStepIdx < visiblePreviewFields.length - 1 ? (
                          <button
                            type="button"
                            onClick={() => setPreviewStepIdx((i) => i + 1)}
                            style={{ backgroundColor: themeConfig.primaryColor || '#6366f1' }}
                            className="px-4 py-1.5 rounded-lg text-white text-xs font-bold flex items-center gap-1"
                          >
                            Next <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setShowDebugTrace(true)}
                            style={{ backgroundColor: themeConfig.primaryColor || '#6366f1' }}
                            className="px-4 py-1.5 rounded-lg text-white text-xs font-bold"
                          >
                            {formData.submitButtonText || 'Submit'}
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        {visiblePreviewFields.map((field) => (
                          <div
                            key={field.id}
                            className={`${
                              field.width === 'half' ? 'col-span-1' : 'col-span-2'
                            } space-y-1.5`}
                          >
                            <label className="text-xs font-medium text-slate-200 block">
                              {field.label}
                              {previewEval.required[field.id] && (
                                <span className="text-rose-400 ml-1">*</span>
                              )}
                            </label>
                            {field.description && (
                              <p className="text-[11px] text-slate-400">{field.description}</p>
                            )}
                            {renderFieldInput(field, true)}
                          </div>
                        ))}
                      </div>
                      {popiaConfig.required && (
                        <label className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={previewPopiaChecked}
                            onChange={(e) => setPreviewPopiaChecked(e.target.checked)}
                            className="mt-0.5 rounded bg-slate-800 border-slate-600 text-emerald-500"
                          />
                          <span>{popiaConfig.purposeText}</span>
                        </label>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowDebugTrace(true)}
                        style={{ backgroundColor: themeConfig.primaryColor || '#6366f1' }}
                        className="w-full py-2.5 rounded-xl text-white text-xs font-bold"
                      >
                        {formData.submitButtonText || 'Submit'}
                      </button>
                    </div>
                  )}
                </div>

                {showDebugTrace && (
                  <div className="md:col-span-5 bg-slate-900/70 border border-slate-800 rounded-2xl p-5 space-y-4 overflow-y-auto text-xs">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 font-mono flex items-center gap-2 border-b border-slate-800 pb-2.5">
                      <Sparkles className="w-4 h-4 text-amber-400" />
                      Live Routing & Quote Trace
                    </h4>

                    <div className="p-3 rounded-xl bg-indigo-950/40 border border-indigo-500/30">
                      <span className="text-[10px] font-mono uppercase text-indigo-300 block">
                        Destination
                      </span>
                      <p className="text-sm font-bold text-white uppercase mt-0.5">
                        {(matchedRoutingRule?.action || formData.routing.defaultRoute).targetModule}
                      </p>
                      <span className="text-[11px] text-slate-400">
                        {matchedRoutingRule
                          ? `Matched branch: ${matchedRoutingRule.name}`
                          : 'Default destination'}
                      </span>
                    </div>

                    {calcConfig.enabled && (
                      <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/30 space-y-1 font-mono">
                        <div className="flex justify-between text-slate-400">
                          <span>Subtotal:</span>
                          <span>R {previewEval.calculatedSubtotalZar.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-slate-400">
                          <span>VAT (15%):</span>
                          <span>R {previewEval.vatAmountZar.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-emerald-300 font-bold pt-1 border-t border-emerald-500/20">
                          <span>Total ZAR:</span>
                          <span>R {previewEval.calculatedTotalZar.toFixed(2)}</span>
                        </div>
                      </div>
                    )}

                    {previewEval.appliedTags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {previewEval.appliedTags.map((tag) => (
                          <span
                            key={tag}
                            className="px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[10px] font-mono flex items-center gap-1"
                          >
                            <Tag className="w-2.5 h-2.5" /> {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {previewEval.matchedEnding && (
                      <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono uppercase text-slate-400">
                            Thank-You Screen
                          </span>
                          {previewEval.matchedEnding.triggerPeachCheckout && (
                            <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 font-mono">
                              Peach Checkout
                            </span>
                          )}
                        </div>
                        <p className="font-bold text-slate-100">{previewEval.matchedEnding.title}</p>
                        <p className="text-[11px] text-slate-400">{previewEval.matchedEnding.body}</p>
                      </div>
                    )}

                    <div className="space-y-1">
                      <span className="text-[10px] font-mono uppercase text-slate-400 block">
                        Mapped Fields
                      </span>
                      <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 font-mono text-[11px] space-y-1">
                        {Object.entries(
                          (matchedRoutingRule?.action || formData.routing.defaultRoute)
                            .fieldMappings || {}
                        ).map(([k, v]) => (
                          <div key={k} className="flex justify-between">
                            <span className="text-indigo-400">{k}:</span>
                            <span className="text-slate-200">
                              {resolveFormMergeTags(String(v), previewValues) || '—'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : activeStep === 'build' ? (
            /* --------------------------------------------------------------- */
            /* STEP 1: BUILD (Left Questions | Center Live Canvas | Right Props) */
            /* --------------------------------------------------------------- */
            <div className="grid grid-cols-1 lg:grid-cols-12 h-full">
              {/* LEFT RAIL: Question List + Categorized Add Picker */}
              <div className="lg:col-span-3 border-r border-slate-800 p-4 flex flex-col space-y-3 bg-slate-900/40 overflow-y-auto">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-300">
                    Questions ({formData.fields.length})
                  </h3>
                  <button
                    onClick={() => setShowAddPicker((v) => !v)}
                    className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>

                {showAddPicker && (
                  <div className="p-3 rounded-xl bg-slate-950 border border-indigo-500/40 space-y-3 animate-in fade-in duration-150">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-indigo-300">
                        Choose a question type
                      </span>
                      <button
                        onClick={() => setShowAddPicker(false)}
                        className="text-slate-500 hover:text-slate-300"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {FIELD_CATEGORIES.map((cat) => (
                      <div key={cat.name} className="space-y-1.5">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block">
                          {cat.name}
                        </span>
                        <div className="grid grid-cols-2 gap-1.5">
                          {cat.items.map((item) => {
                            const isCatalogEmpty =
                              item.type === 'catalog_items' && (!hasCatalogItems || catalogLoading);
                            return (
                              <button
                                key={item.type}
                                type="button"
                                disabled={isCatalogEmpty}
                                title={
                                  isCatalogEmpty
                                    ? catalogLoading
                                      ? 'Loading catalog items...'
                                      : 'Add items in the Catalog module before selecting this field'
                                    : item.label
                                }
                                onClick={() => addField(item.type)}
                                className={`px-2 py-1.5 rounded-lg border text-left text-[11px] transition-colors flex items-center justify-between gap-1 ${
                                  isCatalogEmpty
                                    ? 'bg-slate-900/40 border-slate-800/70 text-slate-500 opacity-50 cursor-not-allowed'
                                    : 'bg-slate-900 hover:bg-indigo-600/20 border-slate-800 hover:border-indigo-500/50 text-slate-200'
                                }`}
                              >
                                <span className="truncate">{item.label}</span>
                                {item.type === 'catalog_items' && !catalogLoading && !hasCatalogItems && (
                                  <span className="text-[9px] font-mono text-amber-400 shrink-0">
                                    Empty
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-1.5 flex-1">
                  {formData.fields.map((field, idx) => {
                    const isSelected = selectedFieldId === field.id;
                    return (
                      <div
                        key={field.id}
                        onClick={() => {
                          setSelectedFieldId(field.id);
                          setInspectorTab('question');
                        }}
                        className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          isSelected
                            ? 'bg-indigo-600/15 border-indigo-500 text-white'
                            : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-[11px] font-mono text-slate-500 w-4">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">{field.label}</p>
                            <span className="text-[10px] text-slate-400">
                              {getFieldTypeLabel(field.type)}
                              {field.required ? ' • Required' : ''}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              moveField(idx, -1);
                            }}
                            disabled={idx === 0}
                            className="p-1 text-slate-500 hover:text-slate-200 disabled:opacity-25"
                            title="Move up"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              moveField(idx, 1);
                            }}
                            disabled={idx === formData.fields.length - 1}
                            className="p-1 text-slate-500 hover:text-slate-200 disabled:opacity-25"
                            title="Move down"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              removeField(field.id);
                            }}
                            className="p-1 text-slate-500 hover:text-rose-400"
                            title="Remove"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* CENTER CANVAS: Live Visual Form Preview */}
              <div className="lg:col-span-5 p-5 flex flex-col space-y-4 overflow-y-auto">
                {/* Layout Switcher */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800 text-xs">
                    <button
                      onClick={() => setFormData({ ...formData, layoutMode: 'STEP_BY_STEP' })}
                      className={`px-2.5 py-1 rounded-lg flex items-center gap-1.5 font-medium transition-colors ${
                        formData.layoutMode !== 'CLASSIC_LIST'
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <MessageSquare className="w-3.5 h-3.5" /> Step-by-Step
                    </button>
                    <button
                      onClick={() => setFormData({ ...formData, layoutMode: 'CLASSIC_LIST' })}
                      className={`px-2.5 py-1 rounded-lg flex items-center gap-1.5 font-medium transition-colors ${
                        formData.layoutMode === 'CLASSIC_LIST'
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <LayoutList className="w-3.5 h-3.5" /> Classic List
                    </button>
                  </div>

                  {calcConfig.enabled && (
                    <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      ZAR Quote ON
                    </span>
                  )}
                </div>

                {/* Live Form Card */}
                <div
                  className="rounded-2xl border border-slate-800 p-5 space-y-4 shadow-xl"
                  style={{
                    backgroundColor: themeConfig.backgroundColor || '#0f172a',
                    fontFamily: themeConfig.fontFamily || undefined,
                  }}
                >
                  <div className="border-b border-slate-800/80 pb-3">
                    <h3 className="text-base font-bold text-slate-100">{formData.title}</h3>
                    {formData.description && (
                      <p className="text-xs text-slate-400 mt-1">{formData.description}</p>
                    )}
                  </div>

                  <div className="space-y-3">
                    {formData.fields.map((field, idx) => {
                      const isSelected = selectedFieldId === field.id;
                      return (
                        <div
                          key={field.id}
                          onClick={() => {
                            setSelectedFieldId(field.id);
                            setInspectorTab('question');
                          }}
                          className={`p-3 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                            isSelected
                              ? 'border-indigo-500 bg-indigo-500/5 ring-1 ring-indigo-500/30'
                              : 'border-slate-800/80 hover:border-slate-700 bg-slate-900/40'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                            {formData.layoutMode !== 'CLASSIC_LIST' && (
                              <span className="text-[10px] font-mono text-indigo-400">
                                {idx + 1} ➔
                              </span>
                            )}
                            <span>{field.label}</span>
                            {field.required && <span className="text-rose-400">*</span>}
                          </div>
                          {field.description && (
                            <p className="text-[11px] text-slate-400">{field.description}</p>
                          )}
                          <div className="pointer-events-none opacity-90">
                            {renderFieldInput(field, false)}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {popiaConfig.required && (
                    <div
                      onClick={() => setInspectorTab('design')}
                      className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 flex items-start gap-2 text-[11px] text-slate-400 cursor-pointer hover:border-slate-700"
                    >
                      <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{popiaConfig.purposeText}</span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setInspectorTab('design')}
                    style={{ backgroundColor: themeConfig.primaryColor || '#6366f1' }}
                    className={`w-full py-2.5 text-white text-xs font-bold ${
                      themeConfig.buttonStyle === 'pill'
                        ? 'rounded-full'
                        : themeConfig.buttonStyle === 'square'
                        ? 'rounded-none'
                        : 'rounded-xl'
                    }`}
                  >
                    {formData.submitButtonText || 'Submit'}
                  </button>
                </div>
              </div>

              {/* RIGHT INSPECTOR: Question Settings | Design & Thank You */}
              <div className="lg:col-span-4 border-l border-slate-800 bg-slate-900/50 flex flex-col overflow-hidden">
                <div className="p-3 border-b border-slate-800 flex items-center gap-1 bg-slate-900/70">
                  <button
                    onClick={() => setInspectorTab('question')}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      inspectorTab === 'question'
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Question
                  </button>
                  <button
                    onClick={() => setInspectorTab('design')}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                      inspectorTab === 'design'
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Palette className="w-3.5 h-3.5" /> Design & POPIA
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {inspectorTab === 'question' ? (
                    selectedField ? (
                      <>
                        <div>
                          <label className="text-xs text-slate-400 font-medium block mb-1">
                            Question Text
                          </label>
                          <input
                            type="text"
                            value={selectedField.label}
                            onChange={(e) => updateSelectedField({ label: e.target.value })}
                            className="w-full px-3 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                          />
                        </div>

                        <div>
                          <label className="text-xs text-slate-400 font-medium block mb-1">
                            Answer Type
                          </label>
                          <select
                            value={selectedField.type}
                            onChange={(e) =>
                              updateSelectedField({ type: e.target.value as FormFieldType })
                            }
                            className="w-full px-3 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                          >
                            {FIELD_CATEGORIES.map((cat) => (
                              <optgroup key={cat.name} label={cat.name}>
                                {cat.items.map((item) => {
                                  const isCatalogDisabled =
                                    item.type === 'catalog_items' && !hasCatalogItems;
                                  return (
                                    <option
                                      key={item.type}
                                      value={item.type}
                                      disabled={isCatalogDisabled}
                                    >
                                      {item.label}
                                      {isCatalogDisabled ? ' (Catalog is empty)' : ''}
                                    </option>
                                  );
                                })}
                              </optgroup>
                            ))}
                            {LEGACY_FIELD_TYPES.includes(selectedField.type) && (
                              <optgroup label="Current Legacy Type">
                                <option value={selectedField.type}>
                                  {selectedField.type} (legacy)
                                </option>
                              </optgroup>
                            )}
                          </select>
                        </div>

                        <label className="flex items-center justify-between p-3 rounded-xl bg-slate-950/60 border border-slate-800 cursor-pointer">
                          <span className="text-xs font-medium text-slate-200">
                            Required question
                          </span>
                          <input
                            type="checkbox"
                            checked={selectedField.required}
                            onChange={(e) => updateSelectedField({ required: e.target.checked })}
                            className="rounded bg-slate-800 border-slate-600 text-indigo-600"
                          />
                        </label>

                        {/* Linked Scheduler Booking Type */}
                        {selectedField.type === 'date_slot' && (
                          <div className="space-y-2 pt-2 border-t border-slate-800">
                            <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                              Scheduler Availability Link
                            </label>
                            <select
                              value={selectedField.schedulerBookingTypeId || ''}
                              onChange={(e) => {
                                const bt = bookingTypes.find((b) => b.id === e.target.value);
                                updateSelectedField({
                                  schedulerBookingTypeId: bt?.id || undefined,
                                  schedulerHostUserId: bt?.userId || undefined,
                                  schedulerBookingTypeTitle: bt?.title || undefined,
                                  schedulerDurationMinutes: bt?.durationMinutes || undefined,
                                });
                              }}
                              className="w-full px-2.5 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-slate-100"
                            >
                              <option value="">Manual Date &amp; Time (No Scheduler)</option>
                              {bookingTypes.map((bt) => (
                                <option key={bt.id} value={bt.id}>
                                  {bt.title} ({bt.durationMinutes} min)
                                </option>
                              ))}
                            </select>
                            {bookingTypes.length === 0 ? (
                              <p className="text-[11px] text-slate-500">
                                Create a Booking Type in the Scheduler module to offer live available time slots.
                              </p>
                            ) : selectedField.schedulerBookingTypeId ? (
                              <p className="text-[11px] text-emerald-400">
                                Live available slots from Scheduler will appear on the public form.
                              </p>
                            ) : null}
                          </div>
                        )}

                        {/* Linked Catalog Items Selector */}
                        {selectedField.type === 'catalog_items' && (
                          <div className="space-y-2.5 pt-2 border-t border-slate-800">
                            <div className="flex items-center justify-between">
                              <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                                <Package className="w-3.5 h-3.5 text-indigo-400" />
                                Linked Catalog Items ({(selectedField.options || []).length})
                              </label>
                              {hasCatalogItems && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const allIds = activeCatalogItems.map((c) => c.id);
                                    updateSelectedField({
                                      catalogItemIds: allIds,
                                      options: buildCatalogOptions(allIds),
                                    });
                                  }}
                                  className="text-[11px] text-indigo-400 hover:text-indigo-300 font-semibold"
                                >
                                  Sync All
                                </button>
                              )}
                            </div>

                            <label className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950/60 border border-slate-800 cursor-pointer text-xs text-slate-200">
                              <span>Allow selecting multiple items</span>
                              <input
                                type="checkbox"
                                checked={selectedField.catalogAllowMultiple !== false}
                                onChange={(e) =>
                                  updateSelectedField({ catalogAllowMultiple: e.target.checked })
                                }
                                className="rounded bg-slate-800 border-slate-600 text-indigo-600"
                              />
                            </label>

                            {!hasCatalogItems ? (
                              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-300">
                                Your Products & Services Catalog is currently empty. Add items in the Catalog module to link them here.
                              </div>
                            ) : (
                              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                                {activeCatalogItems.map((cItem) => {
                                  const selectedIds =
                                    selectedField.catalogItemIds ||
                                    (selectedField.options || []).map((o) => o.value);
                                  const checked = selectedIds.includes(cItem.id);
                                  return (
                                    <label
                                      key={cItem.id}
                                      className={`p-2 rounded-lg border text-xs flex items-center justify-between gap-2 cursor-pointer ${
                                        checked
                                          ? 'bg-indigo-600/15 border-indigo-500/50 text-slate-100'
                                          : 'bg-slate-950/60 border-slate-800 text-slate-400'
                                      }`}
                                    >
                                      <span className="flex items-center gap-2 min-w-0">
                                        <input
                                          type="checkbox"
                                          checked={checked}
                                          onChange={() => {
                                            const nextIds = checked
                                              ? selectedIds.filter((id) => id !== cItem.id)
                                              : [...selectedIds, cItem.id];
                                            updateSelectedField({
                                              catalogItemIds: nextIds,
                                              options: buildCatalogOptions(nextIds),
                                            });
                                          }}
                                          className="rounded bg-slate-800 border-slate-600 text-indigo-500"
                                        />
                                        <span className="truncate">{cItem.name}</span>
                                      </span>
                                      <span className="text-[10px] font-mono text-emerald-400 shrink-0">
                                        R {Number(cItem.unitPrice || 0).toFixed(2)}
                                      </span>
                                    </label>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Choice Options */}
                        {CHOICE_FIELD_TYPES.includes(selectedField.type) && (
                          <div className="space-y-2 pt-2 border-t border-slate-800">
                            <div className="flex items-center justify-between">
                              <label className="text-xs font-semibold text-slate-200">
                                Answer Choices
                              </label>
                              <button
                                onClick={() => {
                                  const cur = selectedField.options || [];
                                  updateSelectedField({
                                    options: [
                                      ...cur,
                                      {
                                        label: `Option ${cur.length + 1}`,
                                        value: `opt_${Date.now()}`,
                                        pricingOrScoreValue: 0,
                                      },
                                    ],
                                  });
                                }}
                                className="text-[11px] text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-semibold"
                              >
                                <Plus className="w-3 h-3" /> Add Choice
                              </button>
                            </div>

                            <div className="space-y-2">
                              {(selectedField.options || []).map((opt, optIdx) => (
                                <div
                                  key={optIdx}
                                  className="p-2 rounded-lg bg-slate-950/60 border border-slate-800 space-y-1.5"
                                >
                                  <div className="flex items-center gap-1.5">
                                    <input
                                      type="text"
                                      value={opt.label}
                                      onChange={(e) => {
                                        const next = [...(selectedField.options || [])];
                                        next[optIdx] = {
                                          ...next[optIdx],
                                          label: e.target.value,
                                          value: e.target.value.toLowerCase().replace(/\s+/g, '_'),
                                        };
                                        updateSelectedField({ options: next });
                                      }}
                                      placeholder="Choice label"
                                      className="flex-1 px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-slate-100"
                                    />
                                    {calcConfig.enabled && (
                                      <input
                                        type="number"
                                        step="any"
                                        value={opt.pricingOrScoreValue ?? ''}
                                        onChange={(e) => {
                                          const next = [...(selectedField.options || [])];
                                          next[optIdx] = {
                                            ...next[optIdx],
                                            pricingOrScoreValue:
                                              e.target.value === ''
                                                ? undefined
                                                : Number(e.target.value),
                                          };
                                          updateSelectedField({ options: next });
                                        }}
                                        placeholder="R 0"
                                        className="w-20 px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-emerald-300 font-mono"
                                      />
                                    )}
                                    <button
                                      onClick={() => {
                                        const next = (selectedField.options || []).filter(
                                          (_, i) => i !== optIdx
                                        );
                                        updateSelectedField({ options: next });
                                      }}
                                      className="p-1 text-slate-500 hover:text-rose-400"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </div>
                                  {selectedField.type === 'image_choice' && (
                                    <input
                                      type="url"
                                      value={opt.imageUrl || ''}
                                      onChange={(e) => {
                                        const next = [...(selectedField.options || [])];
                                        next[optIdx] = { ...next[optIdx], imageUrl: e.target.value };
                                        updateSelectedField({ options: next });
                                      }}
                                      placeholder="Image URL (https://...)"
                                      className="w-full px-2 py-1 bg-slate-800 border border-slate-700 rounded text-[11px] text-slate-300"
                                    />
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {selectedField.type === 'matrix' && (
                          <div className="space-y-2 pt-2 border-t border-slate-800">
                            <div>
                              <label className="text-[11px] text-slate-400 block mb-1">
                                Rows (comma-separated)
                              </label>
                              <input
                                type="text"
                                value={(selectedField.matrixRows || []).join(', ')}
                                onChange={(e) =>
                                  updateSelectedField({
                                    matrixRows: e.target.value
                                      .split(',')
                                      .map((s) => s.trim())
                                      .filter(Boolean),
                                  })
                                }
                                className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded text-xs text-slate-100"
                              />
                            </div>
                            <div>
                              <label className="text-[11px] text-slate-400 block mb-1">
                                Columns (comma-separated)
                              </label>
                              <input
                                type="text"
                                value={(selectedField.matrixColumns || []).join(', ')}
                                onChange={(e) =>
                                  updateSelectedField({
                                    matrixColumns: e.target.value
                                      .split(',')
                                      .map((s) => s.trim())
                                      .filter(Boolean),
                                  })
                                }
                                className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded text-xs text-slate-100"
                              />
                            </div>
                          </div>
                        )}

                        {/* Collapsible Advanced Question Settings */}
                        <div className="pt-2 border-t border-slate-800">
                          <button
                            type="button"
                            onClick={() => setShowAdvancedField((v) => !v)}
                            className="w-full flex items-center justify-between text-xs font-semibold text-slate-400 hover:text-slate-200 py-1"
                          >
                            <span>Advanced options (CRM, pricing, helper text)</span>
                            {showAdvancedField ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>

                          {showAdvancedField && (
                            <div className="space-y-3 pt-3">
                              <div>
                                <label className="text-[11px] text-slate-400 block mb-1">
                                  Helper Description
                                </label>
                                <input
                                  type="text"
                                  value={selectedField.description || ''}
                                  onChange={(e) =>
                                    updateSelectedField({ description: e.target.value })
                                  }
                                  placeholder="Optional guidance below the question..."
                                  className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-slate-100"
                                />
                              </div>

                              <div>
                                <label className="text-[11px] text-slate-400 block mb-1">
                                  Placeholder
                                </label>
                                <input
                                  type="text"
                                  value={selectedField.placeholder || ''}
                                  onChange={(e) =>
                                    updateSelectedField({ placeholder: e.target.value })
                                  }
                                  className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-slate-100"
                                />
                              </div>

                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="text-[11px] text-slate-400 block mb-1">
                                    Width (Classic)
                                  </label>
                                  <select
                                    value={selectedField.width || 'full'}
                                    onChange={(e) =>
                                      updateSelectedField({
                                        width: e.target.value as 'half' | 'full',
                                      })
                                    }
                                    className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-slate-100"
                                  >
                                    <option value="full">Full (100%)</option>
                                    <option value="half">Half (50%)</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="text-[11px] text-slate-400 block mb-1">
                                    Price / Score Value
                                  </label>
                                  <input
                                    type="number"
                                    step="any"
                                    value={selectedField.pricingOrScoreValue ?? ''}
                                    onChange={(e) =>
                                      updateSelectedField({
                                        pricingOrScoreValue:
                                          e.target.value === ''
                                            ? undefined
                                            : Number(e.target.value),
                                      })
                                    }
                                    placeholder="e.g. 329"
                                    className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-emerald-300 font-mono"
                                  />
                                </div>
                              </div>

                              <div>
                                <label className="text-[11px] text-slate-400 block mb-1">
                                  Map to {activeTargetModule.toUpperCase()} Field
                                </label>
                                <select
                                  value={
                                    selectedField.crmFieldMapping?.includes('.') &&
                                    !selectedField.crmFieldMapping.startsWith('customFields.')
                                      ? selectedField.crmFieldMapping.split('.').slice(1).join('.')
                                      : selectedField.crmFieldMapping || ''
                                  }
                                  onChange={(e) => {
                                    const targetKey = e.target.value;
                                    updateSelectedField({
                                      crmFieldMapping: targetKey
                                        ? targetKey.startsWith('customFields.')
                                          ? targetKey
                                          : `${activeTargetModule}.${targetKey}`
                                        : '',
                                    });
                                    if (targetKey) {
                                      setFormData((prev) => ({
                                        ...prev,
                                        routing: {
                                          ...prev.routing,
                                          defaultRoute: {
                                            ...prev.routing.defaultRoute,
                                            fieldMappings: {
                                              ...prev.routing.defaultRoute.fieldMappings,
                                              [targetKey]: `{{${selectedField.id}}}`,
                                            },
                                          },
                                        },
                                      }));
                                    }
                                  }}
                                  className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-emerald-300"
                                >
                                  <option value="">Not mapped</option>
                                  <optgroup label={`Standard ${activeTargetModule} fields`}>
                                    {activeModuleFieldGroups.standard.map((mf) => (
                                      <option key={mf.key} value={mf.key}>
                                        {mf.label}
                                      </option>
                                    ))}
                                  </optgroup>
                                  {activeModuleFieldGroups.custom.length > 0 && (
                                    <optgroup label={`Custom ${activeTargetModule} fields`}>
                                      {activeModuleFieldGroups.custom.map((cf) => (
                                        <option key={cf.key} value={cf.key}>
                                          {cf.label}
                                        </option>
                                      ))}
                                    </optgroup>
                                  )}
                                </select>
                              </div>
                            </div>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="py-12 text-center text-xs text-slate-500">
                        Select a question on the left to edit it.
                      </div>
                    )
                  ) : (
                    /* DESIGN & POPIA INSPECTOR TAB */
                    <div className="space-y-4">
                      <div>
                        <label className="text-xs text-slate-400 font-medium block mb-1">
                          Form Subtitle / Description
                        </label>
                        <textarea
                          rows={2}
                          value={formData.description}
                          onChange={(e) =>
                            setFormData({ ...formData, description: e.target.value })
                          }
                          className="w-full px-3 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-xs text-slate-100"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-[11px] text-slate-400 block mb-1">
                            Accent Color
                          </label>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              value={themeConfig.primaryColor}
                              onChange={(e) => updateTheme({ primaryColor: e.target.value })}
                              className="w-8 h-8 rounded bg-slate-800 border border-slate-700 cursor-pointer"
                            />
                            <input
                              type="text"
                              value={themeConfig.primaryColor}
                              onChange={(e) => updateTheme({ primaryColor: e.target.value })}
                              className="w-full px-2 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs font-mono text-slate-100"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="text-[11px] text-slate-400 block mb-1">
                            Background
                          </label>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              value={themeConfig.backgroundColor}
                              onChange={(e) => updateTheme({ backgroundColor: e.target.value })}
                              className="w-8 h-8 rounded bg-slate-800 border border-slate-700 cursor-pointer"
                            />
                            <input
                              type="text"
                              value={themeConfig.backgroundColor}
                              onChange={(e) => updateTheme({ backgroundColor: e.target.value })}
                              className="w-full px-2 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs font-mono text-slate-100"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-[11px] text-slate-400 block mb-1">
                            Submit Button Text
                          </label>
                          <input
                            type="text"
                            value={formData.submitButtonText}
                            onChange={(e) =>
                              setFormData({ ...formData, submitButtonText: e.target.value })
                            }
                            className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-slate-100"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-slate-400 block mb-1">
                            Button Shape
                          </label>
                          <select
                            value={themeConfig.buttonStyle}
                            onChange={(e) =>
                              updateTheme({
                                buttonStyle: e.target.value as WebFormThemeConfig['buttonStyle'],
                              })
                            }
                            className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-slate-100"
                          >
                            <option value="rounded">Rounded</option>
                            <option value="pill">Pill</option>
                            <option value="square">Square</option>
                          </select>
                        </div>
                      </div>

                      {/* POPIA Consent Card */}
                      <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2.5">
                        <label className="flex items-center justify-between cursor-pointer">
                          <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                            Require POPIA Consent
                          </span>
                          <input
                            type="checkbox"
                            checked={popiaConfig.required}
                            onChange={(e) => updatePopia({ required: e.target.checked })}
                            className="rounded bg-slate-800 border-slate-600 text-emerald-500"
                          />
                        </label>
                        {popiaConfig.required && (
                          <textarea
                            rows={2}
                            value={popiaConfig.purposeText}
                            onChange={(e) => updatePopia({ purposeText: e.target.value })}
                            className="w-full p-2 bg-slate-900 border border-slate-800 rounded-lg text-[11px] text-slate-300"
                          />
                        )}
                      </div>

                      {/* Default Thank-You Screen */}
                      {defaultEnding && (
                        <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
                          <span className="text-xs font-semibold text-slate-200 block">
                            Thank-You Message
                          </span>
                          <input
                            type="text"
                            value={defaultEnding.title}
                            onChange={(e) =>
                              updateEnding(defaultEnding.id, { title: e.target.value })
                            }
                            placeholder="Heading..."
                            className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-100"
                          />
                          <textarea
                            rows={2}
                            value={defaultEnding.body}
                            onChange={(e) =>
                              updateEnding(defaultEnding.id, { body: e.target.value })
                            }
                            placeholder="Confirmation message..."
                            className="w-full p-2 bg-slate-900 border border-slate-800 rounded-lg text-[11px] text-slate-300"
                          />
                        </div>
                      )}

                      {/* Collapsible Advanced Styling & Endings */}
                      <div className="pt-2 border-t border-slate-800">
                        <button
                          type="button"
                          onClick={() => setShowAdvancedDesign((v) => !v)}
                          className="w-full flex items-center justify-between text-xs font-semibold text-slate-400 hover:text-slate-200 py-1"
                        >
                          <span>Advanced branding, CSS & endings</span>
                          {showAdvancedDesign ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>

                        {showAdvancedDesign && (
                          <div className="space-y-3 pt-3">
                            <div>
                              <label className="text-[11px] text-slate-400 block mb-1">
                                Logo URL
                              </label>
                              <input
                                type="url"
                                value={themeConfig.logoUrl || ''}
                                onChange={(e) => updateTheme({ logoUrl: e.target.value })}
                                placeholder="https://.../logo.png"
                                className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-slate-100"
                              />
                            </div>
                            <div>
                              <label className="text-[11px] text-slate-400 block mb-1">
                                Privacy Policy URL (POPIA)
                              </label>
                              <input
                                type="text"
                                value={popiaConfig.privacyPolicyUrl}
                                onChange={(e) =>
                                  updatePopia({ privacyPolicyUrl: e.target.value })
                                }
                                className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-slate-100"
                              />
                            </div>
                            <div>
                              <label className="text-[11px] text-slate-400 block mb-1">
                                Custom CSS
                              </label>
                              <textarea
                                rows={2}
                                value={themeConfig.customCss || ''}
                                onChange={(e) => updateTheme({ customCss: e.target.value })}
                                className="w-full p-2 bg-slate-950 border border-slate-800 rounded-lg text-[11px] font-mono text-slate-300"
                              />
                            </div>

                            <div className="space-y-2 pt-2 border-t border-slate-800">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-semibold text-slate-300">
                                  Conditional Endings ({endings.length})
                                </span>
                                <button
                                  onClick={addEnding}
                                  className="text-[11px] text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                                >
                                  <Plus className="w-3 h-3" /> Add Ending
                                </button>
                              </div>
                              {endings.map((ending) => (
                                <div
                                  key={ending.id}
                                  className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-2 text-[11px]"
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="font-semibold text-slate-200 truncate">
                                      {ending.title}
                                      {ending.isDefault ? ' (Default)' : ''}
                                    </span>
                                    {endings.length > 1 && (
                                      <button
                                        onClick={() => removeEnding(ending.id)}
                                        className="text-slate-500 hover:text-rose-400"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                  <input
                                    type="url"
                                    value={ending.redirectUrl || ''}
                                    onChange={(e) =>
                                      updateEnding(ending.id, { redirectUrl: e.target.value })
                                    }
                                    placeholder="Optional redirect URL..."
                                    className="w-full px-2 py-1 bg-slate-900 border border-slate-800 rounded text-[11px] text-slate-200"
                                  />
                                  <label className="flex items-center gap-2 text-amber-300 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={ending.triggerPeachCheckout}
                                      onChange={(e) =>
                                        updateEnding(ending.id, {
                                          triggerPeachCheckout: e.target.checked,
                                        })
                                      }
                                      className="rounded bg-slate-800 border-slate-600 text-amber-500"
                                    />
                                    <span>Launch Peach Payments V2 Checkout</span>
                                  </label>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : activeStep === 'automate' ? (
            /* --------------------------------------------------------------- */
            /* STEP 2: AUTOMATE (Simplified & Scannable)                       */
            /* --------------------------------------------------------------- */
            <div className="max-w-3xl mx-auto p-6 space-y-5">
              {/* 1. WHERE RESPONSES GO */}
              <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-100">
                    1. Save new responses as
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Pick where submissions land. Contact details map automatically.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { id: 'leads' as TargetModuleType, label: 'CRM Lead' },
                    { id: 'deals' as TargetModuleType, label: 'CRM Deal' },
                    { id: 'accounts' as TargetModuleType, label: 'CRM Account' },
                    { id: 'contacts' as TargetModuleType, label: 'CRM Contact' },
                    { id: 'projects' as TargetModuleType, label: 'Project' },
                    { id: 'tasks' as TargetModuleType, label: 'Task' },
                  ].map((dest) => {
                    const active = formData.routing.defaultRoute.targetModule === dest.id;
                    return (
                      <button
                        type="button"
                        key={dest.id}
                        onClick={() =>
                          setFormData({
                            ...formData,
                            routing: {
                              ...formData.routing,
                              defaultRoute: {
                                ...formData.routing.defaultRoute,
                                targetModule: dest.id,
                              },
                            },
                          })
                        }
                        className={`px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between transition-all ${
                          active
                            ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-sm'
                            : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <span>{dest.label}</span>
                        {active && <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400" />}
                      </button>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedRouting((v) => !v)}
                    className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 hover:text-slate-200"
                  >
                    {showAdvancedRouting ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                    <span>
                      Advanced field mapping &amp; conditional routing (
                      {formData.routing.conditionalRoutes.length})
                    </span>
                  </button>

                  {showAdvancedRouting && (
                    <div className="space-y-4 pt-3">
                      {/* Dynamic Module Field Mapping (Standard + Custom Fields) */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-300">
                            {activeTargetModule.toUpperCase()} Field Mappings (Standard &amp; Custom)
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const allTargets = [
                                ...activeModuleFieldGroups.standard,
                                ...activeModuleFieldGroups.custom,
                              ];
                              const existing = formData.routing.defaultRoute.fieldMappings || {};
                              const nextUnused =
                                allTargets.find((t) => !(t.key in existing)) || allTargets[0];
                              if (!nextUnused) return;
                              const defaultFormField = formData.fields[0]?.id || '';
                              setFormData((prev) => ({
                                ...prev,
                                routing: {
                                  ...prev.routing,
                                  defaultRoute: {
                                    ...prev.routing.defaultRoute,
                                    fieldMappings: {
                                      ...prev.routing.defaultRoute.fieldMappings,
                                      [nextUnused.key]: defaultFormField
                                        ? `{{${defaultFormField}}}`
                                        : '',
                                    },
                                  },
                                },
                              }));
                            }}
                            className="text-[11px] text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1"
                          >
                            <Plus className="w-3 h-3" /> Map Field
                          </button>
                        </div>

                        <div className="space-y-1.5">
                          {Object.entries(formData.routing.defaultRoute.fieldMappings || {}).map(
                            ([targetKey, templateVal]) => {
                              const matchedQuestion = formData.fields.find(
                                (f) => `{{${f.id}}}` === String(templateVal).trim()
                              );
                              return (
                                <div
                                  key={targetKey}
                                  className="flex flex-wrap items-center gap-2 p-2 rounded-xl bg-slate-950/60 border border-slate-800 text-xs"
                                >
                                  <select
                                    value={targetKey}
                                    onChange={(e) => {
                                      const newKey = e.target.value;
                                      if (!newKey || newKey === targetKey) return;
                                      setFormData((prev) => {
                                        const nextMap = {
                                          ...prev.routing.defaultRoute.fieldMappings,
                                        };
                                        const val = nextMap[targetKey];
                                        delete nextMap[targetKey];
                                        nextMap[newKey] = val;
                                        return {
                                          ...prev,
                                          routing: {
                                            ...prev.routing,
                                            defaultRoute: {
                                              ...prev.routing.defaultRoute,
                                              fieldMappings: nextMap,
                                            },
                                          },
                                        };
                                      });
                                    }}
                                    className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-emerald-300 font-medium min-w-[160px]"
                                  >
                                    <optgroup label={`Standard ${activeTargetModule} fields`}>
                                      {activeModuleFieldGroups.standard.map((mf) => (
                                        <option key={mf.key} value={mf.key}>
                                          {mf.label}
                                        </option>
                                      ))}
                                    </optgroup>
                                    {activeModuleFieldGroups.custom.length > 0 && (
                                      <optgroup label={`Custom ${activeTargetModule} fields`}>
                                        {activeModuleFieldGroups.custom.map((cf) => (
                                          <option key={cf.key} value={cf.key}>
                                            {cf.label}
                                          </option>
                                        ))}
                                      </optgroup>
                                    )}
                                    {!activeModuleFieldGroups.standard.some(
                                      (m) => m.key === targetKey
                                    ) &&
                                      !activeModuleFieldGroups.custom.some(
                                        (c) => c.key === targetKey
                                      ) && (
                                        <option value={targetKey}>{targetKey}</option>
                                      )}
                                  </select>

                                  <span className="text-slate-500">←</span>

                                  <select
                                    value={matchedQuestion ? `{{${matchedQuestion.id}}}` : '__custom__'}
                                    onChange={(e) => {
                                      const v = e.target.value;
                                      if (v === '__custom__') return;
                                      setFormData((prev) => ({
                                        ...prev,
                                        routing: {
                                          ...prev.routing,
                                          defaultRoute: {
                                            ...prev.routing.defaultRoute,
                                            fieldMappings: {
                                              ...prev.routing.defaultRoute.fieldMappings,
                                              [targetKey]: v,
                                            },
                                          },
                                        },
                                      }));
                                    }}
                                    className="flex-1 min-w-[150px] px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-slate-100"
                                  >
                                    <option value="">Choose form question...</option>
                                    {formData.fields.map((f) => (
                                      <option key={f.id} value={`{{${f.id}}}`}>
                                        {f.label}
                                      </option>
                                    ))}
                                    {!matchedQuestion && templateVal && (
                                      <option value="__custom__">
                                        Custom: {String(templateVal)}
                                      </option>
                                    )}
                                  </select>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setFormData((prev) => {
                                        const nextMap = {
                                          ...prev.routing.defaultRoute.fieldMappings,
                                        };
                                        delete nextMap[targetKey];
                                        return {
                                          ...prev,
                                          routing: {
                                            ...prev.routing,
                                            defaultRoute: {
                                              ...prev.routing.defaultRoute,
                                              fieldMappings: nextMap,
                                            },
                                          },
                                        };
                                      });
                                    }}
                                    className="p-1 text-slate-500 hover:text-rose-400"
                                    title="Remove mapping"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              );
                            }
                          )}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-300">
                            Conditional Routing Branches
                          </span>
                          <button
                            type="button"
                            onClick={addRoutingRule}
                            className="text-[11px] text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1"
                          >
                            <Plus className="w-3 h-3" /> Add Branch
                          </button>
                        </div>

                        {formData.routing.conditionalRoutes.map((route) => (
                          <div
                            key={route.id}
                            className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <input
                                type="text"
                                value={route.name}
                                onChange={(e) =>
                                  updateRoutingRule(route.id, { name: e.target.value })
                                }
                                className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs font-semibold text-slate-100"
                              />
                              <div className="flex items-center gap-1.5">
                                <select
                                  value={route.action.targetModule}
                                  onChange={(e) =>
                                    updateRoutingRule(route.id, {
                                      action: {
                                        ...route.action,
                                        targetModule: e.target.value as TargetModuleType,
                                      },
                                    })
                                  }
                                  className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-emerald-400 font-semibold"
                                >
                                  <option value="leads">→ CRM Lead</option>
                                  <option value="deals">→ CRM Deal</option>
                                  <option value="accounts">→ CRM Account</option>
                                  <option value="contacts">→ CRM Contact</option>
                                  <option value="projects">→ Project</option>
                                  <option value="tasks">→ Task</option>
                                </select>
                                <button
                                  type="button"
                                  onClick={() => removeRoutingRule(route.id)}
                                  className="p-1 text-slate-500 hover:text-rose-400"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {route.conditions.map((pred, pIdx) => (
                              <div key={pIdx} className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] text-slate-400">If</span>
                                <select
                                  value={pred.fieldId}
                                  onChange={(e) => {
                                    const next = [...route.conditions];
                                    next[pIdx] = { ...next[pIdx], fieldId: e.target.value };
                                    updateRoutingRule(route.id, { conditions: next });
                                  }}
                                  className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-slate-100"
                                >
                                  {formData.fields.map((f) => (
                                    <option key={f.id} value={f.id}>
                                      {f.label}
                                    </option>
                                  ))}
                                </select>
                                <select
                                  value={pred.operator}
                                  onChange={(e) => {
                                    const next = [...route.conditions];
                                    next[pIdx] = { ...next[pIdx], operator: e.target.value as any };
                                    updateRoutingRule(route.id, { conditions: next });
                                  }}
                                  className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-slate-300"
                                >
                                  <option value="equals">is</option>
                                  <option value="not_equals">is not</option>
                                  <option value="contains">contains</option>
                                  <option value="greater_than">&gt;</option>
                                  <option value="less_than">&lt;</option>
                                </select>
                                <input
                                  type="text"
                                  value={pred.value}
                                  onChange={(e) => {
                                    const next = [...route.conditions];
                                    next[pIdx] = { ...next[pIdx], value: e.target.value };
                                    updateRoutingRule(route.id, { conditions: next });
                                  }}
                                  placeholder="Value..."
                                  className="flex-1 min-w-[100px] px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-slate-100"
                                />
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* 2. INSTANT ZAR QUOTE & CHECKOUT (Simple Toggle) */}
              <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                      <Calculator className="w-4 h-4 text-emerald-400" />
                      2. Instant ZAR Quote &amp; Payment
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Auto-sum selected catalog or choice prices with optional 15% VAT &amp; Peach Checkout.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateCalculator({ enabled: !calcConfig.enabled })}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all shrink-0 ${
                      calcConfig.enabled
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-slate-800 border-slate-700 text-slate-400'
                    }`}
                  >
                    {calcConfig.enabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                {calcConfig.enabled && (
                  <div className="space-y-3 pt-2 border-t border-slate-800">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between cursor-pointer text-xs text-slate-200">
                        <span>Add 15% SA VAT</span>
                        <input
                          type="checkbox"
                          checked={calcConfig.includeVat15}
                          onChange={(e) => updateCalculator({ includeVat15: e.target.checked })}
                          className="rounded bg-slate-800 border-slate-600 text-emerald-500"
                        />
                      </label>

                      {defaultEnding && (
                        <label className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between cursor-pointer text-xs text-amber-300">
                          <span className="flex items-center gap-1.5">
                            <CreditCard className="w-3.5 h-3.5" />
                            Peach Checkout on submit
                          </span>
                          <input
                            type="checkbox"
                            checked={defaultEnding.triggerPeachCheckout}
                            onChange={(e) =>
                              updateEnding(defaultEnding.id, {
                                triggerPeachCheckout: e.target.checked,
                              })
                            }
                            className="rounded bg-slate-800 border-slate-600 text-amber-500"
                          />
                        </label>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowCustomFormula((v) => !v)}
                      className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 hover:text-slate-200"
                    >
                      {showCustomFormula ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                      <span>Custom formula &amp; variables</span>
                    </button>

                    {showCustomFormula && (
                      <div className="space-y-2.5">
                        <textarea
                          rows={2}
                          value={calcConfig.formula}
                          onChange={(e) => updateCalculator({ formula: e.target.value })}
                          placeholder="Leave blank to auto-sum, or write e.g. {{service_package}} * 1.1"
                          className="w-full p-2.5 bg-slate-950 border border-slate-800 rounded-lg text-xs font-mono text-emerald-300"
                        />
                        <div className="flex flex-wrap gap-1.5">
                          {formData.fields.map((f) => (
                            <button
                              type="button"
                              key={f.id}
                              onClick={() =>
                                updateCalculator({
                                  formula: `${calcConfig.formula}${
                                    calcConfig.formula ? ' + ' : ''
                                  }{{${f.id}}}`,
                                })
                              }
                              className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-mono text-indigo-300"
                            >
                              {`{{${f.id}}}`}
                            </button>
                          ))}
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={newVarKey}
                            onChange={(e) => setNewVarKey(e.target.value)}
                            placeholder="Variable (e.g. rate)"
                            className="flex-1 px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-slate-100 font-mono"
                          />
                          <input
                            type="text"
                            value={newVarVal}
                            onChange={(e) => setNewVarVal(e.target.value)}
                            placeholder="329"
                            className="w-24 px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-emerald-300 font-mono"
                          />
                          <button
                            type="button"
                            onClick={addCalculatorVariable}
                            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 font-semibold"
                          >
                            Add
                          </button>
                        </div>
                        {Object.keys(calcConfig.variables || {}).length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {Object.entries(calcConfig.variables).map(([k, v]) => (
                              <span
                                key={k}
                                className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-[11px] font-mono text-emerald-300 flex items-center gap-1.5"
                              >
                                {k} = {v}
                                <button
                                  type="button"
                                  onClick={() => removeCalculatorVariable(k)}
                                  className="text-slate-500 hover:text-rose-400"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 3. SHOW / HIDE RULES (Compact) */}
              <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                      <GitBranch className="w-4 h-4 text-indigo-400" />
                      3. Show / Hide Rules
                      {logicRules.length > 0 && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300">
                          {logicRules.length}
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Optional: show or hide questions based on previous answers.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addLogicRule}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-indigo-300 text-xs font-semibold flex items-center gap-1 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Rule
                  </button>
                </div>

                {logicRules.length > 0 && (
                  <div className="space-y-2.5 pt-2 border-t border-slate-800">
                    {logicRules.map((rule) => {
                      const cond = rule.conditions[0];
                      const action: FormLogicAction | undefined = rule.actions[0];
                      const srcField = cond
                        ? formData.fields.find((f) => f.id === cond.fieldId)
                        : undefined;
                      if (!cond || !action) return null;

                      return (
                        <div
                          key={rule.id}
                          className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex flex-wrap items-center gap-2 text-xs"
                        >
                          <span className="font-semibold text-amber-400">If</span>
                          <select
                            value={cond.fieldId}
                            onChange={(e) =>
                              updateLogicRule(rule.id, {
                                conditions: [{ ...cond, fieldId: e.target.value }],
                              })
                            }
                            className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-slate-100 max-w-[150px]"
                          >
                            {formData.fields.map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.label}
                              </option>
                            ))}
                          </select>
                          <select
                            value={cond.operator}
                            onChange={(e) =>
                              updateLogicRule(rule.id, {
                                conditions: [{ ...cond, operator: e.target.value as any }],
                              })
                            }
                            className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-slate-300"
                          >
                            <option value="equals">is</option>
                            <option value="not_equals">is not</option>
                            <option value="contains">contains</option>
                            <option value="is_not_empty">is answered</option>
                          </select>
                          {cond.operator !== 'is_empty' &&
                            cond.operator !== 'is_not_empty' &&
                            (srcField?.options && srcField.options.length > 0 ? (
                              <select
                                value={cond.value}
                                onChange={(e) =>
                                  updateLogicRule(rule.id, {
                                    conditions: [{ ...cond, value: e.target.value }],
                                  })
                                }
                                className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-slate-100 max-w-[140px]"
                              >
                                <option value="">Select...</option>
                                {srcField.options.map((o) => (
                                  <option key={o.value} value={o.value}>
                                    {o.label}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                type="text"
                                value={cond.value}
                                onChange={(e) =>
                                  updateLogicRule(rule.id, {
                                    conditions: [{ ...cond, value: e.target.value }],
                                  })
                                }
                                placeholder="Value..."
                                className="w-24 px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-slate-100"
                              />
                            ))}

                          <span className="font-semibold text-indigo-400">→</span>
                          <select
                            value={action.type}
                            onChange={(e) => {
                              const nextType = e.target.value as FormLogicActionType;
                              const defaultTarget =
                                nextType === 'ROUTE_ENDING'
                                  ? endings[0]?.id || ''
                                  : nextType === 'SET_TAG'
                                  ? 'vip_lead'
                                  : formData.fields[0]?.id || '';
                              updateLogicRule(rule.id, {
                                actions: [{ type: nextType, targetId: defaultTarget }],
                              });
                            }}
                            className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs font-semibold text-indigo-300"
                          >
                            <option value="SHOW_FIELD">Show</option>
                            <option value="HIDE_FIELD">Hide</option>
                            <option value="JUMP_TO_STEP">Jump to</option>
                            <option value="SET_TAG">Tag</option>
                            <option value="ROUTE_ENDING">Ending</option>
                          </select>

                          {action.type === 'SET_TAG' ? (
                            <input
                              type="text"
                              value={action.targetId}
                              onChange={(e) =>
                                updateLogicRule(rule.id, {
                                  actions: [{ ...action, targetId: e.target.value }],
                                })
                              }
                              placeholder="tag"
                              className="w-24 px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-amber-300"
                            />
                          ) : action.type === 'ROUTE_ENDING' ? (
                            <select
                              value={action.targetId}
                              onChange={(e) =>
                                updateLogicRule(rule.id, {
                                  actions: [{ ...action, targetId: e.target.value }],
                                })
                              }
                              className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-emerald-300 max-w-[150px]"
                            >
                              {endings.map((ending) => (
                                <option key={ending.id} value={ending.id}>
                                  {ending.title}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <select
                              value={action.targetId}
                              onChange={(e) =>
                                updateLogicRule(rule.id, {
                                  actions: [{ ...action, targetId: e.target.value }],
                                })
                              }
                              className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-slate-100 max-w-[150px]"
                            >
                              {formData.fields.map((f) => (
                                <option key={f.id} value={f.id}>
                                  {f.label}
                                </option>
                              ))}
                            </select>
                          )}

                          <button
                            type="button"
                            onClick={() => removeLogicRule(rule.id)}
                            className="ml-auto p-1 text-slate-500 hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* --------------------------------------------------------------- */
            /* STEP 3: SHARE (Publish Status, Direct Link, Embed, Dev API)     */
            /* --------------------------------------------------------------- */
            <div className="max-w-3xl mx-auto p-6 space-y-5">
              {/* Publish Status Selector */}
              <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-3">
                <h3 className="text-sm font-bold text-slate-100">Form Visibility</h3>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    {
                      status: 'published' as WebFormStatus,
                      label: 'Published',
                      desc: 'Live and accepting responses',
                    },
                    {
                      status: 'draft' as WebFormStatus,
                      label: 'Draft',
                      desc: 'Hidden while you edit',
                    },
                    {
                      status: 'archived' as WebFormStatus,
                      label: 'Archived',
                      desc: 'Closed to new entries',
                    },
                  ].map((item) => {
                    const active =
                      String(formData.status).toLowerCase() === String(item.status).toLowerCase();
                    return (
                      <button
                        key={item.status}
                        onClick={() => setFormData({ ...formData, status: item.status })}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          active
                            ? 'bg-indigo-600/15 border-indigo-500 text-white'
                            : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold">{item.label}</span>
                          {active && <CheckCircle2 className="w-4 h-4 text-indigo-400" />}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">{item.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Direct Link */}
              <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-2.5">
                <label className="text-xs font-bold text-slate-100 block">
                  Share Direct Link
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={publicUrl}
                    className="flex-1 px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs font-mono text-indigo-300"
                  />
                  <button
                    onClick={() => copyToClipboard(publicUrl, 'url')}
                    className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5"
                  >
                    {copiedType === 'url' ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedType === 'url' ? 'Copied' : 'Copy Link'}
                  </button>
                  <a
                    href={publicUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
                  >
                    Open
                  </a>
                </div>
              </div>

              {/* Website Embed */}
              <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-2.5">
                <label className="text-xs font-bold text-slate-100 block">
                  Embed on Your Website
                </label>
                <div className="flex items-start gap-2">
                  <textarea
                    readOnly
                    rows={3}
                    value={iframeSnippet}
                    className="flex-1 p-3 bg-slate-950 border border-slate-800 rounded-lg text-xs font-mono text-slate-300"
                  />
                  <button
                    onClick={() => copyToClipboard(iframeSnippet, 'iframe')}
                    className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold flex items-center gap-1.5"
                  >
                    {copiedType === 'iframe' ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedType === 'iframe' ? 'Copied' : 'Copy Code'}
                  </button>
                </div>
              </div>

              {/* Collapsible Developer API */}
              <div className="p-4 rounded-2xl bg-slate-900/50 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowDeveloperApi((v) => !v)}
                  className="w-full flex items-center justify-between text-xs font-semibold text-slate-400 hover:text-slate-200"
                >
                  <span className="flex items-center gap-2">
                    <Code className="w-3.5 h-3.5 text-indigo-400" />
                    For Developers: Headless REST API Endpoint
                  </span>
                  {showDeveloperApi ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
                {showDeveloperApi && (
                  <div className="mt-3 p-3 rounded-lg bg-slate-950 border border-slate-800 font-mono text-[11px] text-slate-300 space-y-1">
                    <p className="text-emerald-400">
                      POST {window.location.origin}/api/v1/forms/public/{formData.slug}/submit
                    </p>
                    <p className="text-slate-500">Content-Type: application/json</p>
                    <p className="text-slate-400">
                      &#123; &quot;client_name&quot;: &quot;Elena&quot;, &quot;email&quot;: &quot;elena@corp.co.za&quot; &#125;
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ================================================================= */}
        {/* FOOTER NAVIGATION (Guided Next / Back)                            */}
        {/* ================================================================= */}
        {!showTemplatePicker && !previewOpen && (
          <div className="px-5 py-3 border-t border-slate-800 bg-slate-900/90 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                if (activeStep === 'automate') setActiveStep('build');
                else if (activeStep === 'share') setActiveStep('automate');
                else if (!initialForm) setShowTemplatePicker(true);
              }}
              disabled={activeStep === 'build' && Boolean(initialForm)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1 disabled:opacity-30"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              {activeStep === 'build' ? 'Templates' : 'Back'}
            </button>

            <div className="flex items-center gap-2">
              {activeStep !== 'share' ? (
                <button
                  type="button"
                  onClick={() => setActiveStep(activeStep === 'build' ? 'automate' : 'share')}
                  className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1"
                >
                  Next: {activeStep === 'build' ? 'Automate' : 'Share'}
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  {saving ? 'Saving...' : 'Save & Finish'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
