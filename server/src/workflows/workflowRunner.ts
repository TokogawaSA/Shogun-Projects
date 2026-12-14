import { evaluateCondition, resolveMergeTags } from './evaluator.js';
import { prisma } from '../config/db.js';
import { withTenantTx } from '../utils/tenantTx.js';
import { emailQueue, getWorkflowQueue } from '../queues/index.js';
import { broadcastToTenant } from '../socket.js';
import {
  nextAutoNumber,
  saveEntityCustomFields,
  SupportedModuleKey,
} from '../services/customizationService.js';
import { instantiateProjectTemplate } from '../services/projectTemplateService.js';
import { insertChainedAuditTrailEntry } from '../services/auditIntegrityService.js';

export interface WorkflowExecutionResult {
  workflowId: string;
  executedNodeIds: string[];
  actionsPerformed: Array<{
    nodeId: string;
    type: string;
    details: any;
  }>;
  completedAt: string;
  status: 'success' | 'failed' | 'skipped';
  error?: string;
}

const MAX_WORKFLOW_RECURSION_DEPTH = 3;

function isSafeOutboundWebhookUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '[::1]' ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function normalizeTriggerAlias(trigger?: string): string {
  switch (trigger) {
    case 'record_created':
      return 'on_create';
    case 'record_updated':
    case 'field_updated':
      return 'on_update';
    case 'stage_changed':
      return 'on_stage_change';
    case 'scheduled_cron':
      return 'time_based_cron';
    case 'webhook_received':
      return 'on_inbound_webhook';
    default:
      return trigger || 'on_update';
  }
}

function computeDelayMs(duration: number, unit?: string): number {
  const safeDuration = Math.max(1, Number(duration) || 1);
  switch (unit) {
    case 'minutes':
      return safeDuration * 60 * 1000;
    case 'days':
      return safeDuration * 24 * 60 * 60 * 1000;
    case 'hours':
    default:
      return safeDuration * 60 * 60 * 1000;
  }
}

/**
 * Multi-Module DAG Execution Engine
 * Evaluates visual graph Intermediate Representation (IR) across parallel branches and all 11 domain modules.
 */
