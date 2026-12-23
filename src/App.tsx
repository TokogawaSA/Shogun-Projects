import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, useLocation, Navigate, Link } from 'react-router-dom';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { CurrencyProvider } from './context/CurrencyContext';
import { SettingsProvider, useSettings } from './context/SettingsContext';
import { ProjectProvider } from './context/ProjectContext';
import { ThemeProvider } from './context/ThemeContext';
import { SupportedModule } from './types/settings';
import { renderSettingsRoutes } from './routes/settingsRoutes';
import { renderCrmRoutes } from './routes/crmRoutes';
import { renderPpmRoutes } from './routes/ppmRoutes';
import { renderCatalogRoutes } from './routes/catalogRoutes';
import { renderPmRoutes } from './routes/projectManagementRoutes';
import { useAuth } from './context/AuthContext';
import { Loader2, ShieldAlert, Settings } from 'lucide-react';

// Lazy-loaded Public, Portal & Auth Shells (isolated from heavy staff workspace chunks)
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const PublicWebFormPage = lazy(() =>
  import('./pages/PublicWebFormPage').then((m) => ({ default: m.PublicWebFormPage }))
);
const PublicBookingPage = lazy(() =>
  import('./pages/PublicBookingPage').then((m) => ({ default: m.PublicBookingPage }))
);
const ClientPortalLayout = lazy(() =>
  import('./modules/portal/ClientPortalLayout').then((m) => ({ default: m.ClientPortalLayout }))
);

// Lazy-loaded Staff Workspace Pages
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const ProjectsPage = lazy(() =>
  import('./pages/ProjectsPage').then((m) => ({ default: m.ProjectsPage }))
);
const ProjectWorkspace = lazy(() =>
  import('./modules/projects/ProjectWorkspace').then((m) => ({ default: m.ProjectWorkspace }))
);
const McpServersPage = lazy(() =>
  import('./pages/McpServersPage').then((m) => ({ default: m.McpServersPage }))
);
const SchedulerPage = lazy(() =>
  import('./modules/scheduler/pages/SchedulerPage').then((m) => ({ default: m.SchedulerPage }))
);
const SocialListeningHub = lazy(() =>
  import('./modules/social/components/SocialListeningHub').then((m) => ({
    default: m.SocialListeningHub,
  }))
);

const FullScreenFallback: React.FC<{ label?: string }> = ({
  label = 'Loading workspace module...',
}) => (
  <div className="h-full min-h-[280px] w-full flex flex-col items-center justify-center bg-slate-950 text-slate-100 space-y-3">
    <Loader2 className="w-7 h-7 animate-spin text-[#7AF400]" />
    <p className="text-xs text-slate-400 font-mono">{label}</p>
  </div>
);

function resolveGuardedModule(pathname: string): SupportedModule | null {
  if (pathname.startsWith('/crm/leads')) return 'leads';
  if (pathname.startsWith('/crm/accounts')) return 'accounts';
  if (pathname.startsWith('/crm/contacts')) return 'contacts';
  if (pathname.startsWith('/crm/deals') || pathname === '/deals') return 'deals';
  if (pathname === '/projects' || pathname === '/portfolio' || pathname.startsWith('/ppm'))
    return 'projects';
  if (pathname.startsWith('/pm') || pathname === '/gantt') return 'tasks';
  if (pathname.startsWith('/catalog/quotes')) return 'quotes';
  if (pathname.startsWith('/catalog/invoices')) return 'invoices';
  if (pathname.startsWith('/catalog')) return 'catalog';
  if (pathname.startsWith('/scheduler')) return 'bookings';
  if (pathname.startsWith('/social')) return 'social';
  return null;
}

