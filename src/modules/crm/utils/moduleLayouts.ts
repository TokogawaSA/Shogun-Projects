/**
 * Default VTiger-Style Block & Field Layout Configurations
 * Defines 2-column collapsible blocks per CRM entity module,
 * supporting both B2B (Business/Organization) and B2C (Individual/Consumer) workflows.
 */

import { EntityModuleName, BlockLayout, CustomerSegment, FieldDefinition } from '../../../types/crmEntities';
import {
  FieldPermissionLevel,
  ModuleSchema,
  StandardFieldOverride,
  SupportedModule,
} from '../../../types/settings';
import { filterBlocksBySegment } from './customerSegment';

const SEGMENT_FIELD = (sortOrder: number) => ({
  name: 'customFields.customerSegment',
  label: 'Customer Segment',
  type: 'picklist' as const,
  column: 1 as const,
  sortOrder,
  isRequired: true,
  defaultValue: 'B2B',
  picklistValues: [
    { label: 'B2B (Business / Organization)', value: 'B2B' },
    { label: 'B2C (Individual / Consumer)', value: 'B2C' },
  ],
});

const LEAD_SOURCE_OPTIONS = [
  'cold_call',
  'existing_customer',
  'self_generated',
  'employee',
  'partner',
  'public_relations',
  'web_site',
  'social_media',
  'whatsapp',
  'marketplace',
  'referral',
  'walk_in',
  'other',
];

const B2C_CONSUMER_PROFILE_BLOCK = (id: string, sortOrder: number): BlockLayout => ({
  id,
  label: 'B2C Consumer Profile & POPIA Preferences',
  sortOrder,
  isCollapsible: true,
  isCollapsedByDefault: false,
  visibilitySegment: 'B2C',
  fields: [
    {
      name: 'customFields.preferredChannel',
      label: 'Preferred Contact Channel',
      type: 'picklist',
      column: 1,
      sortOrder: 1,
      defaultValue: 'whatsapp',
      picklistValues: [
        { label: 'WhatsApp', value: 'whatsapp' },
        { label: 'Email', value: 'email' },
        { label: 'SMS', value: 'sms' },
        { label: 'Phone Call', value: 'phone' },
      ],
    },
    {
      name: 'customFields.loyaltyTier',
      label: 'Loyalty / Membership Tier',
      type: 'picklist',
      column: 1,
      sortOrder: 2,
      defaultValue: 'standard',
      picklistValues: [
        { label: 'Standard', value: 'standard' },
        { label: 'Silver', value: 'silver' },
        { label: 'Gold', value: 'gold' },
        { label: 'VIP', value: 'vip' },
      ],
    },
    {
      name: 'customFields.nationalIdNumber',
      label: 'ID / Passport Number',
      type: 'text',
      column: 2,
      sortOrder: 3,
      placeholder: 'SA ID (13 digits) or Passport #',
    },
    {
      name: 'customFields.dateOfBirth',
      label: 'Date of Birth',
      type: 'date',
      column: 2,
      sortOrder: 4,
    },
    {
      name: 'customFields.marketingOptIn',
      label: 'POPIA Marketing Consent',
      type: 'boolean',
      column: 1,
      sortOrder: 5,
      defaultValue: false,
    },
  ],
});

