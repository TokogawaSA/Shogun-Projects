import { describe, it, expect } from 'vitest';
import {
  evaluateCondition,
  resolveMergeTags,
  getNestedProperty,
} from '../src/workflows/evaluator.js';
import { executeWorkflow } from '../src/workflows/workflowRunner.js';

describe('Workflow Engine & DAG Traversal Suite', () => {
  it('resolves deep nested object keys via getNestedProperty', () => {
    const context = {
      deal: {
        title: 'Enterprise Cloud Retainer',
        amount: 25000,
        primaryContact: { email: 'lead@acme.com' },
      },
    };

    expect(getNestedProperty(context, 'deal.title')).toBe('Enterprise Cloud Retainer');
    expect(getNestedProperty(context, 'deal.amount')).toBe(25000);
    expect(getNestedProperty(context, 'deal.primaryContact.email')).toBe('lead@acme.com');
    expect(getNestedProperty(context, 'nonexistent.key')).toBeUndefined();
  });

  it('interpolates mustache tokens via resolveMergeTags', () => {
    const context = {
      deal: {
        title: 'Global Rollout',
        amount: 50000,
        primaryContact: { email: 'cto@bigcorp.com' },
      },
    };
    const template =
      'Kickoff Project for {{deal.title}} (Budget: R{{deal.amount}}) - Contact: {{deal.primaryContact.email}}';
    expect(resolveMergeTags(template, context)).toBe(
      'Kickoff Project for Global Rollout (Budget: R50000) - Contact: cto@bigcorp.com'
    );
  });

  it('matches AND and OR logical predicate rules via evaluateCondition', () => {
    const context = {
      amount: 15000,
      stage: 'Closed Won',
      industry: 'Financial Technology',
    };

    expect(
      evaluateCondition(
        {
          logicalOperator: 'AND',
          rules: [
            { field: 'amount', operator: 'greater_than', value: 10000 },
            { field: 'stage', operator: 'equals', value: 'Closed Won' },
          ],
        } as any,
        context
      )
    ).toBe(true);

    expect(
      evaluateCondition(
        {
          logicalOperator: 'AND',
          rules: [
            { field: 'amount', operator: 'greater_than', value: 50000 },
            { field: 'stage', operator: 'equals', value: 'Closed Won' },
          ],
        } as any,
        context
      )
    ).toBe(false);

    expect(
      evaluateCondition(
        {
          logicalOperator: 'OR',
          rules: [
            { field: 'amount', operator: 'greater_than', value: 50000 },
            { field: 'stage', operator: 'equals', value: 'Closed Won' },
          ],
        } as any,
        context
      )
    ).toBe(true);
  });

  it('executes sequential actions on true linear workflow and short-circuits on false condition', async () => {
    const linearWorkflow: any = {
      id: 'wf_test_linear_001',
      name: 'Linear Deal Automation',
      targetModule: 'deals',
      triggerType: 'on_stage_change',
      isActive: true,
      conditions: [
        { field: 'amount', operator: 'greater_than', value: 10000 },
        { field: 'stage', operator: 'equals', value: 'Closed Won' },
      ],
      actions: [
        {
          type: 'send_notification',
          config: { recipientRole: 'sales', message: 'Won {{deal.title}}' },
        },
        {
          type: 'send_notification',
          config: { recipientRole: 'ops', message: 'Amount {{amount}}' },
        },
      ],
    };

    const okResult = await executeWorkflow(linearWorkflow, {
      amount: 25000,
      stage: 'Closed Won',
      deal: { title: 'Enterprise Modernization' },
      _dryRun: true,
    });
    expect(okResult.status).toBe('success');
    expect(okResult.actionsPerformed).toHaveLength(2);

    const blockedResult = await executeWorkflow(linearWorkflow, {
      amount: 5000,
      stage: 'Closed Won',
      _dryRun: true,
    });
    expect(blockedResult.status).toBe('success');
    expect(blockedResult.actionsPerformed).toHaveLength(0);
  });

  it('executes parallel TRUE branches in DAG fan-out while skipping FALSE handle and enforces recursion depth >= 3', async () => {
    const parallelDagWorkflow: any = {
      id: 'wf_test_parallel_dag',
      name: 'Parallel Multi-Branch Invoice Automation',
      targetModule: 'invoices',
      triggerType: 'on_stage_change',
      isActive: true,
      graphData: {
        id: 'wf_test_parallel_dag',
        name: 'Parallel Multi-Branch Invoice Automation',
        isActive: true,
        trigger: {
          id: 'trig_1',
          type: 'event_trigger',
          module: 'invoices',
          event: 'on_stage_change',
        },
        nodes: [
          {
            id: 'cond_1',
            type: 'condition',
            position: { x: 250, y: 180 },
            data: {
              logicalOperator: 'AND',
              rules: [
                { field: 'status', operator: 'in', value: 'paid, overdue' },
                { field: 'invoiceNumber', operator: 'not_contains', value: 'DRAFT' },
              ],
            },
          },
          {
            id: 'act_true_a',
            type: 'action_send_notification',
            position: { x: 100, y: 340 },
            data: { recipientRole: 'finance', message: 'Invoice {{invoiceNumber}} settled' },
          },
          {
            id: 'act_true_b',
            type: 'action_send_notification',
            position: { x: 400, y: 340 },
            data: { recipientRole: 'billing', message: 'Receipt {{invoiceNumber}}' },
          },
          {
            id: 'act_false',
            type: 'action_send_notification',
            position: { x: 650, y: 340 },
            data: { recipientRole: 'ops', message: 'Skipped branch' },
          },
        ],
        edges: [
          { id: 'e0', source: 'trig_1', target: 'cond_1' },
          { id: 'e1', source: 'cond_1', target: 'act_true_a', sourceHandle: 'true' },
          { id: 'e2', source: 'cond_1', target: 'act_true_b', sourceHandle: 'true' },
          { id: 'e3', source: 'cond_1', target: 'act_false', sourceHandle: 'false' },
        ],
      },
    };

    const dagResult = await executeWorkflow(parallelDagWorkflow, {
      invoiceNumber: 'INV-1042',
      status: 'paid',
      grandTotal: 18500,
      _dryRun: true,
    });
    expect(dagResult.status).toBe('success');
    expect(dagResult.actionsPerformed.map((a) => a.nodeId).sort()).toEqual([
      'act_true_a',
      'act_true_b',
    ]);

    const depthBlocked = await executeWorkflow(parallelDagWorkflow, {
      invoiceNumber: 'INV-1042',
      status: 'paid',
      _workflowDepth: 3,
    });
    expect(depthBlocked.status).toBe('skipped');
    expect(depthBlocked.actionsPerformed).toHaveLength(0);
  });

  it('resolves merge tags for action_trigger_project_template in dry-run mode', async () => {
    const templateWorkflow: any = {
      id: 'wf_test_project_template',
      name: 'Deal Won -> Trigger Project Template',
      targetModule: 'deals',
      triggerType: 'on_stage_change',
      isActive: true,
      graphData: {
        id: 'wf_test_project_template',
        trigger: {
          id: 'trig_pt',
          type: 'event_trigger',
          module: 'deals',
          event: 'on_stage_change',
          targetStage: 'closed_won',
        },
        nodes: [
          {
            id: 'act_pt_1',
            type: 'action_trigger_project_template',
            position: { x: 250, y: 200 },
            data: {
              label: 'Launch Delivery Template',
              templateId: 'ptmpl_website_redesign',
              templateName: 'Website Redesign Blueprint',
              projectTitle: '{{dealName}} - Delivery Workspace',
              projectDescription: 'Auto-created from deal {{dealNumber}}',
            },
          },
        ],
        edges: [{ id: 'e-pt-1', source: 'trig_pt', target: 'act_pt_1' }],
      },
    };

    const result = await executeWorkflow(templateWorkflow, {
      dealName: 'Acme Corp Portal',
      dealNumber: 'OPP-0042',
      stage: 'closed_won',
      _dryRun: true,
    });

    expect(result.status).toBe('success');
    expect(result.actionsPerformed).toHaveLength(1);
    expect(result.actionsPerformed[0].type).toBe('action_trigger_project_template');
    expect(result.actionsPerformed[0].details.projectTitle).toBe(
      'Acme Corp Portal - Delivery Workspace'
    );
  });
});
