import React, { useState } from 'react';
import { Workflow, X, Save, Sparkles, ToggleLeft, ToggleRight } from 'lucide-react';
import { Node, Edge } from '@xyflow/react';
import { apiClient } from '../../../services/api';
import {
  WorkflowRule,
  SupportedModule,
  WorkflowTriggerType,
} from '../../../types/settings';
import {
  WORKFLOW_PRESETS,
  WorkflowPreset,
  ensureWorkflowGraphIR,
  summarizeGraphIR,
} from '../../../types/workflow';
import { MODULE_LIST } from '../../../config/moduleRegistry';
import WorkflowCanvas from '../workflow-builder/WorkflowCanvas';

interface WorkflowBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingWorkflow?: WorkflowRule | null;
  defaultModule?: SupportedModule;
  onSaved?: (savedRule: WorkflowRule) => void;
}

export const WorkflowBuilderModal: React.FC<WorkflowBuilderModalProps> = ({
  isOpen,
  onClose,
  existingWorkflow,
  defaultModule = 'deals',
  onSaved,
}) => {
  const initialIR = ensureWorkflowGraphIR({
    ...(existingWorkflow || {}),
    targetModule: (existingWorkflow?.targetModule as SupportedModule) || defaultModule,
  });

  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [graphVersionKey, setGraphVersionKey] = useState<string>(existingWorkflow?.id || 'init');

  const [name, setName] = useState(existingWorkflow?.name || existingWorkflow?.title || '');
  const [description, setDescription] = useState(existingWorkflow?.description || '');
  const [targetModule, setTargetModule] = useState<SupportedModule>(initialIR.targetModule);
  const [triggerType, setTriggerType] = useState<WorkflowTriggerType>(initialIR.triggerType);
  const [isActive, setIsActive] = useState<boolean>(
    existingWorkflow?.isActive !== undefined ? existingWorkflow.isActive : true
  );

  const [graphNodes, setGraphNodes] = useState<Node[]>(initialIR.nodes as Node[]);
  const [graphEdges, setGraphEdges] = useState<Edge[]>(initialIR.edges as Edge[]);

  if (!isOpen) return null;

  const syncTriggerMetadataToGraph = (nextMod: SupportedModule, nextTrigger: WorkflowTriggerType) => {
    setGraphNodes((prev) =>
      prev.map((n) =>
        n.type === 'event_trigger'
          ? { ...n, data: { ...n.data, module: nextMod, event: nextTrigger } }
          : n
      )
    );
    setGraphVersionKey(`sync_${Date.now()}`);
  };

  const handleApplyPreset = (preset: WorkflowPreset) => {
    setName(preset.name);
    setDescription(preset.description);
    setTargetModule(preset.targetModule);
    setTriggerType(preset.triggerType);
    setGraphNodes(preset.nodes as Node[]);
    setGraphEdges(preset.edges as Edge[]);
    setGraphVersionKey(`preset_${preset.id}_${Date.now()}`);
  };

  const handleGraphChange = (newNodes: Node[], newEdges: Edge[]) => {
    setGraphNodes(newNodes);
    setGraphEdges(newEdges);
    const triggerNode = newNodes.find((n) => n.type === 'event_trigger');
    if (triggerNode?.data) {
      if (triggerNode.data.module && triggerNode.data.module !== targetModule) {
        setTargetModule(triggerNode.data.module as SupportedModule);
      }
      if (triggerNode.data.event && triggerNode.data.event !== triggerType) {
        setTriggerType(triggerNode.data.event as WorkflowTriggerType);
      }
    }
  };

  const handleSaveWorkflow = async () => {
    if (!name.trim()) {
      setErrorMessage('Workflow name is required.');
      return;
    }

    setSaving(true);
    setErrorMessage(null);

    const workflowId = existingWorkflow?.id || `wf_${Date.now()}`;
    const triggerNode = graphNodes.find((n) => n.type === 'event_trigger');
    const summary = summarizeGraphIR(graphNodes as any);

    const graphDataPayload = {
      id: workflowId,
      trigger: {
        id: triggerNode?.id || 'node_1',
        type: 'event_trigger' as const,
        module: targetModule,
        event: triggerType,
        targetStage: triggerNode?.data?.targetStage as string | undefined,
        cronExpression: triggerNode?.data?.cronExpression as string | undefined,
      },
      nodes: graphNodes,
      edges: graphEdges,
    };

    const payload: WorkflowRule = {
      id: workflowId,
      name: name.trim(),
      title: name.trim(),
      description: description.trim(),
      targetModule,
      triggerType,
      isActive,
      conditions: summary.conditions,
      actions: summary.actions,
      graphData: graphDataPayload,
      createdAt: existingWorkflow?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      const saved = await apiClient.post<WorkflowRule>('/settings/workflows', payload);
      if (onSaved) onSaved({ ...payload, ...(saved || {}), name: payload.name });
      onClose();
    } catch (err: any) {
      console.error('Error saving workflow rule:', err);
      setErrorMessage(err.message || 'Failed to save workflow rule.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm">
      <div className="relative w-full max-w-6xl rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl flex flex-col max-h-[95vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/90">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <Workflow className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white tracking-tight">
                {existingWorkflow ? 'Edit Visual DAG Workflow' : 'Visual Workflow Studio (Multi-Module DAG)'}
              </h3>
              <p className="text-[11px] text-slate-400">
                Connect triggers, True/False condition gates, parallel fan-out branches, timers, and cross-module actions.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsActive((v) => !v)}
              className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
            >
              {isActive ? (
                <>
                  <ToggleRight className="w-5 h-5 text-amber-400" />
                  <span className="text-amber-300">Active</span>
                </>
              ) : (
                <>
                  <ToggleLeft className="w-5 h-5 text-slate-500" />
                  <span className="text-slate-400">Paused</span>
                </>
              )}
            </button>

            <button
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-300 text-xs font-semibold">
              {errorMessage}
            </div>
          )}

          {/* Quick-Start Presets Bar */}
          {!existingWorkflow && (
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold text-amber-400 font-mono uppercase flex items-center gap-1 mr-1">
                <Sparkles className="w-3.5 h-3.5" /> Quick-Start Templates:
              </span>
              {WORKFLOW_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleApplyPreset(preset)}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-amber-500/20 border border-slate-700 hover:border-amber-500/40 text-[11px] text-slate-200 hover:text-amber-200 transition-all"
                  title={preset.description}
                >
                  {preset.name}
                </button>
              ))}
            </div>
          )}

          {/* Top Metadata Controls */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-300">Workflow Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Closed-Won Delivery Provisioning"
                className="w-full px-3 py-1.5 text-xs bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-300">Description</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional operational summary..."
                className="w-full px-3 py-1.5 text-xs bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-300">Target Module</label>
              <select
                value={targetModule}
                onChange={(e) => {
                  const next = e.target.value as SupportedModule;
                  setTargetModule(next);
                  syncTriggerMetadataToGraph(next, triggerType);
                }}
                className="w-full px-3 py-1.5 text-xs bg-slate-800 border border-slate-700 rounded-xl text-white font-sans"
              >
                {MODULE_LIST.map((mod) => (
                  <option key={mod.id} value={mod.id}>
                    {mod.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-300">Trigger Event</label>
              <select
                value={triggerType}
                onChange={(e) => {
                  const next = e.target.value as WorkflowTriggerType;
                  setTriggerType(next);
                  syncTriggerMetadataToGraph(targetModule, next);
                }}
                className="w-full px-3 py-1.5 text-xs bg-slate-800 border border-slate-700 rounded-xl text-white font-sans"
              >
                <option value="on_create">On Record Created</option>
                <option value="on_update">On Record Updated</option>
                <option value="on_stage_change">On Stage / Status Changed</option>
                <option value="on_delete">On Record Deleted</option>
                <option value="on_form_submit">On Web Form Submitted</option>
                <option value="on_inbound_webhook">On Inbound Webhook</option>
                <option value="time_based_cron">Time-Based Schedule (Cron)</option>
              </select>
            </div>
          </div>

          <WorkflowCanvas
            initialNodes={graphNodes}
            initialEdges={graphEdges}
            targetModule={targetModule}
            graphVersionKey={graphVersionKey}
            onGraphChange={handleGraphChange}
          />
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-900/90 flex items-center justify-between">
          <div className="text-xs text-slate-400 font-mono">
            {graphNodes.length} Nodes • {graphEdges.length} Edges • Click any node on the canvas to configure
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveWorkflow}
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition-all shadow-lg shadow-amber-600/20 flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Deploying...' : 'Deploy Workflow Graph'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WorkflowBuilderModal;
