import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Save,
  Trash2,
  Plus,
  Zap,
  GitBranch,
  Mail,
  CheckSquare,
  RefreshCw,
  Globe,
  Clock,
  Copy,
  PlusCircle,
  Bell,
  LayoutTemplate,
} from 'lucide-react';
import { Node } from '@xyflow/react';
import { apiClient } from '../../../services/api';
import { EmailTemplate, SupportedModule, TenantUser } from '../../../types/settings';
import { MODULE_LIST, MODULE_REGISTRY, isSupportedModule } from '../../../config/moduleRegistry';
import { useSettings } from '../../../context/SettingsContext';
import { projectService, ProjectTemplate } from '../../projects';

interface NodeConfigDrawerProps {
  node: Node | null;
  workflowModule?: SupportedModule;
  onClose: () => void;
  onUpdate: (data: any) => void;
  onDeleteNode?: (nodeId: string) => void;
}

export const NodeConfigDrawer: React.FC<NodeConfigDrawerProps> = ({
  node,
  workflowModule = 'deals',
  onClose,
  onUpdate,
  onDeleteNode,
}) => {
  const { getModuleCustomFields, getStandardFields, getPicklistValues } = useSettings();
  const [formData, setFormData] = useState<any>({});
  const [copiedTag, setCopiedTag] = useState<string | null>(null);
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [projectTemplates, setProjectTemplates] = useState<ProjectTemplate[]>([]);
  const [users, setUsers] = useState<TenantUser[]>([]);
  const [newMapKey, setNewMapKey] = useState('');
  const [newMapVal, setNewMapVal] = useState('');

  useEffect(() => {
    if (node) {
      setFormData(node.data || {});
    }
  }, [node?.id]);

  useEffect(() => {
    apiClient.get<EmailTemplate[]>('/settings/templates').then((r) => {
      if (Array.isArray(r)) setTemplates(r);
    }).catch(() => { });
    apiClient.get<TenantUser[]>('/settings/users').then((u) => {
      if (Array.isArray(u)) setUsers(u);
    }).catch(() => { });
    projectService.getProjectTemplates().then((pt) => {
      if (Array.isArray(pt)) setProjectTemplates(pt);
    }).catch(() => { });
  }, []);

  const effectiveModule: SupportedModule = isSupportedModule(formData.module)
    ? formData.module
    : workflowModule;

  const moduleFields = useMemo(() => {
    const std = getStandardFields(effectiveModule)
      .filter((f) => !f.isHidden)
      .map((f) => ({
        key: f.key,
        label: f.label,
      }));
    const custom = getModuleCustomFields(effectiveModule).map((cf) => ({
      key: `customFields.${cf.fieldId}`,
      label: `${cf.label} (Custom)`,
    }));
    return [...std, ...custom];
  }, [effectiveModule, getStandardFields, getModuleCustomFields]);

  const mergeTags = useMemo(
    () => moduleFields.map((f) => `{{${f.key}}}`),
    [moduleFields]
  );

  if (!node) return null;

  const nodeType = node.type || 'event_trigger';

  const handleChange = (key: string, value: any) => {
    const updated = { ...formData, [key]: value };
    setFormData(updated);
    onUpdate(updated);
  };

  const handleCopyTag = (tag: string) => {
    navigator.clipboard.writeText(tag);
    setCopiedTag(tag);
    setTimeout(() => setCopiedTag(null), 1500);
  };

  const stageFieldKey = MODULE_REGISTRY[effectiveModule].stageField;
  const stageOptions = stageFieldKey ? getPicklistValues(effectiveModule, stageFieldKey) : [];

  const targetCreateModule: SupportedModule = isSupportedModule(formData.targetModule)
    ? formData.targetModule
    : 'projects';
  const createModuleFields = getStandardFields(targetCreateModule).filter((f) => !f.isHidden);

  return (
    <div className="absolute right-0 top-0 bottom-0 w-96 bg-slate-900 border-l border-slate-800 shadow-2xl z-40 flex flex-col backdrop-blur-md">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/70">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400">
            {nodeType === 'event_trigger' && <Zap size={16} />}
            {nodeType === 'condition' && <GitBranch size={16} />}
            {nodeType === 'action_create_record' && <PlusCircle size={16} />}
            {nodeType === 'action_trigger_project_template' && <LayoutTemplate size={16} />}
            {nodeType === 'action_send_email' && <Mail size={16} />}
            {nodeType === 'action_send_notification' && <Bell size={16} />}
            {nodeType === 'action_create_task' && <CheckSquare size={16} />}
            {nodeType === 'action_update_field' && <RefreshCw size={16} />}
            {nodeType === 'action_call_webhook' && <Globe size={16} />}
            {nodeType === 'delay_timer' && <Clock size={16} />}
          </div>
          <div>
            <h3 className="text-xs font-bold text-white uppercase tracking-wider font-mono">
              {nodeType.replace(/_/g, ' ')}
            </h3>
            <p className="text-[10px] text-slate-400">Node ID: {node.id}</p>
          </div>
        </div>

        <button
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <X size={18} />
        </button>
      </div>

      {/* Body */}
      <div className="p-5 overflow-y-auto space-y-4 flex-1 text-xs">
        <div className="space-y-1">
          <label className="text-[11px] font-semibold text-slate-300">Canvas Node Label</label>
          <input
            type="text"
            value={formData.label || ''}
            onChange={(e) => handleChange('label', e.target.value)}
            placeholder="Custom node label..."
            className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-amber-500"
          />
        </div>

        {/* 1. TRIGGER NODE CONFIG */}
        {nodeType === 'event_trigger' && (
          <>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300">Source Module</label>
              <select
                value={formData.module || workflowModule}
                onChange={(e) => handleChange('module', e.target.value)}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white font-sans"
              >
                {MODULE_LIST.map((mod) => (
                  <option key={mod.id} value={mod.id}>
                    {mod.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300">Lifecycle Trigger Event</label>
              <select
                value={formData.event || 'on_stage_change'}
                onChange={(e) => handleChange('event', e.target.value)}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white font-sans"
              >
                <option value="on_create">On Record Created</option>
                <option value="on_update">On Record Updated</option>
                <option value="on_stage_change">On Stage / Status Changed</option>
                <option value="on_delete">On Record Deleted</option>
                <option value="on_form_submit">On Web Form Submitted</option>
                <option value="on_inbound_webhook">On Inbound Webhook Received</option>
                <option value="time_based_cron">Time-Based Schedule (Cron)</option>
              </select>
            </div>

            {(formData.event === 'on_stage_change' || !formData.event) && stageOptions.length > 0 && (
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">
                  Target Stage / Status Filter (Optional)
                </label>
                <select
                  value={formData.targetStage || ''}
                  onChange={(e) => handleChange('targetStage', e.target.value || undefined)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-amber-300 font-mono"
                >
                  <option value="">Any Stage Transition</option>
                  {stageOptions.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {formData.event === 'time_based_cron' && (
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">Cron Expression</label>
                <input
                  type="text"
                  value={formData.cronExpression || '0 8 * * 1-5'}
                  onChange={(e) => handleChange('cronExpression', e.target.value)}
                  placeholder="0 8 * * 1-5"
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-amber-300 font-mono"
                />
              </div>
            )}
          </>
        )}

        {/* 2. CONDITION NODE CONFIG */}
        {nodeType === 'condition' && (
          <div className="space-y-3">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300">Logical Match Operator</label>
              <select
                value={formData.logicalOperator || 'AND'}
                onChange={(e) => handleChange('logicalOperator', e.target.value)}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white font-sans"
              >
                <option value="AND">Match ALL Predicates (AND)</option>
                <option value="OR">Match ANY Predicate (OR)</option>
              </select>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold text-slate-300">Predicate Rules</label>
                <button
                  type="button"
                  onClick={() => {
                    const rules = formData.rules || [];
                    const defaultField = moduleFields[0]?.key || 'status';
                    handleChange('rules', [...rules, { field: defaultField, operator: 'equals', value: '' }]);
                  }}
                  className="px-2 py-1 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold flex items-center gap-1"
                >
                  <Plus size={12} /> Add Rule
                </button>
              </div>

              <datalist id="wf-module-fields">
                {moduleFields.map((f) => (
                  <option key={f.key} value={f.key}>
                    {f.label}
                  </option>
                ))}
              </datalist>

              {(!formData.rules || formData.rules.length === 0) ? (
                <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 text-center text-slate-500 text-[11px]">
                  No rules configured (evaluates True).
                </div>
              ) : (
                formData.rules.map((rule: any, idx: number) => (
                  <div key={idx} className="p-2.5 bg-slate-800/80 rounded-xl border border-slate-700 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] text-slate-400">Rule #{idx + 1}</span>
                      <button
                        type="button"
                        onClick={() => {
                          const rules = formData.rules.filter((_: any, i: number) => i !== idx);
                          handleChange('rules', rules);
                        }}
                        className="text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>

                    <input
                      type="text"
                      list="wf-module-fields"
                      value={rule.field || ''}
                      onChange={(e) => {
                        const updated = [...formData.rules];
                        updated[idx] = { ...updated[idx], field: e.target.value };
                        handleChange('rules', updated);
                      }}
                      placeholder="Select or type field path"
                      className="w-full px-2 py-1.5 bg-slate-900 border border-slate-700 rounded text-white font-mono text-[11px]"
                    />

                    <select
                      value={rule.operator || 'equals'}
                      onChange={(e) => {
                        const updated = [...formData.rules];
                        updated[idx] = { ...updated[idx], operator: e.target.value };
                        handleChange('rules', updated);
                      }}
                      className="w-full px-2 py-1.5 bg-slate-900 border border-slate-700 rounded text-amber-300 text-[11px]"
                    >
                      <option value="equals">equals (=)</option>
                      <option value="not_equals">not equals (!=)</option>
                      <option value="greater_than">greater than (&gt;)</option>
                      <option value="less_than">less than (&lt;)</option>
                      <option value="contains">contains</option>
                      <option value="not_contains">does not contain</option>
                      <option value="starts_with">starts with</option>
                      <option value="in">in comma-separated list</option>
                      <option value="is_empty">is empty</option>
                      <option value="is_not_empty">is not empty</option>
                    </select>

                    {rule.operator !== 'is_empty' && rule.operator !== 'is_not_empty' && (
                      <input
                        type="text"
                        value={String(rule.value ?? '')}
                        onChange={(e) => {
                          const updated = [...formData.rules];
                          updated[idx] = { ...updated[idx], value: e.target.value };
                          handleChange('rules', updated);
                        }}
                        placeholder="Comparison value"
                        className="w-full px-2 py-1.5 bg-slate-900 border border-slate-700 rounded text-white font-mono text-[11px]"
                      />
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* 3. CROSS-MODULE CREATE RECORD CONFIG */}
        {nodeType === 'action_create_record' && (
          <div className="space-y-3">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300">Target Module to Create</label>
              <select
                value={targetCreateModule}
                onChange={(e) => handleChange('targetModule', e.target.value)}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-teal-300 font-semibold"
              >
                {MODULE_LIST.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-[11px] font-semibold text-slate-300 block">
                Field Mappings (supports merge tags)
              </label>
              {Object.entries(formData.mapping || {}).map(([k, v]) => (
                <div key={k} className="flex items-center gap-1.5 bg-slate-800/70 p-2 rounded-lg border border-slate-700">
                  <span className="font-mono text-[10px] text-teal-300 min-w-[85px] truncate">{k}</span>
                  <input
                    type="text"
                    value={String(v ?? '')}
                    onChange={(e) =>
                      handleChange('mapping', { ...(formData.mapping || {}), [k]: e.target.value })
                    }
                    className="flex-1 px-2 py-1 bg-slate-900 border border-slate-700 rounded text-white font-mono text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...(formData.mapping || {}) };
                      delete next[k];
                      handleChange('mapping', next);
                    }}
                    className="text-slate-400 hover:text-rose-400"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}

              <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
                <select
                  value={newMapKey}
                  onChange={(e) => setNewMapKey(e.target.value)}
                  className="w-full px-2 py-1.5 bg-slate-800 border border-slate-700 rounded text-white text-[11px]"
                >
                  <option value="">Select target field...</option>
                  {createModuleFields.map((f) => (
                    <option key={f.key} value={f.key}>
                      {f.label} ({f.key})
                    </option>
                  ))}
                </select>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="Value or {{merge_tag}}"
                    value={newMapVal}
                    onChange={(e) => setNewMapVal(e.target.value)}
                    className="flex-1 px-2 py-1.5 bg-slate-800 border border-slate-700 rounded text-white font-mono text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newMapKey) return;
                      handleChange('mapping', {
                        ...(formData.mapping || {}),
                        [newMapKey]: newMapVal,
                      });
                      setNewMapKey('');
                      setNewMapVal('');
                    }}
                    className="px-2.5 py-1.5 rounded bg-teal-600 hover:bg-teal-500 text-white font-bold text-[10px]"
                  >
                    Map
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 3b. TRIGGER PROJECT TEMPLATE ACTION CONFIG */}
        {nodeType === 'action_trigger_project_template' && (() => {
          const selectedProjectTemplate = projectTemplates.find((pt) => pt.id === formData.templateId);
          return (
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">Project Template</label>
                <select
                  value={formData.templateId || ''}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    const chosen = projectTemplates.find((pt) => pt.id === nextId);
                    const updated = {
                      ...formData,
                      templateId: nextId,
                      templateName: chosen?.name || '',
                      ...(chosen && !formData.projectTitle
                        ? { projectTitle: chosen.defaultTitlePattern || chosen.name }
                        : {}),
                    };
                    setFormData(updated);
                    onUpdate(updated);
                  }}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-violet-300 font-semibold"
                >
                  <option value="">Select a project template...</option>
                  {projectTemplates.map((pt) => (
                    <option key={pt.id} value={pt.id}>
                      {pt.name} ({pt.milestones?.length || 0} gates, {pt.tasks?.length || 0} tasks)
                    </option>
                  ))}
                </select>
                {projectTemplates.length === 0 && (
                  <p className="text-[10px] text-amber-300/90 pt-0.5">
                    No project templates found yet. Create one in Projects &rarr; Templates first.
                  </p>
                )}
              </div>

              {selectedProjectTemplate && (
                <div className="p-2.5 rounded-xl bg-violet-500/10 border border-violet-500/25 space-y-1 text-[11px]">
                  <div className="flex items-center justify-between text-violet-200 font-semibold">
                    <span>{selectedProjectTemplate.category || 'General'}</span>
                    <span className="font-mono text-[10px] text-violet-300">
                      {selectedProjectTemplate.milestones?.length || 0} milestones &bull;{' '}
                      {selectedProjectTemplate.tasks?.length || 0} tasks
                    </span>
                  </div>
                  {selectedProjectTemplate.description && (
                    <p className="text-[10px] text-slate-300 line-clamp-2">
                      {selectedProjectTemplate.description}
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">
                  Project Title Override (supports merge tags)
                </label>
                <input
                  type="text"
                  value={formData.projectTitle || ''}
                  onChange={(e) => handleChange('projectTitle', e.target.value)}
                  placeholder="e.g. {{dealName}} - Delivery Project"
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">
                  Project Description Override (Optional)
                </label>
                <textarea
                  rows={2}
                  value={formData.projectDescription || ''}
                  onChange={(e) => handleChange('projectDescription', e.target.value)}
                  placeholder="Auto-provisioned from {{dealNumber}}..."
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white"
                />
              </div>

              {users.length > 0 && (
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-300">Project Owner / Lead</label>
                  <select
                    value={formData.ownerId || ''}
                    onChange={(e) => handleChange('ownerId', e.target.value || undefined)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white"
                  >
                    <option value="">Record Owner / Triggering User</option>
                    {users.map((u) => (
                      <option key={u.uid} value={u.uid}>
                        {u.displayName} ({u.email})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-300">Link Account ID</label>
                  <input
                    type="text"
                    value={formData.linkAccountId || ''}
                    onChange={(e) => handleChange('linkAccountId', e.target.value)}
                    placeholder="{{accountId}}"
                    className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-xl text-white font-mono text-[11px]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-300">Link Deal ID</label>
                  <input
                    type="text"
                    value={formData.linkDealId || ''}
                    onChange={(e) => handleChange('linkDealId', e.target.value)}
                    placeholder="{{dealId}}"
                    className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-xl text-white font-mono text-[11px]"
                  />
                </div>
              </div>
            </div>
          );
        })()}

        {/* 4. SEND EMAIL ACTION CONFIG */}
        {nodeType === 'action_send_email' && (
          <>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300">Recipient Email / Merge Tag</label>
              <input
                type="text"
                value={formData.to || ''}
                onChange={(e) => handleChange('to', e.target.value)}
                placeholder="e.g. {{email}}"
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300">Email Template</label>
              <select
                value={formData.templateId || 'tmpl_default'}
                onChange={(e) => handleChange('templateId', e.target.value)}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white"
              >
                <option value="tmpl_default">Custom Subject / Inline Alert</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.targetModule})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300">Subject Line</label>
              <input
                type="text"
                value={formData.subject || ''}
                onChange={(e) => handleChange('subject', e.target.value)}
                placeholder="Automated update for {{dealName}}"
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white"
              />
            </div>
          </>
        )}

        {/* 5. SEND REAL-TIME NOTIFICATION CONFIG */}
        {nodeType === 'action_send_notification' && (
          <>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300">Notification Title</label>
              <input
                type="text"
                value={formData.title || ''}
                onChange={(e) => handleChange('title', e.target.value)}
                placeholder="VIP Event Triggered"
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300">Alert Message</label>
              <textarea
                rows={3}
                value={formData.message || ''}
                onChange={(e) => handleChange('message', e.target.value)}
                placeholder="Message supporting {{merge_tags}}..."
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300">Severity</label>
              <select
                value={formData.severity || 'info'}
                onChange={(e) => handleChange('severity', e.target.value)}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white"
              >
                <option value="info">Info</option>
                <option value="success">Success</option>
                <option value="warning">Warning</option>
                <option value="critical">Critical</option>
              </select>
            </div>
          </>
        )}

        {/* 6. CREATE TASK ACTION CONFIG */}
        {nodeType === 'action_create_task' && (
          <>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300">Task Title</label>
              <input
                type="text"
                value={formData.taskTitle || formData.title || ''}
                onChange={(e) => handleChange('taskTitle', e.target.value)}
                placeholder="e.g. Follow up on {{dealName}}"
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300">Task Description</label>
              <textarea
                rows={2}
                value={formData.description || ''}
                onChange={(e) => handleChange('description', e.target.value)}
                placeholder="Task context..."
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">Due In (Days)</label>
                <input
                  type="number"
                  min={0}
                  value={formData.dueInDays ?? 2}
                  onChange={(e) => handleChange('dueInDays', Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">Priority</label>
                <select
                  value={formData.priority || 'medium'}
                  onChange={(e) => handleChange('priority', e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
            </div>

            {users.length > 0 && (
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">Assign To Operator</label>
                <select
                  value={formData.assigneeId || ''}
                  onChange={(e) => handleChange('assigneeId', e.target.value || undefined)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white"
                >
                  <option value="">Record Owner / Triggering User</option>
                  {users.map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.displayName} ({u.email})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </>
        )}

        {/* 7. UPDATE FIELD ACTION CONFIG */}
        {nodeType === 'action_update_field' && (
          <>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300">Target Field</label>
              <select
                value={formData.targetField || ''}
                onChange={(e) => handleChange('targetField', e.target.value)}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white font-mono"
              >
                <option value="">Select field...</option>
                {moduleFields.map((f) => (
                  <option key={f.key} value={f.key}>
                    {f.label} ({f.key})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300">New Value</label>
              <input
                type="text"
                value={formData.newValue ?? ''}
                onChange={(e) => handleChange('newValue', e.target.value)}
                placeholder="Static value or {{merge_tag}}"
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white font-mono"
              />
            </div>
          </>
        )}

        {/* 8. CALL WEBHOOK ACTION CONFIG */}
        {nodeType === 'action_call_webhook' && (
          <>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300">Outbound Endpoint URL</label>
              <input
                type="url"
                value={formData.url || ''}
                onChange={(e) => handleChange('url', e.target.value)}
                placeholder="https://hooks.slack.com/services/..."
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300">HTTP Method</label>
              <select
                value={formData.method || 'POST'}
                onChange={(e) => handleChange('method', e.target.value)}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-amber-300 font-mono font-bold"
              >
                <option value="POST">POST</option>
                <option value="PUT">PUT</option>
                <option value="GET">GET</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300">JSON Payload Template (Optional)</label>
              <textarea
                rows={4}
                value={formData.payloadTemplate || ''}
                onChange={(e) => handleChange('payloadTemplate', e.target.value)}
                placeholder='{"event": "workflow", "id": "{{id}}"}'
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-emerald-300 font-mono text-[11px]"
              />
            </div>
          </>
        )}

        {/* 9. DELAY TIMER CONFIG */}
        {nodeType === 'delay_timer' && (
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300">Wait Duration</label>
              <input
                type="number"
                min={1}
                value={formData.duration || 1}
                onChange={(e) => handleChange('duration', Math.max(1, Number(e.target.value)))}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300">Time Unit</label>
              <select
                value={formData.unit || 'hours'}
                onChange={(e) => handleChange('unit', e.target.value)}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white"
              >
                <option value="minutes">Minutes</option>
                <option value="hours">Hours</option>
                <option value="days">Days</option>
              </select>
            </div>
          </div>
        )}

        {/* Dynamic Module Merge Tag Helper */}
        <div className="p-3 bg-slate-950/70 rounded-xl border border-slate-800 space-y-2 mt-4">
          <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider font-mono block">
            {MODULE_REGISTRY[effectiveModule].singularLabel} Merge Tags (Click to Copy)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {mergeTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => handleCopyTag(tag)}
                className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 hover:border-amber-500/50 text-[10px] font-mono text-slate-300 flex items-center gap-1"
              >
                <span>{tag}</span>
                <Copy size={10} className="text-slate-400" />
              </button>
            ))}
          </div>
          {copiedTag && <span className="text-[10px] text-emerald-400 font-mono font-bold">Copied {copiedTag}!</span>}
        </div>
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-slate-800 bg-slate-950/80 flex items-center justify-between">
        {onDeleteNode && nodeType !== 'event_trigger' && (
          <button
            type="button"
            onClick={() => onDeleteNode(node.id)}
            className="px-3 py-1.5 rounded-xl bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 border border-rose-500/30 text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <Trash2 size={14} /> Delete Node
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="ml-auto px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl font-bold text-xs shadow-lg shadow-amber-600/20 flex items-center gap-1.5 transition-all"
        >
          <Save size={14} /> Apply Node
        </button>
      </div>
    </div>
  );
};

export default NodeConfigDrawer;
