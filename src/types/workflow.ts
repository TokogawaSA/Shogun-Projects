import {
  SupportedModule,
  WorkflowTriggerType,
  WorkflowCondition,
  WorkflowRule,
} from './settings';

/**
 * Canonical Workflow Intermediate Representation (IR) Schema
 * Single source of truth for Visual DAG Canvas & Multi-Module Execution Engine
 */

export type WorkflowNodeType =
  | 'event_trigger'
  | 'condition'
  | 'action_create_record'
  | 'action_trigger_project_template'
  | 'action_update_field'
  | 'action_create_task'
  | 'action_send_email'
  | 'action_send_notification'
  | 'action_call_webhook'
  | 'delay_timer';

export interface WorkflowTriggerNodeData {
  id?: string;
  type?: 'event_trigger';
  module: SupportedModule;
  event: WorkflowTriggerType;
  fromStage?: string;
  targetStage?: string;
  cronExpression?: string;
  label?: string;
}

export interface WorkflowConditionNodeData {
  label?: string;
  logicalOperator: 'AND' | 'OR';
  rules: WorkflowCondition[];
  description?: string;
}

export interface WorkflowActionCreateRecordData {
  label?: string;
  targetModule: SupportedModule;
  mapping: Record<string, string>;
}

export interface WorkflowActionTriggerProjectTemplateData {
  label?: string;
  templateId: string;
  templateName?: string;
  projectTitle?: string;
  projectDescription?: string;
  ownerId?: string;
  linkAccountId?: string;
  linkDealId?: string;
}

export interface WorkflowActionUpdateFieldData {
  label?: string;
  targetModule?: SupportedModule | 'self';
  targetField: string;
  newValue: string;
}

export interface WorkflowActionCreateTaskData {
  label?: string;
  taskTitle: string;
  description?: string;
  dueInDays: number;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  assignedUserId?: string;
  projectId?: string;
}

export interface WorkflowActionSendEmailData {
  label?: string;
  templateId?: string;
  to: string;
  subject?: string;
  bodyHtml?: string;
}

export interface WorkflowActionSendNotificationData {
  label?: string;
  channel?: 'in_app' | 'team_broadcast' | 'admin_alert';
  recipientRole?: string;
  title: string;
  message: string;
  severity?: 'info' | 'success' | 'warning' | 'urgent';
}

export interface WorkflowActionCallWebhookData {
  label?: string;
  url: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH';
  headers?: Record<string, string>;
  payloadTemplate?: string;
}

export interface WorkflowDelayData {
  label?: string;
  duration: number;
  unit: 'minutes' | 'hours' | 'days';
}

export type WorkflowNodeData =
  | WorkflowTriggerNodeData
  | WorkflowConditionNodeData
  | WorkflowActionCreateRecordData
  | WorkflowActionTriggerProjectTemplateData
  | WorkflowActionUpdateFieldData
  | WorkflowActionCreateTaskData
  | WorkflowActionSendEmailData
  | WorkflowActionSendNotificationData
  | WorkflowActionCallWebhookData
  | WorkflowDelayData
  | Record<string, any>;

export interface WorkflowCanvasNode {
  id: string;
  type: WorkflowNodeType;
  position: { x: number; y: number };
  data: WorkflowNodeData;
}

export interface WorkflowCanvasEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: 'true' | 'false' | string;
  targetHandle?: string;
  label?: string;
}

export interface WorkflowIR {
  id: string;
  targetModule: SupportedModule;
  triggerType: WorkflowTriggerType;
  trigger: WorkflowTriggerNodeData;
  nodes: WorkflowCanvasNode[];
  edges: WorkflowCanvasEdge[];
}

export interface WorkflowPreset {
  id: string;
  name: string;
  description: string;
  category: string;
  targetModule: SupportedModule;
  triggerType: WorkflowTriggerType;
  nodes: WorkflowCanvasNode[];
  edges: WorkflowCanvasEdge[];
}

/**
 * Curated Cross-Module Quick-Start DAG Templates
 */
