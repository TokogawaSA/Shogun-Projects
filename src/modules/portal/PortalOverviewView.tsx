import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  FolderKanban,
  FileCheck2,
  Receipt,
  FileText,
  Layers,
  Loader2,
  Calendar,
} from 'lucide-react';
import { portalApi, formatZar } from './portalApi';

interface PortalOverviewViewProps {
  projectId: string | null;
  onNavigateTab: (tab: 'overview' | 'approvals' | 'invoices' | 'documents') => void;
}

const PHASE_LABELS: Record<string, string> = {
  SD: 'Schematic Design',
  DD: 'Design Development',
  CD: 'Construction Documents',
  CA: 'Construction Administration',
};

export const PortalOverviewView: React.FC<PortalOverviewViewProps> = ({
  projectId,
  onNavigateTab,
}) => {
  const { data, isLoading, error } = useQuery({
    queryKey: ['portal', 'overview', projectId],
    queryFn: () => portalApi.getOverview(projectId),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-400 gap-2 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-indigo-400" /> Loading project overview &amp; milestones...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
        Unable to load project overview. Please refresh or contact your project manager.
      </div>
    );
  }

  const { summary, milestones, phases } = data;

  return (
    <div className="space-y-6">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active Projects</span>
            <FolderKanban className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="text-2xl font-bold text-white">{summary.activeProjects}</div>
          <div className="text-[11px] text-slate-500">Scoped to your client account</div>
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab('approvals')}
          className="text-left p-4 rounded-2xl bg-slate-900/80 border border-slate-800 hover:border-amber-500/40 transition space-y-2"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Pending Approvals</span>
            <FileCheck2 className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-white">{summary.pendingApprovals}</div>
          <div className="text-[11px] text-amber-300/80">
            {summary.pendingQuotes} quote(s) · {summary.pendingChangeRequests} change request(s)
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('invoices')}
          className="text-left p-4 rounded-2xl bg-slate-900/80 border border-slate-800 hover:border-emerald-500/40 transition space-y-2"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Outstanding Balance</span>
            <Receipt className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-white">
            {formatZar(summary.outstandingZar)}
          </div>
          <div className="text-[11px] text-slate-400">
            {summary.unpaidInvoicesCount} unpaid SARS tax invoice(s)
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('documents')}
          className="text-left p-4 rounded-2xl bg-slate-900/80 border border-slate-800 hover:border-sky-500/40 transition space-y-2"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Documents &amp; Drawings</span>
            <FileText className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-bold text-white">{summary.documentsCount}</div>
          <div className="text-[11px] text-slate-500">Authorized deliverables &amp; revisions</div>
        </button>
      </div>

      {/* Milestones Section */}
      <section className="rounded-2xl bg-slate-900/70 border border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Project Milestones</h2>
            <p className="text-xs text-slate-400">
              Live delivery gates and completion tracking
            </p>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {milestones.length} milestone(s)
          </span>
        </div>

        {milestones.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No milestones have been published for the selected project yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {milestones.map((m) => {
              const pct = Math.min(100, Math.max(0, Math.round(m.completionPercentage || 0)));
              const isDone = m.status === 'completed' || pct === 100;
              return (
                <div key={m.id} className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <Clock className="w-4 h-4 text-indigo-400 shrink-0" />
                      )}
                      <span className="text-sm font-semibold text-white truncate">
                        {m.title}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                        {m.projectTitle}
                      </span>
                    </div>
                    {m.description && (
                      <p className="text-xs text-slate-400 line-clamp-2">{m.description}</p>
                    )}
                    {m.dueDate && (
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                        <Calendar className="w-3.5 h-3.5" />
                        Due {new Date(m.dueDate).toLocaleDateString('en-ZA')}
                      </div>
                    )}
                  </div>

                  <div className="sm:w-48 shrink-0 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="capitalize text-slate-400">
                        {m.status.replace('_', ' ')}
                      </span>
                      <span className="font-mono font-semibold text-white">{pct}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isDone ? 'bg-emerald-500' : 'bg-indigo-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* AEC Phase Gates (when present) */}
      {phases.length > 0 && (
        <section className="rounded-2xl bg-slate-900/70 border border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-800 flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">AEC Delivery Phases</h2>
              <p className="text-xs text-slate-400">
                Architectural &amp; engineering phase gate sign-offs
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4">
            {phases.map((ph) => (
              <div
                key={ph.id}
                className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300">
                    {ph.phaseType}
                  </span>
                  <span
                    className={`text-[11px] font-medium ${
                      ph.isCompleted ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {ph.isCompleted ? 'Signed Off' : 'Active'}
                  </span>
                </div>
                <div className="text-xs font-semibold text-white">
                  {PHASE_LABELS[ph.phaseType] || ph.phaseType}
                </div>
                <div className="text-[11px] text-slate-400 truncate">{ph.projectTitle}</div>
                {ph.signOffDate && (
                  <div className="text-[11px] text-slate-500">
                    Signed {new Date(ph.signOffDate).toLocaleDateString('en-ZA')}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
