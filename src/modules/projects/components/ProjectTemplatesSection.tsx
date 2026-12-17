import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutTemplate,
  Plus,
  Search,
  Layers,
  CheckSquare,
  Clock,
  Play,
  Edit3,
  Copy,
  Trash2,
  Workflow,
  Loader2,
  Sparkles,
  X,
  ArrowRight,
  BookmarkPlus,
} from 'lucide-react';
import clsx from 'clsx';
import {
  ProjectTemplate,
  ProjectWorkspaceMeta,
  Task,
  Milestone,
  TaskStatusColumn,
  InstantiateProjectTemplateResult,
} from '../types';
import { projectService } from '../services/projectService';
import { ProjectTemplateEditorModal } from './ProjectTemplateEditorModal';

interface ProjectTemplatesSectionProps {
  /** Optional active project context to enable "Save Current Project as Template" */
  currentProject?: ProjectWorkspaceMeta;
  currentTasks?: Task[];
  currentMilestones?: Milestone[];
  currentColumns?: TaskStatusColumn[];
  /** Callback invoked when a new project is instantiated from a template */
  onProjectCreated?: (projectId: string) => void;
  /** Callback invoked when a template is applied onto the current project */
  onTemplateApplied?: (result: InstantiateProjectTemplateResult) => void | Promise<void>;
}