export const WORKFLOW_PRESETS: WorkflowPreset[] = [
  {
    id: 'preset_deal_closed_won_delivery',
    name: 'Closed-Won Deal -> Provision Project, Task & Welcome Email',
    description:
      'When a Deal moves to Closed Won over 10,000, provision a delivery Project, assign a kickoff Task, and email the client.',
    category: 'CRM -> Delivery',
    targetModule: 'deals',
    triggerType: 'on_stage_change',
    nodes: [
      {
        id: 'node_trigger',
        type: 'event_trigger',
        position: { x: 280, y: 40 },
        data: {
          module: 'deals',
          event: 'on_stage_change',
          targetStage: 'closed_won',
          label: 'When Deal Stage -> Closed Won',
        },
      },
      {
        id: 'node_cond_value',
        type: 'condition',
        position: { x: 265, y: 180 },
        data: {
          logicalOperator: 'AND',
          rules: [
            { field: 'stage', operator: 'equals', value: 'closed_won' },
            { field: 'amount', operator: 'greater_than', value: 10000 },
          ],
          description: 'Closed Won & Enterprise Value > 10,000',
        },
      },
      {
        id: 'node_create_proj',
        type: 'action_create_record',
        position: { x: 60, y: 370 },
        data: {
          label: 'Provision Delivery Project',
          targetModule: 'projects',
          mapping: {
            title: '{{dealName}} - Delivery Workspace',
            description: 'Auto-provisioned from won deal {{dealNumber}} (Value: {{amount}})',
          },
        },
      },
      {
        id: 'node_send_welcome',
        type: 'action_send_email',
        position: { x: 340, y: 370 },
        data: {
          label: 'Send Client Welcome Email',
          to: '{{contact.email}}',
          subject: 'Welcome aboard! Kickoff for {{dealName}}',
          templateId: 'tmpl_standard_welcome',
        },
      },
      {
        id: 'node_std_task',
        type: 'action_create_task',
        position: { x: 560, y: 370 },
        data: {
          label: 'Standard Onboarding Task',
          taskTitle: 'Standard onboarding checklist for {{dealName}}',
          dueInDays: 3,
          priority: 'medium',
        },
      },
    ],
    edges: [
      { id: 'e-1', source: 'node_trigger', target: 'node_cond_value' },
      { id: 'e-2', source: 'node_cond_value', target: 'node_create_proj', sourceHandle: 'true', label: 'TRUE' },
      { id: 'e-3', source: 'node_cond_value', target: 'node_send_welcome', sourceHandle: 'true', label: 'TRUE' },
      { id: 'e-4', source: 'node_cond_value', target: 'node_std_task', sourceHandle: 'false', label: 'FALSE' },
    ],
  },
  {
    id: 'preset_lead_hot_qualification',
    name: 'Hot Inbound Lead -> Instant Alert + 24h Follow-Up Task',
    description:
      'Routes high-priority or hot leads to an immediate in-app alert and schedules an urgent qualification call task.',
    category: 'Lead Velocity',
    targetModule: 'leads',
    triggerType: 'on_create',
    nodes: [
      {
        id: 'node_trigger',
        type: 'event_trigger',
        position: { x: 260, y: 40 },
        data: {
          module: 'leads',
          event: 'on_create',
          label: 'On New Lead Created',
        },
      },
      {
        id: 'node_cond_hot',
        type: 'condition',
        position: { x: 250, y: 180 },
        data: {
          logicalOperator: 'OR',
          rules: [
            { field: 'rating', operator: 'equals', value: 'hot' },
            { field: 'annualRevenue', operator: 'greater_than', value: 250000 },
          ],
          description: 'Rating is Hot OR Revenue > 250k',
        },
      },
      {
        id: 'node_notify_sales',
        type: 'action_send_notification',
        position: { x: 100, y: 360 },
        data: {
          label: 'Broadcast Hot Lead Alert',
          channel: 'team_broadcast',
          title: 'Hot Lead Captured: {{company}}',
          message: '{{firstName}} {{lastName}} ({{email}}) requires SLA response.',
          severity: 'urgent',
        },
      },
      {
        id: 'node_qual_task',
        type: 'action_create_task',
        position: { x: 400, y: 360 },
        data: {
          label: 'Create SLA Discovery Task',
          taskTitle: 'SLA Qualification Call: {{firstName}} {{lastName}} ({{company}})',
          dueInDays: 1,
          priority: 'urgent',
        },
      },
    ],
    edges: [
      { id: 'e-1', source: 'node_trigger', target: 'node_cond_hot' },
      { id: 'e-2', source: 'node_cond_hot', target: 'node_notify_sales', sourceHandle: 'true' },
      { id: 'e-3', source: 'node_cond_hot', target: 'node_qual_task', sourceHandle: 'true' },
    ],
  },
  {
    id: 'preset_quote_approved_invoice',
    name: 'Approved Quote -> Auto-Generate Draft Tax Invoice & Notify Billing',
    description:
      'Automatically creates a draft SARS Tax Invoice and notifies finance whenever a commercial Quote status becomes approved.',
    category: 'Quote-to-Cash',
    targetModule: 'quotes',
    triggerType: 'on_stage_change',
    nodes: [
      {
        id: 'node_trigger',
        type: 'event_trigger',
        position: { x: 260, y: 40 },
        data: {
          module: 'quotes',
          event: 'on_stage_change',
          targetStage: 'approved',
          label: 'When Quote Status -> Approved',
        },
      },
      {
        id: 'node_cond_approved',
        type: 'condition',
        position: { x: 250, y: 180 },
        data: {
          logicalOperator: 'AND',
          rules: [{ field: 'status', operator: 'equals', value: 'approved' }],
          description: 'Status equals approved',
        },
      },
      {
        id: 'node_create_inv',
        type: 'action_create_record',
        position: { x: 120, y: 360 },
        data: {
          label: 'Create Draft Tax Invoice',
          targetModule: 'invoices',
          mapping: {
            accountId: '{{accountId}}',
            projectId: '{{projectId}}',
            quoteId: '{{id}}',
            subtotalExclVat: '{{subtotalExclVat}}',
            vatAmount: '{{vatAmount}}',
            totalInclVat: '{{totalInclVat}}',
          },
        },
      },
      {
        id: 'node_notify_fin',
        type: 'action_send_notification',
        position: { x: 410, y: 360 },
        data: {
          label: 'Alert Finance Desk',
          channel: 'admin_alert',
          title: 'Quote {{quoteNumber}} Approved',
          message: 'Draft Tax Invoice generated for {{title}} ({{totalInclVat}} {{currency}}).',
          severity: 'success',
        },
      },
    ],
    edges: [
      { id: 'e-1', source: 'node_trigger', target: 'node_cond_approved' },
      { id: 'e-2', source: 'node_cond_approved', target: 'node_create_inv', sourceHandle: 'true' },
      { id: 'e-3', source: 'node_cond_approved', target: 'node_notify_fin', sourceHandle: 'true' },
    ],
  },
  {
    id: 'preset_social_crisis_escalation',
    name: 'Critical Social Mention -> Escalate Task + Create CRM Lead + Webhook',
    description:
      'Triages negative or critical-urgency social mentions by spinning up an urgent support task and dispatching an external Slack/Teams webhook.',
    category: 'Social Triage',
    targetModule: 'social',
    triggerType: 'on_create',
    nodes: [
      {
        id: 'node_trigger',
        type: 'event_trigger',
        position: { x: 260, y: 40 },
        data: {
          module: 'social',
          event: 'on_create',
          label: 'On Inbound Social Mention',
        },
      },
      {
        id: 'node_cond_urgent',
        type: 'condition',
        position: { x: 250, y: 180 },
        data: {
          logicalOperator: 'OR',
          rules: [
            { field: 'urgency', operator: 'equals', value: 'critical' },
            { field: 'sentiment', operator: 'equals', value: 'negative' },
          ],
          description: 'Critical urgency OR Negative sentiment',
        },
      },
      {
        id: 'node_esc_task',
        type: 'action_create_task',
        position: { x: 100, y: 360 },
        data: {
          label: 'Escalate Support Task',
          taskTitle: '[{{platform}}] Urgent Social Triage: {{authorHandle}}',
          description: '{{content}}',
          dueInDays: 1,
          priority: 'urgent',
        },
      },
      {
        id: 'node_webhook_alert',
        type: 'action_call_webhook',
        position: { x: 400, y: 360 },
        data: {
          label: 'Dispatch Incident Webhook',
          url: 'https://hooks.example.com/social-incidents',
          method: 'POST',
          payloadTemplate:
            '{"platform":"{{platform}}","author":"{{authorHandle}}","urgency":"{{urgency}}","content":"{{content}}"}',
        },
      },
    ],
    edges: [
      { id: 'e-1', source: 'node_trigger', target: 'node_cond_urgent' },
      { id: 'e-2', source: 'node_cond_urgent', target: 'node_esc_task', sourceHandle: 'true' },
      { id: 'e-3', source: 'node_cond_urgent', target: 'node_webhook_alert', sourceHandle: 'true' },
    ],
  },
  {
    id: 'preset_booking_confirmed_prep',
    name: 'New Client Booking -> Prep Task + Delayed Reminder Email',
    description:
      'Creates a pre-meeting briefing task when a booking is scheduled, waits 1 day, and sends a confirmation/reminder email.',
    category: 'Scheduler',
    targetModule: 'bookings',
    triggerType: 'on_create',
    nodes: [
      {
        id: 'node_trigger',
        type: 'event_trigger',
        position: { x: 260, y: 40 },
        data: {
          module: 'bookings',
          event: 'on_create',
          label: 'On Booking Scheduled',
        },
      },
      {
        id: 'node_prep_task',
        type: 'action_create_task',
        position: { x: 110, y: 200 },
        data: {
          label: 'Create Briefing Task',
          taskTitle: 'Prepare agenda for {{title}} with {{guestName}}',
          dueInDays: 1,
          priority: 'high',
        },
      },
      {
        id: 'node_delay',
        type: 'delay_timer',
        position: { x: 410, y: 200 },
        data: {
          label: 'Wait Before Reminder',
          duration: 24,
          unit: 'hours',
        },
      },
      {
        id: 'node_email_guest',
        type: 'action_send_email',
        position: { x: 410, y: 360 },
        data: {
          label: 'Send Guest Reminder',
          to: '{{guestEmail}}',
          subject: 'Reminder: {{title}}',
          bodyHtml: '<p>Hi {{guestName}}, looking forward to your session: <strong>{{title}}</strong>.</p>',
        },
      },
    ],
    edges: [
      { id: 'e-1', source: 'node_trigger', target: 'node_prep_task' },
      { id: 'e-2', source: 'node_trigger', target: 'node_delay' },
      { id: 'e-3', source: 'node_delay', target: 'node_email_guest' },
    ],
  },
];