export async function executeWorkflow(
  workflow: any,
  eventPayload: Record<string, any>
): Promise<WorkflowExecutionResult> {
  const startedAtMs = Date.now();
  const tenantId = workflow.tenantId || eventPayload.tenantId || 'tenant-default';
  const currentDepth = Number(eventPayload._workflowDepth || 0);

  if (currentDepth >= MAX_WORKFLOW_RECURSION_DEPTH) {
    return {
      workflowId: workflow.id || 'adhoc',
      executedNodeIds: [],
      actionsPerformed: [],
      completedAt: new Date().toISOString(),
      status: 'skipped',
    };
  }

  let nodes: any[] = workflow.graphData?.nodes || workflow.nodes || [];
  let edges: any[] = workflow.graphData?.edges || workflow.edges || [];
  let triggerId: string =
    workflow.graphData?.trigger?.id ||
    workflow.trigger?.id ||
    nodes.find((n: any) => n.type === 'event_trigger')?.id ||
    'node_1';

  // Ensure trigger node exists in nodes array if provided via graphData.trigger
  if (nodes.length > 0 && !nodes.some((n: any) => n.id === triggerId)) {
    const explicitTrigger = workflow.graphData?.trigger || workflow.trigger;
    if (explicitTrigger) {
      nodes = [
        {
          id: explicitTrigger.id || triggerId,
          type: 'event_trigger',
          data: explicitTrigger,
        },
        ...nodes,
      ];
    } else {
      triggerId = nodes[0].id;
    }
  }

  // Backward-compatible auto-synthesis for linear conditions + actions definitions
  if ((!nodes || nodes.length === 0) && (workflow.conditions || workflow.actions)) {
    const triggerNodeId = 'node_1';
    triggerId = triggerNodeId;
    nodes = [
      {
        id: triggerNodeId,
        type: 'event_trigger',
        data: {
          id: triggerNodeId,
          type: 'event_trigger',
          module: workflow.targetModule || 'deals',
          event: workflow.triggerType || 'on_stage_change',
        },
      },
    ];
    edges = [];
    let currentSourceId = triggerNodeId;

    if (Array.isArray(workflow.conditions) && workflow.conditions.length > 0) {
      const condNodeId = 'node_cond_1';
      nodes.push({
        id: condNodeId,
        type: 'condition',
        data: {
          logicalOperator: 'AND',
          rules: workflow.conditions,
        },
      });
      edges.push({
        id: `e-${currentSourceId}-${condNodeId}`,
        source: currentSourceId,
        target: condNodeId,
      });
      currentSourceId = condNodeId;
    }

    if (Array.isArray(workflow.actions)) {
      workflow.actions.forEach((act: any, idx: number) => {
        const actionNodeId = `node_act_${idx + 1}`;
        let nodeType = 'action_create_task';
        let dataPayload: any = {};

        switch (act.type) {
          case 'send_email':
            nodeType = 'action_send_email';
            dataPayload = {
              templateId: act.config?.templateId || act.templateId || 'tmpl_default',
              to: act.config?.recipientField || act.recipientField || act.to || '',
              subject: act.config?.subject || act.subject || 'Workflow Alert',
            };
            break;
          case 'send_notification':
            nodeType = 'action_send_notification';
            dataPayload = {
              title: act.config?.title || act.title || 'Workflow Notification',
              message: act.config?.message || act.message || '',
              severity: act.config?.severity || 'info',
            };
            break;
          case 'create_task':
            nodeType = 'action_create_task';
            dataPayload = {
              taskTitle: act.config?.taskTitle || act.taskTitle || act.title || 'Follow-up Task',
              dueInDays: act.config?.dueInDays || act.dueInDays || 2,
              priority: act.config?.priority || act.priority || 'medium',
              description: act.config?.description || act.description,
            };
            break;
          case 'update_field':
            nodeType = 'action_update_field';
            dataPayload = {
              targetField: act.config?.targetField || act.targetField || act.fieldName || 'status',
              newValue:
                act.config?.newValue !== undefined
                  ? act.config.newValue
                  : act.newValue !== undefined
                    ? act.newValue
                    : act.value,
            };
            break;
          case 'call_webhook':
            nodeType = 'action_call_webhook';
            dataPayload = {
              url: act.config?.url || act.url || '',
              method: act.config?.method || act.method || 'POST',
              payloadTemplate: act.config?.payloadTemplate || act.payloadTemplate,
            };
            break;
          case 'create_record':
            nodeType = 'action_create_record';
            dataPayload = {
              targetModule: act.config?.targetModule || act.targetModule || 'projects',
              mapping: act.config?.mapping || act.mapping || {},
            };
            break;
          case 'trigger_project_template':
            nodeType = 'action_trigger_project_template';
            dataPayload = {
              templateId: act.config?.templateId || act.templateId || '',
              templateName: act.config?.templateName || act.templateName || '',
              projectTitle: act.config?.projectTitle || act.projectTitle || '',
              projectDescription: act.config?.projectDescription || act.projectDescription || '',
              ownerId: act.config?.ownerId || act.ownerId || '',
              linkAccountId: act.config?.linkAccountId || act.linkAccountId || '',
              linkDealId: act.config?.linkDealId || act.linkDealId || '',
            };
            break;
        }

        const isBranchSource = currentSourceId.startsWith('node_cond');
        nodes.push({
          id: actionNodeId,
          type: nodeType,
          data: dataPayload,
        });

        edges.push({
          id: `e-${currentSourceId}-${actionNodeId}`,
          source: currentSourceId,
          target: actionNodeId,
          sourceHandle: isBranchSource ? 'true' : undefined,
        });

        currentSourceId = actionNodeId;
      });
    }
  }

  const context: Record<string, any> = {
    ...eventPayload,
    tenantId,
    moduleName: eventPayload.moduleName || workflow.targetModule || 'deals',
  };

  const executedNodeIds: string[] = [];
  const actionsPerformed: Array<{ nodeId: string; type: string; details: any }> = [];

  const nodeMap = new Map<string, any>(nodes.map((n: any) => [n.id, n]));
  const edgeMap = edges.reduce((acc: Record<string, any[]>, e: any) => {
    if (!acc[e.source]) acc[e.source] = [];
    acc[e.source].push(e);
    return acc;
  }, {});

  const startNodeId = eventPayload._resumeFromNodeId || triggerId;
  const bfsQueue: string[] = startNodeId ? [startNodeId] : [];
  const visited = new Set<string>();

  try {
    while (bfsQueue.length > 0) {
      const currentNodeId = bfsQueue.shift()!;
      if (!currentNodeId || visited.has(currentNodeId)) continue;

      const currentNode = nodeMap.get(currentNodeId);
      if (!currentNode) continue;

      visited.add(currentNodeId);
      executedNodeIds.push(currentNodeId);

      const outgoingEdges: any[] = edgeMap[currentNodeId] || [];

      // 0. Condition Branching (supports True/False handles + parallel fan-out)
      if (currentNode.type === 'condition') {
        const isMatch = evaluateCondition(currentNode.data, context);
        const branchHandle = isMatch ? 'true' : 'false';

        const matchingBranchEdges = outgoingEdges.filter((e: any) => e.sourceHandle === branchHandle);
        if (matchingBranchEdges.length > 0) {
          for (const edge of matchingBranchEdges) {
            if (edge.target && !visited.has(edge.target)) bfsQueue.push(edge.target);
          }
        } else {
          const hasBranchHandles = outgoingEdges.some(
            (e: any) => e.sourceHandle === 'true' || e.sourceHandle === 'false'
          );
          if (!hasBranchHandles && isMatch) {
            for (const edge of outgoingEdges) {
              if (edge.target && !visited.has(edge.target)) bfsQueue.push(edge.target);
            }
          }
        }
        continue;
      }

      // 1. Delay Timer Node
      if (currentNode.type === 'delay_timer') {
        const duration = Number(currentNode.data?.duration || 1);
        const unit = currentNode.data?.unit || 'hours';
        const delayMs = computeDelayMs(duration, unit);
        const nextTargets = outgoingEdges.map((e: any) => e.target).filter(Boolean);

        let queuedDelayedResume = false;
        if (
          process.env.ENABLE_WORKERS === 'true' &&
          process.env.REDIS_URL &&
          workflow.id &&
          nextTargets.length > 0
        ) {
          try {
            const wfQueue = getWorkflowQueue();
            for (const nextId of nextTargets) {
              await wfQueue.add(
                'workflow.resume_after_delay',
                {
                  tenantId,
                  workflowId: workflow.id,
                  payload: { ...context, _resumeFromNodeId: nextId },
                },
                { delay: delayMs }
              );
            }
            queuedDelayedResume = true;
          } catch {
            queuedDelayedResume = false;
          }
        }

        actionsPerformed.push({
          nodeId: currentNode.id,
          type: 'delay_timer',
          details: {
            duration,
            unit,
            delayMs,
            mode: queuedDelayedResume ? 'queued_bullmq_delay' : 'inline_pass_through',
          },
        });

        if (queuedDelayedResume) {
          // Downstream nodes will execute when delayed BullMQ job matures
          continue;
        }
      }

      // 2. Action: Cross-Module Create Record (All 11 Modules)
      if (currentNode.type === 'action_create_record') {
        const mapping = currentNode.data?.mapping || {};
        const payload: Record<string, any> = {};
        for (const [key, val] of Object.entries(mapping)) {
          payload[key] = resolveMergeTags(String(val), context);
        }

        const targetModule = (currentNode.data?.targetModule || 'projects') as SupportedModuleKey;
        let createdRecordId: string | undefined;

        try {
          await withTenantTx(tenantId, async (tx) => {
            const defaultUser = await tx.user.findFirst({ where: { tenantId }, select: { id: true } });
            const actorId = context.userId || context.assignedUserId || defaultUser?.id || 'usr-system';

            switch (targetModule) {
              case 'leads': {
                const leadNumber = await nextAutoNumber(tenantId, 'leads', 'LEA-');
                const rec = await tx.lead.create({
                  data: {
                    tenantId,
                    leadNumber,
                    firstName: payload.firstName || 'Automated',
                    lastName: payload.lastName || payload.name || 'Lead',
                    company: payload.company || context.company || 'Inbound Prospect',
                    email: payload.email || context.email || null,
                    phone: payload.phone || context.phone || null,
                    leadSource: payload.leadSource || 'workflow',
                    leadStatus: payload.leadStatus || 'new',
                    rating: payload.rating || 'warm',
                    description: payload.description || `Created by workflow ${workflow.title || workflow.id}`,
                    assignedUserId: actorId,
                    createdById: actorId,
                  },
                });
                createdRecordId = rec.id;
                break;
              }
              case 'accounts': {
                const accountNumber = await nextAutoNumber(tenantId, 'accounts', 'ACC-');
                const rec = await tx.account.create({
                  data: {
                    tenantId,
                    accountNumber,
                    accountName: payload.accountName || payload.name || payload.title || 'Automated Account',
                    industry: payload.industry || 'Other',
                    accountType: payload.accountType || 'customer',
                    email: payload.email || null,
                    primaryPhone: payload.primaryPhone || payload.phone || null,
                    assignedUserId: actorId,
                    createdById: actorId,
                  },
                });
                createdRecordId = rec.id;
                break;
              }
              case 'contacts': {
                const contactNumber = await nextAutoNumber(tenantId, 'contacts', 'CON-');
                let accId = payload.accountId || context.accountId;
                if (!accId) {
                  const firstAcc = await tx.account.findFirst({ where: { tenantId }, select: { id: true } });
                  accId = firstAcc?.id;
                }
                if (accId) {
                  const rec = await tx.contact.create({
                    data: {
                      tenantId,
                      contactNumber,
                      accountId: accId,
                      firstName: payload.firstName || 'Primary',
                      lastName: payload.lastName || payload.name || 'Contact',
                      email: payload.email || context.email || null,
                      phone: payload.phone || context.phone || null,
                      jobTitle: payload.jobTitle || null,
                      assignedUserId: actorId,
                      createdById: actorId,
                    },
                  });
                  createdRecordId = rec.id;
                }
                break;
              }
              case 'deals': {
                const dealNumber = await nextAutoNumber(tenantId, 'deals', 'OPP-');
                let accId = payload.accountId || context.accountId;
                if (!accId) {
                  const firstAcc = await tx.account.findFirst({ where: { tenantId }, select: { id: true } });
                  accId = firstAcc?.id;
                }
                if (accId) {
                  const rec = await tx.deal.create({
                    data: {
                      tenantId,
                      dealNumber,
                      accountId: accId,
                      dealName: payload.dealName || payload.title || 'Automated Opportunity',
                      amount: Number(payload.amount || context.amount || 0),
                      stage: payload.stage || 'qualification',
                      closingDate: new Date(Date.now() + 30 * 86400000),
                      assignedUserId: actorId,
                      createdById: actorId,
                    },
                  });
                  createdRecordId = rec.id;
                }
                break;
              }
              case 'projects': {
                const code = await nextAutoNumber(tenantId, 'projects', 'PRJ-');
                const rec = await tx.project.create({
                  data: {
                    tenantId,
                    code,
                    title: payload.title || payload.name || 'Automated Project',
                    description: payload.description || `Provisioned by workflow ${workflow.title || workflow.id}`,
                    ownerId: actorId,
                    accountId: payload.accountId || context.accountId || null,
                    dealId: payload.dealId || context.dealId || (context.moduleName === 'deals' ? context.entityId : null),
                  },
                });
                createdRecordId = rec.id;
                break;
              }
              case 'tasks': {
                let prjId = payload.projectId || context.projectId || context.linkedProjectId;
                if (!prjId) {
                  const firstPrj = await tx.project.findFirst({ where: { tenantId }, select: { id: true } });
                  prjId = firstPrj?.id;
                }
                if (prjId) {
                  const rec = await tx.task.create({
                    data: {
                      tenantId,
                      projectId: prjId,
                      title: payload.title || payload.name || 'Automated Task',
                      description: payload.description || 'Generated by workflow engine',
                      creatorId: actorId,
                      assigneeId: payload.assigneeId || actorId,
                      status: payload.status || 'todo',
                      priority: payload.priority || 'medium',
                    },
                  });
                  createdRecordId = rec.id;
                }
                break;
              }
              case 'catalog': {
                const sku = payload.sku || (await nextAutoNumber(tenantId, 'catalog', 'SKU-'));
                const rec = await tx.productOrService.create({
                  data: {
                    tenantId,
                    sku,
                    name: payload.name || payload.title || 'Automated Catalog Item',
                    type: payload.type || 'service',
                    unitPrice: Number(payload.unitPrice || payload.amount || 0),
                    category: payload.category || 'Advisory',
                  },
                });
                createdRecordId = rec.id;
                break;
              }
              case 'quotes': {
                const quoteNumber = await nextAutoNumber(tenantId, 'quotes', 'QT-');
                const subtotal = Number(payload.subtotalExclVat || payload.amount || 0);
                const vat = Number((subtotal * 0.15).toFixed(2));
                const rec = await tx.quote.create({
                  data: {
                    tenantId,
                    quoteNumber,
                    title: payload.title || 'Automated Commercial Quote',
                    status: payload.status || 'draft',
                    accountId: payload.accountId || context.accountId || null,
                    dealId: payload.dealId || (context.moduleName === 'deals' ? context.entityId : null),
                    subtotal,
                    taxTotal: vat,
                    grandTotal: subtotal + vat,
                  },
                });
                createdRecordId = rec.id;
                break;
              }
              case 'invoices': {
                const invoiceNumber = await nextAutoNumber(tenantId, 'invoices', 'INV-');
                const subtotal = Number(payload.subtotalExclVat || payload.totalInclVat || payload.amount || 0);
                const vat = Number((subtotal * 0.15).toFixed(2));
                const rec = await tx.taxInvoice.create({
                  data: {
                    tenantId,
                    invoiceNumber,
                    status: payload.status || 'DRAFT',
                    accountId: payload.accountId || context.accountId || null,
                    projectId: payload.projectId || context.projectId || null,
                    subtotalExclVat: subtotal,
                    vatAmount: vat,
                    totalInclVat: subtotal + vat,
                    dueDate: new Date(Date.now() + 30 * 86400000),
                  },
                });
                createdRecordId = rec.id;
                break;
              }
              case 'bookings': {
                const start = payload.startTime ? new Date(payload.startTime) : new Date(Date.now() + 86400000);
                const end = new Date(start.getTime() + Number(payload.durationMinutes || 30) * 60000);
                const rec = await tx.booking.create({
                  data: {
                    tenantId,
                    hostUserId: actorId,
                    title: payload.title || 'Automated Client Session',
                    startTime: start,
                    endTime: end,
                    durationMinutes: Number(payload.durationMinutes || 30),
                    guestName: payload.guestName || context.guestName || context.firstName || 'Client',
                    guestEmail: payload.guestEmail || context.email || 'client@example.com',
                    locationType: payload.locationType || 'google_meet',
                    status: 'scheduled',
                  },
                });
                createdRecordId = rec.id;
                break;
              }
              case 'social': {
                const rec = await tx.socialInteraction.create({
                  data: {
                    tenantId,
                    platform: payload.platform || 'twitter',
                    externalId: `wf-soc-${Date.now()}`,
                    authorName: payload.authorName || 'Workflow Bot',
                    authorHandle: payload.authorHandle || '@workflow',
                    content: payload.content || payload.description || 'Automated social log',
                    status: payload.status || 'new',
                    urgency: payload.urgency || 'medium',
                  },
                });
                createdRecordId = rec.id;
                break;
              }
            }
          });
        } catch (dbErr: any) {
          console.warn(`[WorkflowRunner] action_create_record (${targetModule}) warning:`, dbErr.message);
        }

        actionsPerformed.push({
          nodeId: currentNode.id,
          type: 'action_create_record',
          details: { module: targetModule, recordId: createdRecordId, mappedFields: payload },
        });
      }

      // 2b. Action: Trigger Project Template (Instantiates Project + Milestones + Tasks + Subtasks)
      if (currentNode.type === 'action_trigger_project_template') {
        const templateId = resolveMergeTags(String(currentNode.data?.templateId || ''), context).trim();
        const templateName = String(currentNode.data?.templateName || '');
        const resolvedTitle = currentNode.data?.projectTitle
          ? resolveMergeTags(String(currentNode.data.projectTitle), context).trim()
          : '';
        const resolvedDescription = currentNode.data?.projectDescription
          ? resolveMergeTags(String(currentNode.data.projectDescription), context).trim()
          : '';
        const resolvedAccountId = currentNode.data?.linkAccountId
          ? resolveMergeTags(String(currentNode.data.linkAccountId), context).trim()
          : context.accountId || null;
        const resolvedDealId = currentNode.data?.linkDealId
          ? resolveMergeTags(String(currentNode.data.linkDealId), context).trim()
          : context.dealId || (context.moduleName === 'deals' ? context.entityId || context.id : null);
        const ownerId =
          currentNode.data?.ownerId || context.assignedUserId || context.userId || undefined;

        let createdProjectId: string | undefined;
        let createdProjectTitle = resolvedTitle || templateName || 'Templated Project';
        let milestonesCreated = 0;
        let tasksCreated = 0;
        let executionStatus = 'simulated_or_offline';

        if (templateId && !eventPayload._dryRun) {
          try {
            const instantiated = await instantiateProjectTemplate(tenantId, templateId, {
              title: resolvedTitle || undefined,
              description: resolvedDescription || undefined,
              ownerId,
              accountId: resolvedAccountId || null,
              dealId: resolvedDealId || null,
            });
            createdProjectId = instantiated.project.id;
            createdProjectTitle = instantiated.project.title;
            milestonesCreated = instantiated.milestonesCreated;
            tasksCreated = instantiated.tasksCreated;
            executionStatus = 'instantiated';

            // Expose newly created projectId to downstream DAG nodes
            context.projectId = createdProjectId;
            context.linkedProjectId = createdProjectId;

            try {
              broadcastToTenant(tenantId, 'project:created', {
                projectId: createdProjectId,
                title: createdProjectTitle,
                sourceTemplateId: templateId,
                workflowId: workflow.id,
              });
            } catch {
              // Ignore if Socket.io is uninitialized
            }
          } catch (tmplErr: any) {
            executionStatus = `warning:${tmplErr.message}`;
            console.warn(
              `[WorkflowRunner] action_trigger_project_template (${templateId}) warning:`,
              tmplErr.message
            );
          }
        }

        actionsPerformed.push({
          nodeId: currentNode.id,
          type: 'action_trigger_project_template',
          details: {
            templateId,
            templateName: templateName || undefined,
            projectId: createdProjectId,
            projectTitle: createdProjectTitle,
            milestonesCreated,
            tasksCreated,
            status: executionStatus,
          },
        });
      }

      // 3. Action: Send Email
      if (currentNode.type === 'action_send_email') {
        const recipient = resolveMergeTags(
          currentNode.data?.to || currentNode.data?.recipientField || '',
          context
        );
        const templateId = currentNode.data?.templateId || 'tmpl_default';
        let subject = resolveMergeTags(currentNode.data?.subject || 'Workflow Alert', context);
        let bodyHtml = resolveMergeTags(currentNode.data?.bodyHtml || '', context);

        if (templateId && templateId !== 'tmpl_default') {
          try {
            const tmpl = await prisma.emailTemplate.findFirst({
              where: { id: templateId, tenantId },
            });
            if (tmpl) {
              if (!currentNode.data?.subject) subject = resolveMergeTags(tmpl.subject, context);
              if (!bodyHtml) bodyHtml = resolveMergeTags(tmpl.htmlBody || tmpl.bodyHtml || '', context);
            }
          } catch {
            // Non-blocking in offline test mode
          }
        }

        try {
          if (process.env.ENABLE_WORKERS === 'true' && process.env.REDIS_URL && emailQueue && typeof emailQueue.add === 'function') {
            await emailQueue.add('send_email', {
              tenantId,
              to: recipient,
              subject,
              bodyHtml: bodyHtml || `<p>${subject}</p>`,
              templateKey: templateId,
              templateVariables: context,
            });
          }
        } catch (e: any) {
          console.warn('[WorkflowRunner] emailQueue add warning:', e.message);
        }

        actionsPerformed.push({
          nodeId: currentNode.id,
          type: 'action_send_email',
          details: { recipient, templateId, subject },
        });
      }

      // 4. Action: Send Real-Time Notification
      if (currentNode.type === 'action_send_notification') {
        const title = resolveMergeTags(currentNode.data?.title || 'Automation Alert', context);
        const message = resolveMergeTags(
          currentNode.data?.message || `Workflow "${workflow.title || workflow.name || workflow.id}" triggered.`,
          context
        );
        const severity = currentNode.data?.severity || 'info';
        const channel = currentNode.data?.channel || 'in_app';

        try {
          broadcastToTenant(tenantId, 'workflow:notification', {
            workflowId: workflow.id,
            title,
            message,
            severity,
            channel,
            moduleName: context.moduleName,
            entityId: context.entityId || context.id,
            timestamp: new Date().toISOString(),
          });
        } catch {
          // Ignore if Socket.io is uninitialized
        }

        if (context.entityId && context.moduleName) {
          prisma.entityActivityLog
            .create({
              data: {
                tenantId,
                moduleName: String(context.moduleName),
                entityId: String(context.entityId),
                action: 'workflow_notification',
                userId: String(context.userId || 'usr-system'),
                description: `[${severity.toUpperCase()}] ${title}: ${message}`,
              },
            })
            .catch(() => { });
        }

        actionsPerformed.push({
          nodeId: currentNode.id,
          type: 'action_send_notification',
          details: { title, message, severity, channel },
        });
      }

      // 5. Action: Create Task
      if (currentNode.type === 'action_create_task') {
        const taskTitle = resolveMergeTags(
          currentNode.data?.taskTitle || currentNode.data?.title || 'Workflow Task',
          context
        );
        const dueInDays = Number(currentNode.data?.dueInDays || 2);
        const dueDate = new Date(Date.now() + dueInDays * 86400000);
        let createdTaskId: string | undefined;

        try {
          await withTenantTx(tenantId, async (tx) => {
            let projectId = currentNode.data?.projectId || context.projectId || context.linkedProjectId;
            if (!projectId) {
              const firstProject = await tx.project.findFirst({ where: { tenantId }, select: { id: true } });
              projectId = firstProject?.id;
            }
            const defaultUser = await tx.user.findFirst({ where: { tenantId }, select: { id: true } });
            const creatorId = context.userId || defaultUser?.id || 'usr-system';
            const assigneeId = currentNode.data?.assigneeId || context.assignedUserId || context.userId || defaultUser?.id || null;

            if (projectId) {
              const createdTask = await tx.task.create({
                data: {
                  tenantId,
                  projectId,
                  title: taskTitle,
                  description: resolveMergeTags(
                    currentNode.data?.description || `Generated by workflow ${workflow.title || workflow.name || workflow.id}`,
                    context
                  ),
                  priority: currentNode.data?.priority || 'medium',
                  status: 'todo',
                  creatorId,
                  assigneeId,
                  dueDate,
                  relatedEntityType: context.moduleName || null,
                  relatedEntityId: context.entityId || context.id || null,
                },
              });
              createdTaskId = createdTask.id;
            }
          });
        } catch (taskErr: any) {
          console.warn('[WorkflowRunner] action_create_task warning:', taskErr.message);
        }

        actionsPerformed.push({
          nodeId: currentNode.id,
          type: 'action_create_task',
          details: { taskId: createdTaskId, title: taskTitle, priority: currentNode.data?.priority || 'medium' },
        });
      }

      // 6. Action: Universal Update Field (All 11 Modules + Custom Fields)
      if (currentNode.type === 'action_update_field') {
        const targetField = String(currentNode.data?.targetField || '').trim();
        const rawNewValue = resolveMergeTags(String(currentNode.data?.newValue ?? ''), context);
        const entityId = context.entityId || context.id;
        const mod = (currentNode.data?.targetModule || context.moduleName || workflow.targetModule) as SupportedModuleKey;

        // Mutate in-memory context so downstream DAG nodes observe the updated value immediately
        if (targetField) {
          if (targetField.startsWith('customFields.')) {
            const cfKey = targetField.slice('customFields.'.length);
            context.customFields = { ...(context.customFields || {}), [cfKey]: rawNewValue };
          } else {
            context[targetField] = rawNewValue;
          }
        }

        if (targetField && entityId && mod) {
          try {
            await withTenantTx(tenantId, async (tx) => {
              const isCustomField = targetField.startsWith('customFields.');
              const cfKey = isCustomField ? targetField.slice('customFields.'.length) : '';

              const coerceNumericIfApplicable = (field: string, val: string): any => {
                if (['amount', 'probability', 'annualRevenue', 'unitPrice', 'costPrice', 'estimatedHours', 'progress'].includes(field)) {
                  const n = Number(val);
                  return Number.isFinite(n) ? n : 0;
                }
                return val;
              };

              const finalVal = coerceNumericIfApplicable(targetField, rawNewValue);

              switch (mod) {
                case 'leads': {
                  const existing = await tx.lead.findFirst({ where: { id: entityId, tenantId } });
                  if (existing) {
                    await tx.lead.update({
                      where: { id: entityId },
                      data: isCustomField
                        ? { customFields: { ...((existing.customFields as any) || {}), [cfKey]: rawNewValue } }
                        : { [targetField]: finalVal },
                    });
                  }
                  break;
                }
                case 'accounts': {
                  const existing = await tx.account.findFirst({ where: { id: entityId, tenantId } });
                  if (existing) {
                    await tx.account.update({
                      where: { id: entityId },
                      data: isCustomField
                        ? { customFields: { ...((existing.customFields as any) || {}), [cfKey]: rawNewValue } }
                        : { [targetField]: finalVal },
                    });
                  }
                  break;
                }
                case 'contacts': {
                  const existing = await tx.contact.findFirst({ where: { id: entityId, tenantId } });
                  if (existing) {
                    await tx.contact.update({
                      where: { id: entityId },
                      data: isCustomField
                        ? { customFields: { ...((existing.customFields as any) || {}), [cfKey]: rawNewValue } }
                        : { [targetField]: finalVal },
                    });
                  }
                  break;
                }
                case 'deals': {
                  const existing = await tx.deal.findFirst({ where: { id: entityId, tenantId } });
                  if (existing) {
                    await tx.deal.update({
                      where: { id: entityId },
                      data: isCustomField
                        ? { customFields: { ...((existing.customFields as any) || {}), [cfKey]: rawNewValue } }
                        : { [targetField]: finalVal },
                    });
                  }
                  break;
                }
                case 'tasks': {
                  const existing = await tx.task.findFirst({ where: { id: entityId, tenantId } });
                  if (existing) {
                    await tx.task.update({
                      where: { id: entityId },
                      data: isCustomField
                        ? { customFields: { ...((existing.customFields as any) || {}), [cfKey]: rawNewValue } }
                        : { [targetField]: finalVal },
                    });
                  }
                  break;
                }
                case 'projects': {
                  if (isCustomField) {
                    await saveEntityCustomFields(tenantId, 'projects', entityId, { [cfKey]: rawNewValue }, 'workflow');
                  } else {
                    await tx.project.updateMany({
                      where: { id: entityId, tenantId },
                      data: { [targetField]: finalVal },
                    });
                  }
                  break;
                }
                case 'catalog': {
                  if (isCustomField) {
                    await saveEntityCustomFields(tenantId, 'catalog', entityId, { [cfKey]: rawNewValue }, 'workflow');
                  } else {
                    await tx.productOrService.updateMany({
                      where: { id: entityId, tenantId },
                      data: { [targetField]: finalVal },
                    });
                  }
                  break;
                }
                case 'quotes': {
                  if (!isCustomField) {
                    await tx.quote.updateMany({
                      where: { id: entityId, tenantId },
                      data: { [targetField]: finalVal },
                    });
                  }
                  break;
                }
                case 'invoices': {
                  if (!isCustomField) {
                    await tx.taxInvoice.updateMany({
                      where: { id: entityId, tenantId },
                      data: { [targetField]: finalVal },
                    });
                  }
                  break;
                }
                case 'bookings': {
                  const existing = await tx.booking.findFirst({ where: { id: entityId, tenantId } });
                  if (existing) {
                    await tx.booking.update({
                      where: { id: entityId },
                      data: isCustomField
                        ? { customAnswers: { ...((existing.customAnswers as any) || {}), [cfKey]: rawNewValue } }
                        : { [targetField]: finalVal },
                    });
                  }
                  break;
                }
                case 'social': {
                  if (isCustomField) {
                    await saveEntityCustomFields(tenantId, 'social', entityId, { [cfKey]: rawNewValue }, 'workflow');
                  } else {
                    await tx.socialInteraction.updateMany({
                      where: { id: entityId, tenantId },
                      data: { [targetField]: finalVal },
                    });
                  }
                  break;
                }
              }
            });
          } catch (updErr: any) {
            console.warn(`[WorkflowRunner] action_update_field (${mod}.${targetField}) warning:`, updErr.message);
          }
        }

        actionsPerformed.push({
          nodeId: currentNode.id,
          type: 'action_update_field',
          details: { module: mod, targetField, newValue: rawNewValue },
        });
      }

      // 7. Action: Call Outbound Webhook (SSRF-guarded with graceful offline resilience)
      if (currentNode.type === 'action_call_webhook') {
        const webhookUrl = resolveMergeTags(currentNode.data?.url || '', context);
        const method = String(currentNode.data?.method || 'POST').toUpperCase();
        const payloadStr = resolveMergeTags(
          currentNode.data?.payloadTemplate || JSON.stringify(context),
          context
        );

        let deliveryStatus = 'simulated_or_offline';
        let httpStatus: number | undefined;

        if (
          webhookUrl &&
          isSafeOutboundWebhookUrl(webhookUrl) &&
          !webhookUrl.includes('webhook.site/test') &&
          !webhookUrl.includes('example.com') &&
          !eventPayload._dryRun
        ) {
          try {
            const response = await fetch(webhookUrl, {
              method,
              headers: {
                'Content-Type': 'application/json',
                'User-Agent': 'Shogun-Workflow-Engine/2.0',
                ...(currentNode.data?.headers || {}),
              },
              body: method !== 'GET' && method !== 'HEAD' ? payloadStr : undefined,
              signal: AbortSignal.timeout(4000),
            });
            httpStatus = response.status;
            deliveryStatus = response.ok ? 'delivered' : `http_${response.status}`;
          } catch {
            deliveryStatus = 'network_unreachable_queued';
          }
        } else if (webhookUrl && !isSafeOutboundWebhookUrl(webhookUrl)) {
          deliveryStatus = 'blocked_ssrf_policy';
        }

        actionsPerformed.push({
          nodeId: currentNode.id,
          type: 'action_call_webhook',
          details: { url: webhookUrl, method, payload: payloadStr, deliveryStatus, httpStatus },
        });
      }

      // Enqueue ALL outgoing edges to support parallel branch fan-out
      for (const edge of outgoingEdges) {
        if (edge.target && !visited.has(edge.target)) {
          bfsQueue.push(edge.target);
        }
      }
    }

    const completedAt = new Date().toISOString();
    const durationMs = Date.now() - startedAtMs;

    // Non-blocking persistent execution log in AuditTrailEntry
    if (workflow.id && !String(workflow.id).startsWith('wf_test_')) {
      withTenantTx(tenantId, (tx) =>
        insertChainedAuditTrailEntry(tx, {
          tenantId,
          entityType: 'WorkflowRule',
          entityId: String(workflow.id),
          action: 'workflow_executed',
          performedBy: String(context.userId || 'workflow-engine'),
          description: `Executed workflow "${workflow.title || workflow.name || workflow.id}" (${actionsPerformed.length} actions in ${durationMs}ms)`,
          newState: {
            workflowName: workflow.title || workflow.name || workflow.id,
            targetModule: workflow.targetModule || context.moduleName || 'deals',
            triggerType: eventPayload.triggerType || workflow.triggerType || 'manual',
            status: 'success',
            executedNodeIds,
            actionsPerformed,
            durationMs,
            completedAt,
          } as any,
        })
      ).catch(() => { });
    }

    return {
      workflowId: workflow.id,
      executedNodeIds,
      actionsPerformed,
      completedAt,
      status: 'success',
    };
  } catch (err: any) {
    console.error(`[WorkflowRunner] Error executing workflow ${workflow.id}:`, err.message);
    const completedAt = new Date().toISOString();
    const durationMs = Date.now() - startedAtMs;

    if (workflow.id && !String(workflow.id).startsWith('wf_test_')) {
      withTenantTx(tenantId, (tx) =>
        insertChainedAuditTrailEntry(tx, {
          tenantId,
          entityType: 'WorkflowRule',
          entityId: String(workflow.id),
          action: 'workflow_failed',
          performedBy: String(context.userId || 'workflow-engine'),
          description: `Workflow "${workflow.title || workflow.name || workflow.id}" failed: ${err.message}`,
          newState: {
            workflowName: workflow.title || workflow.name || workflow.id,
            targetModule: workflow.targetModule || context.moduleName || 'deals',
            triggerType: eventPayload.triggerType || workflow.triggerType || 'manual',
            status: 'failed',
            executedNodeIds,
            actionsPerformed,
            durationMs,
            error: err.message,
            completedAt,
          } as any,
        })
      ).catch(() => { });
    }

    return {
      workflowId: workflow.id,
      executedNodeIds,
      actionsPerformed,
      completedAt,
      status: 'failed',
      error: err.message,
    };
  }
}