const StaffWorkspaceShell: React.FC = () => {
  const location = useLocation();
  const { isModuleActive, canPerformModuleAction, getModuleMeta } = useSettings();
  const isSettingsActive = location.pathname.startsWith('/settings');
  const guardedModule = resolveGuardedModule(location.pathname);
  const isModuleBlocked =
    guardedModule !== null &&
    (!isModuleActive(guardedModule) || !canPerformModuleAction(guardedModule, 'view'));

  const getPageInfo = () => {
    const path = location.pathname;
    if (path === '/projects' || path === '/portfolio') {
      return {
        title: 'Projects & Portfolio Vitals',
        subtitle: 'Zoho-model multi-project aggregator, lifecycle stages & active workspaces',
      };
    }
    if (path.startsWith('/crm/leads')) {
      return {
        title: 'Leads Management',
        subtitle: 'VTiger prospect qualification, lead conversion & activity stream',
      };
    }
    if (path.startsWith('/crm/deals') || path === '/deals') {
      return {
        title: 'Deals & Revenue',
        subtitle: 'Sales pipeline tracking, probability matrix & automated project conversion',
      };
    }
    if (path.startsWith('/crm/accounts')) {
      return {
        title: 'Client Accounts',
        subtitle: 'Account firmographics, health monitoring & Account 360 overview',
      };
    }
    if (path.startsWith('/crm/contacts')) {
      return {
        title: 'Contacts Directory',
        subtitle: 'Client stakeholder directory, lifecycle stages & project linkage',
      };
    }
    if (path === '/gantt' || path.includes('/gantt')) {
      return {
        title: 'Interactive Gantt Timeline & Critical Path',
        subtitle: 'Finish-to-start dependency flow, duration bars & critical path calculation',
      };
    }
    if (path === '/mcp') {
      return {
        title: 'MCP Servers & Tools',
        subtitle: 'Model Context Protocol server management',
      };
    }
    if (path.includes('/milestones')) {
      return {
        title: 'Project Milestones & Deliverable Gates',
        subtitle: 'Strategic phase delivery gates, dynamic completion percentages & task groups',
      };
    }
    if (path.includes('/costing')) {
      return {
        title: 'Project Deliverables & Revenue Costing',
        subtitle: 'Billable deliverables, catalog item margin tracking & milestone rollups',
      };
    }
    if (path.startsWith('/catalog/quotes')) {
      return {
        title: 'Interactive Quote Builder & Line Items',
        subtitle:
          'Commercial quotations, business & client details, itemised scope & pricing, terms, and quote-to-invoice conversion',
      };
    }
    if (path.startsWith('/catalog/invoices')) {
      return {
        title: 'Invoices & Billing System',
        subtitle: 'SARS tax invoices, itemised scope & pricing, payment tracking & due dates',
      };
    }
    if (path.startsWith('/ppm') || path.startsWith('/pm') || path.startsWith('/projects/')) {
      return {
        title: 'Project Workspace & Modular AEC Engine',
        subtitle: 'Phase-gated [SD/DD/CD/CA] delivery, drawings, CA RFIs & admin-modular tabs',
      };
    }
    if (path.startsWith('/catalog')) {
      return {
        title: 'Products & Services Catalog',
        subtitle: 'Hardware inventory, billable services, recurring SLA subscriptions & SKUs',
      };
    }
    if (path.startsWith('/social')) {
      const socialMeta = getModuleMeta('social');
      return {
        title: socialMeta.label,
        subtitle: socialMeta.description,
      };
    }
    if (path.startsWith('/settings/automation/forms')) {
      return {
        title: 'Web Forms & Workflow Routing',
        subtitle:
          'Dynamic web forms with full conditional logic matrix and automated routing to CRM & Projects',
      };
    }
    if (path.startsWith('/settings')) {
      return {
        title: 'Settings & Administration Hub',
        subtitle: 'Tenant-isolated VTiger administration, workflows, schemas & access control',
      };
    }
    if (path === '/scheduler') {
      return {
        title: 'Scheduler & Bookings',
        subtitle: 'Interactive team calendar, client appointment booking & CRM/Project sync',
      };
    }
    return {
      title: 'System Overview',
      subtitle: 'NU-SUITE Enterprise Operations Command Center',
    };
  };

  const { title, subtitle } = getPageInfo();

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-950 text-slate-100">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header title={title} subtitle={subtitle} />
        <main className={isSettingsActive ? 'flex-1 overflow-hidden p-0' : 'flex-1 overflow-y-auto p-8'}>
          {isModuleBlocked && guardedModule ? (
            <div className="max-w-lg mx-auto mt-16 p-8 rounded-2xl bg-slate-900/80 border border-slate-800 text-center space-y-4 shadow-2xl">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 mx-auto">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-bold text-white">
                {getModuleMeta(guardedModule).label} is Disabled or Restricted
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                This module is currently turned off in the Module Manager or restricted by your active RBAC Profile.
              </p>
              <div className="flex items-center justify-center gap-3 pt-2">
                <Link
                  to="/"
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
                >
                  Back to Overview
                </Link>
                <Link
                  to="/settings/customization/modules"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white flex items-center gap-1.5"
                >
                  <Settings className="w-3.5 h-3.5" /> Open Module Manager
                </Link>
              </div>
            </div>
          ) : (
            <Suspense fallback={<FullScreenFallback />}>
              <Routes>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/projects" element={<ProjectsPage />} />
                <Route path="/portfolio" element={<ProjectsPage />} />
                <Route path="/projects/:id" element={<ProjectWorkspace />} />
                <Route path="/projects/:id/workspace" element={<ProjectWorkspace />} />
                <Route path="/projects/:id/*" element={<ProjectWorkspace />} />
                <Route path="/projects/costing" element={<Navigate to="/projects" replace />} />
                <Route path="/projects/milestones" element={<Navigate to="/projects" replace />} />
                <Route path="/projects/gantt" element={<ProjectWorkspace />} />
                <Route path="/gantt" element={<ProjectWorkspace />} />

                {renderPmRoutes()}
                {renderPpmRoutes()}
                {renderCrmRoutes()}
                {renderCatalogRoutes()}

                <Route path="/scheduler" element={<SchedulerPage />} />
                <Route path="/social" element={<SocialListeningHub />} />
                <Route path="/mcp" element={<McpServersPage />} />
                <Route path="/forms" element={<Navigate to="/settings/automation/forms" replace />} />

                {renderSettingsRoutes()}
              </Routes>
            </Suspense>
          )}
        </main>
      </div>
    </div>
  );
};

