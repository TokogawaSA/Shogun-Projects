import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Terminal,
  Bell,
  FolderKanban,
  Briefcase,
  DollarSign,
  Users,
  Shield,
} from 'lucide-react';
import clsx from 'clsx';
import { NeedsReplyInboxDrawer } from '../modules/crm/components/email/NeedsReplyInboxDrawer';
import { OfflineSyncIndicator } from './OfflineSyncIndicator';

export const Header: React.FC<{ title: string; subtitle?: string }> = ({ title, subtitle }) => {
  const location = useLocation();

  const tabClass = (active: boolean) =>
    clsx(
      'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 border',
      active
        ? 'bg-[#27272A] text-white border-[#7AF400]/45 shadow-subtle'
        : 'text-slate-400 border-transparent hover:text-slate-100 hover:bg-slate-700/50'
    );

  return (
    <header className="h-16 px-8 border-b border-slate-700 bg-slate-900/90 backdrop-blur-md flex items-center justify-between sticky top-0 z-20 gap-4 shadow-sm">
      <div className="flex items-center gap-6">
        <div>
          <h2 className="text-lg font-bold text-slate-100 tracking-tight">{title}</h2>
          {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
        </div>

        {/* Top Navigation Tabs */}
        <div className="hidden lg:flex items-center bg-slate-800/80 p-1 rounded-xl border border-slate-700 gap-0.5">
          <NavLink to="/projects" className={({ isActive }) => tabClass(isActive)}>
            <FolderKanban className="w-3.5 h-3.5" />
            <span>Projects</span>
          </NavLink>

          <NavLink to="/pm" className={({ isActive }) => tabClass(isActive)}>
            <Briefcase className="w-3.5 h-3.5" />
            <span>Workspace</span>
          </NavLink>

          <NavLink
            to="/crm/deals"
            className={({ isActive }) => tabClass(isActive || location.pathname === '/deals')}
          >
            <DollarSign className="w-3.5 h-3.5" />
            <span>Deals</span>
          </NavLink>

          <NavLink to="/crm/accounts" className={({ isActive }) => tabClass(isActive)}>
            <span>Accounts</span>
          </NavLink>

          <NavLink
            to="/crm/contacts"
            className={({ isActive }) => tabClass(isActive || location.pathname === '/crm')}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Contacts</span>
          </NavLink>

          <NavLink
            to="/settings"
            className={({ isActive }) =>
              tabClass(isActive || location.pathname.startsWith('/settings'))
            }
          >
            <Shield className="w-3.5 h-3.5 text-accent-muted" />
            <span>Settings</span>
          </NavLink>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <OfflineSyncIndicator />
        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-800/80 border border-[#7AF400]/25 text-slate-200 text-xs font-mono">
          <span className="w-2 h-2 rounded-full nu-lime-dot animate-pulse inline-block" />
          <span>NU-SUITE Engine: Online</span>
        </div>

        <div className="flex items-center gap-2">
          <NeedsReplyInboxDrawer />
          <button className="p-2 rounded-lg bg-slate-800 text-slate-300 hover:text-slate-100 hover:bg-slate-700 transition border border-slate-700/60">
            <Bell className="w-4 h-4" />
          </button>
          <button className="p-2 rounded-lg bg-slate-800 text-slate-300 hover:text-slate-100 hover:bg-slate-700 transition border border-slate-700/60">
            <Terminal className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};

export default Header;