/**
 * Ensures any WorkflowRule (including legacy linear rules) has a valid canonical DAG `graphData`
 * and derives summary `conditions` / `actions` arrays for table badges without losing DAG fidelity.
 */
export function ensureWorkflowGraphIR(rule: Partial<WorkflowRule>): WorkflowIR {
  const targetModule: SupportedModule = (rule.targetModule as SupportedModule) || 'deals';
  const triggerType: WorkflowTriggerType = rule.triggerType || 'on_stage_change';

  if (rule.graphData?.nodes && Array.isArray(rule.graphData.nodes) && rule.graphData.nodes.length > 0) {
    const existingTriggerNode = rule.graphData.nodes.find((n: any) => n.type === 'event_trigger');
    const trigger: WorkflowTriggerNodeData = {
      id: existingTriggerNode?.id || rule.graphData.trigger?.id || 'node_trigger',
      type: 'event_trigger',
      module: existingTriggerNode?.data?.module || targetModule,
      event: existingTriggerNode?.data?.event || triggerType,
      fromStage: existingTriggerNode?.data?.fromStage || rule.graphData.trigger?.fromStage,
      targetStage: existingTriggerNode?.data?.targetStage || rule.graphData.trigger?.targetStage,
      cronExpression: existingTriggerNode?.data?.cronExpression || rule.graphData.trigger?.cronExpression,
      label: existingTriggerNode?.data?.label || `When ${targetModule} (${triggerType.replace(/_/g, ' ')})`,
    };

    return {
      id: rule.id || `wf_${Date.now()}`,
      targetModule: trigger.module,
      triggerType: trigger.event,
      trigger,
      nodes: rule.graphData.nodes as WorkflowCanvasNode[],
      edges: (rule.graphData.edges || []) as WorkflowCanvasEdge[],
    };
  }

  // Synthesize initial DAG if rule only had legacy conditions/actions or is brand new
  const triggerNodeId = 'node_trigger';
  const trigger: WorkflowTriggerNodeData = {
    id: triggerNodeId,
    type: 'event_trigger',
    module: targetModule,
    event: triggerType,
    label: `When ${targetModule} (${triggerType.replace(/_/g, ' ')})`,
  };

  const nodes: WorkflowCanvasNode[] = [
    {
      id: triggerNodeId,
      type: 'event_trigger',
      position: { x: 260, y: 50 },
      data: trigger,
    },
  ];
  const edges: WorkflowCanvasEdge[] = [];
  let sourceId = triggerNodeId;
  let y = 190;

  if (Array.isArray(rule.conditions) && rule.conditions.length > 0) {
    const condId = 'node_cond_1';
    nodes.push({
      id: condId,
      type: 'condition',
      position: { x: 250, y },
      data: {
        logicalOperator: 'AND',
        rules: rule.conditions,
        description: `${rule.conditions.length} condition rule(s)`,
      },
    });
    edges.push({ id: `e-${sourceId}-${condId}`, source: sourceId, target: condId });
    sourceId = condId;
    y += 170;
  }

  (rule.actions || []).forEach((act, idx) => {
    const actId = `node_act_${idx + 1}`;
    const cfg = act.config || act;
    let type: WorkflowNodeType = 'action_create_task';
    let data: Record<string, any> = {};

    if (act.type === 'send_email') {
      type = 'action_send_email';
      data = {
        templateId: cfg.templateId || '',
        to: cfg.to || cfg.recipientField || '',
        subject: cfg.subject || '',
        bodyHtml: cfg.bodyHtml || '',
      };
    } else if (act.type === 'update_field') {
      type = 'action_update_field';
      data = {
        targetField: cfg.targetField || cfg.fieldName || 'status',
        newValue: cfg.newValue ?? cfg.value ?? '',
      };
    } else if (act.type === 'create_record') {
      type = 'action_create_record';
      data = {
        targetModule: cfg.targetModule || 'projects',
        mapping: cfg.mapping || {},
      };
    } else if (act.type === 'trigger_project_template') {
      type = 'action_trigger_project_template';
      data = {
        templateId: cfg.templateId || '',
        templateName: cfg.templateName || '',
        projectTitle: cfg.projectTitle || '',
        projectDescription: cfg.projectDescription || '',
        ownerId: cfg.ownerId || '',
        linkAccountId: cfg.linkAccountId || '',
        linkDealId: cfg.linkDealId || '',
      };
    } else if (act.type === 'send_notification') {
      type = 'action_send_notification';
      data = {
        title: cfg.title || 'Workflow Notification',
        message: cfg.message || '',
        channel: cfg.channel || 'in_app',
        severity: cfg.severity || 'info',
      };
    } else if (act.type === 'call_webhook') {
      type = 'action_call_webhook';
      data = {
        url: cfg.url || '',
        method: cfg.method || 'POST',
        payloadTemplate: cfg.payloadTemplate || '',
      };
    } else {
      type = 'action_create_task';
      data = {
        taskTitle: cfg.taskTitle || cfg.title || 'Follow-up Task',
        dueInDays: Number(cfg.dueInDays ?? 2),
        priority: cfg.priority || 'medium',
        description: cfg.description || '',
      };
    }

    nodes.push({
      id: actId,
      type,
      position: { x: 180 + idx * 220, y },
      data,
    });
    edges.push({
      id: `e-${sourceId}-${actId}`,
      source: sourceId,
      target: actId,
      sourceHandle: sourceId.startsWith('node_cond') ? 'true' : undefined,
    });
  });

  return {
    id: rule.id || `wf_${Date.now()}`,
    targetModule: trigger.module,
    triggerType: trigger.event,
    trigger,
    nodes,
    edges,
  };
}