export const DEFAULT_MODULE_LAYOUTS: Record<EntityModuleName, BlockLayout[]> = {
  leads: [
    {
      id: 'lead_info',
      label: 'Lead Information',
      sortOrder: 1,
      isCollapsible: true,
      isCollapsedByDefault: false,
      fields: [
        { name: 'leadNumber', label: 'Lead Number', type: 'text', column: 1, sortOrder: 1, isReadOnly: true },
        SEGMENT_FIELD(2),
        { name: 'salutation', label: 'Salutation', type: 'picklist', column: 1, sortOrder: 3, picklistValues: ['Mr.', 'Ms.', 'Mrs.', 'Dr.', 'Prof.'] },
        { name: 'firstName', label: 'First Name', type: 'text', column: 1, sortOrder: 4, isRequired: true },
        { name: 'lastName', label: 'Last Name', type: 'text', column: 1, sortOrder: 5, isRequired: true },
        { name: 'company', label: 'Company', type: 'text', column: 1, sortOrder: 6, isRequired: true, visibilitySegment: 'B2B' },
        { name: 'title', label: 'Title / Designation', type: 'text', column: 1, sortOrder: 7, visibilitySegment: 'B2B' },
        {
          name: 'leadStatus',
          label: 'Lead Status',
          type: 'picklist',
          column: 2,
          sortOrder: 8,
          isRequired: true,
          picklistValues: [
            { label: 'Unqualified', value: 'unqualified' },
            { label: 'Contacted', value: 'contacted' },
            { label: 'Pre Qualified', value: 'pre_qualified' },
            { label: 'Attempted Contact', value: 'attempted_contact' },
            { label: 'Converted', value: 'converted', color: '#10b981' },
            { label: 'Lost', value: 'lost', color: '#f43f5e' },
          ],
        },
        {
          name: 'rating',
          label: 'Rating',
          type: 'picklist',
          column: 2,
          sortOrder: 9,
          picklistValues: [
            { label: 'Hot', value: 'hot', color: '#f43f5e' },
            { label: 'Warm', value: 'warm', color: '#f59e0b' },
            { label: 'Cold', value: 'cold', color: '#0284c7' },
          ],
        },
        {
          name: 'leadSource',
          label: 'Lead Source',
          type: 'picklist',
          column: 2,
          sortOrder: 10,
          picklistValues: LEAD_SOURCE_OPTIONS,
        },
        { name: 'industry', label: 'Industry', type: 'text', column: 2, sortOrder: 11, visibilitySegment: 'B2B' },
        { name: 'annualRevenue', label: 'Annual Revenue', type: 'currency', column: 2, sortOrder: 12, visibilitySegment: 'B2B' },
        { name: 'customFields.estimatedBudget', label: 'Estimated Purchase Budget', type: 'currency', column: 2, sortOrder: 12, visibilitySegment: 'B2C' },
        { name: 'assignedUserName', label: 'Assigned User', type: 'user', column: 2, sortOrder: 13 },
      ],
    },
    B2C_CONSUMER_PROFILE_BLOCK('lead_b2c_profile', 2),
    {
      id: 'lead_contact_address',
      label: 'Contact & Address Information',
      sortOrder: 3,
      isCollapsible: true,
      isCollapsedByDefault: false,
      fields: [
        { name: 'email', label: 'Primary Email', type: 'email', column: 1, sortOrder: 1, isRequired: true },
        { name: 'secondaryEmail', label: 'Secondary Email', type: 'email', column: 1, sortOrder: 2 },
        { name: 'phone', label: 'Primary Phone', type: 'phone', column: 1, sortOrder: 3 },
        { name: 'mobile', label: 'Mobile Phone', type: 'phone', column: 1, sortOrder: 4 },
        { name: 'website', label: 'Website', type: 'url', column: 1, sortOrder: 5, visibilitySegment: 'B2B' },
        { name: 'street', label: 'Street Address', type: 'text', column: 2, sortOrder: 6 },
        { name: 'city', label: 'City', type: 'text', column: 2, sortOrder: 7 },
        { name: 'state', label: 'State / Province', type: 'text', column: 2, sortOrder: 8 },
        { name: 'postalCode', label: 'Postal Code', type: 'text', column: 2, sortOrder: 9 },
        { name: 'country', label: 'Country', type: 'text', column: 2, sortOrder: 10 },
      ],
    },
    {
      id: 'lead_description',
      label: 'Description Details',
      sortOrder: 4,
      isCollapsible: true,
      isCollapsedByDefault: false,
      fields: [
        { name: 'description', label: 'Description / Notes', type: 'textarea', column: 1, sortOrder: 1 },
      ],
    },
  ],

  accounts: [
    {
      id: 'account_info',
      label: 'Account Information',
      sortOrder: 1,
      isCollapsible: true,
      isCollapsedByDefault: false,
      fields: [
        { name: 'accountNumber', label: 'Account Number', type: 'text', column: 1, sortOrder: 1, isReadOnly: true },
        SEGMENT_FIELD(2),
        { name: 'accountName', label: 'Account / Customer Name', type: 'text', column: 1, sortOrder: 3, isRequired: true },
        { name: 'domain', label: 'Domain', type: 'text', column: 1, sortOrder: 4, visibilitySegment: 'B2B' },
        { name: 'website', label: 'Website', type: 'url', column: 1, sortOrder: 5, visibilitySegment: 'B2B' },
        { name: 'industry', label: 'Industry', type: 'text', column: 1, sortOrder: 6, isRequired: true, visibilitySegment: 'B2B' },
        {
          name: 'accountType',
          label: 'Account Type',
          type: 'picklist',
          column: 2,
          sortOrder: 7,
          picklistValues: [
            'customer',
            'prospect',
            'partner',
            'vendor',
            'reseller',
            'individual',
            'consumer',
            'household',
          ],
        },
        {
          name: 'rating',
          label: 'Rating',
          type: 'picklist',
          column: 2,
          sortOrder: 8,
          picklistValues: ['hot', 'warm', 'cold'],
        },
        { name: 'annualRevenue', label: 'Annual Revenue', type: 'currency', column: 2, sortOrder: 9, visibilitySegment: 'B2B' },
        { name: 'primaryPhone', label: 'Primary Phone', type: 'phone', column: 2, sortOrder: 10 },
        { name: 'email', label: 'Primary Email', type: 'email', column: 2, sortOrder: 11 },
        { name: 'assignedUserName', label: 'Assigned User', type: 'user', column: 2, sortOrder: 12 },
      ],
    },
    {
      id: 'account_sa_firmographics',
      label: 'South African B2B & Procurement Compliance',
      sortOrder: 2,
      isCollapsible: true,
      isCollapsedByDefault: false,
      visibilitySegment: 'B2B',
      fields: [
        {
          name: 'cipcRegistrationNumber',
          label: 'CIPC Registration # (YYYY/NNNNNN/NN)',
          type: 'text',
          column: 1,
          sortOrder: 1,
          placeholder: '2021/123456/07',
        },
        {
          name: 'vatRegistrationNumber',
          label: 'SARS VAT # (10 digits starting with 4)',
          type: 'text',
          column: 1,
          sortOrder: 2,
          placeholder: '4123456789',
        },
        {
          name: 'csdSupplierNumber',
          label: 'National Treasury CSD # (MAAAxxxxxxx)',
          type: 'text',
          column: 1,
          sortOrder: 3,
          placeholder: 'MAAA0123456',
        },
        {
          name: 'bbbeeLevel',
          label: 'B-BBEE Contributor Level (1–8, 0 = Non-Compliant)',
          type: 'number',
          column: 2,
          sortOrder: 4,
          min: 0,
          max: 8,
          step: 1,
        },
        {
          name: 'bbbeeExpiryDate',
          label: 'B-BBEE Certificate Expiry Date',
          type: 'date',
          column: 2,
          sortOrder: 5,
        },
      ],
    },
    B2C_CONSUMER_PROFILE_BLOCK('account_b2c_profile', 2),
    {
      id: 'account_address',
      label: 'Address Details',
      sortOrder: 3,
      isCollapsible: true,
      isCollapsedByDefault: false,
      fields: [
        { name: 'billingStreet', label: 'Billing Street', type: 'text', column: 1, sortOrder: 1 },
        { name: 'billingCity', label: 'Billing City', type: 'text', column: 1, sortOrder: 2 },
        { name: 'billingState', label: 'Billing State', type: 'text', column: 1, sortOrder: 3 },
        { name: 'billingPostalCode', label: 'Billing Postal Code', type: 'text', column: 1, sortOrder: 4 },
        { name: 'billingCountry', label: 'Billing Country', type: 'text', column: 1, sortOrder: 5 },
        { name: 'shippingStreet', label: 'Shipping Street', type: 'text', column: 2, sortOrder: 6 },
        { name: 'shippingCity', label: 'Shipping City', type: 'text', column: 2, sortOrder: 7 },
        { name: 'shippingState', label: 'Shipping State', type: 'text', column: 2, sortOrder: 8 },
        { name: 'shippingPostalCode', label: 'Shipping Postal Code', type: 'text', column: 2, sortOrder: 9 },
        { name: 'shippingCountry', label: 'Shipping Country', type: 'text', column: 2, sortOrder: 10 },
      ],
    },
    {
      id: 'account_summary_desc',
      label: 'Summary & Description',
      sortOrder: 4,
      isCollapsible: true,
      isCollapsedByDefault: false,
      fields: [
        { name: 'linkedProjectCount', label: 'Linked Projects', type: 'number', column: 1, sortOrder: 1, isReadOnly: true },
        { name: 'activeDealCount', label: 'Active Opportunities', type: 'number', column: 1, sortOrder: 2, isReadOnly: true },
        { name: 'description', label: 'Description', type: 'textarea', column: 2, sortOrder: 3 },
      ],
    },
  ],

  contacts: [
    {
      id: 'contact_info',
      label: 'Contact Information',
      sortOrder: 1,
      isCollapsible: true,
      isCollapsedByDefault: false,
      fields: [
        { name: 'contactNumber', label: 'Contact Number', type: 'text', column: 1, sortOrder: 1, isReadOnly: true },
        SEGMENT_FIELD(2),
        { name: 'salutation', label: 'Salutation', type: 'picklist', column: 1, sortOrder: 3, picklistValues: ['Mr.', 'Ms.', 'Mrs.', 'Dr.', 'Prof.'] },
        { name: 'firstName', label: 'First Name', type: 'text', column: 1, sortOrder: 4, isRequired: true },
        { name: 'lastName', label: 'Last Name', type: 'text', column: 1, sortOrder: 5, isRequired: true },
        {
          name: 'accountName',
          label: 'Account Name',
          type: 'reference',
          referenceModule: 'accounts',
          column: 1,
          sortOrder: 6,
          tooltip: 'Required for B2B contacts; optional for B2C consumers (auto-links an Individual Account if omitted).',
        },
        { name: 'jobTitle', label: 'Job Title', type: 'text', column: 2, sortOrder: 7, visibilitySegment: 'B2B' },
        { name: 'department', label: 'Department', type: 'text', column: 2, sortOrder: 8, visibilitySegment: 'B2B' },
        { name: 'isPrimaryContact', label: 'Primary Contact', type: 'boolean', column: 2, sortOrder: 9, visibilitySegment: 'B2B' },
        { name: 'assignedUserName', label: 'Assigned User', type: 'user', column: 2, sortOrder: 10 },
      ],
    },
    B2C_CONSUMER_PROFILE_BLOCK('contact_b2c_profile', 2),
    {
      id: 'contact_communication',
      label: 'Communication & Mailing Details',
      sortOrder: 3,
      isCollapsible: true,
      isCollapsedByDefault: false,
      fields: [
        { name: 'email', label: 'Primary Email', type: 'email', column: 1, sortOrder: 1, isRequired: true },
        { name: 'secondaryEmail', label: 'Secondary Email', type: 'email', column: 1, sortOrder: 2 },
        { name: 'phone', label: 'Primary Phone', type: 'phone', column: 1, sortOrder: 3 },
        { name: 'mobile', label: 'Mobile Phone', type: 'phone', column: 1, sortOrder: 4 },
        { name: 'mailingStreet', label: 'Mailing Street', type: 'text', column: 2, sortOrder: 5 },
        { name: 'mailingCity', label: 'Mailing City', type: 'text', column: 2, sortOrder: 6 },
        { name: 'mailingState', label: 'Mailing State', type: 'text', column: 2, sortOrder: 7 },
        { name: 'mailingPostalCode', label: 'Mailing Postal Code', type: 'text', column: 2, sortOrder: 8 },
        { name: 'mailingCountry', label: 'Mailing Country', type: 'text', column: 2, sortOrder: 9 },
      ],
    },
    {
      id: 'contact_description',
      label: 'Description Details',
      sortOrder: 4,
      isCollapsible: true,
      isCollapsedByDefault: false,
      fields: [
        { name: 'description', label: 'Description / Notes', type: 'textarea', column: 1, sortOrder: 1 },
      ],
    },
  ],

  deals: [
    {
      id: 'deal_info',
      label: 'Opportunity & Sales Information',
      sortOrder: 1,
      isCollapsible: true,
      isCollapsedByDefault: false,
      fields: [
        { name: 'dealNumber', label: 'Deal Number', type: 'text', column: 1, sortOrder: 1, isReadOnly: true },
        SEGMENT_FIELD(2),
        { name: 'dealName', label: 'Deal Name', type: 'text', column: 1, sortOrder: 3, isRequired: true },
        {
          name: 'accountName',
          label: 'Account Name',
          type: 'reference',
          referenceModule: 'accounts',
          column: 1,
          sortOrder: 4,
          tooltip: 'Required for B2B deals; optional for B2C deals when a Consumer Contact is selected.',
        },
        { name: 'contactName', label: 'Primary Contact / Consumer', type: 'reference', referenceModule: 'contacts', column: 1, sortOrder: 5 },
        { name: 'amount', label: 'Opportunity Amount', type: 'currency', column: 1, sortOrder: 6, isRequired: true },
        {
          name: 'stage',
          label: 'Sales Stage',
          type: 'picklist',
          column: 2,
          sortOrder: 7,
          isRequired: true,
          picklistValues: [
            { label: 'Prospecting', value: 'prospecting' },
            { label: 'Qualification', value: 'qualification' },
            { label: 'Needs Analysis', value: 'needs_analysis' },
            { label: 'Value Proposition', value: 'value_proposition' },
            { label: 'Proposal / Price Quote', value: 'proposal_price_quote' },
            { label: 'Negotiation / Review', value: 'negotiation_review' },
            { label: 'Closed Won', value: 'closed_won', color: '#10b981' },
            { label: 'Closed Lost', value: 'closed_lost', color: '#f43f5e' },
          ],
        },
        { name: 'probability', label: 'Win Probability (%)', type: 'percentage', column: 2, sortOrder: 8 },
        {
          name: 'dealType',
          label: 'Deal Type',
          type: 'picklist',
          column: 2,
          sortOrder: 9,
          picklistValues: [
            { label: 'New Business', value: 'new_business' },
            { label: 'Existing Business', value: 'existing_business' },
            { label: 'B2B Enterprise', value: 'b2b_enterprise' },
            { label: 'B2B SMB', value: 'b2b_smb' },
            { label: 'B2C Direct Sale', value: 'b2c_direct' },
            { label: 'B2C Subscription', value: 'b2c_subscription' },
          ],
        },
        { name: 'closingDate', label: 'Expected Closing Date', type: 'date', column: 2, sortOrder: 10, isRequired: true },
        { name: 'leadSource', label: 'Lead Source', type: 'picklist', column: 2, sortOrder: 11, picklistValues: LEAD_SOURCE_OPTIONS },
        { name: 'assignedUserName', label: 'Assigned Representative', type: 'user', column: 2, sortOrder: 12 },
      ],
    },
    {
      id: 'deal_handover',
      label: 'Delivery & Loss Analysis',
      sortOrder: 2,
      isCollapsible: true,
      isCollapsedByDefault: false,
      fields: [
        { name: 'linkedProjectId', label: 'Provisioned Project ID', type: 'text', column: 1, sortOrder: 1, isReadOnly: true },
        { name: 'lostReason', label: 'Closed-Lost Reason', type: 'text', column: 2, sortOrder: 2 },
      ],
    },
    {
      id: 'deal_description',
      label: 'Opportunity Description',
      sortOrder: 3,
      isCollapsible: true,
      isCollapsedByDefault: false,
      fields: [
        { name: 'description', label: 'Deal Scope & Notes', type: 'textarea', column: 1, sortOrder: 1 },
      ],
    },
  ],
};