/**
 * Evaluates all active DB WorkflowRules matching (tenantId, targetModule, triggerType)
 */
export async function evaluateMatchingModuleWorkflows(
  tenantId: string,
  targetModule: string,
  triggerType: string,
  payload: Record<string, any>
): Promise<WorkflowExecutionResult[]> {
  if (!tenantId || Number(payload._workflowDepth || 0) >= MAX_WORKFLOW_RECURSION_DEPTH) {
    return [];
  }

  try {
    const activeRules = await prisma.workflowRule.findMany({
      where: {
        tenantId,
        targetModule,
        isActive: true,
      },
    });

    const normalizedIncoming = normalizeTriggerAlias(triggerType);
    const results: WorkflowExecutionResult[] = [];

    for (const rule of activeRules) {
      const graph: any = rule.graphData || {};
      const triggerNode =
        graph.trigger ||
        (Array.isArray(graph.nodes) ? graph.nodes.find((n: any) => n.type === 'event_trigger')?.data : null);

      const ruleTrigger = normalizeTriggerAlias(triggerNode?.event || rule.triggerType);

      // Match exact trigger type (or allow on_stage_change rules to also match when stage/status changed)
      if (ruleTrigger !== normalizedIncoming) {
        continue;
      }

      // Optional targetStage filter on stage/status transitions
      const requiredStage = triggerNode?.targetStage;
      if (requiredStage && normalizedIncoming === 'on_stage_change') {
        const actualNewStage = String(
          payload.newStage ?? payload.newStatus ?? payload.stage ?? payload.status ?? payload.leadStatus ?? ''
        ).toLowerCase();
        if (actualNewStage && actualNewStage !== String(requiredStage).toLowerCase()) {
          continue;
        }
      }

      const res = await executeWorkflow(rule, {
        ...payload,
        tenantId,
        moduleName: targetModule,
        triggerType: normalizedIncoming,
        _workflowDepth: Number(payload._workflowDepth || 0) + 1,
      });
      results.push(res);
    }

    return results;
  } catch (err: any) {
    console.warn(`[WorkflowRunner] evaluateMatchingModuleWorkflows (${targetModule}:${triggerType}) notice:`, err.message);
    return [];
  }
}

