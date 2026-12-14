import React, { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  LayoutDashboard,
  FileCheck2,
  Receipt,
  FolderOpen,
  LogOut,
  Building2,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import {
  portalApi,
  getPortalToken,
  clearPortalToken,
} from './portalApi';
import { PortalLoginView } from './PortalLoginView';
import { PortalOverviewView } from './PortalOverviewView';
import { PortalApprovalsView } from './PortalApprovalsView';
import { PortalInvoicesView } from './PortalInvoicesView';
import { PortalDocumentsView } from './PortalDocumentsView';

type PortalTab = 'overview' | 'approvals' | 'invoices' | 'documents';

function resolveTabFromPath(pathname: string): PortalTab {
  if (pathname.startsWith('/portal/approvals')) return 'approvals';
  if (pathname.startsWith('/portal/invoices')) return 'invoices';
  if (pathname.startsWith('/portal/documents')) return 'documents';
  return 'overview';
}

export const ClientPortalLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [hasToken, setHasToken] = useState<boolean>(() => Boolean(getPortalToken()));
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');

  const activeTab = useMemo(() => resolveTabFromPath(location.pathname), [location.pathname]);

  const {
    data: session,
    isLoading: sessionLoading,
    isError: sessionError,
  } = useQuery({
    queryKey: ['portal', 'session'],
    queryFn: () => portalApi.getSession(),
    enabled: hasToken,
    retry: false,
  });

  const { data: overviewData } = useQuery({
    queryKey: ['portal', 'overview', selectedProjectId || null],
    queryFn: () => portalApi.getOverview(selectedProjectId || null),
    enabled: hasToken && Boolean(session),
  });

  const handleNavigateTab = (tab: PortalTab) => {
    const pathMap: Record<PortalTab, string> = {
      overview: '/portal',
      approvals: '/portal/approvals',
      invoices: '/portal/invoices',
      documents: '/portal/documents',
    };
    navigate(pathMap[tab]);
  };

  const handleSignOut = () => {
    clearPortalToken();
    queryClient.removeQueries({ queryKey: ['portal'] });
    setHasToken(false);
    navigate('/portal', { replace: true });
  };

  if (!hasToken || sessionError) {
    return (
      <PortalLoginView
        onAuthenticated={() => {
          setHasToken(true);
          queryClient.invalidateQueries({ queryKey: ['portal'] });
          navigate('/portal', { replace: true });
        }}
      />
    );
  }

  if (sessionLoading || !session) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-indigo-400" />
        <p className="text-xs text-slate-400 font-mono">
          Verifying External Client Portal Session...
        </p>
      </div>
    );
  }

  const pendingApprovalsBadge = overviewData?.summary?.pendingApprovals ?? 0;
  const unpaidInvoicesBadge = overviewData?.summary?.unpaidInvoicesCount ?? 0;

  const tabs: Array<{
    id: PortalTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', label: 'Overview & Milestones', icon: LayoutDashboard },
    {
      id: 'approvals',
      label: 'Approvals (Quotes & Change Requests)',
      icon: FileCheck2,
      badge: pendingApprovalsBadge,
    },
    {
      id: 'invoices',
      label: 'Invoices & Payments',
      icon: Receipt,
      badge: unpaidInvoicesBadge,
    },
    { id: 'documents', label: 'Documents & Drawings', icon: FolderOpen },
  ];

  const activeProjectId = selectedProjectId || null;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Branded Header */}
      <header className="sticky top-0 z-30 bg-slate-950/90 backdrop-blur border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Tenant Brand Logo & Identity */}
          <div className="flex items-center gap-3 min-w-0">
            {session.tenant.logoUrl ? (
              <img
                src={session.tenant.logoUrl}
                alt={session.tenant.name}
                className="h-9 w-9 rounded-xl object-contain bg-white/5 border border-slate-800 p-1 shrink-0"
              />
            ) : (
              <div className="h-9 w-9 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-300 font-bold text-sm shrink-0">
                {session.tenant.name.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold text-white truncate">
                  {session.tenant.name}
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                  <ShieldCheck className="w-3 h-3" /> Client Portal
                </span>
              </div>
              <div className="text-xs text-slate-400 truncate flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 shrink-0" />
                <span>{session.account?.accountName || session.contact.fullName}</span>
              </div>
            </div>
          </div>

          {/* Active Project Selector & Sign Out */}
          <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
            <select
              aria-label="Select active project"
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="flex-1 sm:flex-none sm:min-w-[220px] px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
            >
              <option value="">All Projects ({session.projects.length})</option>
              {session.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code ? `[${p.code}] ` : ''}
                  {p.title}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleSignOut}
              className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300 flex items-center gap-1.5 shrink-0"
              title="Sign out of Client Portal"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* 4 Navigation Tabs (Mobile-First Horizontal Scroll) */}
        <nav
          aria-label="Client Portal Navigation"
          className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto no-scrollbar border-t border-slate-900"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleNavigateTab(tab.id)}
                className={`relative px-3.5 py-3 text-xs font-semibold whitespace-nowrap flex items-center gap-2 border-b-2 transition ${
                  isActive
                    ? 'border-indigo-500 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
                {typeof tab.badge === 'number' && tab.badge > 0 && (
                  <span
                    className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full ${
                      isActive
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'overview' && (
          <PortalOverviewView
            projectId={activeProjectId}
            onNavigateTab={handleNavigateTab}
          />
        )}
        {activeTab === 'approvals' && (
          <PortalApprovalsView
            projectId={activeProjectId}
            defaultSignerName={session.contact.fullName}
          />
        )}
        {activeTab === 'invoices' && (
          <PortalInvoicesView projectId={activeProjectId} />
        )}
        {activeTab === 'documents' && (
          <PortalDocumentsView projectId={activeProjectId} />
        )}
      </main>

      {/* Minimal Compliance Footer */}
      <footer className="border-t border-slate-900 py-4 px-4 sm:px-6 text-center text-[11px] text-slate-500">
        Signed in as <span className="text-slate-300">{session.contact.email}</span> · POPIA
        Audit-Logged External Client Portal · Powered by Shogun Projects
      </footer>
    </div>
  );
};

export default ClientPortalLayout;
