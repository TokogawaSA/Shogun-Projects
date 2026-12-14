import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Cpu,
  Gauge,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import clsx from 'clsx';
import { apiClient } from '../../services/api';

type ByokProvider = 'OPENAI' | 'ANTHROPIC';
type McpAgentActor = 'Copilot' | 'Sentinel' | 'Worker' | 'Auditor';

interface AgentMetrics {
  executions: number;
  creditsCharged: number;
  promptTokens: number;
  completionTokens: number;
  redactedFieldCount: number;
}

interface McpExecutionRow {
  id: string;
  agentActor: McpAgentActor;
  toolName: string;
  promptTokens: number;
  completionTokens: number;
  creditsCharged: number;
  usedByok: boolean;
  redactedFieldCount: number;
  latencyMs: number;
  createdAt: string;
}

interface McpUsagePayload {
  quota: {
    id: string;
    tenantId: string;
    billingPeriodStart: string;
    billingPeriodEnd: string;
    monthlyCreditsIncluded: number;
    creditsUsed: number;
    topUpCreditsBalance: number;
    remainingCredits: number;
    utilizationPercent: number;
    alert80PercentSent: boolean;
  };
  byok: {
    byokEnabled: boolean;
    byokProvider: ByokProvider | null;
    hasEncryptedKey: boolean;
    maskedApiKey: string | null;
  };
  rateLimits: {
    burstCapacity: number;
    refillRatePerMinute: number;
  };
  agentBreakdown: Record<McpAgentActor, AgentMetrics>;
  recentExecutions: McpExecutionRow[];
}

const AGENT_META: Record<
  McpAgentActor,
  { label: string; subtitle: string; badgeClass: string; barClass: string }
> = {
  Copilot: {
    label: 'Copilot',
    subtitle: 'Interactive sidecar assistant',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    barClass: 'bg-sky-500',
  },
  Sentinel: {
    label: 'Sentinel',
    subtitle: 'Account & risk intelligence',
    badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    barClass: 'bg-indigo-500',
  },
  Worker: {
    label: 'Worker',
    subtitle: 'Autonomous task & workflow agent',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    barClass: 'bg-amber-500',
  },
  Auditor: {
    label: 'Auditor',
    subtitle: 'POPIA & compliance verification',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    barClass: 'bg-emerald-500',
  },
};

