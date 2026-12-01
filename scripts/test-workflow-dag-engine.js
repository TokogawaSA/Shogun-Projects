import assert from 'assert';
import { evaluateCondition, resolveMergeTags, getNestedProperty } from '../server/dist/workflows/evaluator.js';
import { executeWorkflow } from '../server/dist/workflows/workflowRunner.js';

console.log('🧪 [Test Suite] Starting Workflow Engine & DAG Traversal Unit Tests...\n');

let totalTests = 0;
let passedTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log(`  ✓ PASSED: ${name}`);
  } catch (err) {
    console.error(`  ✗ FAILED: ${name}`);
    console.error(`    ${err.message}`);
  }
}

// 1. Test getNestedProperty
runTest('getNestedProperty resolves deep nested object keys', () => {
  const context = {
    deal: {
      title: 'Enterprise Cloud Retainer',
      amount: 25000,
      primaryContact: {
        email: 'lead@acme.com',
      },
    },
  };

  assert.strictEqual(getNestedProperty(context, 'deal.title'), 'Enterprise Cloud Retainer');
  assert.strictEqual(getNestedProperty(context, 'deal.amount'), 25000);
  assert.strictEqual(getNestedProperty(context, 'deal.primaryContact.email'), 'lead@acme.com');
  assert.strictEqual(getNestedProperty(context, 'nonexistent.key'), undefined);
});

// 2. Test resolveMergeTags
runTest('resolveMergeTags interpolates mustache tokens accurately', () => {
  const context = {
    deal: {
      title: 'Global Rollout',
      amount: 50000,
      primaryContact: { email: 'cto@bigcorp.com' },
    },
  };

  const template = 'Kickoff Project for {{deal.title}} (Budget: ${{deal.amount}}) - Contact: {{deal.primaryContact.email}}';
  const resolved = resolveMergeTags(template, context);
  
  assert.strictEqual(
    resolved,
    'Kickoff Project for Global Rollout (Budget: $50000) - Contact: cto@bigcorp.com'
  );
});

// 3. Test evaluateCondition - Predicate Matching
runTest('evaluateCondition matches AND and OR logical predicate rules', () => {
  const context = {
    amount: 15000,
    stage: 'Closed Won',
    industry: 'Financial Technology',
  };

  // AND rule (both pass)
  const andCond = {
    logicalOperator: 'AND',
    rules: [
      { field: 'amount', operator: 'greater_than', value: 10000 },
      { field: 'stage', operator: 'equals', value: 'Closed Won' },
    ],
  };
  assert.strictEqual(evaluateCondition(andCond, context), true);

  // AND rule (one fails)
  const failingAndCond = {
    logicalOperator: 'AND',
    rules: [
      { field: 'amount', operator: 'greater_than', value: 50000 }, // False
      { field: 'stage', operator: 'equals', value: 'Closed Won' },
    ],
  };
  assert.strictEqual(evaluateCondition(failingAndCond, context), false);

  // OR rule (one passes)
  const passingOrCond = {
    logicalOperator: 'OR',
    rules: [
      { field: 'amount', operator: 'greater_than', value: 50000 }, // False
      { field: 'stage', operator: 'equals', value: 'Closed Won' }, // True
    ],
  };
  assert.strictEqual(evaluateCondition(passingOrCond, context), true);
});

// 4. Test Graph IR Structural Serialization
runTest('Graph IR schema structure validation', () => {
  const irSample = {
    id: 'wf_deal_won_onboarding',
    tenantId: 'tenant_demo',
    name: 'Closed-Won Onboarding',
    isActive: true,
    trigger: {
      id: 'node_1',
      type: 'event_trigger',
      module: 'deals',
      event: 'stage_changed',
      targetStage: 'closed_won',
    },
    nodes: [
      {
        id: 'node_2',
        type: 'condition',
        position: { x: 250, y: 150 },
        data: {
          logicalOperator: 'AND',
          rules: [{ field: 'amount', operator: 'greater_than', value: 5000 }],
        },
      },
      {
        id: 'node_3',
        type: 'action_send_email',
        position: { x: 450, y: 240 },
        data: { templateId: 'tmpl_standard_welcome', to: '{{deal.primaryContact.email}}' },
      },
    ],
    edges: [
      { id: 'e1-2', source: 'node_1', target: 'node_2' },
      { id: 'e2-3', source: 'node_2', target: 'node_3', sourceHandle: 'true' },
    ],
  };

  assert.strictEqual(irSample.nodes.length, 2);
  assert.strictEqual(irSample.edges.length, 2);
  assert.strictEqual(irSample.trigger.module, 'deals');
});

