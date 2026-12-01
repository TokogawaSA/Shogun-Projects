import React, { useState, useEffect } from 'react';
import {
  Clock,
  Webhook,
  Plus,
  Play,
  Trash2,
  ToggleLeft,
  ToggleRight,
  Copy,
  CheckCircle2,
  Loader2,
  Send,
} from 'lucide-react';
import { apiClient } from '../../../services/api';
import {
  ScheduledCronJobConfig,
  SupportedModule,
  WebhookEndpointConfig,
  WorkflowRule,
} from '../../../types/settings';
import {
  MODULE_LIST,
  buildDefaultCronJobs,
  buildDefaultWebhooks,
} from '../../../config/moduleRegistry';
import { useSettings } from '../../../context/SettingsContext';

// =========================================================================
// 1. Scheduled Cron Triggers View (Live DB + Immediate Run Dispatcher)
// =========================================================================
export const ScheduledCronView: React.FC = () => {
  const { systemConfig, saveSystemConfigPatch } = useSettings();
  const [jobs, setJobs] = useState<ScheduledCronJobConfig[]>(
    systemConfig.cronJobs || buildDefaultCronJobs()
  );
  const [workflows, setWorkflows] = useState<WorkflowRule[]>([]);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [newCron, setNewCron] = useState('0 8 * * 1-5');
  const [newModule, setNewModule] = useState<SupportedModule>('deals');
  const [newWorkflowId, setNewWorkflowId] = useState('');

  useEffect(() => {
    if (systemConfig.cronJobs) setJobs(systemConfig.cronJobs);
  }, [systemConfig.cronJobs]);

  useEffect(() => {
    apiClient.get<WorkflowRule[]>('/settings/workflows').then((r) => {
      if (Array.isArray(r)) setWorkflows(r);
    }).catch(() => { });
  }, []);

  const persistJobs = async (next: ScheduledCronJobConfig[]) => {
    setJobs(next);
    await saveSystemConfigPatch({ cronJobs: next });
  };

  const handleAddJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created: ScheduledCronJobConfig = {
      id: `cron_${Date.now()}`,
      name: newName.trim(),
      cronExpression: newCron.trim() || '0 8 * * *',
      targetModule: newModule,
      actionType: 'run_workflow',
      workflowId: newWorkflowId || undefined,
      description: `Scheduled ${newModule} automation trigger`,
      isActive: true,
    };
    await persistJobs([created, ...jobs]);
    setNewName('');
    setNewWorkflowId('');
  };

  const handleRunNow = async (job: ScheduledCronJobConfig) => {
    setRunningId(job.id);
    setStatusBanner(null);
    try {
      const res = await apiClient.post<any>(`/settings/cron/${job.id}/run`, {});
      if (res?.job) {
        setJobs((prev) => prev.map((j) => (j.id === job.id ? res.job : j)));
      }
      setStatusBanner(
        `Executed "${job.name}" (${res?.workflowsExecuted ?? 0} matching time_based_cron workflow(s) ran).`
      );
    } catch (err: any) {
      setStatusBanner(`Run error: ${err.message || 'Failed to trigger cron job'}`);
    } finally {
      setRunningId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-100 tracking-tight flex items-center gap-2">
          <Clock className="w-5 h-5 text-amber-400" />
          Scheduled Cron & Background Workflow Triggers
        </h2>
        <p className="text-xs text-slate-400">
          Configure recurring schedules across all 11 modules, link them to DAG workflows, or execute them on demand.
        </p>
      </div>

      {statusBanner && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-semibold">
            <CheckCircle2 className="w-4 h-4" /> {statusBanner}
          </span>
          <button onClick={() => setStatusBanner(null)} className="text-slate-400 hover:text-white">
            Dismiss
          </button>
        </div>
      )}

      <form
        onSubmit={handleAddJob}
        className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 grid grid-cols-1 md:grid-cols-5 gap-3 items-end"
      >
        <div className="md:col-span-2 space-y-1">
          <label className="text-[10px] font-mono uppercase text-slate-400">Schedule Name</label>
          <input
            type="text"
            placeholder="e.g. Weekly Stale Lead Sweep"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-slate-800 border border-slate-700 rounded-xl text-white"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[10px] font-mono uppercase text-slate-400">Cron (5-field)</label>
          <input
            type="text"
            value={newCron}
            onChange={(e) => setNewCron(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-slate-800 border border-slate-700 rounded-xl text-amber-300 font-mono"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[10px] font-mono uppercase text-slate-400">Module / Workflow</label>
          <div className="flex gap-1.5">
            <select
              value={newModule}
              onChange={(e) => setNewModule(e.target.value as SupportedModule)}
              className="w-1/2 px-2 py-2 text-xs bg-slate-800 border border-slate-700 rounded-xl text-white"
            >
              {MODULE_LIST.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.singularLabel}
                </option>
              ))}
            </select>
            <select
              value={newWorkflowId}
              onChange={(e) => setNewWorkflowId(e.target.value)}
              className="w-1/2 px-2 py-2 text-xs bg-slate-800 border border-slate-700 rounded-xl text-white"
            >
              <option value="">All Cron Rules</option>
              {workflows.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name || w.title}
                </option>
              ))}
            </select>
          </div>
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center justify-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" /> Add Schedule
        </button>
      </form>

      <div className="space-y-3">
        {jobs.map((job) => (
          <div
            key={job.id}
            className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-bold text-slate-100">{job.name}</h3>
                <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-mono uppercase">
                  {job.targetModule}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-mono mt-1">
                Cron: <strong className="text-slate-200">{job.cronExpression}</strong>
                {job.lastRunAt && ` • Last run: ${new Date(job.lastRunAt).toLocaleString()}`}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleRunNow(job)}
                disabled={runningId === job.id}
                className="px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-1.5"
              >
                {runningId === job.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                <span>Run Now</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  persistJobs(jobs.map((j) => (j.id === job.id ? { ...j, isActive: !j.isActive } : j)))
                }
                className="p-1 text-slate-400 hover:text-white"
              >
                {job.isActive ? (
                  <ToggleRight className="w-7 h-7 text-amber-400" />
                ) : (
                  <ToggleLeft className="w-7 h-7 text-slate-600" />
                )}
              </button>

              <button
                type="button"
                onClick={() => persistJobs(jobs.filter((j) => j.id !== job.id))}
                className="p-1.5 text-slate-500 hover:text-rose-400"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// =========================================================================
// 2. Webhooks Gateway View (Inbound & Outbound + Live Test Trigger)
// =========================================================================
export const WebhooksGatewayView: React.FC = () => {
  const { systemConfig, saveSystemConfigPatch } = useSettings();
  const [endpoints, setEndpoints] = useState<WebhookEndpointConfig[]>(
    systemConfig.webhooks || buildDefaultWebhooks()
  );
  const [testingId, setTestingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [newDirection, setNewDirection] = useState<'inbound' | 'outbound'>('inbound');
  const [newModule, setNewModule] = useState<SupportedModule>('leads');
  const [newUrl, setNewUrl] = useState('');

  useEffect(() => {
    if (systemConfig.webhooks) setEndpoints(systemConfig.webhooks);
  }, [systemConfig.webhooks]);

  const persistEndpoints = async (next: WebhookEndpointConfig[]) => {
    setEndpoints(next);
    await saveSystemConfigPatch({ webhooks: next });
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const id = `whk_${Date.now()}`;
    const secretToken = `whsec_${Math.random().toString(36).slice(2, 12)}`;
    const endpoint: WebhookEndpointConfig = {
      id,
      name: newName.trim(),
      direction: newDirection,
      targetModule: newModule,
      url:
        newDirection === 'inbound'
          ? `/api/v1/webhooks/automation/${id}`
          : newUrl.trim() || 'https://hooks.example.com/events',
      method: 'POST',
      secretToken: newDirection === 'inbound' ? secretToken : undefined,
      events: [newDirection === 'inbound' ? 'on_inbound_webhook' : 'on_stage_change'],
      isActive: true,
    };
    await persistEndpoints([endpoint, ...endpoints]);
    setNewName('');
    setNewUrl('');
  };

  const handleTestInbound = async (ep: WebhookEndpointConfig) => {
    setTestingId(ep.id);
    setFeedback(null);
    try {
      const res = await apiClient.post<any>(`/settings/webhooks/inbound/${ep.id}`, {
        source: 'settings_gateway_test',
        firstName: 'Webhook',
        lastName: 'Prospect',
        email: 'webhook.lead@example.co.za',
      });
      setFeedback(
        `Webhook "${ep.name}" verified (${res?.workflowsTriggered ?? 0} on_inbound_webhook workflow(s) executed).`
      );
    } catch (err: any) {
      setFeedback(`Webhook test failed: ${err.message || 'Request error'}`);
    } finally {
      setTestingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-100 tracking-tight flex items-center gap-2">
          <Webhook className="w-5 h-5 text-amber-400" />
          Inbound & Outbound Webhooks Gateway
        </h2>
        <p className="text-xs text-slate-400">
          Provision token-authenticated inbound endpoints that trigger <code>on_inbound_webhook</code> workflows, or manage outbound receivers.
        </p>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-center justify-between">
          <span>{feedback}</span>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-white">
            Close
          </button>
        </div>
      )}

      <form
        onSubmit={handleRegister}
        className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 grid grid-cols-1 md:grid-cols-5 gap-3 items-end"
      >
        <div className="space-y-1">
          <label className="text-[10px] font-mono uppercase text-slate-400">Endpoint Name</label>
          <input
            type="text"
            placeholder="e.g. Meta Lead Ads Hook"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-slate-800 border border-slate-700 rounded-xl text-white"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[10px] font-mono uppercase text-slate-400">Direction</label>
          <select
            value={newDirection}
            onChange={(e) => setNewDirection(e.target.value as 'inbound' | 'outbound')}
            className="w-full px-3 py-2 text-xs bg-slate-800 border border-slate-700 rounded-xl text-white"
          >
            <option value="inbound">Inbound Receiver</option>
            <option value="outbound">Outbound Destination</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-[10px] font-mono uppercase text-slate-400">Target Module</label>
          <select
            value={newModule}
            onChange={(e) => setNewModule(e.target.value as SupportedModule)}
            className="w-full px-3 py-2 text-xs bg-slate-800 border border-slate-700 rounded-xl text-white"
          >
            {MODULE_LIST.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-[10px] font-mono uppercase text-slate-400">
            {newDirection === 'outbound' ? 'Target URL' : 'Auto-Generated Path'}
          </label>
          <input
            type="text"
            disabled={newDirection === 'inbound'}
            placeholder={newDirection === 'inbound' ? '/api/v1/webhooks/automation/<id>' : 'https://...'}
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-slate-800 border border-slate-700 rounded-xl text-slate-200 font-mono disabled:opacity-60"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center justify-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" /> Register
        </button>
      </form>

      <div className="space-y-3">
        {endpoints.map((ep) => {
          const fullUrl =
            ep.direction === 'inbound' && ep.url.startsWith('/')
              ? `${window.location.origin}${ep.url}`
              : ep.url;
          return (
            <div
              key={ep.id}
              className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded font-mono font-bold uppercase border ${ep.direction === 'inbound'
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
                      }`}
                  >
                    {ep.direction}
                  </span>
                  <h3 className="text-xs font-bold text-white">{ep.name}</h3>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono uppercase">
                    {ep.targetModule}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {ep.direction === 'inbound' && (
                    <button
                      type="button"
                      onClick={() => handleTestInbound(ep)}
                      disabled={testingId === ep.id}
                      className="px-2.5 py-1 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/30 text-amber-300 text-xs font-bold flex items-center gap-1"
                    >
                      {testingId === ep.id ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Send className="w-3 h-3" />
                      )}
                      <span>Test Trigger</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      persistEndpoints(
                        endpoints.map((w) => (w.id === ep.id ? { ...w, isActive: !w.isActive } : w))
                      )
                    }
                    className="p-1 text-slate-400 hover:text-white"
                  >
                    {ep.isActive ? (
                      <ToggleRight className="w-7 h-7 text-amber-400" />
                    ) : (
                      <ToggleLeft className="w-7 h-7 text-slate-600" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => persistEndpoints(endpoints.filter((w) => w.id !== ep.id))}
                    className="p-1 text-slate-500 hover:text-rose-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={fullUrl}
                  className="flex-1 min-w-[240px] px-3 py-1.5 text-xs bg-slate-950 border border-slate-800 rounded-lg text-slate-200 font-mono"
                />
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(fullUrl)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1"
                >
                  <Copy className="w-3 h-3" /> Copy URL
                </button>
                {ep.secretToken && (
                  <button
                    type="button"
                    onClick={() => navigator.clipboard.writeText(ep.secretToken!)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-amber-300 font-mono flex items-center gap-1"
                    title="Pass in X-Webhook-Secret header"
                  >
                    <Copy className="w-3 h-3" /> Secret: {ep.secretToken}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