/**
 * Extracts summary badges (conditions & actions) from canonical DAG nodes for list display
 */
export function summarizeGraphIR(nodes: WorkflowCanvasNode[]): {
  triggerModule?: SupportedModule;
  triggerEvent?: WorkflowTriggerType;
  conditions: WorkflowCondition[];
  actions: WorkflowRule['actions'];
} {
  const conditions: WorkflowCondition[] = [];
  const actions: WorkflowRule['actions'] = [];
  let triggerModule: SupportedModule | undefined;
  let triggerEvent: WorkflowTriggerType | undefined;

  for (const n of nodes) {
    const d: any = n.data || {};
    if (n.type === 'event_trigger') {
      if (d.module) triggerModule = d.module;
      if (d.event) triggerEvent = d.event;
    } else if (n.type === 'condition' && Array.isArray(d.rules)) {
      conditions.push(...d.rules);
    } else if (n.type === 'action_send_email') {
      actions.push({ type: 'send_email', config: d });
    } else if (n.type === 'action_create_task') {
      actions.push({ type: 'create_task', config: d });
    } else if (n.type === 'action_update_field') {
      actions.push({ type: 'update_field', config: d });
    } else if (n.type === 'action_create_record') {
      actions.push({ type: 'create_record', config: d });
    } else if (n.type === 'action_trigger_project_template') {
      actions.push({ type: 'trigger_project_template', config: d });
    } else if (n.type === 'action_send_notification') {
      actions.push({ type: 'send_notification', config: d });
    } else if (n.type === 'action_call_webhook') {
      actions.push({ type: 'call_webhook', config: d });
    }
  }

  return { triggerModule, triggerEvent, conditions, actions };
}