/**
 * Universal non-blocking lifecycle event dispatcher across all 11 domain modules.
 * Enqueues to BullMQ when workers + Redis are active; otherwise executes asynchronously in-process.
 */
export function dispatchModuleWorkflowEvent(
  tenantId: string,
  targetModule: SupportedModuleKey,
  triggerType:
    | 'on_create'
    | 'on_update'
    | 'on_stage_change'
    | 'on_delete'
    | 'on_form_submit'
    | 'on_inbound_webhook'
    | 'time_based_cron',
  payload: Record<string, any>
): void {
  if (!tenantId || Number(payload._workflowDepth || 0) >= MAX_WORKFLOW_RECURSION_DEPTH) {
    return;
  }

  const enrichedPayload = {
    ...payload,
    tenantId,
    moduleName: targetModule,
    triggerType,
  };

  if (process.env.ENABLE_WORKERS === 'true' && process.env.REDIS_URL) {
    getWorkflowQueue()
      .add('module.lifecycle_event', {
        tenantId,
        targetModule,
        triggerType,
        payload: enrichedPayload,
      })
      .catch(() => {
        void evaluateMatchingModuleWorkflows(tenantId, targetModule, triggerType, enrichedPayload);
      });
    return;
  }

  void evaluateMatchingModuleWorkflows(tenantId, targetModule, triggerType, enrichedPayload);
}
