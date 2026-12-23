/**
 * Related Lists Sub-Panel Navigation & Linked Collections Viewer (VTiger-Style)
 * Manages Sub-Panel tabs: Summary, Details, Projects, Tasks, Activity Stream.
 * Renders embedded Linked Projects table and Linked Tasks checklists.
 */

import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiClient } from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { EntityModuleName } from '../../../types/crmEntities';
import {
  Layers,
  CheckSquare,
  Activity,
  Plus,
  ExternalLink,
  Square,
  Check,
  Calendar,
  LayoutGrid,
  FileText,
  Radio,
  Receipt,
  Mail,
  FileSignature,
  Link2,
  Unlink,
  Search,
  X,
  Loader2,
} from 'lucide-react';
import { ContextualBookingsPanel } from '../../scheduler/components/ContextualBookingsPanel';
import { ContextualBillingPanel } from '../../catalog/components/ContextualBillingPanel';
import { ContextualDocumentationPanel } from './ContextualDocumentationPanel';
import { EmailTimelinePanel } from './email/EmailTimelinePanel';
import { crmDocumentService } from '../services/crmDocumentService';
import { getRecordSegment } from '../utils/customerSegment';

export type SubPanelTab =
  | 'summary'
  | 'details'
  | 'documentation'
  | 'billing'
  | 'emails'
  | 'projects'
  | 'tasks'
  | 'activities'
  | 'social'
  | 'bookings';

export interface RelatedListsNavProps {
  moduleName: EntityModuleName;
  recordId: string;
  record: Record<string, any>;
  activeTab: SubPanelTab;
  onTabChange: (tab: SubPanelTab) => void;
  billingAction?: 'new_quote' | 'new_invoice' | null;
  onBillingActionHandled?: () => void;
  className?: string;
}