/**
 * Returns the module's block layout filtered for the active CustomerSegment (B2B vs B2C).
 */
export function getModuleLayoutForSegment(
  moduleName: EntityModuleName,
  segment: CustomerSegment
): BlockLayout[] {
  const baseBlocks = DEFAULT_MODULE_LAYOUTS[moduleName] || DEFAULT_MODULE_LAYOUTS.leads;
  return filterBlocksBySegment(baseBlocks, segment);
}

/**
 * Merges live Settings customizations (standard field overrides, custom blocks,
 * custom fields, dynamic picklists, and field-level RBAC security) into a CRM
 * module's 2-column block layout.
 */
export function buildCustomizedModuleLayout(
  moduleName: EntityModuleName,
  segment: CustomerSegment,
  options?: {
    schema?: ModuleSchema | null;
    standardFieldOverrides?: Record<string, StandardFieldOverride>;
    getPicklistValues?: (mod: SupportedModule, fieldKey: string) => string[];
    getFieldPermission?: (mod: SupportedModule, fieldKey: string) => FieldPermissionLevel;
  }
): BlockLayout[] {
  const segmentedBlocks = getModuleLayoutForSegment(moduleName, segment);
  const schema = options?.schema;
  const stdOverrides =
    options?.standardFieldOverrides || schema?.standardFieldOverrides || {};
  const getPicklist = options?.getPicklistValues;
  const getPerm = options?.getFieldPermission;

  // Map layout display field names to canonical registry field keys when they differ
  const resolveStdOverride = (fieldName: string): StandardFieldOverride | undefined => {
    if (stdOverrides[fieldName]) return stdOverrides[fieldName];
    if (fieldName === 'assignedUserName') return stdOverrides.assignedUserId;
    if (fieldName === 'accountName') return stdOverrides.accountId;
    if (fieldName === 'contactName') return stdOverrides.contactId;
    return undefined;
  };

  const mapCustomType = (t: string): FieldDefinition['type'] => {
    switch (t) {
      case 'textarea':
      case 'number':
      case 'currency':
      case 'date':
      case 'picklist':
      case 'boolean':
      case 'email':
      case 'phone':
      case 'url':
      case 'user':
        return t;
      default:
        return 'text';
    }
  };

  // 1. Apply standard field overrides, dynamic picklists & field-level RBAC to built-in blocks
  const mergedBaseBlocks: BlockLayout[] = segmentedBlocks
    .map((blk) => {
      const updatedFields = blk.fields
        .filter((f) => {
          const ov = resolveStdOverride(f.name);
          if (ov?.isHidden) return false;
          return getPerm ? getPerm(moduleName, f.name) !== 'hidden' : true;
        })
        .map((f) => {
          const ov = resolveStdOverride(f.name);
          const perm = getPerm ? getPerm(moduleName, f.name) : 'read_write';
          let picklistValues = f.picklistValues;
          if (f.type === 'picklist' && getPicklist && !f.name.startsWith('customFields.')) {
            const dynOpts = getPicklist(moduleName, f.name);
            if (dynOpts && dynOpts.length > 0) {
              picklistValues = dynOpts;
            }
          }
          return {
            ...f,
            label: ov?.label && ov.label.trim() !== '' ? ov.label : f.label,
            isRequired: ov?.isRequired !== undefined ? ov.isRequired : f.isRequired,
            isReadOnly:
              (ov?.isReadOnly !== undefined ? ov.isReadOnly : Boolean(f.isReadOnly)) ||
              perm === 'read_only',
            placeholder: ov?.placeholder !== undefined && ov.placeholder !== '' ? ov.placeholder : f.placeholder,
            tooltip: ov?.tooltip !== undefined && ov.tooltip !== '' ? ov.tooltip : f.tooltip,
            defaultValue: ov?.defaultValue !== undefined ? ov.defaultValue : f.defaultValue,
            sortOrder: ov?.sortOrder !== undefined ? ov.sortOrder : f.sortOrder,
            picklistValues,
          };
        })
        .sort((a, b) => a.sortOrder - b.sortOrder);
      return { ...blk, fields: updatedFields };
    })
    .filter((b) => b.fields.length > 0);

  // 2. Append tenant-configured custom LayoutBlocks & CustomFields
  if (!schema || (!schema.blocks?.length && !schema.fields?.length)) {
    return mergedBaseBlocks;
  }

  const customBlocks: BlockLayout[] = [];
  const rawBlocks = schema.blocks && schema.blocks.length > 0
    ? [...schema.blocks].sort((a, b) => a.sortOrder - b.sortOrder)
    : [{ blockId: 'default_custom', label: 'Custom Fields', sortOrder: 99, isCollapsible: true }];

  rawBlocks.forEach((cBlk, bIdx) => {
    const rawFields = (schema.fields || []).filter(
      (cf) => cf.blockId === cBlk.blockId || (!cf.blockId && bIdx === 0)
    );
    const mappedFields: FieldDefinition[] = rawFields
      .filter((cf) => {
        if (!getPerm) return true;
        return (
          getPerm(moduleName, `customFields.${cf.fieldId}`) !== 'hidden' &&
          getPerm(moduleName, cf.fieldId) !== 'hidden'
        );
      })
      .map((cf, idx) => {
        const perm = getPerm ? getPerm(moduleName, `customFields.${cf.fieldId}`) : 'read_write';
        return {
          name: `customFields.${cf.fieldId}`,
          label: cf.label,
          type: mapCustomType(cf.type),
          column: (idx % 2 === 0 ? 1 : 2) as 1 | 2,
          sortOrder: cf.sortOrder ?? idx + 1,
          isRequired: cf.isRequired,
          isReadOnly: perm === 'read_only',
          defaultValue: cf.defaultValue,
          picklistValues: cf.picklistValues,
        };
      });

    if (mappedFields.length > 0) {
      customBlocks.push({
        id: cBlk.blockId,
        label: cBlk.label,
        sortOrder: 50 + bIdx,
        isCollapsible: cBlk.isCollapsible ?? true,
        isCollapsedByDefault: false,
        fields: mappedFields,
      });
    }
  });

  return [...mergedBaseBlocks, ...customBlocks];
}
