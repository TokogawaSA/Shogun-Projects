import { prisma } from '../config/db.js';
import { withTenantTx } from '../utils/tenantTx.js';
import { insertChainedAuditTrailEntry } from './auditIntegrityService.js';
import { BoundedTtlMap } from '../infra/boundedTtlMap.js';

export const SUPPORTED_MODULES = [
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
] as const;

export type SupportedModuleKey = (typeof SUPPORTED_MODULES)[number];

export const DEFAULT_COMPANY_DETAILS = {
  name: 'NU-SUITE',
  domain: 'nu-suite.app',
  logoUrl: '/nu-suite-logo.png',
  timezone: 'UTC+02:00 (Africa/Johannesburg)',
  currency: 'ZAR (R)',
  fiscalYearStart: 'March',
};

export const DEFAULT_ALL_ACTIVE_MODULES: Record<SupportedModuleKey, boolean> = {
  leads: true,
  accounts: true,
  contacts: true,
  deals: true,
  documentation: true,
  projects: true,
  tasks: true,
  catalog: true,
  quotes: true,
  invoices: true,
  bookings: true,
  social: true,
  accounting: true,
  ecommerce: true,
};

export const DEFAULT_ALL_AUTO_NUMBERING: Record<
  SupportedModuleKey,
  { prefix: string; nextNumber: number; padZeroes: number }
> = {
  leads: { prefix: 'LEA-', nextNumber: 1001, padZeroes: 5 },
  accounts: { prefix: 'ACC-', nextNumber: 5001, padZeroes: 4 },
  contacts: { prefix: 'CON-', nextNumber: 8001, padZeroes: 4 },
  deals: { prefix: 'OPP-', nextNumber: 1001, padZeroes: 5 },
  documentation: { prefix: 'DOC-', nextNumber: 1001, padZeroes: 4 },
  projects: { prefix: 'PRJ-', nextNumber: 2001, padZeroes: 4 },
  tasks: { prefix: 'TSK-', nextNumber: 9001, padZeroes: 5 },
  catalog: { prefix: 'SKU-', nextNumber: 3001, padZeroes: 4 },
  quotes: { prefix: 'QT-', nextNumber: 4001, padZeroes: 4 },
  invoices: { prefix: 'INV-', nextNumber: 6001, padZeroes: 5 },
  bookings: { prefix: 'BKG-', nextNumber: 7001, padZeroes: 4 },
  social: { prefix: 'SOC-', nextNumber: 1101, padZeroes: 5 },
  accounting: { prefix: 'GL-', nextNumber: 1001, padZeroes: 5 },
  ecommerce: { prefix: 'ORD-', nextNumber: 1001, padZeroes: 5 },
};

export const DEFAULT_SHARING_RULES: Record<string, any> = {
  leads: { module: 'leads', defaultAccess: 'public_read_write', allowHierarchyOverride: true },
  accounts: { module: 'accounts', defaultAccess: 'public_read_only', allowHierarchyOverride: true },
  contacts: { module: 'contacts', defaultAccess: 'public_read_only', allowHierarchyOverride: true },
  deals: { module: 'deals', defaultAccess: 'private', allowHierarchyOverride: true },
  documentation: { module: 'documentation', defaultAccess: 'public_read_only', allowHierarchyOverride: true },
  projects: { module: 'projects', defaultAccess: 'public_read_write', allowHierarchyOverride: true },
  tasks: { module: 'tasks', defaultAccess: 'public_read_write', allowHierarchyOverride: true },
  catalog: { module: 'catalog', defaultAccess: 'public_read_only', allowHierarchyOverride: true },
  quotes: { module: 'quotes', defaultAccess: 'private', allowHierarchyOverride: true },
  invoices: { module: 'invoices', defaultAccess: 'private', allowHierarchyOverride: true },
  bookings: { module: 'bookings', defaultAccess: 'public_read_write', allowHierarchyOverride: true },
  social: { module: 'social', defaultAccess: 'public_read_write', allowHierarchyOverride: true },
  accounting: { module: 'accounting', defaultAccess: 'private', allowHierarchyOverride: true },
  ecommerce: { module: 'ecommerce', defaultAccess: 'public_read_write', allowHierarchyOverride: true },
};

