import React, { useState, useEffect, Suspense, lazy } from 'react';
import { NavLink, useSearchParams } from 'react-router-dom';
import {
  Workflow,
  Plus,
  Trash2,
  Edit3,
  ToggleLeft,
  ToggleRight,
  Mail,
  CheckSquare,
  RefreshCw,
  Globe,
  Loader2,
  Play,
  Layers,
  FileCode,
  Download,
  FileText,
  History,
  Bell,
  PlusCircle,
} from 'lucide-react';
import { apiClient } from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { SupportedModule, WorkflowExecutionLog, WorkflowRule } from '../../../types/settings';
import { ensureWorkflowGraphIR } from '../../../types/workflow';
import { MODULE_LIST, MODULE_REGISTRY, isSupportedModule } from '../../../config/moduleRegistry';

const WorkflowBuilderModal = lazy(() =>
  import('./WorkflowBuilderModal').then((m) => ({ default: m.WorkflowBuilderModal }))
);

export const WorkflowListView: React.FC = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const tenantId = user?.tenantId || 'tenant-default';

  const initialModFilter = searchParams.get('module');
  const [moduleFilter, setModuleFilter] = useState<'all' | SupportedModule>(
    isSupportedModule(initialModFilter) ? initialModFilter : 'all'
  );
  const [activeTab, setActiveTab] = useState<'rules' | 'history'>('rules');

  const [workflows, setWorkflows] = useState<WorkflowRule[]>([]);
  const [executionLogs, setExecutionLogs] = useState<WorkflowExecutionLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [selectedWorkflow, setSelectedWorkflow] = useState<WorkflowRule | null>(null);
  const [exportIrModal, setExportIrModal] = useState<WorkflowRule | null>(null);
  const [testingWfId, setTestingWfId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<any | null>(null);

  const loadWorkflowsAndLogs = async () => {
    setLoading(true);
    try {
      const [rulesRes, logsRes] = await Promise.all([
        apiClient.get<WorkflowRule[]>('/settings/workflows').catch(() => []),
        apiClient.get<WorkflowExecutionLog[]>('/settings/workflows/logs').catch(() => []),
      ]);
      setWorkflows(Array.isArray(rulesRes) ? rulesRes : []);
      setExecutionLogs(Array.isArray(logsRes) ? logsRes : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWorkflowsAndLogs();
  }, [tenantId]);

  const toggleWorkflowStatus = async (wf: WorkflowRule) => {
    const nextState = !wf.isActive;
    try {
      await apiClient.put(`/settings/workflows/${wf.id}`, {
        isActive: nextState,
        updatedAt: new Date().toISOString(),
      });
      setWorkflows((prev) =>
        prev.map((item) => (item.id === wf.id ? { ...item, isActive: nextState } : item))
      );
    } catch (err) {
      console.error('Failed to toggle workflow status:', err);
    }
  };

  const handleDeleteWorkflow = async (workflowId: string) => {
    if (!confirm('Are you sure you want to remove this workflow rule?')) return;
    try {
      await apiClient.delete(`/settings/workflows/${workflowId}`);
      setWorkflows(workflows.filter((w) => w.id !== workflowId));
    } catch (err) {
      console.error('Failed to delete workflow:', err);
    }
  };

  const handleTestExecution = async (wf: WorkflowRule) => {
    setTestingWfId(wf.id);
    setTestResult(null);

    const modKey: SupportedModule = isSupportedModule(wf.targetModule) ? wf.targetModule : 'deals';
    const samplePayload = {
      ...MODULE_REGISTRY[modKey].samplePayload,
      tenantId,
      moduleName: modKey,
      _dryRun: true,
    };

    try {
      const res = await apiClient.post<any>('/settings/workflows/execute', {
        workflow: wf,
        payload: samplePayload,
      });
      setTestResult(res);
      const latestLogs = await apiClient.get<WorkflowExecutionLog[]>('/settings/workflows/logs').catch(() => []);
      if (Array.isArray(latestLogs)) setExecutionLogs(latestLogs);
    } catch (err: any) {
      setTestResult({ error: err.message || 'Execution simulation failed' });
    } finally {
      setTestingWfId(null);
    }
  };

  const openBuilder = (workflow?: WorkflowRule) => {
    setSelectedWorkflow(workflow || null);
    setIsBuilderOpen(true);
  };

  const filteredWorkflows = workflows.filter(
    (w) => moduleFilter === 'all' || w.targetModule === moduleFilter
  );

  const filteredLogs = executionLogs.filter(
    (l) => moduleFilter === 'all' || l.targetModule === moduleFilter
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <Workflow className="w-5 h-5 text-amber-400" />
            Multi-Module DAG Workflow Studio
          </h2>
          <p className="text-xs text-slate-400">
            Visual DAG flowcharts, parallel branch execution, cross-module record creation, and live run history across all 11 modules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <NavLink
            to="/settings/automation/forms"
            className="px-3.5 py-2 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 text-indigo-300 text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm"
          >
            <FileText className="w-4 h-4" />
            <span>Web Forms</span>
          </NavLink>
          <button
            onClick={() => openBuilder()}
            className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition-all shadow-lg shadow-amber-600/20 flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>New Workflow Canvas</span>
          </button>
        </div>
      </div>

      {/* View Switcher & Module Filter Pills */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800 self-start">
          <button
            type="button"
            onClick={() => setActiveTab('rules')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'rules'
                ? 'bg-amber-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Workflow Rules ({filteredWorkflows.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'history'
                ? 'bg-amber-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Execution History ({filteredLogs.length})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setModuleFilter('all');
              setSearchParams({});
            }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border transition-colors ${
              moduleFilter === 'all'
                ? 'bg-amber-500/20 border-amber-500/40 text-amber-200'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            All (11)
          </button>
          {MODULE_LIST.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setModuleFilter(m.id);
                setSearchParams({ module: m.id });
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-colors ${
                moduleFilter === m.id
                  ? 'bg-amber-500/20 border-amber-500/40 text-amber-200 font-bold'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {m.singularLabel}
            </button>
          ))}
        </div>
      </div>

      {/* Simulation Result Banner */}
      {testResult && (
        <div className="p-4 rounded-2xl bg-slate-900 border border-amber-500/40 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-amber-400 uppercase font-mono tracking-wider flex items-center gap-1.5">
              <Play className="w-3.5 h-3.5" /> DAG Simulation Trace
            </span>
            <button onClick={() => setTestResult(null)} className="text-slate-400 hover:text-white">
              Dismiss
            </button>
          </div>
          <pre className="p-3 bg-slate-950 rounded-xl font-mono text-[11px] text-emerald-300 overflow-x-auto border border-slate-800">
            {JSON.stringify(testResult, null, 2)}
          </pre>
        </div>
      )}

      {activeTab === 'rules' ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden backdrop-blur-md">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-800/80 text-slate-400 uppercase font-mono text-[10px] border-b border-slate-800">
              <tr>
                <th className="px-5 py-3.5">Workflow & Module</th>
                <th className="px-5 py-3.5">DAG Topology</th>
                <th className="px-5 py-3.5">Trigger Event</th>
                <th className="px-5 py-3.5">Action Cascade</th>
                <th className="px-5 py-3.5 text-center">Active</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                    <div className="flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                      <span>Loading workflow rules...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredWorkflows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                    No workflow rules found for this filter. Click <strong>New Workflow Canvas</strong> to launch the Visual DAG Studio or apply a Quick-Start Template.
                  </td>
                </tr>
              ) : (
                filteredWorkflows.map((wf) => {
                  const ir = ensureWorkflowGraphIR(wf);
                  const nodeCount = ir.nodes.length;
                  const edgeCount = ir.edges.length;
                  return (
                    <tr key={wf.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="px-5 py-3.5">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-white text-xs">{wf.name || wf.title}</span>
                            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono text-[10px] uppercase">
                              {wf.targetModule}
                            </span>
                          </div>
                          {wf.description && (
                            <p className="text-[11px] text-slate-400 mt-0.5 max-w-sm truncate">
                              {wf.description}
                            </p>
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-3.5">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 font-mono text-[10px] font-bold">
                          <Layers className="w-3 h-3 text-indigo-400" />
                          <span>{nodeCount} Nodes • {edgeCount} Edges</span>
                        </span>
                      </td>

                      <td className="px-5 py-3.5">
                        <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-200 font-mono text-[10px]">
                          {wf.triggerType.replace(/_/g, ' ')}
                        </span>
                      </td>

                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap gap-1.5">
                          {(wf.actions || []).map((act, i) => (
                            <span
                              key={i}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-mono"
                            >
                              {act.type === 'send_email' && <Mail className="w-3 h-3 text-sky-400" />}
                              {act.type === 'send_notification' && <Bell className="w-3 h-3 text-amber-400" />}
                              {act.type === 'create_task' && <CheckSquare className="w-3 h-3 text-emerald-400" />}
                              {act.type === 'create_record' && <PlusCircle className="w-3 h-3 text-teal-400" />}
                              {act.type === 'update_field' && <RefreshCw className="w-3 h-3 text-purple-400" />}
                              {act.type === 'call_webhook' && <Globe className="w-3 h-3 text-indigo-400" />}
                              <span>{act.type.replace(/_/g, ' ')}</span>
                            </span>
                          ))}
                        </div>
                      </td>

                      <td className="px-5 py-3.5 text-center">
                        <button
                          onClick={() => toggleWorkflowStatus(wf)}
                          className="p-1 text-slate-400 hover:text-white transition-colors"
                          title={wf.isActive ? 'Deactivate' : 'Activate'}
                        >
                          {wf.isActive ? (
                            <ToggleRight className="w-7 h-7 text-amber-400" />
                          ) : (
                            <ToggleLeft className="w-7 h-7 text-slate-600" />
                          )}
                        </button>
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleTestExecution(wf)}
                            disabled={testingWfId === wf.id}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-slate-800 transition-colors"
                            title="Run Live DAG Simulation"
                          >
                            {testingWfId === wf.id ? (
                              <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                            ) : (
                              <Play className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            onClick={() => setExportIrModal(wf)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-sky-400 hover:bg-slate-800 transition-colors"
                            title="Inspect Canonical Graph IR JSON"
                          >
                            <FileCode className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openBuilder(wf)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-amber-400 hover:bg-slate-800 transition-colors"
                            title="Open Visual DAG Canvas"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteWorkflow(wf.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                            title="Delete Workflow"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden backdrop-blur-md">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-800/80 text-slate-400 uppercase font-mono text-[10px] border-b border-slate-800">
              <tr>
                <th className="px-5 py-3.5">Executed At</th>
                <th className="px-5 py-3.5">Workflow</th>
                <th className="px-5 py-3.5">Module / Trigger</th>
                <th className="px-5 py-3.5">Nodes & Actions</th>
                <th className="px-5 py-3.5 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                    No workflow executions recorded yet. Trigger a record event or click the Play icon on any rule.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-800/40">
                    <td className="px-5 py-3.5 font-mono text-[11px] text-slate-400">
                      {new Date(log.executedAt || log.timestamp).toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5 font-bold text-white">
                      {log.workflowName || log.workflowTitle}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[11px]">
                      <span className="text-amber-300 uppercase">{log.targetModule}</span> • {log.triggerType}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[11px] text-slate-300">
                      {log.executedNodeIds.length} nodes • {log.actionsPerformed.length} actions
                      {log.durationMs !== undefined ? ` (${log.durationMs}ms)` : ''}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold border ${
                          log.status === 'success'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                        }`}
                      >
                        {log.status.toUpperCase()}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* JSON IR Export Modal */}
      {exportIrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="relative w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white uppercase font-mono tracking-wider flex items-center gap-2">
                <FileCode className="w-4 h-4 text-amber-400" /> Canonical DAG Graph IR
              </h3>
              <button onClick={() => setExportIrModal(null)} className="text-slate-400 hover:text-white">
                Close
              </button>
            </div>

            <pre className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-amber-300 font-mono max-h-96 overflow-y-auto">
              {JSON.stringify(ensureWorkflowGraphIR(exportIrModal), null, 2)}
            </pre>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  const ir = ensureWorkflowGraphIR(exportIrModal);
                  navigator.clipboard.writeText(JSON.stringify(ir, null, 2));
                }}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" /> Copy Graph IR JSON
              </button>
            </div>
          </div>
        </div>
      )}

      {isBuilderOpen && (
        <Suspense fallback={null}>
          <WorkflowBuilderModal
            isOpen={isBuilderOpen}
            onClose={() => setIsBuilderOpen(false)}
            existingWorkflow={selectedWorkflow}
            defaultModule={moduleFilter !== 'all' ? moduleFilter : 'deals'}
            onSaved={(updated) => {
              setWorkflows((prev) => {
                const idx = prev.findIndex((w) => w.id === updated.id);
                if (idx >= 0) {
                  const copy = [...prev];
                  copy[idx] = updated;
                  return copy;
                }
                return [updated, ...prev];
              });
            }}
          />
        </Suspense>
      )}
    </div>
  );
};

export default WorkflowListView;
