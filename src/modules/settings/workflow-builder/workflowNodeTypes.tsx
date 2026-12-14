import { memo } from 'react';
import type { NodeTypes } from '@xyflow/react';
import TriggerNode from './nodes/TriggerNode';
import ConditionNode from './nodes/ConditionNode';
import ActionNode from './nodes/ActionNode';
import DelayNode from './nodes/DelayNode';

const CreateRecordNode = memo((props: any) => (
  <ActionNode {...props} type="action_create_record" />
));
const TriggerProjectTemplateNode = memo((props: any) => (
  <ActionNode {...props} type="action_trigger_project_template" />
));
const SendEmailNode = memo((props: any) => (
  <ActionNode {...props} type="action_send_email" />
));
const SendNotificationNode = memo((props: any) => (
  <ActionNode {...props} type="action_send_notification" />
));
const CreateTaskNode = memo((props: any) => (
  <ActionNode {...props} type="action_create_task" />
));
const UpdateFieldNode = memo((props: any) => (
  <ActionNode {...props} type="action_update_field" />
));
const CallWebhookNode = memo((props: any) => (
  <ActionNode {...props} type="action_call_webhook" />
));

/**
 * Stable module-scoped ReactFlow nodeTypes map (prevents node unmounting/remounting on canvas renders).
 */
export const WORKFLOW_NODE_TYPES: NodeTypes = {
  event_trigger: TriggerNode as any,
  condition: ConditionNode as any,
  action_create_record: CreateRecordNode,
  action_trigger_project_template: TriggerProjectTemplateNode,
  action_send_email: SendEmailNode,
  action_send_notification: SendNotificationNode,
  action_create_task: CreateTaskNode,
  action_update_field: UpdateFieldNode,
  action_call_webhook: CallWebhookNode,
  delay_timer: DelayNode as any,
};