export const AiGovernanceView: React.FC = () => {
  const [usage, setUsage] = useState<McpUsagePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // BYOK form state
  const [byokEnabled, setByokEnabled] = useState(false);
  const [byokProvider, setByokProvider] = useState<ByokProvider>('OPENAI');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [savingByok, setSavingByok] = useState(false);

  const loadUsage = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiClient.get<McpUsagePayload>('/v1/mcp/usage');
      setUsage(data);
      setByokEnabled(data.byok.byokEnabled);
      setByokProvider(data.byok.byokProvider || 'OPENAI');
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Failed to load MCP AI usage and credit telemetry.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsage();
  }, [loadUsage]);

  const handleSaveByok = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingByok(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const payload: Record<string, unknown> = {
        byokEnabled,
        byokProvider,
      };
      if (apiKeyInput.trim()) {
        payload.apiKey = apiKeyInput.trim();
      }
      await apiClient.put('/v1/mcp/byok', payload);
      setApiKeyInput('');
      setSuccessMsg('Encrypted BYOK configuration saved successfully.');
      await loadUsage();
    } catch (err: any) {
      setError(
        err?.response?.data?.error || err?.message || 'Failed to save BYOK configuration.'
      );
    } finally {
      setSavingByok(false);
    }
  };

  const handleClearKey = async () => {
    setSavingByok(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await apiClient.put('/v1/mcp/byok', {
        byokEnabled: false,
        byokProvider: null,
        clearApiKey: true,
      });
      setApiKeyInput('');
      setSuccessMsg('Stored BYOK API key cleared and BYOK disabled.');
      await loadUsage();
    } catch (err: any) {
      setError(err?.response?.data?.error || err?.message || 'Failed to clear BYOK key.');
    } finally {
      setSavingByok(false);
    }
  };

  const totalAgentCredits = usage
    ? (Object.values(usage.agentBreakdown) as AgentMetrics[]).reduce(
        (sum, m) => sum + m.creditsCharged,
        0
      )
    : 0;

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
              MCP Intelligence Gateway
            </span>
            <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" /> POPIA s72 PII Redaction Active
            </span>
          </div>
          <h1 className="text-2xl font-bold text-slate-100 flex items-center gap-2">
            <Cpu className="w-6 h-6 text-indigo-400" />
            AI Governance, Credit Meter &amp; BYOK Vault
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Monitor monthly workspace AI credits, per-agent consumption, Redis token-bucket rate
            limits, and AES-256-GCM Bring-Your-Own-Key credentials.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadUsage()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-sm font-medium transition-colors"
        >
          <RefreshCw className={clsx('w-4 h-4', loading && 'animate-spin')} />
          Refresh Telemetry
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {loading && !usage ? (
        <div className="flex items-center justify-center py-20 text-slate-400 gap-3">
          <Loader2 className="w-5 h-5 animate-spin text-indigo-400" />
          Loading workspace AI metering telemetry...
        </div>
      ) : (
        usage && (
          <>
            {/* Top Row: AI Credit Meter + Rate Limit Guard */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Monthly Credit Meter */}
              <div className="lg:col-span-2 rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-indigo-400" />
                      Monthly AI Credit Meter
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Billing cycle:{' '}
                      {new Date(usage.quota.billingPeriodStart).toLocaleDateString()} –{' '}
                      {new Date(usage.quota.billingPeriodEnd).toLocaleDateString()}
                    </p>
                  </div>
                  <span
                    className={clsx(
                      'text-xs font-mono px-2.5 py-1 rounded-full border',
                      usage.byok.byokEnabled
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        : usage.quota.utilizationPercent >= 100
                          ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                          : usage.quota.utilizationPercent >= 80
                            ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                            : 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
                    )}
                  >
                    {usage.byok.byokEnabled
                      ? `BYOK Active (${usage.byok.byokProvider})`
                      : `${usage.quota.utilizationPercent}% Used`}
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between">
                    <div className="text-3xl font-bold text-slate-100 tabular-nums">
                      {usage.quota.creditsUsed.toLocaleString()}
                      <span className="text-sm font-normal text-slate-400 ml-2">
                        / {usage.quota.monthlyCreditsIncluded.toLocaleString()} included credits
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 tabular-nums">
                      Top-up balance:{' '}
                      <span className="text-slate-200 font-semibold">
                        {usage.quota.topUpCreditsBalance.toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <div className="h-3 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={clsx(
                        'h-full rounded-full transition-all duration-500',
                        usage.quota.utilizationPercent >= 100
                          ? 'bg-rose-500'
                          : usage.quota.utilizationPercent >= 80
                            ? 'bg-amber-500'
                            : 'bg-indigo-500'
                      )}
                      style={{ width: `${Math.min(100, usage.quota.utilizationPercent)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>
                      Remaining available:{' '}
                      <strong className="text-slate-200">
                        {usage.quota.remainingCredits.toLocaleString()} credits
                      </strong>
                    </span>
                    {usage.quota.alert80PercentSent && (
                      <span className="text-amber-400 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" /> 80% admin threshold alert sent
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Token-Bucket Rate Limiter Card */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 flex flex-col justify-between space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                    <Gauge className="w-4 h-4 text-amber-400" />
                    Token-Bucket Guard
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Atomic Redis Lua rate limiter protecting workspace margins against runaway agent
                    loops.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-slate-800/70 border border-slate-700/60 p-3">
                    <div className="text-[11px] uppercase tracking-wider text-slate-400">
                      Burst Cap
                    </div>
                    <div className="text-xl font-bold text-slate-100 mt-1 tabular-nums">
                      {usage.rateLimits.burstCapacity}{' '}
                      <span className="text-xs font-normal text-slate-400">req</span>
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-800/70 border border-slate-700/60 p-3">
                    <div className="text-[11px] uppercase tracking-wider text-slate-400">
                      Refill Rate
                    </div>
                    <div className="text-xl font-bold text-slate-100 mt-1 tabular-nums">
                      {usage.rateLimits.refillRatePerMinute}{' '}
                      <span className="text-xs font-normal text-slate-400">/min</span>
                    </div>
                  </div>
                </div>

                <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-emerald-400" />
                  Returns HTTP 429 + Retry-After when burst bucket depletes.
                </div>
              </div>
            </div>

            {/* Agent Breakdown: Copilot vs Sentinel vs Worker vs Auditor */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                  <Bot className="w-4 h-4 text-sky-400" />
                  Agent Consumption Breakdown
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Current billing period executions, credits charged, token volume, and POPIA PII
                  redactions by actor.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {(Object.keys(AGENT_META) as McpAgentActor[]).map((actor) => {
                  const meta = AGENT_META[actor];
                  const stats = usage.agentBreakdown[actor] || {
                    executions: 0,
                    creditsCharged: 0,
                    promptTokens: 0,
                    completionTokens: 0,
                    redactedFieldCount: 0,
                  };
                  const sharePct =
                    totalAgentCredits > 0
                      ? Math.round((stats.creditsCharged / totalAgentCredits) * 100)
                      : 0;

                  return (
                    <div
                      key={actor}
                      className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={clsx(
                            'text-xs font-semibold px-2 py-0.5 rounded-full border',
                            meta.badgeClass
                          )}
                        >
                          {meta.label}
                        </span>
                        <span className="text-xs text-slate-400 tabular-nums">
                          {stats.executions} runs
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">{meta.subtitle}</p>
                      <div className="text-2xl font-bold text-slate-100 tabular-nums">
                        {stats.creditsCharged.toLocaleString()}{' '}
                        <span className="text-xs font-normal text-slate-400">credits</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={clsx('h-full rounded-full', meta.barClass)}
                          style={{ width: `${sharePct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                        <span>
                          {(stats.promptTokens + stats.completionTokens).toLocaleString()} tokens
                        </span>
                        <span>{stats.redactedFieldCount} PII redacted</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Encrypted BYOK Management */}
            <form
              onSubmit={handleSaveByok}
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-emerald-400" />
                    Bring-Your-Own-Key (BYOK) Vault
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Route MCP LLM traffic through your organization&apos;s OpenAI or Anthropic
                    account without consuming workspace monthly credits.
                  </p>
                </div>

                <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={byokEnabled}
                    onChange={(e) => setByokEnabled(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-indigo-500 focus:ring-indigo-500"
                  />
                  <span className="text-sm font-medium text-slate-200">Enable BYOK Routing</span>
                </label>
              </div>

              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-200 flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  API keys are encrypted at rest with <strong>AES-256-GCM</strong> inside RLS-isolated
                  tenant storage. <strong>POPIA Section 72 PII Redaction</strong> continues to run
                  unconditionally on all payloads even when BYOK is enabled.
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-300">LLM Provider</label>
                  <select
                    value={byokProvider}
                    onChange={(e) => setByokProvider(e.target.value as ByokProvider)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="OPENAI">OpenAI (GPT-4o / o-series)</option>
                    <option value="ANTHROPIC">Anthropic (Claude)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-300">
                    API Key{' '}
                    {usage.byok.hasEncryptedKey && usage.byok.maskedApiKey && (
                      <span className="text-slate-500 font-mono ml-1">
                        (Stored: {usage.byok.maskedApiKey})
                      </span>
                    )}
                  </label>
                  <input
                    type="password"
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder={
                      usage.byok.hasEncryptedKey
                        ? 'Enter new key to rotate (leave blank to keep existing)'
                        : 'sk-... or sk-ant-...'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                {usage.byok.hasEncryptedKey ? (
                  <button
                    type="button"
                    onClick={() => void handleClearKey()}
                    disabled={savingByok}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-medium transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Revoke &amp; Clear Stored Key
                  </button>
                ) : (
                  <span className="text-xs text-slate-500">No BYOK key stored for this tenant.</span>
                )}

                <button
                  type="submit"
                  disabled={savingByok}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
                >
                  {savingByok ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  Save BYOK Settings
                </button>
              </div>
            </form>

            {/* Recent Execution Ledger */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
              <h2 className="text-base font-semibold text-slate-100">
                Recent MCP Execution Ledger
              </h2>
              {usage.recentExecutions.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">
                  No MCP tool executions recorded in the current billing period yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400">
                        <th className="py-2 pr-4 font-medium">Timestamp</th>
                        <th className="py-2 pr-4 font-medium">Agent</th>
                        <th className="py-2 pr-4 font-medium">Tool</th>
                        <th className="py-2 pr-4 font-medium text-right">Tokens</th>
                        <th className="py-2 pr-4 font-medium text-right">Credits</th>
                        <th className="py-2 pr-4 font-medium text-right">PII Redacted</th>
                        <th className="py-2 font-medium text-right">Latency</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70 text-slate-300">
                      {usage.recentExecutions.map((row) => (
                        <tr key={row.id} className="hover:bg-slate-800/30">
                          <td className="py-2.5 pr-4 font-mono text-slate-400">
                            {new Date(row.createdAt).toLocaleString()}
                          </td>
                          <td className="py-2.5 pr-4">
                            <span
                              className={clsx(
                                'px-2 py-0.5 rounded-full border text-[11px]',
                                AGENT_META[row.agentActor]?.badgeClass ||
                                  'bg-slate-800 text-slate-300 border-slate-700'
                              )}
                            >
                              {row.agentActor}
                            </span>
                          </td>
                          <td className="py-2.5 pr-4 font-mono text-slate-200">{row.toolName}</td>
                          <td className="py-2.5 pr-4 text-right tabular-nums">
                            {(row.promptTokens + row.completionTokens).toLocaleString()}
                          </td>
                          <td className="py-2.5 pr-4 text-right tabular-nums">
                            {row.usedByok ? (
                              <span className="text-emerald-400 font-mono">BYOK (0)</span>
                            ) : (
                              row.creditsCharged
                            )}
                          </td>
                          <td className="py-2.5 pr-4 text-right tabular-nums">
                            {row.redactedFieldCount}
                          </td>
                          <td className="py-2.5 text-right tabular-nums text-slate-400">
                            {row.latencyMs}ms
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )
      )}
    </div>
  );
};

export default AiGovernanceView;
