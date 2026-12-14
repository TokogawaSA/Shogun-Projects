import { Request, Response } from 'express';
import {
  routeFormSubmission,
  getFormSubmissionsFromStore,
} from '../services/formRoutingService.js';
import { findMatchingRoutingRule } from '../utils/formConditionalEngine.js';
import {
  loadTenantWebForms,
  saveTenantWebForms,
  findPublishedPublicForm,
} from '../services/customizationService.js';

function getTenantId(req: Request): string {
  const userTenant = (req.user || (req as any).tenantContext)?.tenantId || (req as any).tenantId;
  if (userTenant) return userTenant;
  if (process.env.NODE_ENV !== 'production') {
    return (req.headers['x-tenant-id'] as string) || 'tenant-default';
  }
  return '';
}

export async function getForms(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const forms = await loadTenantWebForms(tenantId);
    res.json(forms);
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to retrieve forms.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function getFormById(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const { id } = req.params;
    const forms = await loadTenantWebForms(tenantId);
    const form = forms.find((f) => f.id === id || f.slug === id);

    if (!form) {
      res.status(404).json({ error: 'Web form not found.' });
      return;
    }
    res.json(form);
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to retrieve form.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function createForm(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const data = req.body;
    const forms = await loadTenantWebForms(tenantId);

    const fields = data.fieldsSchema || data.fields || [];
    const newForm = {
      id: data.id || `form_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      tenantId,
      title: data.title || 'Untitled Web Form',
      description: data.description || '',
      slug: data.slug || `form-${Date.now()}`,
      status: data.status || 'PUBLISHED',
      layoutMode: data.layoutMode || 'STEP_BY_STEP',
      themeConfig: data.themeConfig || undefined,
      fields,
      fieldsSchema: fields,
      conditionalRules: data.conditionalRules || [],
      logicRules: data.logicRules || [],
      calculatorConfig: data.calculatorConfig || undefined,
      endings: data.endings || [],
      popiaConsentConfig: data.popiaConsentConfig || undefined,
      routing: data.routing || {
        defaultRoute: { targetModule: 'leads', fieldMappings: {} },
        conditionalRoutes: [],
      },
      styling: data.styling || { primaryColor: '#6366f1', theme: 'dark', layout: 'card' },
      submitButtonText: data.submitButtonText || 'Submit Form',
      successMessage: data.successMessage || 'Form submitted successfully!',
      redirectUrl: data.redirectUrl || '',
      viewCount: 0,
      submissionCount: 0,
      submissionsCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const nextForms = [newForm, ...forms];
    await saveTenantWebForms(tenantId, nextForms);
    res.status(201).json(newForm);
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to create form.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function updateForm(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const { id } = req.params;
    const data = req.body;
    const forms = await loadTenantWebForms(tenantId);
    const index = forms.findIndex((f) => f.id === id);

    if (index === -1) {
      res.status(404).json({ error: 'Web form not found.' });
      return;
    }

    const updatedForm = {
      ...forms[index],
      ...data,
      id: forms[index].id,
      tenantId,
      updatedAt: new Date().toISOString(),
    };

    const nextForms = [...forms];
    nextForms[index] = updatedForm;
    await saveTenantWebForms(tenantId, nextForms);

    res.json(updatedForm);
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to update form.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function deleteForm(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const { id } = req.params;
    const forms = await loadTenantWebForms(tenantId);
    const updated = forms.filter((f) => f.id !== id);
    await saveTenantWebForms(tenantId, updated);
    res.json({ success: true, message: 'Web form deleted successfully.' });
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to delete form.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function getFormSubmissions(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const { id } = req.params;
    const submissions = await getFormSubmissionsFromStore(id, tenantId);
    res.json(submissions);
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to retrieve submissions.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function simulateFormRoute(req: Request, res: Response): Promise<void> {
  try {
    const { form, submissionData } = req.body;

    if (!form || !submissionData) {
      res.status(400).json({ error: 'Missing form definition or submission payload.' });
      return;
    }

    const matchedRule = findMatchingRoutingRule(form.routing, submissionData);
    const selectedRoute = matchedRule ? matchedRule.action : form.routing?.defaultRoute;

    res.json({
      matchedRule: matchedRule ? { id: matchedRule.id, name: matchedRule.name } : null,
      targetModule: selectedRoute?.targetModule || 'leads',
      fieldMappings: selectedRoute?.fieldMappings || {},
      triggerWorkflowId: selectedRoute?.triggerWorkflowId || null,
      willCreateSecondaryProject: Boolean(selectedRoute?.createSecondaryProject),
      simulatedOutcome: `Will route submission to [${(selectedRoute?.targetModule || 'leads').toUpperCase()}] module with ${Object.keys(selectedRoute?.fieldMappings || {}).length} mapped fields.`,
    });
  } catch (err: any) {
    res.status(500).json({
      error: 'Simulation failed.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

// ============================================================================
// PUBLIC ANONYMOUS FORM ACCESS & INGESTION
// ============================================================================

export async function getPublicForm(req: Request, res: Response): Promise<void> {
  try {
    const { slugOrId } = req.params;
    const matched = await findPublishedPublicForm(slugOrId);

    if (!matched) {
      res.status(404).json({ error: 'Requested form is unavailable or unpublished.' });
      return;
    }

    const matchedForm = matched.form;
    const fields = matchedForm.fieldsSchema?.length
      ? matchedForm.fieldsSchema
      : matchedForm.fields || [];
    res.json({
      id: matchedForm.id,
      title: matchedForm.title,
      description: matchedForm.description,
      slug: matchedForm.slug,
      status: matchedForm.status,
      layoutMode: matchedForm.layoutMode || 'STEP_BY_STEP',
      themeConfig: matchedForm.themeConfig,
      fields,
      fieldsSchema: fields,
      conditionalRules: matchedForm.conditionalRules || [],
      logicRules: matchedForm.logicRules || [],
      calculatorConfig: matchedForm.calculatorConfig,
      endings: matchedForm.endings || [],
      popiaConsentConfig: matchedForm.popiaConsentConfig,
      submitButtonText: matchedForm.submitButtonText,
      successMessage: matchedForm.successMessage,
      redirectUrl: matchedForm.redirectUrl,
      styling: matchedForm.styling,
    });
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to load public form.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function submitPublicForm(req: Request, res: Response): Promise<void> {
  try {
    const { slugOrId } = req.params;
    const submissionData = req.body;

    const matched = await findPublishedPublicForm(slugOrId);
    if (!matched) {
      res.status(404).json({ error: 'Form not found or no longer active.' });
      return;
    }

    const { tenantId: foundTenantId, form: matchedForm } = matched;
    const clientIp = req.ip || (req.headers['x-forwarded-for'] as string);

    const routingResult = await routeFormSubmission({
      tenantId: foundTenantId,
      form: matchedForm,
      submissionData,
      clientIp,
    });

    res.json({
      success: true,
      message: matchedForm.successMessage,
      submissionId: routingResult.submissionId,
      routedModule: routingResult.routedModule,
      createdEntityIds: routingResult.createdEntityIds,
      redirectUrl: matchedForm.redirectUrl,
    });
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to process form submission.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}
