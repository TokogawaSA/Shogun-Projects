import React, { useState, useEffect } from 'react';
import {
  X,
  Save,
  Plus,
  Trash2,
  Layers,
  CheckSquare,
  LayoutTemplate,
  Sparkles,
  Loader2,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import {
  ProjectTemplate,
  ProjectTemplateMilestone,
  ProjectTemplateTask,
  TaskPriority,
  DEFAULT_COLUMNS,
} from '../types';

interface ProjectTemplateEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingTemplate?: ProjectTemplate | null;
  initialDraft?: Partial<ProjectTemplate> | null;
  onSave: (payload: Partial<ProjectTemplate>) => Promise<void>;
}

const TEMPLATE_CATEGORIES = [
  'Delivery',
  'Software',
  'Onboarding',
  'Marketing',
  'AEC / Construction',
  'Consulting',
  'General',
];

const MERGE_TAG_HINTS = ['{{dealName}}', '{{company}}', '{{accountName}}', '{{dealNumber}}', '{{firstName}}'];

export const ProjectTemplateEditorModal: React.FC<ProjectTemplateEditorModalProps> = ({
  isOpen,
  onClose,
  existingTemplate,
  initialDraft,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Delivery');
  const [description, setDescription] = useState('');
  const [defaultTitlePattern, setDefaultTitlePattern] = useState('');
  const [defaultDescription, setDefaultDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [milestones, setMilestones] = useState<ProjectTemplateMilestone[]>([]);
  const [tasks, setTasks] = useState<ProjectTemplateTask[]>([]);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const src = existingTemplate || initialDraft;
    setName(src?.name || '');
    setCategory(src?.category || 'Delivery');
    setDescription(src?.description || '');
    setDefaultTitlePattern(src?.defaultTitlePattern || src?.name || '{{dealName}} - Delivery Project');
    setDefaultDescription(src?.defaultDescription || src?.description || '');
    setIsActive(src?.isActive !== undefined ? src.isActive : true);
    setMilestones(
      Array.isArray(src?.milestones)
        ? src.milestones.map((m, idx) => ({
            id: m.id || `ms_${idx + 1}`,
            title: m.title || '',
            description: m.description || '',
            dueOffsetDays: m.dueOffsetDays ?? (idx + 1) * 7,
          }))
        : []
    );
    setTasks(
      Array.isArray(src?.tasks)
        ? src.tasks.map((t, idx) => ({
            id: t.id || `task_${idx + 1}`,
            title: t.title || '',
            description: t.description || '',
            status: t.status || 'todo',
            priority: t.priority || 'medium',
            issueType: t.issueType || 'task',
            estimatedHours: t.estimatedHours ?? 4,
            dueOffsetDays: t.dueOffsetDays ?? (idx + 1) * 3,
            milestoneRefId: t.milestoneRefId || undefined,
            subtasks: Array.isArray(t.subtasks) ? t.subtasks : [],
            tags: Array.isArray(t.tags) ? t.tags : [],
          }))
        : []
    );
    setErrorMsg(null);
  }, [isOpen, existingTemplate, initialDraft]);

  if (!isOpen) return null;

  const addMilestone = () => {
    const nextIdx = milestones.length + 1;
    setMilestones((prev) => [
      ...prev,
      {
        id: `ms_${Date.now().toString(36)}_${nextIdx}`,
        title: `Phase ${nextIdx}`,
        description: '',
        dueOffsetDays: nextIdx * 7,
      },
    ]);
  };

  const updateMilestone = (idx: number, patch: Partial<ProjectTemplateMilestone>) => {
    setMilestones((prev) => prev.map((m, i) => (i === idx ? { ...m, ...patch } : m)));
  };

  const removeMilestone = (idx: number) => {
    const removed = milestones[idx];
    setMilestones((prev) => prev.filter((_, i) => i !== idx));
    if (removed) {
      setTasks((prev) =>
        prev.map((t) => (t.milestoneRefId === removed.id ? { ...t, milestoneRefId: undefined } : t))
      );
    }
  };

  const addTask = () => {
    const nextIdx = tasks.length + 1;
    setTasks((prev) => [
      ...prev,
      {
        id: `task_${Date.now().toString(36)}_${nextIdx}`,
        title: '',
        description: '',
        status: 'todo',
        priority: 'medium',
        issueType: 'task',
        estimatedHours: 4,
        dueOffsetDays: nextIdx * 2,
        milestoneRefId: milestones[0]?.id,
        subtasks: [],
      },
    ]);
  };

  const updateTask = (idx: number, patch: Partial<ProjectTemplateTask>) => {
    setTasks((prev) => prev.map((t, i) => (i === idx ? { ...t, ...patch } : t)));
  };

  const removeTask = (idx: number) => {
    setTasks((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Template name is required.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);

    try {
      const cleanedMilestones = milestones
        .filter((m) => m.title.trim().length > 0)
        .map((m) => ({
          ...m,
          title: m.title.trim(),
          description: (m.description || '').trim(),
          dueOffsetDays: Number.isFinite(Number(m.dueOffsetDays)) ? Number(m.dueOffsetDays) : undefined,
        }));

      const cleanedTasks = tasks
        .filter((t) => t.title.trim().length > 0)
        .map((t) => ({
          ...t,
          title: t.title.trim(),
          description: (t.description || '').trim(),
          estimatedHours: Number(t.estimatedHours) || 0,
          dueOffsetDays: Number.isFinite(Number(t.dueOffsetDays)) ? Number(t.dueOffsetDays) : undefined,
          subtasks: (t.subtasks || []).filter((st) => st.title.trim().length > 0),
        }));

      await onSave({
        name: name.trim(),
        category,
        description: description.trim(),
        defaultTitlePattern: defaultTitlePattern.trim() || name.trim(),
        defaultDescription: defaultDescription.trim() || description.trim(),
        isActive,
        columns: existingTemplate?.columns || initialDraft?.columns || DEFAULT_COLUMNS,
        milestones: cleanedMilestones,
        tasks: cleanedTasks,
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save project template.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/95">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center text-violet-400">
              <LayoutTemplate className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                {existingTemplate ? 'Edit Project Template' : 'Create Project Template'}
              </h3>
              <p className="text-xs text-slate-400">
                Define reusable milestones, tasks, and checklists — launch manually or trigger via Workflow Builder.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsActive((v) => !v)}
              className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-semibold flex items-center gap-1.5"
            >
              {isActive ? (
                <>
                  <ToggleRight className="w-4 h-4 text-emerald-400" />
                  <span className="text-emerald-300">Active</span>
                </>
              ) : (
                <>
                  <ToggleLeft className="w-4 h-4 text-slate-500" />
                  <span className="text-slate-400">Draft</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 font-medium">
              {errorMsg}
            </div>
          )}

          {/* 1. Core Template Metadata */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2 space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                Template Name <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Client Website Redesign Blueprint"
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-violet-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-violet-500"
              >
                {TEMPLATE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Template Description</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe when teams or workflows should use this blueprint..."
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-violet-500 resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <span>Default Project Title Pattern</span>
                <span className="text-[10px] font-mono text-violet-400">(supports workflow merge tags)</span>
              </label>
              <input
                type="text"
                value={defaultTitlePattern}
                onChange={(e) => setDefaultTitlePattern(e.target.value)}
                placeholder="e.g. {{dealName}} - Delivery Workspace"
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-violet-200 font-mono placeholder-slate-500 focus:outline-none focus:border-violet-500"
              />
              <div className="flex flex-wrap gap-1 pt-0.5">
                {MERGE_TAG_HINTS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() =>
                      setDefaultTitlePattern((prev) => (prev ? `${prev} ${tag}` : tag))
                    }
                    className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-violet-500/20 border border-slate-700 hover:border-violet-500/40 text-[10px] font-mono text-slate-300 hover:text-violet-200 transition-colors"
                  >
                    + {tag}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 2. Milestones Section */}
          <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-400" />
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                  Milestone Gates ({milestones.length})
                </h4>
              </div>
              <button
                type="button"
                onClick={addMilestone}
                className="px-2.5 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-indigo-300 text-[11px] font-semibold flex items-center gap-1 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Add Milestone
              </button>
            </div>

            {milestones.length === 0 ? (
              <p className="text-[11px] text-slate-500 text-center py-3">
                No milestones yet. Add phase gates to organize tasks and due-date offsets.
              </p>
            ) : (
              <div className="space-y-2">
                {milestones.map((ms, idx) => (
                  <div
                    key={ms.id}
                    className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-slate-900/90 border border-slate-800"
                  >
                    <input
                      type="text"
                      value={ms.title}
                      onChange={(e) => updateMilestone(idx, { title: e.target.value })}
                      placeholder="Milestone title (e.g. Discovery Sign-Off)"
                      className="md:col-span-4 px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                    <input
                      type="text"
                      value={ms.description || ''}
                      onChange={(e) => updateMilestone(idx, { description: e.target.value })}
                      placeholder="Deliverable notes..."
                      className="md:col-span-5 px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-300 focus:outline-none focus:border-indigo-500"
                    />
                    <div className="md:col-span-2 flex items-center gap-1">
                      <span className="text-[10px] text-slate-400 font-mono shrink-0">Day +</span>
                      <input
                        type="number"
                        min={0}
                        value={ms.dueOffsetDays ?? 0}
                        onChange={(e) => updateMilestone(idx, { dueOffsetDays: Number(e.target.value) })}
                        className="w-full px-2 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-amber-300 font-mono focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div className="md:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => removeMilestone(idx)}
                        className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
                        title="Remove milestone"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. Tasks Blueprint Section */}
          <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-emerald-400" />
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                  Template Tasks ({tasks.length})
                </h4>
              </div>
              <button
                type="button"
                onClick={addTask}
                className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold flex items-center gap-1 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Add Task
              </button>
            </div>

            {tasks.length === 0 ? (
              <p className="text-[11px] text-slate-500 text-center py-3">
                No template tasks yet. Add tasks that will be auto-generated whenever this template is triggered.
              </p>
            ) : (
              <div className="space-y-3">
                {tasks.map((task, idx) => (
                  <div
                    key={task.id}
                    className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2.5"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        value={task.title}
                        onChange={(e) => updateTask(idx, { title: e.target.value })}
                        placeholder="Task title (e.g. Kickoff workshop & scope sign-off)"
                        className="md:col-span-5 px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
                      />

                      <select
                        value={task.priority}
                        onChange={(e) => updateTask(idx, { priority: e.target.value as TaskPriority })}
                        className="md:col-span-2 px-2 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200"
                      >
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                        <option value="urgent">Urgent</option>
                      </select>

                      <select
                        value={task.milestoneRefId || ''}
                        onChange={(e) => updateTask(idx, { milestoneRefId: e.target.value || undefined })}
                        className="md:col-span-2 px-2 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-300"
                      >
                        <option value="">No Milestone</option>
                        {milestones.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.title || 'Untitled Milestone'}
                          </option>
                        ))}
                      </select>

                      <div className="md:col-span-1 flex items-center gap-1" title="Estimated hours">
                        <input
                          type="number"
                          min={0}
                          value={task.estimatedHours ?? 0}
                          onChange={(e) => updateTask(idx, { estimatedHours: Number(e.target.value) })}
                          className="w-full px-1.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-sky-300 font-mono text-center"
                        />
                        <span className="text-[10px] text-slate-500">h</span>
                      </div>

                      <div className="md:col-span-1 flex items-center gap-1" title="Due offset in days">
                        <span className="text-[10px] text-slate-500">+</span>
                        <input
                          type="number"
                          min={0}
                          value={task.dueOffsetDays ?? 0}
                          onChange={(e) => updateTask(idx, { dueOffsetDays: Number(e.target.value) })}
                          className="w-full px-1.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-amber-300 font-mono text-center"
                        />
                        <span className="text-[10px] text-slate-500">d</span>
                      </div>

                      <div className="md:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => removeTask(idx)}
                          className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
                          title="Remove task"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={task.description || ''}
                        onChange={(e) => updateTask(idx, { description: e.target.value })}
                        placeholder="Task instructions or acceptance criteria (optional)"
                        className="px-2.5 py-1.5 bg-slate-950/80 border border-slate-800 rounded-lg text-[11px] text-slate-300 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                      />
                      <input
                        type="text"
                        value={(task.subtasks || []).map((st) => st.title).join(', ')}
                        onChange={(e) => {
                          const items = e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean)
                            .map((title) => ({ title }));
                          updateTask(idx, { subtasks: items });
                        }}
                        placeholder="Checklist subtasks (comma-separated, e.g. Send NDA, Book kickoff)"
                        className="px-2.5 py-1.5 bg-slate-950/80 border border-slate-800 rounded-lg text-[11px] text-slate-300 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Workflow Integration Hint */}
          <div className="p-3 rounded-xl bg-violet-500/10 border border-violet-500/25 flex items-start gap-2.5 text-[11px] text-violet-200">
            <Sparkles className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Workflow Builder Ready:</span> Once saved, this template is immediately
              selectable in <span className="font-mono text-violet-300">Settings &rarr; Workflow Builder</span> using
              the <span className="font-mono text-violet-300">+ Project Template</span> action node.
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-xs font-bold shadow-lg shadow-violet-600/25 transition-all"
            >
              {saving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>{existingTemplate ? 'Update Template' : 'Save Template'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ProjectTemplateEditorModal;