const RootRouter: React.FC = () => {
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();

  const isClientPortalRoute =
    location.pathname === '/portal' || location.pathname.startsWith('/portal/');
  const isPublicBookingRoute = location.pathname.startsWith('/book/');
  const isPublicFormRoute =
    location.pathname.startsWith('/forms/') || location.pathname.startsWith('/public/forms/');
  const isAuthRoute = location.pathname === '/login' || location.pathname === '/register';

  if (isClientPortalRoute) {
    return (
      <Suspense fallback={<FullScreenFallback label="Loading Client Portal..." />}>
        <Routes>
          <Route path="/portal" element={<ClientPortalLayout />} />
          <Route path="/portal/*" element={<ClientPortalLayout />} />
        </Routes>
      </Suspense>
    );
  }

  if (isPublicBookingRoute) {
    return (
      <Suspense fallback={<FullScreenFallback label="Loading Booking Calendar..." />}>
        <Routes>
          <Route path="/book/:hostId/:slug" element={<PublicBookingPage />} />
          <Route path="/book/:slug" element={<PublicBookingPage />} />
        </Routes>
      </Suspense>
    );
  }

  if (isPublicFormRoute) {
    return (
      <Suspense fallback={<FullScreenFallback label="Loading Form..." />}>
        <Routes>
          <Route path="/forms/:formId" element={<PublicWebFormPage />} />
          <Route path="/public/forms/:formId" element={<PublicWebFormPage />} />
        </Routes>
      </Suspense>
    );
  }

  if (isAuthRoute) {
    return (
      <Suspense fallback={<FullScreenFallback label="Loading Sign-In..." />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Routes>
      </Suspense>
    );
  }

  if (authLoading) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-slate-950 text-slate-100 space-y-4">
        <Loader2 className="w-8 h-8 animate-spin text-[#7AF400]" />
        <p className="text-xs text-slate-400 font-mono">
          Initializing NU-SUITE Platform &amp; Secure Auth...
        </p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return (
    <CurrencyProvider>
      <SettingsProvider>
        <ProjectProvider>
          <StaffWorkspaceShell />
        </ProjectProvider>
      </SettingsProvider>
    </CurrencyProvider>
  );
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <RootRouter />
      </BrowserRouter>
    </ThemeProvider>
  );
};

export default App;
