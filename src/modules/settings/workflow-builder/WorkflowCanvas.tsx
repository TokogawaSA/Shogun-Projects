import React, { useState, useCallback, useMemo, useEffect } from 'react';
import {
  ReactFlow,
  addEdge,
  Background,
  Controls,
  applyNodeChanges,
  applyEdgeChanges,
  Node,
  Edge,
  Connection,
  ReactFlowProvider,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import TriggerNode from './nodes/TriggerNode';
import ConditionNode from './nodes/ConditionNode';
import ActionNode from './nodes/ActionNode';
import DelayNode from './nodes/DelayNode';
import NodeConfigDrawer from './NodeConfigDrawer';
import {
  GitBranch,
  Mail,
  CheckSquare,
  RefreshCw,
  Globe,
  Clock,
  Layers,
  PlusCircle,
  Bell,
  LayoutTemplate,
} from 'lucide-react';
import { SupportedModule } from '../../../types/settings';

interface WorkflowCanvasProps {
  initialNodes?: Node[];
  initialEdges?: Edge[];
  targetModule?: SupportedModule;
  graphVersionKey?: string;
  onGraphChange?: (nodes: Node[], edges: Edge[]) => void;
}

export const WorkflowCanvasInner: React.FC<WorkflowCanvasProps> = ({
  initialNodes = [],
  initialEdges = [],
  targetModule = 'deals',
  graphVersionKey,
  onGraphChange,
}) => {
  const [nodes, setNodes] = useState<Node[]>(initialNodes);
  const [edges, setEdges] = useState<Edge[]>(initialEdges);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  useEffect(() => {
    if (graphVersionKey) {
      setNodes(initialNodes);
      setEdges(initialEdges);
      setSelectedNodeId(null);
    }
  }, [graphVersionKey]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) || null,
    [nodes, selectedNodeId]
  );

  const nodeTypes = useMemo(
    () => ({
      event_trigger: TriggerNode,
      condition: ConditionNode,
      action_create_record: (props: any) => <ActionNode {...props} type="action_create_record" />,
      action_trigger_project_template: (props: any) => (
        <ActionNode {...props} type="action_trigger_project_template" />
      ),
      action_send_email: (props: any) => <ActionNode {...props} type="action_send_email" />,
      action_send_notification: (props: any) => <ActionNode {...props} type="action_send_notification" />,
      action_create_task: (props: any) => <ActionNode {...props} type="action_create_task" />,
      action_update_field: (props: any) => <ActionNode {...props} type="action_update_field" />,
      action_call_webhook: (props: any) => <ActionNode {...props} type="action_call_webhook" />,
      delay_timer: DelayNode,
    }),
    []
  );

  const notifyChange = (newNodes: Node[], newEdges: Edge[]) => {
    if (onGraphChange) {
      onGraphChange(newNodes, newEdges);
    }
  };

  const onNodesChange = useCallback(
    (changes: any) => {
      setNodes((nds) => {
        const updated = applyNodeChanges(changes, nds);
        notifyChange(updated, edges);
        return updated;
      });
    },
    [edges, onGraphChange]
  );

  const onEdgesChange = useCallback(
    (changes: any) => {
      setEdges((eds) => {
        const updated = applyEdgeChanges(changes, eds);
        notifyChange(nodes, updated);
        return updated;
      });
    },
    [nodes, onGraphChange]
  );

  const onConnect = useCallback(
    (params: Connection) => {
      setEdges((eds) => {
        const updated = addEdge(
          { ...params, animated: true, style: { strokeWidth: 2, stroke: '#6366f1' } },
          eds
        );
        notifyChange(nodes, updated);
        return updated;
      });
    },
    [nodes, onGraphChange]
  );

  const onNodeClick = (_: React.MouseEvent, node: Node) => {
    setSelectedNodeId(node.id);
  };

  const handleUpdateNodeData = (nodeId: string, newData: any) => {
    setNodes((nds) => {
      const updated = nds.map((n) => (n.id === nodeId ? { ...n, data: { ...n.data, ...newData } } : n));
      notifyChange(updated, edges);
      return updated;
    });
  };

  const handleDeleteNode = (nodeId: string) => {
    setNodes((nds) => {
      const updatedNodes = nds.filter((n) => n.id !== nodeId);
      const updatedEdges = edges.filter((e) => e.source !== nodeId && e.target !== nodeId);
      setEdges(updatedEdges);
      notifyChange(updatedNodes, updatedEdges);
      return updatedNodes;
    });
    setSelectedNodeId(null);
  };

  const addNodeToCanvas = (type: string) => {
    const newId = `node_${Date.now()}`;
    const newY = 180 + (nodes.length % 5) * 75;
    const newX = 200 + (nodes.length % 3) * 140;

    let defaultData: any = { label: `New ${type.replace(/_/g, ' ')}` };
    if (type === 'condition') {
      defaultData = { logicalOperator: 'AND', rules: [] };
    } else if (type === 'action_create_record') {
      defaultData = { label: 'Create Linked Record', targetModule: 'projects', mapping: {} };
    } else if (type === 'action_trigger_project_template') {
      defaultData = {
        label: 'Trigger Project Template',
        templateId: '',
        templateName: '',
        projectTitle: '{{dealName}} - Delivery Project',
        projectDescription: '',
      };
    } else if (type === 'action_send_email') {
      defaultData = { label: 'Send Email', to: '{{email}}', templateId: 'tmpl_default', subject: 'Automation Update' };
    } else if (type === 'action_send_notification') {
      defaultData = { label: 'Broadcast Alert', title: 'Workflow Notification', message: '', severity: 'info' };
    } else if (type === 'action_create_task') {
      defaultData = { label: 'Create Task', taskTitle: 'Follow-up Action', dueInDays: 2, priority: 'medium' };
    } else if (type === 'action_update_field') {
      defaultData = { label: 'Update Field', targetField: 'status', newValue: '' };
    } else if (type === 'action_call_webhook') {
      defaultData = { label: 'Call Webhook', url: 'https://hooks.example.com/events', method: 'POST' };
    } else if (type === 'delay_timer') {
      defaultData = { label: 'Wait Timer', duration: 2, unit: 'hours' };
    }

    const newNode: Node = {
      id: newId,
      type: type as any,
      position: { x: newX, y: newY },
      data: defaultData,
    };

    const updatedNodes = [...nodes, newNode];
    setNodes(updatedNodes);
    notifyChange(updatedNodes, edges);
    setSelectedNodeId(newNode.id);
  };

  return (
    <div className="w-full h-[600px] relative bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col">
      {/* Node Palette Bar */}
      <div className="px-4 py-2.5 bg-slate-900/90 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 z-10 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <Layers size={15} className="text-amber-400" />
          <span className="text-[11px] font-bold text-white uppercase tracking-wider font-mono">
            DAG Node Palette
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => addNodeToCanvas('condition')}
            className="px-2.5 py-1 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/20 text-[11px] font-semibold flex items-center gap-1 transition-all"
          >
            <GitBranch size={12} /> + Condition
          </button>
          <button
            type="button"
            onClick={() => addNodeToCanvas('action_create_record')}
            className="px-2.5 py-1 rounded-lg bg-teal-500/10 border border-teal-500/30 text-teal-300 hover:bg-teal-500/20 text-[11px] font-semibold flex items-center gap-1 transition-all"
          >
            <PlusCircle size={12} /> + Record
          </button>
          <button
            type="button"
            onClick={() => addNodeToCanvas('action_trigger_project_template')}
            className="px-2.5 py-1 rounded-lg bg-violet-500/15 border border-violet-500/40 text-violet-300 hover:bg-violet-500/25 text-[11px] font-semibold flex items-center gap-1 transition-all"
          >
            <LayoutTemplate size={12} /> + Project Template
          </button>
          <button
            type="button"
            onClick={() => addNodeToCanvas('action_create_task')}
            className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20 text-[11px] font-semibold flex items-center gap-1 transition-all"
          >
            <CheckSquare size={12} /> + Task
          </button>
          <button
            type="button"
            onClick={() => addNodeToCanvas('action_update_field')}
            className="px-2.5 py-1 rounded-lg bg-purple-500/10 border border-purple-500/30 text-purple-300 hover:bg-purple-500/20 text-[11px] font-semibold flex items-center gap-1 transition-all"
          >
            <RefreshCw size={12} /> + Field
          </button>
          <button
            type="button"
            onClick={() => addNodeToCanvas('action_send_email')}
            className="px-2.5 py-1 rounded-lg bg-sky-500/10 border border-sky-500/30 text-sky-300 hover:bg-sky-500/20 text-[11px] font-semibold flex items-center gap-1 transition-all"
          >
            <Mail size={12} /> + Email
          </button>
          <button
            type="button"
            onClick={() => addNodeToCanvas('action_send_notification')}
            className="px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 hover:bg-amber-500/20 text-[11px] font-semibold flex items-center gap-1 transition-all"
          >
            <Bell size={12} /> + Alert
          </button>
          <button
            type="button"
            onClick={() => addNodeToCanvas('action_call_webhook')}
            className="px-2.5 py-1 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/20 text-[11px] font-semibold flex items-center gap-1 transition-all"
          >
            <Globe size={12} /> + Webhook
          </button>
          <button
            type="button"
            onClick={() => addNodeToCanvas('delay_timer')}
            className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:bg-slate-700 text-[11px] font-semibold flex items-center gap-1 transition-all"
          >
            <Clock size={12} /> + Delay
          </button>
        </div>
      </div>

      {/* Main Flow Canvas */}
      <div className="flex-1 w-full h-full relative">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={onNodeClick}
          fitView
          defaultEdgeOptions={{ style: { strokeWidth: 2, stroke: '#6366f1' }, animated: true }}
        >
          <Background color="#334155" gap={20} size={1} />
          <Controls className="bg-slate-900 border border-slate-800 text-white rounded-xl overflow-hidden" />
        </ReactFlow>

        {selectedNode && (
          <NodeConfigDrawer
            node={selectedNode}
            workflowModule={targetModule}
            onClose={() => setSelectedNodeId(null)}
            onUpdate={(data) => handleUpdateNodeData(selectedNode.id, data)}
            onDeleteNode={handleDeleteNode}
          />
        )}
      </div>
    </div>
  );
};

export const WorkflowCanvas: React.FC<WorkflowCanvasProps> = (props) => (
  <ReactFlowProvider>
    <WorkflowCanvasInner {...props} />
  </ReactFlowProvider>
);

export default WorkflowCanvas;
