import React, { useState, useEffect } from 'react';
import {
  Building,
  Coins,
  History,
  Save,
  CheckCircle2,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { apiClient } from '../../../services/api';
import { CompanyDetails, UnifiedAuditRecord } from '../../../types/settings';
import { useCurrency, SUPPORTED_CURRENCIES, parseCurrency } from '../../../context/CurrencyContext';
import { useSettings } from '../../../context/SettingsContext';

// =========================================================================
// 1. Company Branding View
// =========================================================================
export const CompanyBrandingView: React.FC = () => {
  const { updateCurrency } = useCurrency();
  const { systemConfig, saveSystemConfigPatch } = useSettings();
  const [details, setDetails] = useState<CompanyDetails>(systemConfig.companyDetails);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    setDetails(systemConfig.companyDetails);
  }, [systemConfig.companyDetails]);

  const handleSave = async () => {
    setSaving(true);
    setSaveSuccess(false);
    try {
      await saveSystemConfigPatch({ companyDetails: details });
      if (details.currency) {
        updateCurrency(details.currency, details.fiscalYearStart);
      }
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to save company branding:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-100 tracking-tight flex items-center gap-2">
            <Building className="w-5 h-5 text-purple-400" />
            Company Branding & Profile
          </h2>
          <p className="text-xs text-slate-400">
            Tenant organization branding, logo, primary domain and default timezones.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {saveSuccess && (
            <span className="text-xs text-emerald-400 flex items-center gap-1 font-semibold">
              <CheckCircle2 className="w-4 h-4" /> Branding Saved!
            </span>
          )}
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition-colors flex items-center gap-1.5 shadow-sm"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </div>

      <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-4 backdrop-blur-md">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-200">Company Name</label>
            <input
              type="text"
              value={details.name}
              onChange={(e) => setDetails({ ...details, name: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-slate-800 border border-slate-700 rounded-lg text-slate-100"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-200">Primary Domain</label>
            <input
              type="text"
              value={details.domain}
              onChange={(e) => setDetails({ ...details, domain: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-slate-800 border border-slate-700 rounded-lg text-slate-100"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-200">Organization Timezone</label>
            <select
              value={details.timezone}
              onChange={(e) => setDetails({ ...details, timezone: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-slate-800 border border-slate-700 rounded-lg text-slate-100"
            >
              <option>UTC+02:00 (Africa/Johannesburg)</option>
              <option>UTC+00:00 (GMT / London)</option>
              <option>UTC+01:00 (Europe/Paris)</option>
              <option>UTC+02:00 (Europe/Berlin)</option>
              <option>UTC-05:00 (US Eastern)</option>
              <option>UTC-08:00 (US Pacific)</option>
              <option>UTC+09:00 (Asia/Tokyo)</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-200">Brand Logo URL</label>
            <input
              type="text"
              value={details.logoUrl || ''}
              onChange={(e) => setDetails({ ...details, logoUrl: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-slate-800 border border-slate-700 rounded-lg text-slate-100 font-mono"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// 2. Currency & Fiscal Settings View
// =========================================================================
export const CurrencyFiscalView: React.FC = () => {
  const { currency: contextCurrency, fiscalYearStart: contextFiscal, updateCurrency, formatCurrency } = useCurrency();
  const { systemConfig, saveSystemConfigPatch } = useSettings();
  const [currency, setCurrency] = useState(systemConfig.companyDetails.currency || contextCurrency);
  const [fiscalYearStart, setFiscalYearStart] = useState(
    systemConfig.companyDetails.fiscalYearStart || contextFiscal
  );
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    if (systemConfig.companyDetails.currency) setCurrency(systemConfig.companyDetails.currency);
    if (systemConfig.companyDetails.fiscalYearStart) {
      setFiscalYearStart(systemConfig.companyDetails.fiscalYearStart);
    }
  }, [systemConfig.companyDetails.currency, systemConfig.companyDetails.fiscalYearStart]);

  const handleSave = async () => {
    setSaving(true);
    setSaveSuccess(false);
    try {
      await saveSystemConfigPatch({
        companyDetails: {
          ...systemConfig.companyDetails,
          currency,
          fiscalYearStart,
        },
      });
      updateCurrency(currency, fiscalYearStart);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to save currency & fiscal settings:', err);
    } finally {
      setSaving(false);
    }
  };

  const previewParsed = parseCurrency(currency);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-100 tracking-tight flex items-center gap-2">
            <Coins className="w-5 h-5 text-purple-400" />
            Currency & Fiscal Settings
          </h2>
          <p className="text-xs text-slate-400">
            Define corporate base currency, multi-currency conversion tables and financial calendar start.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {saveSuccess && (
            <span className="text-xs text-emerald-400 flex items-center gap-1 font-semibold">
              <CheckCircle2 className="w-4 h-4" /> Fiscal Settings Saved & Applied Globally!
            </span>
          )}
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition-colors flex items-center gap-1.5 shadow-sm"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? 'Saving...' : 'Save Fiscal Settings'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-100 uppercase font-mono">Corporate Base Currency</h3>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/20 font-bold">
              {previewParsed.code} ({previewParsed.symbol})
            </span>
          </div>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-slate-800 border border-slate-700 rounded-lg text-slate-100 font-medium"
          >
            {SUPPORTED_CURRENCIES.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-slate-500">
            All CRM deals, catalog price books, quotes, SARS tax invoices, and custom currency fields format using this standard.
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-3">
          <h3 className="text-xs font-bold text-slate-100 uppercase font-mono">Fiscal Year Commencement</h3>
          <select
            value={fiscalYearStart}
            onChange={(e) => setFiscalYearStart(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-slate-800 border border-slate-700 rounded-lg text-slate-100"
          >
            <option value="January">January 1st (Calendar Year)</option>
            <option value="March">March 1st (South African Tax Year)</option>
            <option value="April">April 1st</option>
            <option value="July">July 1st</option>
            <option value="October">October 1st</option>
          </select>
          <p className="text-[11px] text-slate-500">
            Determines quarter boundaries (Q1-Q4) for forecasting, quota calculations, and fiscal year revenue rollups.
          </p>
        </div>
      </div>

      <div className="p-5 rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950/20 to-slate-900 border border-slate-800/80 shadow-md space-y-3">
        <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
          <span className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono flex items-center gap-1.5">
            <Coins className="w-3.5 h-3.5 text-emerald-400" />
            Live Currency Formatting Preview
          </span>
          <span className="text-[10px] text-slate-400 font-mono">
            Active System Standard: <strong className="text-emerald-400">{currency}</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
            <span className="text-[10px] text-slate-400 font-mono block">Sample Deal Value</span>
            <span className="text-lg font-black text-emerald-400 font-mono mt-0.5 block">
              {formatCurrency(145000, currency)}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
            <span className="text-[10px] text-slate-400 font-mono block">Sample Pipeline Rollup</span>
            <span className="text-lg font-black text-indigo-300 font-mono mt-0.5 block">
              {formatCurrency(2450000, currency)}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
            <span className="text-[10px] text-slate-400 font-mono block">Catalog Unit Price</span>
            <span className="text-lg font-black text-amber-400 font-mono mt-0.5 block">
              {formatCurrency(3200.5, currency)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// 3. Live Unified Audit Trail & Workflow Mutation Logs View
// =========================================================================
export const AuditTrailView: React.FC = () => {
  const [logs, setLogs] = useState<UnifiedAuditRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [sourceFilter, setSourceFilter] = useState<'all' | 'audit_trail' | 'entity_activity' | 'workflow_run'>('all');
  const [search, setSearch] = useState('');

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const data = await apiClient.get<UnifiedAuditRecord[]>('/settings/audit-logs?limit=120').catch(() => []);
      setLogs(Array.isArray(data) ? data : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const filteredLogs = logs.filter((l) => {
    if (
      sourceFilter !== 'all' &&
      l.source !== sourceFilter &&
      !(sourceFilter === 'audit_trail' && l.source === 'system_audit')
    ) {
      return false;
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        l.description.toLowerCase().includes(q) ||
        l.actor.toLowerCase().includes(q) ||
        (l.entityType || l.module || '').toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-100 tracking-tight flex items-center gap-2">
            <History className="w-5 h-5 text-purple-400" />
            Unified Audit Trail & Workflow Ledger
          </h2>
          <p className="text-xs text-slate-400">
            Live PostgreSQL ledger aggregating admin mutations, entity activity logs, and workflow DAG executions.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchLogs}
          className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Ledger</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-800">
          {(
            [
              { id: 'all', label: 'All Events' },
              { id: 'audit_trail', label: 'Admin & Config' },
              { id: 'workflow_run', label: 'Workflow Runs' },
              { id: 'entity_activity', label: 'Module Activity' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSourceFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${sourceFilter === tab.id
                ? 'bg-purple-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
                }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <input
          type="text"
          placeholder="Search actor, module, or description..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full sm:w-72 px-3 py-1.5 text-xs bg-slate-900 border border-slate-800 rounded-xl text-white"
        />
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden backdrop-blur-md">
        <table className="w-full text-left text-xs text-slate-200">
          <thead className="bg-slate-800/80 text-slate-400 uppercase font-mono text-[10px] border-b border-slate-800">
            <tr>
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-4 py-3">Source</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Entity / Module</th>
              <th className="px-4 py-3">Description</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                  <Loader2 className="w-5 h-5 animate-spin text-purple-400 mx-auto mb-2" />
                  Loading live audit stream...
                </td>
              </tr>
            ) : filteredLogs.length > 0 ? (
              filteredLogs.map((log) => (
                <tr key={`${log.source}-${log.id}`} className="hover:bg-slate-800/40 transition-colors">
                  <td className="px-4 py-3 text-slate-400 font-mono text-[11px] whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded font-mono font-semibold border ${log.source === 'workflow_run'
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        : log.source === 'entity_activity'
                          ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                          : 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                        }`}
                    >
                      {log.source.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-100">{log.actor}</td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300 font-mono text-[10px]">
                      {log.entityType || log.module}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-300 max-w-md truncate" title={log.description}>
                    {log.description}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500 text-xs">
                  No audit records match your current filter. Save any setting or run a workflow simulation to record an entry.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