export const ProjectTemplatesSection: React.FC<ProjectTemplatesSectionProps> = ({
  currentProject,
  currentTasks = [],
  currentMilestones = [],
  currentColumns,
  onProjectCreated,
  onTemplateApplied,
}) => {
  const navigate = useNavigate();
  const [templates, setTemplates] = useState<ProjectTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  // Editor modal state
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<ProjectTemplate | null>(null);
  const [initialDraft, setInitialDraft] = useState<Partial<ProjectTemplate> | null>(null);

  // Instantiate modal state
  const [launchingTemplate, setLaunchingTemplate] = useState<ProjectTemplate | null>(null);
  const [launchTitle, setLaunchTitle] = useState('');
  const [launchDescription, setLaunchDescription] = useState('');
  const [launching, setLaunching] = useState(false);
  const [launchError, setLaunchError] = useState<string | null>(null);

  const loadTemplates = useCallback(async () => {
    setLoading(true);
    try {
      const list = await projectService.getProjectTemplates();
      setTemplates(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const categories = useMemo(() => {
    const set = new Set<string>(['All']);
    templates.forEach((t) => {
      if (t.category) set.add(t.category);
    });
    return Array.from(set);
  }, [templates]);

  const filteredTemplates = useMemo(() => {
    return templates.filter((t) => {
      if (selectedCategory !== 'All' && t.category !== selectedCategory) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        t.name.toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q) ||
        (t.category || '').toLowerCase().includes(q)
      );
    });
  }, [templates, selectedCategory, searchQuery]);

  const handleOpenCreate = () => {
    setEditingTemplate(null);
    setInitialDraft(null);
    setIsEditorOpen(true);
  };

  const handleSnapshotCurrentProject = () => {
    if (!currentProject) return;
    const msDrafts = currentMilestones.map((m, idx) => ({
      id: m.id || `ms_${idx + 1}`,
      title: m.title,
      description: m.description || '',
      dueOffsetDays: (idx + 1) * 7,
    }));

    const taskDrafts = currentTasks.map((t, idx) => ({
      id: t.id || `task_${idx + 1}`,
      title: t.title,
      description: t.description || '',
      status: t.status || 'todo',
      priority: t.priority || 'medium',
      issueType: t.issueType || 'task',
      estimatedHours: t.estimatedHours || 0,
      dueOffsetDays: (idx + 1) * 2,
      milestoneRefId: t.milestoneId || undefined,
      subtasks: (t.subtasks || []).map((st) => ({
        title: st.title,
        priority: st.priority || t.priority || 'medium',
      })),
      tags: t.tags || [],
    }));

    setEditingTemplate(null);
    setInitialDraft({
      name: `${currentProject.title} Template`,
      description: currentProject.description || `Reusable blueprint cloned from ${currentProject.title}.`,
      category: 'Delivery',
      defaultTitlePattern: `{{dealName}} - ${currentProject.title}`,
      defaultDescription: currentProject.description || '',
      columns: currentColumns,
      milestones: msDrafts,
      tasks: taskDrafts,
      isActive: true,
    });
    setIsEditorOpen(true);
  };

  const handleSaveTemplate = async (payload: Partial<ProjectTemplate>) => {
    if (editingTemplate) {
      const updated = await projectService.updateProjectTemplate(editingTemplate.id, payload);
      setTemplates((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } else {
      const created = await projectService.createProjectTemplate(payload);
      setTemplates((prev) => [created, ...prev]);
    }
  };

  const handleDuplicate = async (tmpl: ProjectTemplate) => {
    const created = await projectService.createProjectTemplate({
      name: `${tmpl.name} (Copy)`,
      description: tmpl.description,
      category: tmpl.category,
      defaultTitlePattern: tmpl.defaultTitlePattern,
      defaultDescription: tmpl.defaultDescription,
      defaultBudget: tmpl.defaultBudget,
      columns: tmpl.columns,
      milestones: tmpl.milestones,
      tasks: tmpl.tasks,
      isActive: true,
    });
    setTemplates((prev) => [created, ...prev]);
  };

  const handleDelete = async (tmpl: ProjectTemplate) => {
    if (!window.confirm(`Delete project template "${tmpl.name}"?`)) return;
    await projectService.deleteProjectTemplate(tmpl.id);
    setTemplates((prev) => prev.filter((t) => t.id !== tmpl.id));
  };

  const handleOpenLaunch = (tmpl: ProjectTemplate) => {
    setLaunchingTemplate(tmpl);
    setLaunchTitle(tmpl.defaultTitlePattern?.includes('{{') ? tmpl.name : tmpl.defaultTitlePattern || tmpl.name);
    setLaunchDescription(tmpl.defaultDescription || tmpl.description || '');
    setLaunchError(null);
  };

  const handleLaunchProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!launchingTemplate) return;

    if (currentProject) {
      setLaunching(true);
      setLaunchError(null);
      try {
        const result = await projectService.applyProjectTemplate(
          launchingTemplate.id,
          currentProject.id
        );

        if (Array.isArray(launchingTemplate.columns) && launchingTemplate.columns.length > 0) {
          const existingCols =
            currentColumns && currentColumns.length > 0
              ? currentColumns
              : projectService.getProjectColumns(currentProject.id);
          const existingIds = new Set(existingCols.map((c) => c.id));
          const missingCols = launchingTemplate.columns.filter((c) => !existingIds.has(c.id));
          if (missingCols.length > 0) {
            const mergedCols = [...existingCols, ...missingCols].map((col, idx) => ({
              ...col,
              order: idx,
            }));
            projectService.saveProjectColumns(currentProject.id, mergedCols);
          }
        }

        setLaunchingTemplate(null);
        if (onTemplateApplied) {
          await onTemplateApplied(result);
        }
      } catch (err: any) {
        setLaunchError(err?.message || 'Failed to apply template to project.');
      } finally {
        setLaunching(false);
      }
      return;
    }

    if (!launchTitle.trim()) return;
    setLaunching(true);
    setLaunchError(null);
    try {
      const result = await projectService.instantiateProjectTemplate(launchingTemplate.id, {
        title: launchTitle.trim(),
        description: launchDescription.trim(),
      });
      setLaunchingTemplate(null);
      if (onProjectCreated) {
        onProjectCreated(result.project.id);
      } else {
        navigate(`/projects/${result.project.id}`);
      }
    } catch (err: any) {
      setLaunchError(err?.message || 'Failed to launch project from template.');
    } finally {
      setLaunching(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Section Header */}
      <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl p-5 backdrop-blur-xl shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center text-violet-400 shrink-0">
              <LayoutTemplate className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-bold text-white tracking-tight">Project Templates</h2>
                <span className="px-2 py-0.5 rounded-md bg-violet-500/15 border border-violet-500/30 text-violet-300 font-mono text-[10px] font-bold">
                  {templates.length} {templates.length === 1 ? 'BLUEPRINT' : 'BLUEPRINTS'}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Standardize repeatable delivery workflows with pre-built milestones, tasks, and checklists. Trigger
                manually or automatically inside the Workflow Builder.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/settings/automation/workflows')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700/90 border border-slate-700 text-amber-300 text-xs font-semibold transition-all"
              title="Open Workflow Builder to trigger templates automatically"
            >
              <Workflow className="w-3.5 h-3.5" />
              <span>Workflow Builder</span>
            </button>

            {currentProject && (
              <button
                type="button"
                onClick={handleSnapshotCurrentProject}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-indigo-300 text-xs font-semibold transition-all"
                title="Save this project's milestones & tasks as a reusable template"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>Save Project as Template</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleOpenCreate}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold shadow-md shadow-violet-600/30 transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Template</span>
            </button>
          </div>
        </div>

        {/* Search & Category Filter Row */}
        <div className="mt-4 pt-4 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={clsx(
                  'px-3 py-1 rounded-lg text-[11px] font-semibold transition-all whitespace-nowrap',
                  selectedCategory === cat
                    ? 'bg-violet-600 text-white shadow-sm'
                    : 'bg-slate-800/70 text-slate-400 hover:text-white hover:bg-slate-800'
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search templates..."
              className="w-full pl-8 pr-7 py-1.5 bg-slate-950/80 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-violet-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Templates Grid */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 space-y-3 bg-slate-900/40 rounded-2xl border border-slate-800/80">
          <Loader2 className="w-7 h-7 animate-spin text-violet-400" />
          <p className="text-xs text-slate-400">Loading project templates...</p>
        </div>
      ) : filteredTemplates.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 bg-slate-900/60 border border-slate-800/80 rounded-2xl text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-violet-500/10 border border-violet-500/25 flex items-center justify-center text-violet-400">
            <LayoutTemplate className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-md">
            <h3 className="text-base font-semibold text-slate-100">
              {searchQuery ? 'No matching project templates' : 'No project templates created yet'}
            </h3>
            <p className="text-xs text-slate-400">
              {searchQuery
                ? `No templates matched "${searchQuery}".`
                : 'Create your first reusable project template with milestones and tasks, then launch it in one click or trigger it automatically from the Workflow Builder.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold shadow-md shadow-violet-600/25 transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create First Template</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredTemplates.map((tmpl) => {
            const totalHours = (tmpl.tasks || []).reduce(
              (acc, t) => acc + (Number(t.estimatedHours) || 0),
              0
            );
            const totalSubtasks = (tmpl.tasks || []).reduce(
              (acc, t) => acc + (t.subtasks?.length || 0),
              0
            );
            return (
              <div
                key={tmpl.id}
                className="group bg-slate-900/85 border border-slate-800/80 hover:border-violet-500/40 rounded-2xl p-5 flex flex-col justify-between shadow-lg hover:shadow-xl transition-all"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap mb-1">
                        <span className="px-2 py-0.5 rounded-md bg-violet-500/15 border border-violet-500/30 text-violet-300 text-[10px] font-mono font-bold">
                          {tmpl.category || 'General'}
                        </span>
                        <span
                          className={clsx(
                            'px-1.5 py-0.5 rounded-md text-[10px] font-mono font-semibold border',
                            tmpl.isActive
                              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400'
                              : 'bg-slate-800 border-slate-700 text-slate-400'
                          )}
                        >
                          {tmpl.isActive ? 'Active' : 'Draft'}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-white group-hover:text-violet-300 transition-colors truncate">
                        {tmpl.name}
                      </h3>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTemplate(tmpl);
                          setInitialDraft(null);
                          setIsEditorOpen(true);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                        title="Edit template"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicate(tmpl)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-300 hover:bg-slate-800 transition-colors"
                        title="Duplicate template"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(tmpl)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        title="Delete template"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-slate-400 line-clamp-2 min-h-[32px] mb-3">
                    {tmpl.description || 'Reusable project blueprint with pre-configured structure.'}
                  </p>

                  {tmpl.defaultTitlePattern && (
                    <div className="mb-3 px-2.5 py-1.5 rounded-lg bg-slate-950/80 border border-slate-800 text-[10px] font-mono text-slate-300 truncate">
                      <span className="text-slate-500">Title: </span>
                      <span className="text-violet-300">{tmpl.defaultTitlePattern}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-800/70 text-[11px]">
                    <div className="flex items-center gap-1.5 text-slate-300">
                      <Layers className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                      <span>{tmpl.milestones?.length || 0} gates</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-300">
                      <CheckSquare className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>{tmpl.tasks?.length || 0} tasks</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-300">
                      <CheckSquare className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                      <span>{totalSubtasks} subtasks</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-300">
                      <Clock className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                      <span>{totalHours}h est</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/70 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono text-slate-500 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-amber-400" />
                    Workflow Ready
                  </span>
                  <button
                    type="button"
                    onClick={() => handleOpenLaunch(tmpl)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold shadow-sm shadow-violet-600/25 transition-all"
                  >
                    <Play className="w-3 h-3" />
                    <span>{currentProject ? 'Apply Template' : 'Use Template'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Template Modal */}
      <ProjectTemplateEditorModal
        isOpen={isEditorOpen}
        onClose={() => {
          setIsEditorOpen(false);
          setEditingTemplate(null);
          setInitialDraft(null);
        }}
        existingTemplate={editingTemplate}
        initialDraft={initialDraft}
        onSave={handleSaveTemplate}
      />

      {/* Launch Project from Template Modal */}
      {launchingTemplate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
          onClick={() => setLaunchingTemplate(null)}
        >
          <div
            className="w-full max-w-md bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center text-violet-400">
                  <Play className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {currentProject ? 'Apply Template to Project' : 'Launch Project from Template'}
                  </h3>
                  <p className="text-[11px] text-slate-400 truncate max-w-[260px]">
                    {launchingTemplate.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLaunchingTemplate(null)}
                className="p-1 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleLaunchProject} className="p-5 space-y-4">
              {launchError && (
                <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
                  {launchError}
                </div>
              )}

              {currentProject ? (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                      Target Project
                    </div>
                    <div className="text-xs font-semibold text-white">
                      {currentProject.title}
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Existing project details, milestones, tasks, and columns will be preserved.
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 text-[11px] text-slate-300 flex items-center justify-between">
                    <span>Will append to this project:</span>
                    <span className="font-mono text-violet-300 font-semibold">
                      {launchingTemplate.milestones?.length || 0} milestones &bull;{' '}
                      {launchingTemplate.tasks?.length || 0} tasks
                    </span>
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300">
                      New Project Name <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      autoFocus
                      value={launchTitle}
                      onChange={(e) => setLaunchTitle(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-violet-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300">Project Description</label>
                    <textarea
                      rows={2}
                      value={launchDescription}
                      onChange={(e) => setLaunchDescription(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-violet-500 resize-none"
                    />
                  </div>

                  <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 text-[11px] text-slate-300 flex items-center justify-between">
                    <span>Will auto-create:</span>
                    <span className="font-mono text-violet-300 font-semibold">
                      {launchingTemplate.milestones?.length || 0} milestones &bull;{' '}
                      {launchingTemplate.tasks?.length || 0} tasks
                    </span>
                  </div>
                </>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setLaunchingTemplate(null)}
                  className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={launching || (!currentProject && !launchTitle.trim())}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-xs font-bold shadow-md shadow-violet-600/25"
                >
                  {launching ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{currentProject ? 'Applying...' : 'Creating...'}</span>
                    </>
                  ) : (
                    <>
                      <span>{currentProject ? 'Apply Template' : 'Create Project'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectTemplatesSection;
