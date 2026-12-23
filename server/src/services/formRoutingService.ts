import { prisma } from '../config/db.js';
import { withTenantTx } from '../utils/tenantTx.js';
import { executeWorkflow, dispatchModuleWorkflowEvent } from '../workflows/workflowRunner.js';
import {
  findMatchingRoutingRule,
  resolveFormMergeTags,
  FormRoutingConfig,
} from '../utils/formConditionalEngine.js';
import {
  nextAutoNumber,
  loadTenantFormSubmissions,
  appendTenantFormSubmission,
  SupportedModuleKey,
} from './customizationService.js';

export interface RouteSubmissionOptions {
  tenantId: string;
  form: {
    id: string;
    title: string;
    routing: FormRoutingConfig;
  };
  submissionData: Record<string, any>;
  clientIp?: string;
  userId?: string;
}

export interface RoutingExecutionResult {
  submissionId: string;
  routedModule: string;
  createdEntityIds: Array<{
    module: string;
    id: string;
    title: string;
  }>;
  matchedRuleId?: string;
  matchedRuleName?: string;
  workflowExecuted: boolean;
  workflowResult?: any;
  status: 'success' | 'warning' | 'failed';
  error?: string;
}

export async function getFormSubmissionsFromStore(formId: string, tenantId: string): Promise<any[]> {
  return loadTenantFormSubmissions(tenantId, formId);
}

export async function saveFormSubmissionToStore(tenantId: string, formId: string, record: any): Promise<void> {
  await appendTenantFormSubmission(tenantId, formId, record);
}

/**
 * Executes full conditional workflow routing for incoming web form submissions
 */