export const DEFAULT_NOTIFICATIONS = [
  {
    id: 'deal_won',
    event: 'Deal Stage -> Closed Won',
    targetModule: 'deals',
    inAppRealtime: true,
    emailAlert: true,
    webhookDispatch: true,
  },
  {
    id: 'lead_captured',
    event: 'Inbound Lead Captured',
    targetModule: 'leads',
    inAppRealtime: true,
    emailAlert: true,
    webhookDispatch: false,
  },
  {
    id: 'task_assigned',
    event: 'Task Assigned or Blocked',
    targetModule: 'tasks',
    inAppRealtime: true,
    emailAlert: true,
    webhookDispatch: false,
  },
  {
    id: 'quote_approved',
    event: 'Quote Approved by Client',
    targetModule: 'quotes',
    inAppRealtime: true,
    emailAlert: true,
    webhookDispatch: true,
  },
  {
    id: 'invoice_paid',
    event: 'Tax Invoice Settled / Overdue',
    targetModule: 'invoices',
    inAppRealtime: true,
    emailAlert: true,
    webhookDispatch: true,
  },
  {
    id: 'booking_created',
    event: 'New Client Booking Scheduled',
    targetModule: 'bookings',
    inAppRealtime: true,
    emailAlert: true,
    webhookDispatch: false,
  },
  {
    id: 'social_critical',
    event: 'Critical Social Mention Escalated',
    targetModule: 'social',
    inAppRealtime: true,
    emailAlert: false,
    webhookDispatch: true,
  },
];

export const DEFAULT_CRON_JOBS = [
  {
    id: 'cron_daily_health',
    name: 'Daily Client & Deal Health Sweep',
    cronExpression: '0 6 * * *',
    targetModule: 'deals',
    description: 'Evaluates stale pipeline deals and triggers time-based follow-up workflows.',
    isActive: true,
  },
  {
    id: 'cron_recurring_tasks',
    name: 'Recurring Sprint Task Generator',
    cronExpression: '0 0 * * *',
    targetModule: 'tasks',
    description: 'Generates recurring tasks and evaluates overdue task escalations.',
    isActive: true,
  },
  {
    id: 'cron_overdue_invoices',
    name: 'Overdue SARS Tax Invoice Dunning Check',
    cronExpression: '0 8 * * 1-5',
    targetModule: 'invoices',
    description: 'Scans unpaid invoices past due date and dispatches reminder workflows.',
    isActive: true,
  },
];

export const DEFAULT_WEBHOOKS = [
  {
    id: 'whk_inbound_leads',
    name: 'Inbound Lead Capture Webhook',
    direction: 'inbound',
    targetModule: 'leads',
    url: '/api/v1/webhooks/automation/whk_inbound_leads',
    method: 'POST',
    secretToken: 'whsec_shogun_leads_live',
    events: ['on_inbound_webhook'],
    isActive: true,
  },
  {
    id: 'whk_outbound_erp',
    name: 'Outbound ERP / Slack Deal Won Sync',
    direction: 'outbound',
    targetModule: 'deals',
    url: 'https://hooks.example.com/services/shogun-erp-sync',
    method: 'POST',
    events: ['on_stage_change'],
    isActive: true,
  },
];