export const RelatedListsNav: React.FC<RelatedListsNavProps> = ({
  moduleName,
  recordId,
  record,
  activeTab,
  onTabChange,
  billingAction = null,
  onBillingActionHandled,
  className = '',
}) => {
  const { user } = useAuth();
  const tenantId = user?.tenantId || 'tenant-default';
  const navigate = useNavigate();
  const segment = getRecordSegment(record);
  const canShowBilling =
    moduleName === 'accounts' ||
    moduleName === 'deals' ||
    (moduleName === 'contacts' && segment === 'B2C');
  const canShowDocumentation = moduleName === 'accounts' || moduleName === 'deals';

  // Linked Data States
  const [linkedProjects, setLinkedProjects] = useState<any[]>([]);
  const [linkedTasks, setLinkedTasks] = useState<any[]>([]);
  const [socialInteractions, setSocialInteractions] = useState<any[]>([]);
  const [documentationCount, setDocumentationCount] = useState<number>(0);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [loadingSocial, setLoadingSocial] = useState(false);

  // New Task Form Drawer / Inline Modal
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState('medium');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [isSavingTask, setIsSavingTask] = useState(false);

  // Deal <-> Project Link / Unlink / Inline Create State
  const [isLinkProjectOpen, setIsLinkProjectOpen] = useState(false);
  const [allProjectsForLookup, setAllProjectsForLookup] = useState<any[]>([]);
  const [loadingProjectLookup, setLoadingProjectLookup] = useState(false);
  const [projectLookupSearch, setProjectLookupSearch] = useState('');
  const [linkingProjectId, setLinkingProjectId] = useState<string | null>(null);
  const [unlinkingProjectId, setUnlinkingProjectId] = useState<string | null>(null);
  const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);
  const [newProjectTitle, setNewProjectTitle] = useState('');
  const [newProjectDescription, setNewProjectDescription] = useState('');
  const [isCreatingProject, setIsCreatingProject] = useState(false);
  const [projectActionError, setProjectActionError] = useState<string | null>(null);

  // Fetch Linked Social Interactions
  useEffect(() => {
    if (!recordId) return;
    const filterParam = moduleName === 'contacts' ? { contactId: recordId } : { accountId: recordId };
    setLoadingSocial(true);
    apiClient
      .get<any>('/v1/social/interactions', { params: filterParam })
      .then((res) => {
        setSocialInteractions(res?.data || []);
      })
      .catch(() => setSocialInteractions([]))
      .finally(() => setLoadingSocial(false));
  }, [recordId, moduleName]);

  // Fetch Documentation Count for Accounts & Deals
  useEffect(() => {
    if (!recordId || !canShowDocumentation) {
      setDocumentationCount(0);
      return;
    }
    let active = true;
    const loadDocCount = async () => {
      try {
        if (moduleName === 'deals') {
          const res = await crmDocumentService.listForDeal(recordId, record.accountId || undefined);
          if (active) {
            setDocumentationCount(
              res.documents.length + res.inheritedAccountDocuments.length
            );
          }
        } else if (moduleName === 'accounts') {
          const list = await crmDocumentService.list({ accountId: recordId });
          if (active) setDocumentationCount(list.length);
        }
      } catch {
        if (active) setDocumentationCount(0);
      }
    };
    void loadDocCount();
    return () => {
      active = false;
    };
  }, [recordId, moduleName, canShowDocumentation, record.accountId]);

  // 1. Fetch Linked Projects
  useEffect(() => {
    if (!recordId) return;
    setLoadingProjects(true);

    const loadProjects = async () => {
      try {
        const list = await apiClient.get<any[]>('/projects').catch(() => []);
        if (Array.isArray(list)) {
          const matching = list.filter((p: any) => {
            if (moduleName === 'accounts') {
              return p.accountId === recordId || p.organizationId === recordId;
            }
            if (moduleName === 'deals') {
              return p.dealId === recordId || p.id === record.linkedProjectId;
            }
            if (moduleName === 'contacts') {
              return p.primaryContactId === recordId || p.accountId === record.accountId;
            }
            return false;
          });
          setLinkedProjects(matching);
        }
      } catch (err) {
        console.warn('[RelatedListsNav] Projects query fallback:', err);
        setLinkedProjects([]);
      } finally {
        setLoadingProjects(false);
      }
    };

    loadProjects();
  }, [moduleName, recordId, record.accountId, record.linkedProjectId]);

  // 2. Fetch Linked Tasks
  useEffect(() => {
    if (!recordId) return;
    setLoadingTasks(true);

    const loadTasks = async () => {
      try {
        if (moduleName === 'accounts') {
          const list = await apiClient
            .get<any[]>(`/projects/tasks/all?accountId=${encodeURIComponent(recordId)}`)
            .catch(() => []);
          setLinkedTasks(Array.isArray(list) ? list : []);
        } else if (moduleName === 'contacts') {
          const list = await apiClient
            .get<any[]>(`/projects/tasks/all?contactId=${encodeURIComponent(recordId)}`)
            .catch(() => []);
          setLinkedTasks(Array.isArray(list) ? list : []);
        } else {
          const list = await apiClient.get<any[]>('/projects/tasks/all').catch(() => []);
          if (Array.isArray(list)) {
            const matched = list.filter(
              (t: any) =>
                t.relatedEntityId === recordId ||
                t.accountId === recordId ||
                t.contactId === recordId
            );
            setLinkedTasks(matched);
          } else {
            setLinkedTasks([]);
          }
        }
      } catch {
        setLinkedTasks([]);
      } finally {
        setLoadingTasks(false);
      }
    };

    loadTasks();
  }, [moduleName, recordId, tenantId]);

  // Open Deal -> Link Existing Project Lookup Modal
  const handleOpenLinkProject = async () => {
    setProjectActionError(null);
    setProjectLookupSearch('');
    setIsLinkProjectOpen(true);
    setLoadingProjectLookup(true);
    try {
      const list = await apiClient.get<any[]>('/projects').catch(() => []);
      setAllProjectsForLookup(Array.isArray(list) ? list : []);
    } finally {
      setLoadingProjectLookup(false);
    }
  };

  // Link Existing Project to Deal (syncs Project.dealId & Deal.linkedProjectId on server)
  const handleLinkProjectToDeal = async (project: any) => {
    if (linkingProjectId) return;
    setLinkingProjectId(project.id);
    setProjectActionError(null);
    try {
      const updated = await apiClient.put<any>(`/projects/${project.id}`, {
        dealId: recordId,
      });
      const merged = { ...project, ...(updated || {}), dealId: recordId };
      setLinkedProjects((prev) =>
        prev.some((p) => p.id === project.id)
          ? prev.map((p) => (p.id === project.id ? merged : p))
          : [merged, ...prev]
      );
      setIsLinkProjectOpen(false);
    } catch (err: any) {
      setProjectActionError(err?.message || 'Failed to link project to deal.');
    } finally {
      setLinkingProjectId(null);
    }
  };

  // Unlink Project from Deal (syncs Project.dealId = null & recomputes Deal.linkedProjectId)
  const handleUnlinkProjectFromDeal = async (projectId: string) => {
    if (unlinkingProjectId) return;
    setUnlinkingProjectId(projectId);
    setProjectActionError(null);
    try {
      await apiClient.put(`/projects/${projectId}`, { dealId: null });
      setLinkedProjects((prev) => prev.filter((p) => p.id !== projectId));
    } catch (err: any) {
      setProjectActionError(err?.message || 'Failed to unlink project from deal.');
    } finally {
      setUnlinkingProjectId(null);
    }
  };

  // Create New Project Pre-Linked to Deal
  const handleCreateLinkedProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectTitle.trim() || isCreatingProject) return;
    setIsCreatingProject(true);
    setProjectActionError(null);
    try {
      const created = await apiClient.post<any>('/projects', {
        title: newProjectTitle.trim(),
        description: newProjectDescription.trim(),
        dealId: recordId,
        accountId: record.accountId || null,
        primaryContactId: record.contactId || null,
      });
      if (created) {
        setLinkedProjects((prev) => [created, ...prev]);
      }
      setNewProjectTitle('');
      setNewProjectDescription('');
      setIsCreateProjectOpen(false);
    } catch (err: any) {
      setProjectActionError(err?.message || 'Failed to create linked project.');
    } finally {
      setIsCreatingProject(false);
    }
  };

  // Toggle Task Completion
  const handleToggleTaskStatus = async (taskId: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'done' ? 'todo' : 'done';
    setLinkedTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t))
    );

    try {
      await apiClient.put(`/projects/tasks/${taskId}`, {
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error('[RelatedListsNav] Task status toggle error:', err);
    }
  };

  // Create Linked Task
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim() || isSavingTask) return;

    setIsSavingTask(true);
    const newTaskId = `TSK-${Date.now().toString(36)}`;
    const newTask = {
      id: newTaskId,
      title: taskTitle.trim(),
      priority: taskPriority,
      status: 'todo',
      dueDate: taskDueDate || null,
      tenantId,
      relatedEntityType: moduleName,
      relatedEntityId: recordId,
      accountId: moduleName === 'accounts' ? recordId : record.accountId || null,
      contactId: moduleName === 'contacts' ? recordId : record.contactId || null,
      dealId: moduleName === 'deals' ? recordId : null,
      creatorId: user?.uid || 'usr-admin',
      assigneeId: record.assignedUserId || user?.uid || 'usr-admin',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      const created = await apiClient.post<any>('/projects/tasks', newTask);
      setLinkedTasks((prev) => [created || newTask, ...prev]);
      setTaskTitle('');
      setTaskDueDate('');
      setIsTaskModalOpen(false);
    } catch (err) {
      console.error('[RelatedListsNav] Task creation error:', err);
    } finally {
      setIsSavingTask(false);
    }
  };

  return (
    <div className={`space-y-4 ${className}`}>
      {/* 1. Sub-Panel Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-2 overflow-x-auto select-none">
        <button
          onClick={() => onTabChange('summary')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${activeTab === 'summary'
            ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
            }`}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          Summary
        </button>

        <button
          onClick={() => onTabChange('details')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${activeTab === 'details'
            ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
            }`}
        >
          <FileText className="w-3.5 h-3.5" />
          Details & Layout Blocks
        </button>

        {canShowDocumentation && (
          <button
            onClick={() => onTabChange('documentation')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${activeTab === 'documentation'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
              }`}
          >
            <FileSignature className="w-3.5 h-3.5" />
            Documentation
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] ${activeTab === 'documentation'
                ? 'bg-white/20 text-white'
                : 'bg-slate-800 text-slate-400'
                }`}
            >
              {documentationCount}
            </span>
          </button>
        )}

        {canShowBilling && (
          <button
            onClick={() => onTabChange('billing')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${activeTab === 'billing'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
              }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            Quotes & Invoices
          </button>
        )}

        <button
          onClick={() => onTabChange('projects')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${activeTab === 'projects'
            ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
            }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Linked Projects
          <span
            className={`px-1.5 py-0.2 rounded-full text-[10px] ${activeTab === 'projects'
              ? 'bg-white/20 text-white'
              : 'bg-slate-800 text-slate-400'
              }`}
          >
            {linkedProjects.length}
          </span>
        </button>

        <button
          onClick={() => onTabChange('tasks')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${activeTab === 'tasks'
            ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
            }`}
        >
          <CheckSquare className="w-3.5 h-3.5" />
          Tasks & Reminders
          <span
            className={`px-1.5 py-0.2 rounded-full text-[10px] ${activeTab === 'tasks'
              ? 'bg-white/20 text-white'
              : 'bg-slate-800 text-slate-400'
              }`}
          >
            {linkedTasks.length}
          </span>
        </button>

        <button
          onClick={() => onTabChange('activities')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${activeTab === 'activities'
            ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
            }`}
        >
          <Activity className="w-3.5 h-3.5" />
          Activity Stream
        </button>

        <button
          onClick={() => onTabChange('social')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${activeTab === 'social'
            ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
            }`}
        >
          <Radio className="w-3.5 h-3.5" />
          Social Activity
          <span
            className={`px-1.5 py-0.2 rounded-full text-[10px] ${activeTab === 'social'
              ? 'bg-white/20 text-white'
              : 'bg-slate-800 text-slate-400'
              }`}
          >
            {socialInteractions.length}
          </span>
        </button>

        <button
          onClick={() => onTabChange('bookings')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${activeTab === 'bookings'
            ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
            }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          Bookings & Meetings
        </button>

        {(moduleName === 'contacts' || moduleName === 'accounts' || moduleName === 'deals') && (
          <button
            onClick={() => onTabChange('emails')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${activeTab === 'emails'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
              }`}
          >
            <Mail className="w-3.5 h-3.5" />
            Emails
          </button>
        )}
      </div>

      {/* Documentation Sub-Panel Content (Accounts & Deals) */}
      {activeTab === 'documentation' && canShowDocumentation && (
        <ContextualDocumentationPanel
          mode={moduleName === 'deals' ? 'deal' : 'account'}
          accountId={moduleName === 'accounts' ? recordId : record.accountId || undefined}
          dealId={moduleName === 'deals' ? recordId : undefined}
          title={`${record.accountName || record.dealName || (moduleName === 'deals' ? 'Deal' : 'Account')} Documentation`}
          onCountChange={setDocumentationCount}
        />
      )}

      {/* Quotes & Invoices Sub-Panel Content (Accounts, Deals & B2C Contacts) */}
      {activeTab === 'billing' && canShowBilling && (
        <ContextualBillingPanel
          accountId={moduleName === 'accounts' ? recordId : record.accountId || undefined}
          dealId={moduleName === 'deals' ? recordId : undefined}
          projectId={record.linkedProjectId || undefined}
          defaultClientDetails={
            moduleName === 'accounts'
              ? {
                accountId: recordId,
                clientName: record.accountName || record.name || '',
                email: record.email || '',
                phone: record.primaryPhone || '',
                vatNumber: segment === 'B2B' ? record.vatRegistrationNumber || '' : '',
                registrationNumber: segment === 'B2B' ? record.cipcRegistrationNumber || '' : '',
                billingAddress: [
                  record.billingStreet,
                  record.billingCity,
                  record.billingState,
                  record.billingPostalCode,
                  record.billingCountry,
                ]
                  .filter(Boolean)
                  .join(', '),
              }
              : moduleName === 'contacts'
                ? {
                  accountId: record.accountId || undefined,
                  clientName: `${record.firstName || ''} ${record.lastName || ''}`.trim() || record.accountName || '',
                  email: record.email || '',
                  phone: record.mobile || record.phone || '',
                  billingAddress: [
                    record.mailingStreet,
                    record.mailingCity,
                    record.mailingState,
                    record.mailingPostalCode,
                    record.mailingCountry,
                  ]
                    .filter(Boolean)
                    .join(', '),
                }
                : record.accountId
                  ? {
                    accountId: record.accountId,
                    clientName: record.accountName || '',
                  }
                  : undefined
          }
          title={`${moduleName === 'contacts'
              ? `${record.firstName || ''} ${record.lastName || ''}`.trim() || 'Consumer'
              : record.accountName || record.dealName || 'Client'
            } Quotes & Invoices`}
          initialAction={billingAction}
          onActionHandled={onBillingActionHandled}
        />
      )}

      {/* 2. Projects Sub-Panel Content */}
      {activeTab === 'projects' && (
        <div className="bg-slate-900/70 border border-slate-800/90 rounded-2xl p-6 shadow-xl space-y-4 animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Linked Projects</h3>
              <p className="text-xs text-slate-400">
                Delivery and execution workspaces affiliated with this {moduleName.slice(0, -1)}.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {moduleName === 'deals' && (
                <button
                  type="button"
                  onClick={handleOpenLinkProject}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl transition-all"
                >
                  <Link2 className="w-3.5 h-3.5 text-indigo-400" />
                  Link Existing Project
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (moduleName === 'deals') {
                    setProjectActionError(null);
                    setNewProjectTitle(record.dealName ? `${record.dealName} — Delivery` : '');
                    setNewProjectDescription('');
                    setIsCreateProjectOpen(true);
                  } else {
                    navigate('/projects');
                  }
                }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-all shadow"
              >
                <Plus className="w-3.5 h-3.5" />
                New Project
              </button>
            </div>
          </div>

          {projectActionError && (
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              {projectActionError}
            </div>
          )}

          {loadingProjects ? (
            <div className="py-8 text-center text-xs text-slate-500">Loading projects...</div>
          ) : linkedProjects.length === 0 ? (
            <div className="py-12 text-center text-slate-500 space-y-2">
              <Layers className="w-8 h-8 opacity-40 mx-auto" />
              <p className="text-xs text-slate-400 font-medium">No linked delivery projects found.</p>
              <p className="text-[11px] text-slate-500">
                {moduleName === 'deals'
                  ? 'Link an existing project or create a new project directly tied to this deal.'
                  : 'Provision a new project from Closed-Won deals or link existing projects.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="border-b border-slate-800 text-slate-400 select-none">
                  <tr>
                    <th className="py-2.5 px-3">Project Title</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Created</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {linkedProjects.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-3 font-medium text-indigo-300">
                        <Link to={`/projects/${p.id}`} className="hover:underline flex items-center gap-1.5">
                          <span>{p.title || 'Untitled Project'}</span>
                        </Link>
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-full text-[11px] bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                          Active
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-400">
                        {p.createdAt ? new Date(p.createdAt).toLocaleDateString() : '—'}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {moduleName === 'deals' && (
                            <button
                              type="button"
                              disabled={unlinkingProjectId === p.id}
                              onClick={() => handleUnlinkProjectFromDeal(p.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/30 transition-colors disabled:opacity-50"
                              title="Unlink project from this deal"
                            >
                              {unlinkingProjectId === p.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Unlink className="w-3.5 h-3.5" />
                              )}
                              <span>Unlink</span>
                            </button>
                          )}
                          <Link
                            to={`/projects/${p.id}`}
                            className="p-1 text-slate-400 hover:text-indigo-400 transition-colors inline-block"
                            title="Open Project Workspace"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Deal -> Link Existing Project Modal */}
          {moduleName === 'deals' && isLinkProjectOpen && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
              onClick={() => setIsLinkProjectOpen(false)}
            >
              <div
                className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                      <Link2 className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-slate-100">Link Existing Project</h4>
                      <p className="text-[11px] text-slate-400">
                        Select a project to link to {record.dealName || 'this deal'}.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsLinkProjectOpen(false)}
                    className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-4 border-b border-slate-800 bg-slate-950/40">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={projectLookupSearch}
                      onChange={(e) => setProjectLookupSearch(e.target.value)}
                      placeholder="Search projects by title or code..."
                      autoFocus
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
                  {loadingProjectLookup ? (
                    <div className="py-10 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                      <span>Loading projects...</span>
                    </div>
                  ) : (
                    (() => {
                      const linkedIds = new Set(linkedProjects.map((lp) => lp.id));
                      const q = projectLookupSearch.trim().toLowerCase();
                      const candidates = allProjectsForLookup.filter((p) => {
                        if (linkedIds.has(p.id)) return false;
                        if (!q) return true;
                        return (
                          String(p.title || '').toLowerCase().includes(q) ||
                          String(p.code || '').toLowerCase().includes(q)
                        );
                      });

                      if (candidates.length === 0) {
                        return (
                          <div className="py-10 text-center text-xs text-slate-500">
                            No available projects match your search.
                          </div>
                        );
                      }

                      return candidates.map((p) => {
                        const linkedElsewhere = Boolean(p.dealId && p.dealId !== recordId);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            disabled={linkingProjectId === p.id}
                            onClick={() => handleLinkProjectToDeal(p)}
                            className="w-full text-left flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-950/50 hover:bg-indigo-950/30 border border-slate-800/80 hover:border-indigo-500/40 transition-all disabled:opacity-50"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-semibold text-slate-200 truncate">
                                  {p.title || 'Untitled Project'}
                                </span>
                                {p.code && (
                                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                                    {p.code}
                                  </span>
                                )}
                                {linkedElsewhere && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                                    Linked to {p.deal?.dealName || 'another deal'} (will reassign)
                                  </span>
                                )}
                              </div>
                              {p.account?.accountName && (
                                <p className="text-[11px] text-slate-400 truncate mt-0.5">
                                  Account: {p.account.accountName}
                                </p>
                              )}
                            </div>
                            <span className="px-2.5 py-1 rounded-lg bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 text-[11px] font-semibold shrink-0">
                              {linkingProjectId === p.id ? 'Linking...' : 'Link'}
                            </span>
                          </button>
                        );
                      });
                    })()
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Deal -> Inline Create Pre-Linked Project Modal */}
          {moduleName === 'deals' && isCreateProjectOpen && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
              onClick={() => setIsCreateProjectOpen(false)}
            >
              <form
                onSubmit={handleCreateLinkedProject}
                className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                      <Plus className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-slate-100">New Linked Project</h4>
                      <p className="text-[11px] text-slate-400">
                        Automatically linked to {record.dealName || 'this deal'}.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsCreateProjectOpen(false)}
                    className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-5 space-y-3.5">
                  <div>
                    <label className="text-xs font-medium text-slate-300 block mb-1">
                      Project Title <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      autoFocus
                      value={newProjectTitle}
                      onChange={(e) => setNewProjectTitle(e.target.value)}
                      placeholder="e.g. Acme Implementation Project"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-300 block mb-1">
                      Description (optional)
                    </label>
                    <textarea
                      rows={3}
                      value={newProjectDescription}
                      onChange={(e) => setNewProjectDescription(e.target.value)}
                      placeholder="Delivery scope, milestones, or handover notes..."
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 resize-none"
                    />
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-slate-800 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsCreateProjectOpen(false)}
                    className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isCreatingProject || !newProjectTitle.trim()}
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold shadow"
                  >
                    {isCreatingProject ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Creating...</span>
                      </>
                    ) : (
                      <span>Create &amp; Link</span>
                    )}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* 3. Tasks Sub-Panel Content */}
      {activeTab === 'tasks' && (
        <div className="bg-slate-900/70 border border-slate-800/90 rounded-2xl p-6 shadow-xl space-y-4 animate-fadeIn">
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Tasks & Reminders</h3>
              <p className="text-xs text-slate-400">
                Action items and follow-ups associated with this record.
              </p>
            </div>
            <button
              onClick={() => setIsTaskModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-all shadow"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Task
            </button>
          </div>

          {loadingTasks ? (
            <div className="py-8 text-center text-xs text-slate-500">Loading tasks...</div>
          ) : linkedTasks.length === 0 ? (
            <div className="py-12 text-center text-slate-500 space-y-2">
              <CheckSquare className="w-8 h-8 opacity-40 mx-auto" />
              <p className="text-xs text-slate-400 font-medium">No tasks recorded for this entity.</p>
              <p className="text-[11px] text-slate-500">Click &quot;Add Task&quot; above to schedule a follow-up.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {linkedTasks.map((t) => {
                const isDone = t.status === 'done';
                return (
                  <div
                    key={t.id}
                    className={`flex items-center justify-between p-3 rounded-xl border transition-all ${isDone
                      ? 'bg-slate-950/30 border-slate-800/40 opacity-60'
                      : 'bg-slate-950/60 border-slate-800 hover:border-indigo-500/40'
                      }`}
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => handleToggleTaskStatus(t.id, t.status)}
                        className="text-slate-400 hover:text-indigo-400 shrink-0"
                      >
                        {isDone ? (
                          <Check className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                      <div className="min-w-0">
                        {t.projectId ? (
                          <Link
                            to={`/projects/${t.projectId}?tab=board&taskId=${t.id}`}
                            className={`text-xs font-medium inline-flex items-center gap-1.5 hover:text-indigo-300 transition-colors ${
                              isDone ? 'line-through text-slate-500' : 'text-slate-200'
                            }`}
                          >
                            <span className="truncate">{t.title}</span>
                            <ExternalLink className="w-3 h-3 shrink-0 opacity-60" />
                          </Link>
                        ) : (
                          <p className={`text-xs font-medium ${isDone ? 'line-through text-slate-500' : 'text-slate-200'}`}>
                            {t.title}
                          </p>
                        )}
                        <div className="flex items-center gap-2.5 flex-wrap mt-0.5">
                          {t.projectId && (
                            <Link
                              to={`/projects/${t.projectId}?tab=board&taskId=${t.id}`}
                              className="inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 hover:bg-indigo-500/20 transition-colors"
                            >
                              <Layers className="w-2.5 h-2.5" />
                              <span>{t.project?.title || 'Open Project'}</span>
                            </Link>
                          )}
                          {t.dueDate && (
                            <div className="flex items-center gap-1 text-[11px] text-slate-400">
                              <Calendar className="w-3 h-3 text-slate-500" />
                              <span>Due: {new Date(t.dueDate).toLocaleDateString()}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full capitalize font-semibold ${t.priority === 'urgent'
                        ? 'bg-rose-500/20 text-rose-300'
                        : t.priority === 'high'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-slate-800 text-slate-400'
                        }`}
                    >
                      {t.priority || 'medium'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Inline Add Task Dialog */}
          {isTaskModalOpen && (
            <form onSubmit={handleCreateTask} className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
              <h4 className="text-xs font-semibold text-slate-200">Create Linked Task</h4>
              <input
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Task title / action item..."
                required
                className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Priority</label>
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-1.5 text-xs text-slate-200"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Due Date</label>
                  <input
                    type="date"
                    value={taskDueDate}
                    onChange={(e) => setTaskDueDate(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-1.5 text-xs text-slate-200"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsTaskModalOpen(false)}
                  className="px-3 py-1 text-xs text-slate-400 hover:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingTask || !taskTitle.trim()}
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg shadow"
                >
                  {isSavingTask ? 'Saving...' : 'Create Task'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* 5. Social Activity Sub-Panel Content */}
      {activeTab === 'social' && (
        <div className="bg-slate-900/70 border border-slate-800/90 rounded-2xl p-6 shadow-xl space-y-4 animate-fadeIn">
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <Radio className="w-4 h-4 text-indigo-400" />
                Linked Social Interactions & Mentions
              </h3>
              <p className="text-xs text-slate-400">
                Inbound brand mentions, support issues, and posts associated with this {moduleName.slice(0, -1)}.
              </p>
            </div>
            <button
              onClick={() => navigate('/social')}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-all shadow"
            >
              <span>Social Hub</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>

          {loadingSocial ? (
            <div className="py-12 text-center text-xs text-slate-400">Loading social mentions...</div>
          ) : socialInteractions.length === 0 ? (
            <div className="p-8 text-center border border-dashed border-slate-800 rounded-xl text-xs text-slate-500">
              No social mentions or interactions linked to this record.
            </div>
          ) : (
            <div className="space-y-3">
              {socialInteractions.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">
                      {item.authorName} (@{item.authorHandle})
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-slate-900 text-slate-400 border border-slate-800">
                        {item.platform}
                      </span>
                      <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                        {item.sentiment}
                      </span>
                    </div>
                  </div>
                  <p className="text-slate-300 leading-relaxed whitespace-pre-wrap">{item.content}</p>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-800/60">
                    <span className="capitalize">Intent: {item.intent?.replace('_', ' ')}</span>
                    <span>{new Date(item.publishedAt).toLocaleDateString()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 6. Bookings Sub-Panel Content */}
      {activeTab === 'bookings' && (
        <div className="animate-fadeIn">
          <ContextualBookingsPanel
            contactId={moduleName === 'contacts' ? recordId : undefined}
            accountId={moduleName === 'accounts' ? recordId : undefined}
            title={`${record.accountName || record.firstName || 'CRM Entity'} Scheduled Meetings`}
          />
        </div>
      )}

      {/* 7. Two-Way CRM Email Exchange Timeline (Contacts, Accounts, Deals) */}
      {activeTab === 'emails' &&
        (moduleName === 'contacts' || moduleName === 'accounts' || moduleName === 'deals') && (
          <div className="animate-fadeIn">
            <EmailTimelinePanel entityType={moduleName} entityId={recordId} />
          </div>
        )}
    </div>
  );
};

export default RelatedListsNav;