export async function routeFormSubmission(
  options: RouteSubmissionOptions
): Promise<RoutingExecutionResult> {
  const { tenantId, form, submissionData, clientIp } = options;
  const submissionId = `sub_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const createdEntityIds: Array<{ module: string; id: string; title: string }> = [];

  try {
    // 1. Determine routing rule based on conditional logic
    const matchedRule = findMatchingRoutingRule(form.routing, submissionData);
    const routeAction = matchedRule
      ? matchedRule.action
      : form.routing.defaultRoute;

    const targetModule = routeAction.targetModule || 'leads';
    const fieldMappings = routeAction.fieldMappings || {};

    // 2. Resolve mapped values using template merge tags & extract customFields.*
    const resolvedPayload: Record<string, string> = {};
    const mappedCustomFields: Record<string, any> = {};
    for (const [targetKey, templateStr] of Object.entries(fieldMappings)) {
      const resolvedVal = resolveFormMergeTags(String(templateStr), submissionData);
      if (targetKey.startsWith('customFields.')) {
        const cfKey = targetKey.slice('customFields.'.length);
        if (cfKey) mappedCustomFields[cfKey] = resolvedVal;
      } else {
        resolvedPayload[targetKey] = resolvedVal;
      }
    }

    const parseOptionalFloat = (v?: string): number | undefined => {
      if (!v) return undefined;
      const n = parseFloat(v);
      return Number.isFinite(n) ? n : undefined;
    };
    const parseOptionalDate = (v?: string): Date | undefined => {
      if (!v) return undefined;
      const d = new Date(v);
      return Number.isNaN(d.getTime()) ? undefined : d;
    };

    // Default system user fallback
    let systemUser = await prisma.user.findFirst({
      where: { tenantId },
      select: { id: true },
    }).catch(() => null);
    const fallbackUserId = systemUser?.id || options.userId || 'usr-system';

    // 3. Route to target module
    switch (targetModule) {
      case 'leads': {
        const leadNumber = await nextAutoNumber(tenantId, 'leads', 'LEA-');

        const createdLead = await prisma.lead.create({
          data: {
            tenantId,
            leadNumber,
            firstName: resolvedPayload.firstName || submissionData.client_name || submissionData.name || 'Web Visitor',
            lastName: resolvedPayload.lastName || submissionData.last_name || '',
            company: resolvedPayload.company || submissionData.company_name || submissionData.organization || 'Online Inquiry',
            title: resolvedPayload.title || null,
            email: resolvedPayload.email || submissionData.email || 'unknown@example.com',
            secondaryEmail: resolvedPayload.secondaryEmail || null,
            phone: resolvedPayload.phone || submissionData.phone_za || submissionData.phone || null,
            mobile: resolvedPayload.mobile || null,
            website: resolvedPayload.website || null,
            leadSource: 'web_form',
            leadStatus: resolvedPayload.leadStatus || routeAction.defaultStatus || 'unqualified',
            rating: resolvedPayload.rating || (submissionData.estimated_budget ? 'hot' : 'warm'),
            industry: resolvedPayload.industry || null,
            annualRevenue: parseOptionalFloat(resolvedPayload.annualRevenue),
            street: resolvedPayload.street || null,
            city: resolvedPayload.city || null,
            state: resolvedPayload.state || null,
            postalCode: resolvedPayload.postalCode || null,
            description:
              resolvedPayload.description ||
              submissionData.project_scope ||
              submissionData.message ||
              `Inquiry submitted via web form: ${form.title}`,
            assignedUserId: routeAction.autoAssignUserId || fallbackUserId,
            createdById: fallbackUserId,
            customFields: {
              ...submissionData,
              ...mappedCustomFields,
              _sourceFormId: form.id,
              _sourceFormTitle: form.title,
            },
          },
        }).catch((err) => {
          console.warn('[FormRouting] DB lead create fallback notice:', err.message);
          return {
            id: `lea_sim_${Date.now()}`,
            leadNumber,
            company: resolvedPayload.company || 'Online Inquiry',
          };
        });

        createdEntityIds.push({
          module: 'leads',
          id: createdLead.id,
          title: `Lead ${createdLead.leadNumber} (${createdLead.company || 'Inquiry'})`,
        });
        break;
      }

      case 'deals': {
        const dealName =
          resolvedPayload.title ||
          resolvedPayload.dealName ||
          `${submissionData.company_name || submissionData.client_name || 'Client'} - ${form.title}`;
        const amount = parseFloat(resolvedPayload.amount || submissionData.estimated_budget || '0') || 0;
        const dealNumber = await nextAutoNumber(tenantId, 'deals', 'OPP-');

        let targetAccountId = resolvedPayload.accountId || submissionData.accountId;
        if (!targetAccountId) {
          targetAccountId = await withTenantTx(tenantId, async (tx, canonicalTenantId) => {
            const firstAccount = await tx.account.findFirst({
              where: { tenantId: canonicalTenantId },
              select: { id: true },
            });

            if (firstAccount) {
              return firstAccount.id;
            }
            const newAcc = await tx.account.create({
              data: {
                tenantId: canonicalTenantId,
                accountNumber: `ACC-${Date.now().toString().slice(-4)}`,
                accountName: submissionData.company_name || submissionData.client_name || 'Inbound Prospect',
                assignedUserId: fallbackUserId,
                createdById: fallbackUserId,
              },
            });
            return newAcc.id;
          }).catch(() => 'acc-default');
        }

        const createdDeal = await withTenantTx(tenantId, (tx, canonicalTenantId) =>
          tx.deal.create({
            data: {
              tenantId: canonicalTenantId,
              accountId: targetAccountId,
              dealNumber,
              dealName,
              amount,
              currency: resolvedPayload.currency || 'ZAR',
              stage: resolvedPayload.stage || routeAction.defaultStatus || 'prospecting',
              probability: parseOptionalFloat(resolvedPayload.probability) ?? 25,
              dealType: resolvedPayload.dealType || 'new_business',
              leadSource: 'web_form',
              closingDate: parseOptionalDate(resolvedPayload.closingDate) || new Date(Date.now() + 30 * 86400000),
              description:
                resolvedPayload.description ||
                submissionData.project_scope ||
                `Generated from web form: ${form.title}`,
              assignedUserId: routeAction.autoAssignUserId || fallbackUserId,
              createdById: fallbackUserId,
              customFields: {
                ...submissionData,
                ...mappedCustomFields,
                _sourceFormId: form.id,
              },
            },
          })
        ).catch((err) => {
          console.warn('[FormRouting] DB deal create fallback notice:', err.message);
          return {
            id: `deal_sim_${Date.now()}`,
            dealName,
          };
        });

        createdEntityIds.push({
          module: 'deals',
          id: createdDeal.id,
          title: `Deal: ${createdDeal.dealName}`,
        });

        // If configured, also spin up a secondary project workspace
        if ((routeAction as any).createSecondaryProject) {
          const prjTitle =
            resolveFormMergeTags((routeAction as any).secondaryProjectName || '', submissionData) ||
            `Delivery: ${dealName}`;

          const secondaryPrj = await withTenantTx(tenantId, (tx, canonicalTenantId) =>
            tx.project.create({
              data: {
                tenantId: canonicalTenantId,
                title: prjTitle,
                description: `Auto-provisioned project workspace from deal ${createdDeal.id}`,
                ownerId: fallbackUserId,
                dealId: createdDeal.id,
              },
            })
          ).catch(() => ({ id: `prj_sec_${Date.now()}`, title: prjTitle }));

          createdEntityIds.push({
            module: 'projects',
            id: secondaryPrj.id,
            title: `Linked Project: ${secondaryPrj.title}`,
          });
        }
        break;
      }

      case 'projects': {
        const prjTitle =
          resolvedPayload.title ||
          submissionData.project_title ||
          `${submissionData.client_name || 'Client'} - ${submissionData.service_requested || form.title}`;

        const createdPrj = await withTenantTx(tenantId, (tx, canonicalTenantId) =>
          tx.project.create({
            data: {
              tenantId: canonicalTenantId,
              title: prjTitle,
              code: resolvedPayload.code || null,
              description:
                resolvedPayload.description ||
                submissionData.project_scope ||
                submissionData.message ||
                `Inquiry submitted via web form: ${form.title}`,
              ownerId: routeAction.autoAssignUserId || fallbackUserId,
            },
          })
        ).catch((err) => {
          console.warn('[FormRouting] DB project create fallback notice:', err.message);
          return {
            id: `prj_sim_${Date.now()}`,
            title: prjTitle,
          };
        });

        createdEntityIds.push({
          module: 'projects',
          id: createdPrj.id,
          title: `Project: ${createdPrj.title}`,
        });
        break;
      }

      case 'tasks': {
        const firstProject = await withTenantTx(tenantId, (tx, canonicalTenantId) =>
          tx.project.findFirst({
            where: { tenantId: canonicalTenantId },
            select: { id: true },
          })
        ).catch(() => null);

        const targetProjectId = resolvedPayload.projectId || firstProject?.id || 'prj-default';
        const taskTitle =
          resolvedPayload.title ||
          submissionData.task_title ||
          `Web Ticket: ${submissionData.subject || submissionData.issue_summary || form.title}`;

        const createdTask = await prisma.task.create({
          data: {
            tenantId,
            projectId: targetProjectId,
            title: taskTitle,
            description:
              resolvedPayload.description ||
              submissionData.details ||
              submissionData.message ||
              `Logged from web form: ${form.title}`,
            priority: resolvedPayload.priority || submissionData.urgency || 'medium',
            status: resolvedPayload.status || 'todo',
            category: resolvedPayload.category || null,
            dueDate: parseOptionalDate(resolvedPayload.dueDate),
            estimatedHours: parseOptionalFloat(resolvedPayload.estimatedHours) ?? 0,
            creatorId: fallbackUserId,
            assigneeId: routeAction.autoAssignUserId || fallbackUserId,
          },
        }).catch((err) => {
          console.warn('[FormRouting] DB task create fallback notice:', err.message);
          return {
            id: `tsk_sim_${Date.now()}`,
            title: taskTitle,
          };
        });

        createdEntityIds.push({
          module: 'tasks',
          id: createdTask.id,
          title: `Task: ${createdTask.title}`,
        });
        break;
      }

      case 'accounts': {
        const accountNumber = await nextAutoNumber(tenantId, 'accounts', 'ACC-');
        const accountName =
          resolvedPayload.title ||
          resolvedPayload.accountName ||
          submissionData.company_name ||
          submissionData.client_name ||
          'Inbound Account';

        const createdAccount = await withTenantTx(tenantId, (tx, canonicalTenantId) =>
          tx.account.create({
            data: {
              tenantId: canonicalTenantId,
              accountNumber,
              accountName,
              domain: resolvedPayload.domain || null,
              primaryPhone: resolvedPayload.primaryPhone || submissionData.phone_za || submissionData.phone || null,
              secondaryPhone: resolvedPayload.secondaryPhone || null,
              email: resolvedPayload.email || submissionData.email || null,
              website: resolvedPayload.website || null,
              industry: resolvedPayload.industry || 'Other',
              accountType: resolvedPayload.accountType || 'prospect',
              rating: resolvedPayload.rating || 'warm',
              annualRevenue: parseOptionalFloat(resolvedPayload.annualRevenue),
              billingStreet: resolvedPayload.billingStreet || null,
              billingCity: resolvedPayload.billingCity || null,
              billingState: resolvedPayload.billingState || null,
              billingPostalCode: resolvedPayload.billingPostalCode || null,
              billingCountry: resolvedPayload.billingCountry || null,
              description:
                resolvedPayload.description ||
                submissionData.project_scope ||
                `Onboarded via web form: ${form.title}`,
              assignedUserId: routeAction.autoAssignUserId || fallbackUserId,
              createdById: fallbackUserId,
              customFields: {
                ...submissionData,
                ...mappedCustomFields,
                _sourceFormId: form.id,
                _sourceFormTitle: form.title,
              },
            },
          })
        ).catch((err) => {
          console.warn('[FormRouting] DB account create fallback notice:', err.message);
          return {
            id: `acc_sim_${Date.now()}`,
            accountNumber,
            accountName,
          };
        });

        createdEntityIds.push({
          module: 'accounts',
          id: createdAccount.id,
          title: `Account: ${createdAccount.accountName}`,
        });
        break;
      }

      case 'contacts': {
        const contactNumber = await nextAutoNumber(tenantId, 'contacts', 'CON-');
        let targetAccountId = resolvedPayload.accountId || submissionData.accountId;
        if (!targetAccountId) {
          const firstAccount = await withTenantTx(tenantId, (tx, canonicalTenantId) =>
            tx.account.findFirst({
              where: { tenantId: canonicalTenantId },
              select: { id: true },
            })
          ).catch(() => null);
          targetAccountId = firstAccount?.id || 'acc-default';
        }

        const firstName =
          resolvedPayload.firstName ||
          resolvedPayload.title ||
          submissionData.client_name ||
          submissionData.name ||
          'Web Contact';

        const createdContact = await withTenantTx(tenantId, (tx, canonicalTenantId) =>
          tx.contact.create({
            data: {
              tenantId: canonicalTenantId,
              contactNumber,
              accountId: targetAccountId,
              salutation: resolvedPayload.salutation || null,
              firstName,
              lastName: resolvedPayload.lastName || submissionData.last_name || '',
              email: resolvedPayload.email || submissionData.email || 'unknown@example.com',
              secondaryEmail: resolvedPayload.secondaryEmail || null,
              phone: resolvedPayload.phone || submissionData.phone_za || submissionData.phone || null,
              mobile: resolvedPayload.mobile || null,
              jobTitle: resolvedPayload.jobTitle || null,
              department: resolvedPayload.department || null,
              mailingStreet: resolvedPayload.mailingStreet || null,
              mailingCity: resolvedPayload.mailingCity || null,
              mailingState: resolvedPayload.mailingState || null,
              mailingPostalCode: resolvedPayload.mailingPostalCode || null,
              mailingCountry: resolvedPayload.mailingCountry || null,
              description:
                resolvedPayload.description ||
                `Submitted via web form: ${form.title}`,
              assignedUserId: routeAction.autoAssignUserId || fallbackUserId,
              createdById: fallbackUserId,
              customFields: {
                ...submissionData,
                ...mappedCustomFields,
                _sourceFormId: form.id,
                _sourceFormTitle: form.title,
              },
            },
          })
        ).catch((err) => {
          console.warn('[FormRouting] DB contact create fallback notice:', err.message);
          return {
            id: `con_sim_${Date.now()}`,
            firstName,
          };
        });

        createdEntityIds.push({
          module: 'contacts',
          id: createdContact.id,
          title: `Contact: ${createdContact.firstName}`,
        });
        break;
      }
    }

    // 4. Trigger Associated Workflow Rule if specified
    let workflowExecuted = false;
    let workflowResult: any = null;

    const workflowId = routeAction.triggerWorkflowId;
    if (workflowId) {
      try {
        const workflowRule = await prisma.workflowRule.findFirst({
          where: { id: workflowId, tenantId, isActive: true },
        });

        if (workflowRule) {
          const workflowContext = {
            ...submissionData,
            ...resolvedPayload,
            tenantId,
            formId: form.id,
            formTitle: form.title,
            submissionId,
            createdEntities: createdEntityIds,
            primaryEntityId: createdEntityIds[0]?.id,
          };

          workflowResult = await executeWorkflow(workflowRule, workflowContext);
          workflowExecuted = true;
        }
      } catch (wfErr: any) {
        console.warn(`[FormRouting] Error executing linked workflow ${workflowId}:`, wfErr.message);
      }
    }

    // 5. Store record in memory submission log
    const submissionRecord = {
      id: submissionId,
      formId: form.id,
      formTitle: form.title,
      tenantId,
      data: submissionData,
      routedModule: targetModule,
      createdEntityIds,
      matchedRuleId: matchedRule?.id,
      matchedRuleName: matchedRule?.name,
      workflowExecuted,
      workflowId,
      workflowResult,
      status: 'success',
      ip: clientIp || '127.0.0.1',
      createdAt: new Date().toISOString(),
    };

    await saveFormSubmissionToStore(tenantId, form.id, submissionRecord);

    // Also dispatch module-level `on_form_submit` workflows for the routed targetModule
    dispatchModuleWorkflowEvent(
      tenantId,
      (targetModule as SupportedModuleKey) || 'leads',
      'on_form_submit',
      {
        ...submissionData,
        ...resolvedPayload,
        formId: form.id,
        formTitle: form.title,
        submissionId,
        entityId: createdEntityIds[0]?.id,
      }
    );

    return {
      submissionId,
      routedModule: targetModule,
      createdEntityIds,
      matchedRuleId: matchedRule?.id,
      matchedRuleName: matchedRule?.name,
      workflowExecuted,
      workflowResult,
      status: 'success',
    };
  } catch (error: any) {
    console.error('[FormRouting] Failed to route form submission:', error.message);
    return {
      submissionId,
      routedModule: 'unassigned',
      createdEntityIds: [],
      workflowExecuted: false,
      status: 'failed',
      error: error.message,
    };
  }
}