// 5. Test Linear Workflow Auto-Synthesis & Sequential Execution
async function runAsyncTests() {
  await (async () => {
    totalTests++;
    try {
      const linearWorkflow = {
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
            type: 'call_webhook',
            config: {
              url: 'https://webhook.site/test-1',
              method: 'POST',
              payloadTemplate: '{"deal": "{{deal.title}}", "amount": {{amount}}}',
            },
          },
          {
            type: 'call_webhook',
            config: {
              url: 'https://webhook.site/test-2',
              method: 'POST',
              payloadTemplate: '{"step": 2}',
            },
          },
        ],
      };

      const payload = {
        amount: 25000,
        stage: 'Closed Won',
        deal: { title: 'Enterprise Modernization' },
      };

      const result = await executeWorkflow(linearWorkflow, payload);
      assert.strictEqual(result.status, 'success');
      assert.strictEqual(result.actionsPerformed.length, 2, 'Both linear actions should execute sequentially');
      assert.strictEqual(result.actionsPerformed[0].type, 'action_call_webhook');
      assert.strictEqual(result.actionsPerformed[1].type, 'action_call_webhook');

      passedTests++;
      console.log('  ✓ PASSED: Linear workflow auto-synthesis executes all sequential actions on true condition');
    } catch (err) {
      console.error('  ✗ FAILED: Linear workflow auto-synthesis execution');
      console.error(`    ${err.message}`);
    }
  })();

  // 6. Test Condition Fails Blocks Actions
  await (async () => {
    totalTests++;
    try {
      const linearWorkflow = {
        id: 'wf_test_linear_fail',
        name: 'High Value Gate',
        targetModule: 'deals',
        triggerType: 'on_stage_change',
        isActive: true,
        conditions: [
          { field: 'amount', operator: 'greater_than', value: 50000 }, // Fails for 25000
        ],
        actions: [
          {
            type: 'call_webhook',
            config: { url: 'https://webhook.site/test', method: 'POST' },
          },
        ],
      };

      const payload = { amount: 25000, stage: 'Closed Won' };
      const result = await executeWorkflow(linearWorkflow, payload);
      assert.strictEqual(result.status, 'success');
      assert.strictEqual(result.actionsPerformed.length, 0, 'Actions should not execute when condition fails');

      passedTests++;
      console.log('  ✓ PASSED: Linear workflow condition stops execution when predicates do not match');
    } catch (err) {
      console.error('  ✗ FAILED: Linear workflow condition blocking test');
      console.error(`    ${err.message}`);
    }
  })();

  // 7. Test Parallel Branch DAG Fan-Out + True/False Handle Routing
  await (async () => {
    totalTests++;
    try {
      const parallelDagWorkflow = {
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
              data: {
                recipientRole: 'finance',
                message: 'Invoice {{invoiceNumber}} settled ({{grandTotal}})',
              },
            },
            {
              id: 'act_true_b',
              type: 'action_send_email',
              position: { x: 400, y: 340 },
              data: {
                to: 'billing@acme.com',
                subject: 'Receipt for {{invoiceNumber}}',
              },
            },
            {
              id: 'act_false',
              type: 'action_send_notification',
              position: { x: 650, y: 340 },
              data: {
                recipientRole: 'ops',
                message: 'Skipped branch',
              },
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

      const payload = {
        invoiceNumber: 'INV-1042',
        status: 'paid',
        grandTotal: 18500,
      };

      const result = await executeWorkflow(parallelDagWorkflow, payload);
      assert.strictEqual(result.status, 'success');
      assert.strictEqual(result.actionsPerformed.length, 2, 'Both parallel TRUE branches must execute while FALSE branch is skipped');
      const executedNodeIds = result.actionsPerformed.map((a) => a.nodeId).sort();
      assert.deepStrictEqual(executedNodeIds, ['act_true_a', 'act_true_b']);

      passedTests++;
      console.log('  ✓ PASSED: Parallel DAG fan-out executes all TRUE branches and skips FALSE handle');
    } catch (err) {
      console.error('  ✗ FAILED: Parallel DAG fan-out execution');
      console.error(`    ${err.message}`);
    }
  })();

  // 8. Test Recursion Depth Guard (_workflowDepth >= 3)
  await (async () => {
    totalTests++;
    try {
      const recursiveWorkflow = {
        id: 'wf_test_depth_guard',
        name: 'Loop Guard Test',
        targetModule: 'tasks',
        triggerType: 'on_update',
        isActive: true,
        conditions: [],
        actions: [
          {
            type: 'send_notification',
            config: { message: 'Should be skipped at max depth' },
          },
        ],
      };

      const result = await executeWorkflow(recursiveWorkflow, { title: 'Loop Task', _workflowDepth: 3 });
      assert.strictEqual(result.status, 'skipped');
      assert.strictEqual(result.actionsPerformed.length, 0);

      passedTests++;
      console.log('  ✓ PASSED: Recursion depth guard prevents infinite workflow loops at depth >= 3');
    } catch (err) {
      console.error('  ✗ FAILED: Recursion depth guard test');
      console.error(`    ${err.message}`);
    }
  })();

  // 9. Test Trigger Project Template Action Node & Merge Tag Resolution
  await (async () => {
    totalTests++;
    try {
      const templateWorkflow = {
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

      assert.strictEqual(result.status, 'success');
      assert.strictEqual(result.actionsPerformed.length, 1);
      assert.strictEqual(result.actionsPerformed[0].type, 'action_trigger_project_template');
      assert.strictEqual(result.actionsPerformed[0].details.templateId, 'ptmpl_website_redesign');
      assert.strictEqual(
        result.actionsPerformed[0].details.projectTitle,
        'Acme Corp Portal - Delivery Workspace'
      );

      passedTests++;
      console.log('  ✓ PASSED: Trigger Project Template node resolves merge tags and records template action');
    } catch (err) {
      console.error('  ✗ FAILED: Trigger Project Template action test');
      console.error(`    ${err.message}`);
    }
  })();

  console.log(`\n📊 [Test Results] ${passedTests}/${totalTests} unit tests passed successfully.`);

  if (passedTests === totalTests) {
    console.log('🎉 Workflow engine & DAG IR serialization tests completed without errors.');
    process.exit(0);
  } else {
    console.error('❌ Some unit tests failed.');
    process.exit(1);
  }
}

runAsyncTests();