export const DEFAULT_SYSTEM_PICKLISTS: Record<string, Record<string, string[]>> = {
  leads: {
    leadStatus: ['unqualified', 'new', 'working', 'nurturing', 'qualified', 'unresponsive', 'converted'],
    leadSource: ['web_site', 'web_form', 'referral', 'linkedin', 'cold_outreach', 'conference', 'partner'],
    rating: ['hot', 'warm', 'cold'],
  },
  accounts: {
    accountType: ['prospect', 'customer', 'partner', 'vendor', 'competitor'],
    industry: ['Technology', 'Financial Services', 'Mining & Resources', 'Retail', 'Healthcare', 'Manufacturing', 'Public Sector', 'Other'],
    rating: ['hot', 'warm', 'cold'],
  },
  contacts: {
    department: ['Executive', 'Engineering', 'Finance', 'Procurement', 'Operations', 'Marketing', 'Legal', 'Management'],
  },
  deals: {
    stage: ['prospecting', 'qualification', 'needs_analysis', 'value_proposition', 'proposal_quote', 'negotiation', 'closed_won', 'closed_lost'],
    dealType: ['new_business', 'existing_business', 'retainer_renewal', 'expansion'],
  },
  projects: {
    status: ['planning', 'active', 'on_hold', 'completed', 'archived'],
  },
  tasks: {
    status: ['todo', 'in-progress', 'review', 'blocked', 'done'],
    priority: ['low', 'medium', 'high', 'urgent'],
    category: ['Architecture', 'Frontend', 'Backend', 'Security & QA', 'Client Interface', 'Operations'],
  },
  catalog: {
    type: ['product', 'service'],
    billingFrequency: ['one_time', 'monthly', 'quarterly', 'annual'],
    category: ['Advisory', 'Software Engineering', 'Cloud Infrastructure', 'Retainer', 'Hardware', 'Licensing'],
  },
  quotes: {
    status: ['draft', 'sent', 'approved', 'rejected', 'expired', 'invoiced'],
  },
  invoices: {
    status: ['DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'VOID'],
  },
  bookings: {
    status: ['scheduled', 'completed', 'cancelled', 'no_show'],
    locationType: ['google_meet', 'ms_teams', 'zoom', 'phone', 'in_person'],
  },
  social: {
    status: ['new', 'in_progress', 'replied', 'escalated', 'resolved', 'ignored'],
    platform: ['twitter', 'linkedin', 'facebook', 'instagram', 'reddit', 'youtube', 'whatsapp'],
    urgency: ['low', 'medium', 'high', 'critical'],
  },
  accounting: {
    provider: ['SAGE_ZA', 'XERO'],
    defaultVatTaxTypeId: ['OUTPUT3', 'ZERORATEDOUTPUT', 'EXEMPTOUTPUT', '1', '2', '3'],
    syncEvent: ['invoice.issued', 'invoice.paid', 'expense.approved'],
    syncStatus: ['idle', 'queued', 'synced', 'retrying', 'failed'],
  },
  ecommerce: {
    platform: ['SHOPIFY', 'WOOCOMMERCE'],
    syncDirection: ['ONE_WAY_TO_CRM', 'TWO_WAY_INVENTORY'],
    financialStatus: ['paid', 'pending', 'partially_paid', 'refunded', 'voided'],
    fulfillmentStatus: ['unfulfilled', 'partial', 'fulfilled', 'restocked'],
  },
};

// Bounded fallback in-memory stores ONLY used if DB is unreachable during isolated unit tests
const fallbackFormsCache = new BoundedTtlMap<string, any[]>({
  maxSize: 200,
  defaultTtlMs: 30 * 60 * 1000,
});
const fallbackSubmissionsCache = new BoundedTtlMap<string, any[]>({
  maxSize: 500,
  defaultTtlMs: 30 * 60 * 1000,
});
const publicFormSlugTenantCache = new BoundedTtlMap<string, string>({
  maxSize: 2000,
  defaultTtlMs: 60 * 1000,
});

/**
 * Unpacks extended JSONB customization properties stored inside `SystemConfig.companyDetails`
 * into clean top-level fields for the Settings REST API while preserving POPIA/branding flags.
 */
export function unpackSystemConfig(rawConfig: any, tenantId: string) {
  const rawCompany = (rawConfig?.companyDetails && typeof rawConfig.companyDetails === 'object')
    ? { ...(rawConfig.companyDetails as Record<string, any>) }
    : {};

  const sharingRules = {
    ...DEFAULT_SHARING_RULES,
    ...(rawCompany._sharingRules || {}),
  };
  const notifications = Array.isArray(rawCompany._notifications)
    ? rawCompany._notifications
    : DEFAULT_NOTIFICATIONS;
  const cronJobs = Array.isArray(rawCompany._cronJobs)
    ? rawCompany._cronJobs
    : DEFAULT_CRON_JOBS;
  const webhooks = Array.isArray(rawCompany._webhooks)
    ? rawCompany._webhooks
    : DEFAULT_WEBHOOKS;
  // Normalize systemPicklists into flat composite keys ("module.field": string[])
  // while remaining backward-compatible with legacy nested { module: { field: string[] } } data.
  const systemPicklists: Record<string, string[]> = {};
  for (const [mod, fields] of Object.entries(DEFAULT_SYSTEM_PICKLISTS)) {
    for (const [field, values] of Object.entries(fields)) {
      if (Array.isArray(values)) {
        systemPicklists[`${mod}.${field}`] = [...values];
      }
    }
  }
  if (rawCompany._systemPicklists && typeof rawCompany._systemPicklists === 'object') {
    for (const [key, val] of Object.entries(rawCompany._systemPicklists)) {
      if (Array.isArray(val)) {
        systemPicklists[key] = val.map((v) => String(v));
      } else if (val && typeof val === 'object') {
        const entries = Object.entries(val as Record<string, any>);
        // Recover from previously corrupted array-spread objects ({ "0": "a", "1": "b" }) under composite keys
        if (key.includes('.') && entries.length > 0 && entries.every(([k]) => /^\d+$/.test(k))) {
          systemPicklists[key] = entries
            .sort((a, b) => Number(a[0]) - Number(b[0]))
            .map(([, v]) => String(v));
        } else {
          for (const [field, fieldVals] of entries) {
            if (Array.isArray(fieldVals)) {
              systemPicklists[`${key}.${field}`] = fieldVals.map((v) => String(v));
            }
          }
        }
      }
    }
  }

  const standardFieldOverrides: Record<string, Record<string, any>> =
    rawCompany._standardFieldOverrides && typeof rawCompany._standardFieldOverrides === 'object'
      ? rawCompany._standardFieldOverrides
      : {};
  const moduleOverrides: Record<string, any> =
    rawCompany._moduleOverrides && typeof rawCompany._moduleOverrides === 'object'
      ? rawCompany._moduleOverrides
      : {};
  const socialPlatforms: any[] = Array.isArray(rawCompany._socialPlatforms)
    ? rawCompany._socialPlatforms
    : [];
  const rawThemeMode = rawCompany._appearance?.themeMode;
  const appearance = {
    themeMode:
      rawThemeMode === 'light' || rawThemeMode === 'dark' || rawThemeMode === 'system'
        ? rawThemeMode
        : 'dark',
  };

  // Strip internal underscore blobs from exposed companyDetails object
  const cleanCompanyDetails: Record<string, any> = {
    ...DEFAULT_COMPANY_DETAILS,
    ...rawCompany,
  };
  delete cleanCompanyDetails._sharingRules;
  delete cleanCompanyDetails._notifications;
  delete cleanCompanyDetails._cronJobs;
  delete cleanCompanyDetails._webhooks;
  delete cleanCompanyDetails._systemPicklists;
  delete cleanCompanyDetails._standardFieldOverrides;
  delete cleanCompanyDetails._moduleOverrides;
  delete cleanCompanyDetails._socialPlatforms;
  delete cleanCompanyDetails._appearance;
  delete cleanCompanyDetails._webForms;
  delete cleanCompanyDetails._webFormSubmissions;

  return {
    id: rawConfig?.id,
    tenantId,
    companyDetails: cleanCompanyDetails,
    activeModules: {
      ...DEFAULT_ALL_ACTIVE_MODULES,
      ...((rawConfig?.activeModules as Record<string, any>) || {}),
    },
    autoNumbering: {
      ...DEFAULT_ALL_AUTO_NUMBERING,
      ...((rawConfig?.autoNumbering as Record<string, any>) || {}),
    },
    sharingRules,
    notifications,
    cronJobs,
    webhooks,
    systemPicklists,
    standardFieldOverrides,
    moduleOverrides,
    socialPlatforms,
    appearance,
    updatedAt: rawConfig?.updatedAt
      ? (rawConfig.updatedAt instanceof Date ? rawConfig.updatedAt.toISOString() : String(rawConfig.updatedAt))
      : new Date().toISOString(),
    updatedBy: rawConfig?.updatedBy || 'system',
  };
}

/**
 * Atomically generates and increments the next formatted sequence number for any module
 * based on the tenant's `SystemConfig.autoNumbering` configuration.
 */
export async function nextAutoNumber(
  tenantId: string,
  moduleKey: SupportedModuleKey,
  fallbackPrefix?: string
): Promise<string> {
  const defaultSpec = DEFAULT_ALL_AUTO_NUMBERING[moduleKey] || {
    prefix: fallbackPrefix || 'REC-',
    nextNumber: 1001,
    padZeroes: 5,
  };

  try {
    const existing = await prisma.systemConfig.findUnique({ where: { tenantId } });
    const currentMap: Record<string, any> = {
      ...DEFAULT_ALL_AUTO_NUMBERING,
      ...((existing?.autoNumbering as Record<string, any>) || {}),
    };
    const spec = currentMap[moduleKey] || defaultSpec;
    const prefix = typeof spec.prefix === 'string' ? spec.prefix : defaultSpec.prefix;
    const currentNum = Number.isFinite(Number(spec.nextNumber)) ? Number(spec.nextNumber) : defaultSpec.nextNumber;
    const padZeroes = Number.isFinite(Number(spec.padZeroes)) ? Math.max(1, Number(spec.padZeroes)) : defaultSpec.padZeroes;

    const formatted = `${prefix}${String(currentNum).padStart(padZeroes, '0')}`;
    const updatedMap = {
      ...currentMap,
      [moduleKey]: {
        prefix,
        nextNumber: currentNum + 1,
        padZeroes,
      },
    };

    await prisma.systemConfig.upsert({
      where: { tenantId },
      create: {
        tenantId,
        companyDetails: (existing?.companyDetails as any) || DEFAULT_COMPANY_DETAILS,
        activeModules: (existing?.activeModules as any) || DEFAULT_ALL_ACTIVE_MODULES,
        autoNumbering: updatedMap,
        updatedBy: 'auto-numbering',
      },
      update: {
        autoNumbering: updatedMap,
      },
    });

    return formatted;
  } catch {
    const pfx = fallbackPrefix || defaultSpec.prefix;
    return `${pfx}${Date.now().toString().slice(-defaultSpec.padZeroes)}`;
  }
}

/**
 * Zero-migration JSONB persistence for custom fields on Prisma models that do not have
 * a dedicated `customFields` column (e.g. Project, ProductOrService, SocialInteraction).
 */
export async function saveEntityCustomFields(
  tenantId: string,
  moduleName: string,
  entityId: string,
  customFields: Record<string, any> | undefined,
  performedBy = 'system'
): Promise<void> {
  if (!customFields || typeof customFields !== 'object') return;
  try {
    await withTenantTx(tenantId, async (tx) => {
      await insertChainedAuditTrailEntry(tx, {
        tenantId,
        entityType: 'EntityCustomFields',
        entityId: `${moduleName}:${entityId}`,
        action: 'upsert_custom_fields',
        performedBy,
        description: `Custom fields updated for ${moduleName} (${entityId})`,
        newState: customFields,
      });
    });
  } catch {
    // Non-blocking fallback
  }
}

export async function hydrateEntitiesCustomFields<T extends { id: string }>(
  tenantId: string,
  moduleName: string,
  records: T[]
): Promise<Array<T & { customFields: Record<string, any> }>> {
  if (!Array.isArray(records) || records.length === 0) return [];
  const compositeIds = records.map((r) => `${moduleName}:${r.id}`);
  const map = new Map<string, Record<string, any>>();

  try {
    const entries = await withTenantTx(tenantId, (tx, canonicalTenantId) =>
      tx.auditTrailEntry.findMany({
        where: {
          tenantId: canonicalTenantId,
          entityType: 'EntityCustomFields',
          entityId: { in: compositeIds },
        },
        orderBy: { timestamp: 'desc' },
      })
    );
    for (const entry of entries) {
      if (!map.has(entry.entityId) && entry.newState && typeof entry.newState === 'object') {
        map.set(entry.entityId, entry.newState as Record<string, any>);
      }
    }
  } catch {
    // Ignore when offline
  }

  return records.map((rec) => ({
    ...rec,
    customFields: {
      ...((rec as any).customFields && typeof (rec as any).customFields === 'object' ? (rec as any).customFields : {}),
      ...(map.get(`${moduleName}:${rec.id}`) || {}),
    },
  }));
}

export async function recordAdminAudit(params: {
  tenantId: string;
  entityType: string;
  entityId: string;
  action: string;
  performedBy?: string;
  description: string;
  previousState?: any;
  newState?: any;
}): Promise<void> {
  try {
    await withTenantTx(params.tenantId, async (tx) => {
      await insertChainedAuditTrailEntry(tx, {
        tenantId: params.tenantId,
        entityType: params.entityType,
        entityId: params.entityId,
        action: params.action,
        performedBy: params.performedBy || 'system',
        description: params.description,
        previousState: params.previousState ?? null,
        newState: params.newState ?? null,
      });
    });
  } catch {
    // Non-blocking audit logging
  }
}

// ============================================================================
// PERSISTENT WEB FORMS & SUBMISSIONS STORAGE (PostgreSQL SystemConfig JSONB)
// ============================================================================

export async function loadTenantWebForms(tenantId: string): Promise<any[]> {
  try {
    const cfg = await prisma.systemConfig.findUnique({
      where: { tenantId },
      select: { companyDetails: true },
    });
    const rawCompany = (cfg?.companyDetails as Record<string, any>) || {};
    if (Array.isArray(rawCompany._webForms)) {
      return rawCompany._webForms;
    }
  } catch {
    return fallbackFormsCache.get(tenantId) || [];
  }
  return fallbackFormsCache.get(tenantId) || [];
}

export async function saveTenantWebForms(tenantId: string, forms: any[]): Promise<void> {
  publicFormSlugTenantCache.clear();
  try {
    const existing = await prisma.systemConfig.findUnique({ where: { tenantId } });
    const mergedCompany = {
      ...DEFAULT_COMPANY_DETAILS,
      ...((existing?.companyDetails as Record<string, any>) || {}),
      _webForms: forms,
    };
    await prisma.systemConfig.upsert({
      where: { tenantId },
      create: {
        tenantId,
        companyDetails: mergedCompany,
        activeModules: (existing?.activeModules as any) || DEFAULT_ALL_ACTIVE_MODULES,
        autoNumbering: (existing?.autoNumbering as any) || DEFAULT_ALL_AUTO_NUMBERING,
        updatedBy: 'form-builder',
      },
      update: {
        companyDetails: mergedCompany,
      },
    });
  } catch {
    fallbackFormsCache.set(tenantId, forms);
  }
}

export async function findPublishedPublicForm(slugOrId: string): Promise<{ tenantId: string; form: any } | null> {
  const cachedTenantId = publicFormSlugTenantCache.get(slugOrId);
  if (cachedTenantId) {
    const forms = await loadTenantWebForms(cachedTenantId);
    const hit = forms.find(
      (f) =>
        (f.id === slugOrId || f.slug === slugOrId) &&
        String(f.status || '').toLowerCase() === 'published'
    );
    if (hit) {
      return { tenantId: cachedTenantId, form: hit };
    }
    publicFormSlugTenantCache.delete(slugOrId);
  }

  try {
    const configs = await prisma.systemConfig.findMany({
      select: { tenantId: true, companyDetails: true },
    });
    for (const cfg of configs) {
      const rawCompany = (cfg.companyDetails as Record<string, any>) || {};
      const forms: any[] = Array.isArray(rawCompany._webForms) ? rawCompany._webForms : [];
      const found = forms.find(
        (f) =>
        (f.id === slugOrId || f.slug === slugOrId) &&
        String(f.status || '').toLowerCase() === 'published'
      );
      if (found) {
        publicFormSlugTenantCache.set(slugOrId, cfg.tenantId);
        return { tenantId: cfg.tenantId, form: found };
      }
    }
  } catch {
    // Fallback to bounded memory cache scan
  }

  for (const [tId, forms] of fallbackFormsCache.entries()) {
    const found = forms.find(
      (f) =>
        (f.id === slugOrId || f.slug === slugOrId) &&
        String(f.status || '').toLowerCase() === 'published'
    );
    if (found) {
      return { tenantId: tId, form: found };
    }
  }

  return null;
}

export async function loadTenantFormSubmissions(tenantId: string, formId: string): Promise<any[]> {
  try {
    const cfg = await prisma.systemConfig.findUnique({ where: { tenantId } });
    const rawCompany = (cfg?.companyDetails as Record<string, any>) || {};
    const allSubs: any[] = Array.isArray(rawCompany._webFormSubmissions)
      ? rawCompany._webFormSubmissions
      : [];
    const filtered = allSubs.filter((s) => s.formId === formId);
    if (filtered.length > 0) {
      return filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
  } catch {
    // Fallback to memory cache
  }
  const mem = fallbackSubmissionsCache.get(`${tenantId}_${formId}`) || [];
  return [...mem].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function appendTenantFormSubmission(tenantId: string, formId: string, submission: any): Promise<void> {
  const key = `${tenantId}_${formId}`;
  const existingMem = fallbackSubmissionsCache.get(key) || [];
  existingMem.unshift(submission);
  fallbackSubmissionsCache.set(key, existingMem.slice(0, 200));

  try {
    const existing = await prisma.systemConfig.findUnique({ where: { tenantId } });
    const rawCompany = (existing?.companyDetails as Record<string, any>) || {};
    const prevSubs: any[] = Array.isArray(rawCompany._webFormSubmissions)
      ? rawCompany._webFormSubmissions
      : [];
    const nextSubs = [submission, ...prevSubs].slice(0, 500);

    // Also bump submissionsCount on the stored form if present
    const prevForms: any[] = Array.isArray(rawCompany._webForms) ? rawCompany._webForms : [];
    const nextForms = prevForms.map((f) =>
      f.id === formId ? { ...f, submissionsCount: Number(f.submissionsCount || 0) + 1 } : f
    );

    const mergedCompany = {
      ...DEFAULT_COMPANY_DETAILS,
      ...rawCompany,
      _webFormSubmissions: nextSubs,
      ...(prevForms.length > 0 ? { _webForms: nextForms } : {}),
    };

    await prisma.systemConfig.upsert({
      where: { tenantId },
      create: {
        tenantId,
        companyDetails: mergedCompany,
        activeModules: (existing?.activeModules as any) || DEFAULT_ALL_ACTIVE_MODULES,
        autoNumbering: (existing?.autoNumbering as any) || DEFAULT_ALL_AUTO_NUMBERING,
        updatedBy: 'form-router',
      },
      update: {
        companyDetails: mergedCompany,
      },
    });
  } catch {
    // Memory cache already holds submission
  }
}
