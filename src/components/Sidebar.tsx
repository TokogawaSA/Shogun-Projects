import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { SupportedModule } from '../types/settings';
import {
  LayoutDashboard,
  FolderKanban,
  DollarSign,
  Building2,
  Users,
  Target,
  Cpu,
  Settings,
  Layers,
  Briefcase,
  Boxes,
  Receipt,
  FileSpreadsheet,
  LogOut,
  Radio,
  Calendar,
} from 'lucide-react';
import clsx from 'clsx';

interface SidebarNavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  moduleKey?: SupportedModule;
}

export const Sidebar: React.FC = () => {
  const navigate = useNavigate();
  const { user, tenant, logout } = useAuth();
  const { isModuleActive, canPerformModuleAction, getModuleMeta, systemConfig } = useSettings();

  const canShowItem = (item: SidebarNavItem) =>
    !item.moduleKey ||
    (isModuleActive(item.moduleKey) && canPerformModuleAction(item.moduleKey, 'view'));

  const modLabel = (mod: SupportedModule, fallback: string) => {
    const ov = systemConfig.moduleOverrides?.[mod];
    return ov?.label?.trim() || getModuleMeta(mod)?.label || fallback;
  };

  const workspaceItems: SidebarNavItem[] = (
    [
      { to: '/', label: 'Overview', icon: LayoutDashboard },
      { to: '/scheduler', label: modLabel('bookings', 'Scheduler & Bookings'), icon: Calendar, moduleKey: 'bookings' as const },
      { to: '/social', label: modLabel('social', 'Social Listening'), icon: Radio, moduleKey: 'social' as const },
    ] as SidebarNavItem[]
  ).filter(canShowItem);

  const projectPortfolioItems: SidebarNavItem[] = (
    [
      { to: '/projects', label: modLabel('projects', 'Projects Directory'), icon: FolderKanban, moduleKey: 'projects' as const },
      { to: '/pm', label: modLabel('tasks', 'Project Workspace'), icon: Briefcase, moduleKey: 'tasks' as const },
    ] as SidebarNavItem[]
  ).filter(canShowItem);

  const crmItems: SidebarNavItem[] = (
    [
      { to: '/crm/leads', label: modLabel('leads', 'Leads & Prospects'), icon: Target, moduleKey: 'leads' as const },
      { to: '/crm/accounts', label: modLabel('accounts', 'Client Accounts'), icon: Building2, moduleKey: 'accounts' as const },
      { to: '/crm/contacts', label: modLabel('contacts', 'Contacts Directory'), icon: Users, moduleKey: 'contacts' as const },
      { to: '/crm/deals', label: modLabel('deals', 'Deals & Revenue'), icon: DollarSign, moduleKey: 'deals' as const },
    ] as SidebarNavItem[]
  ).filter(canShowItem);

  const catalogItems: SidebarNavItem[] = (
    [
      { to: '/catalog', label: modLabel('catalog', 'Products & Services'), icon: Boxes, moduleKey: 'catalog' as const },
      { to: '/catalog/quotes', label: modLabel('quotes', 'Quote Builder & Scopes'), icon: FileSpreadsheet, moduleKey: 'quotes' as const },
      { to: '/catalog/invoices', label: modLabel('invoices', 'Invoices & Billing'), icon: Receipt, moduleKey: 'invoices' as const },
    ] as SidebarNavItem[]
  ).filter(canShowItem);

  const systemItems: SidebarNavItem[] = [
    { to: '/mcp', label: 'MCP & Agents', icon: Cpu },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  const brandName = systemConfig.companyDetails?.name || 'Shogun Projects';

  return (
    <aside className="w-64 h-screen bg-slate-900/95 border-r border-slate-700 flex flex-col flex-shrink-0 backdrop-blur-md">
      {/* Brand Header */}
      <div className="h-16 px-6 flex items-center gap-3 border-b border-slate-700">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center shadow-md shadow-indigo-500/20 shrink-0">
          <Layers className="w-5 h-5 text-white" />
        </div>
        <div className="min-w-0">
          <h1 className="text-sm font-bold tracking-tight text-slate-100 flex items-center gap-1.5 truncate">
            <span className="truncate">{brandName}</span>
            <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0">
              2.0
            </span>
          </h1>
          <p className="text-[11px] text-slate-400 truncate">
            {systemConfig.companyDetails?.domain || 'Antigravity Multi-Agent Hub'}
          </p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-4 overflow-y-auto">
        {workspaceItems.length > 0 && (
          <div className="space-y-1">
            <div className="px-3 pb-1 text-[10px] font-semibold text-slate-400 uppercase tracking-wider font-mono">
              Workspace
            </div>
            {workspaceItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    clsx(
                      'flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all duration-150',
                      isActive
                        ? 'bg-indigo-50 text-indigo-700 border border-indigo-200/80 shadow-sm font-semibold'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/70'
                    )
                  }
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        )}

        {projectPortfolioItems.length > 0 && (
          <div className="space-y-1">
            <div className="px-3 pb-1 text-[10px] font-semibold text-indigo-400 uppercase tracking-wider font-mono flex items-center justify-between">
              <span>Projects & Portfolio</span>
              <span className="text-[9px] px-1.5 py-0.2 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
                Delivery
              </span>
            </div>
            {projectPortfolioItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    clsx(
                      'flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all duration-150',
                      isActive
                        ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-600/30 font-semibold'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/70'
                    )
                  }
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        )}

        {crmItems.length > 0 && (
          <div className="space-y-1">
            <div className="px-3 pb-1 text-[10px] font-semibold text-indigo-400 uppercase tracking-wider font-mono flex items-center justify-between">
              <span>CRM Subsystem</span>
              <span className="text-[9px] px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                Modular
              </span>
            </div>
            {crmItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    clsx(
                      'flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all duration-150',
                      isActive
                        ? 'bg-indigo-50 text-indigo-700 border border-indigo-200/80 shadow-sm font-semibold'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/70'
                    )
                  }
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        )}

        {catalogItems.length > 0 && (
          <div className="space-y-1">
            <div className="px-3 pb-1 text-[10px] font-semibold text-violet-400 uppercase tracking-wider font-mono flex items-center justify-between">
              <span>Catalog & Billing</span>
              <span className="text-[9px] px-1.5 py-0.2 rounded bg-violet-50 text-violet-700 border border-violet-200">
                Commerce
              </span>
            </div>
            {catalogItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/catalog'}
                  className={({ isActive }) =>
                    clsx(
                      'flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all duration-150',
                      isActive
                        ? 'bg-indigo-50 text-indigo-700 border border-indigo-200/80 shadow-sm font-semibold'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/70'
                    )
                  }
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        )}

        {/* System & Tools */}
        <div className="space-y-1">
          <div className="px-3 pb-1 text-[10px] font-semibold text-slate-400 uppercase tracking-wider font-mono">
            Platform
          </div>
          {systemItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  clsx(
                    'flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all duration-150',
                    isActive
                      ? 'bg-indigo-50 text-indigo-700 border border-indigo-200/80 shadow-sm font-semibold'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/70'
                  )
                }
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* Footer / User Profile & Logout */}
      <div className="p-4 border-t border-slate-700 bg-slate-900/50 space-y-2">
        {user ? (
          <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-800/80 border border-slate-700">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white font-bold text-xs flex items-center justify-center flex-shrink-0">
                {user.displayName?.[0]?.toUpperCase() || 'U'}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-100 truncate">{user.displayName || user.email}</p>
                <p className="text-[10px] text-slate-400 font-mono truncate">{tenant?.name || brandName}</p>
              </div>
            </div>
            <button
              onClick={() => {
                logout();
                navigate('/login');
              }}
              title="Sign Out"
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-700 transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <NavLink
              to="/login"
              className="flex-1 py-1.5 text-center text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition"
            >
              Sign In
            </NavLink>
            <NavLink
              to="/register"
              className="flex-1 py-1.5 text-center text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition border border-slate-700"
            >
              Register
            </NavLink>
          </div>
        )}
      </div>
    </aside>
  );
};

export default Sidebar;
