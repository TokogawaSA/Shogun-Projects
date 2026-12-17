import React, { useState, useEffect, useMemo } from 'react';
import {
  ListFilter,
  Save,
  Trash2,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  CheckCircle2,
  Loader2,
  Plus,
  Edit3,
  Check,
  X,
  SlidersHorizontal,
} from 'lucide-react';
import { CustomField, LayoutBlock, SupportedModule } from '../../../types/settings';
import { MODULE_LIST, MODULE_REGISTRY } from '../../../config/moduleRegistry';
import { useSettings } from '../../../context/SettingsContext';
import {
  PicklistEditorModal,
  PicklistEditorResult,
  PicklistMetadata,
} from '../customization/PicklistEditorModal';

interface PicklistTarget {
  id: string;
  module: SupportedModule;
  fieldKey: string;
  label: string;
  rawLabel: string;
  isCustomField: boolean;
}

export const PicklistManagerView: React.FC = () => {
  const {
    systemConfig,
    schemas,
    getStandardFields,
    getModuleMeta,
    getPicklistValues,
    saveSystemConfigPatch,
    saveModuleSchema,
  } = useSettings();

  const [selectedModule, setSelectedModule] = useState<SupportedModule>('deals');
  const [selectedTargetId, setSelectedTargetId] = useState<string>('deals:stage');
  const [options, setOptions] = useState<string[]>([]);
  const [newOption, setNewOption] = useState('');
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editingVal, setEditingVal] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // PicklistEditorModal state (Create new picklist or open full visual editor)
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'edit' | 'create'>('create');

  const availableTargets = useMemo<PicklistTarget[]>(() => {
    const modMeta = MODULE_REGISTRY[selectedModule];
    const effectiveStd = getStandardFields(selectedModule);
    const sysTargets: PicklistTarget[] = Object.keys(modMeta.defaultPicklists).map((fieldKey) => {
      const stdField = effectiveStd.find((f) => f.key === fieldKey);
      const sysPicklist = modMeta.systemPicklists.find((p) => p.field === fieldKey);
      const displayLabel = stdField?.label || sysPicklist?.label || fieldKey;
      return {
        id: `${selectedModule}:${fieldKey}`,
        module: selectedModule,
        fieldKey,
        label: `${displayLabel} (${fieldKey})`,
        rawLabel: displayLabel,
        isCustomField: false,
      };
    });

    const schema = schemas[selectedModule];
    const customTargets: PicklistTarget[] = (schema?.fields || [])
      .filter((f) => f.type === 'picklist')
      .map((f) => ({
        id: `${selectedModule}:custom:${f.fieldId}`,
        module: selectedModule,
        fieldKey: f.fieldId,
        label: `${f.label} (Custom)`,
        rawLabel: f.label,
        isCustomField: true,
      }));

    return [...sysTargets, ...customTargets];
  }, [selectedModule, schemas, getStandardFields]);

  useEffect(() => {
    if (availableTargets.length > 0 && !availableTargets.some((t) => t.id === selectedTargetId)) {
      setSelectedTargetId(availableTargets[0].id);
    }
  }, [availableTargets, selectedTargetId]);

  const activeTarget = availableTargets.find((t) => t.id === selectedTargetId) || availableTargets[0];

  useEffect(() => {
    if (!activeTarget) {
      setOptions([]);
      setEditingIdx(null);
      return;
    }
    setOptions(getPicklistValues(activeTarget.module, activeTarget.fieldKey));
    setEditingIdx(null);
  }, [activeTarget?.id, systemConfig.systemPicklists, schemas]);

  const activeCustomField = useMemo<CustomField | undefined>(() => {
    if (!activeTarget?.isCustomField) return undefined;
    return (schemas[activeTarget.module]?.fields || []).find(
      (f) => f.fieldId === activeTarget.fieldKey
    );
  }, [activeTarget, schemas]);

  const handleAddOption = (e: React.FormEvent) => {
    e.preventDefault();
    const val = newOption.trim();
    if (!val || options.some((o) => o.toLowerCase() === val.toLowerCase())) return;
    setOptions([...options, val]);
    setNewOption('');
  };

  const handleStartRename = (idx: number) => {
    setEditingIdx(idx);
    setEditingVal(options[idx]);
  };

  const handleCommitRename = (idx: number) => {
    const trimmed = editingVal.trim();
    if (!trimmed) return;
    if (options.some((o, i) => i !== idx && o.toLowerCase() === trimmed.toLowerCase())) return;
    const updated = [...options];
    updated[idx] = trimmed;
    setOptions(updated);
    setEditingIdx(null);
    setEditingVal('');
  };

  const moveOption = (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= options.length) return;
    const copy = [...options];
    const [item] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, item);
    setOptions(copy);
  };

  const handleResetDefaults = () => {
    if (!activeTarget || activeTarget.isCustomField) return;
    const defaults = MODULE_REGISTRY[activeTarget.module].defaultPicklists[activeTarget.fieldKey] || [];
    setOptions([...defaults]);
  };

  const persistActivePicklist = async (
    nextOptions: string[],
    metadata?: PicklistMetadata
  ) => {
    if (!activeTarget) return;
    setSaving(true);
    setSaveSuccess(false);
    try {
      if (activeTarget.isCustomField) {
        const currentSchema = schemas[activeTarget.module] || {
          moduleName: activeTarget.module,
          blocks: [],
          fields: [],
        };
        const updatedFields = currentSchema.fields.map((f) =>
          f.fieldId === activeTarget.fieldKey
            ? {
              ...f,
              picklistValues: nextOptions,
              label: metadata?.label?.trim() || f.label,
              defaultValue: metadata?.defaultValue ?? f.defaultValue,
              placeholder: metadata?.placeholder ?? f.placeholder,
              isRequired:
                metadata?.isRequired !== undefined ? metadata.isRequired : f.isRequired,
              isUnique: metadata?.isUnique !== undefined ? metadata.isUnique : f.isUnique,
              blockId: metadata?.blockId || f.blockId,
            }
            : f
        );
        await saveModuleSchema(activeTarget.module, {
          moduleName: activeTarget.module,
          blocks: currentSchema.blocks,
          fields: updatedFields,
        });
      } else {
        const compositeKey = `${activeTarget.module}.${activeTarget.fieldKey}`;
        const nextPicklists = {
          ...(systemConfig.systemPicklists || {}),
          [compositeKey]: nextOptions,
        };
        await saveSystemConfigPatch({ systemPicklists: nextPicklists });
      }
      setOptions(nextOptions);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to save picklist values:', err);
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    await persistActivePicklist(options);
  };

  const handleCreatePicklist = async ({ values, metadata }: PicklistEditorResult) => {
    const targetMod = metadata.module || selectedModule;
    const currentSchema = schemas[targetMod] || {
      moduleName: targetMod,
      blocks: [],
      fields: [],
    };

    let nextBlocks: LayoutBlock[] = [...(currentSchema.blocks || [])];
    let targetBlockId = metadata.blockId || nextBlocks[0]?.blockId || '';
    if (!targetBlockId) {
      const defaultBlk: LayoutBlock = {
        blockId: `blk_${Date.now()}`,
        label: 'Custom Picklists',
        sortOrder: 1,
        isCollapsible: true,
      };
      nextBlocks = [defaultBlk];
      targetBlockId = defaultBlk.blockId;
    }

    const existingFields = currentSchema.fields || [];
    const baseKey =
      metadata.fieldKey ||
      metadata.label
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '') ||
      `picklist_${Date.now()}`;

    const uniqueFieldId = existingFields.some((f) => f.fieldId === baseKey)
      ? `${baseKey}_${Date.now().toString().slice(-4)}`
      : baseKey;

    const newField: CustomField = {
      fieldId: uniqueFieldId,
      blockId: targetBlockId,
      label: metadata.label,
      type: 'picklist',
      isRequired: Boolean(metadata.isRequired),
      isUnique: Boolean(metadata.isUnique),
      picklistValues: values,
      defaultValue: metadata.defaultValue || undefined,
      placeholder: metadata.placeholder || undefined,
      sortOrder: existingFields.length + 1,
    };

    await saveModuleSchema(targetMod, {
      moduleName: targetMod,
      blocks: nextBlocks,
      fields: [...existingFields, newField],
    });

    setSelectedModule(targetMod);
    setSelectedTargetId(`${targetMod}:custom:${uniqueFieldId}`);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const handleDeleteCustomPicklist = async (target: PicklistTarget) => {
    if (!target.isCustomField) return;
    const currentSchema = schemas[target.module];
    if (!currentSchema) return;
    setSaving(true);
    try {
      const remainingFields = currentSchema.fields.filter((f) => f.fieldId !== target.fieldKey);
      await saveModuleSchema(target.module, {
        moduleName: target.module,
        blocks: currentSchema.blocks,
        fields: remainingFields,
      });
    } catch (err) {
      console.error('Failed to delete custom picklist:', err);
    } finally {
      setSaving(false);
    }
  };

  const currentModuleBlocks = useMemo(
    () =>
      (schemas[selectedModule]?.blocks || []).map((b) => ({
        blockId: b.blockId,
        label: b.label,
      })),
    [schemas, selectedModule]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-100 tracking-tight flex items-center gap-2">
            <ListFilter className="w-5 h-5 text-indigo-400" />
            Global Picklist, Pipeline Stage & Status Manager
          </h2>
          <p className="text-xs text-slate-400">
            Customize dropdown options, Kanban task columns, deal pipeline stages, and create new custom picklists across all {MODULE_LIST.length} modules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {saveSuccess && (
            <span className="text-xs text-emerald-400 flex items-center gap-1 font-semibold">
              <CheckCircle2 className="w-4 h-4" /> Picklist Saved Live!
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              setModalMode('create');
              setModalOpen(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-indigo-500/40 text-indigo-300 hover:text-white text-xs font-bold transition-colors flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Picklist</span>
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !activeTarget}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-colors flex items-center gap-1.5 shadow-md shadow-indigo-600/20"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? 'Saving...' : 'Save Picklist'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left Selector */}
        <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-4">
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-300 uppercase font-mono">
              1. Select Module
            </label>
            <select
              value={selectedModule}
              onChange={(e) => setSelectedModule(e.target.value as SupportedModule)}
              className="w-full px-3 py-2 text-xs bg-slate-800 border border-slate-700 rounded-xl text-white font-semibold"
            >
              {MODULE_LIST.map((m) => (
                <option key={m.id} value={m.id}>
                  {getModuleMeta(m.id).label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold text-slate-300 uppercase font-mono">
                2. Select Stage / Dropdown Field
              </label>
              <button
                type="button"
                onClick={() => {
                  setModalMode('create');
                  setModalOpen(true);
                }}
                className="text-[10px] font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-0.5"
                title={`Add a new picklist to ${getModuleMeta(selectedModule).label}`}
              >
                <Plus className="w-3 h-3" /> Add
              </button>
            </div>
            <div className="space-y-1">
              {availableTargets.map((target) => (
                <div
                  key={target.id}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-medium transition-colors flex items-center justify-between gap-2 ${activeTarget?.id === target.id
                      ? 'bg-indigo-600/20 border border-indigo-500/40 text-indigo-200 font-bold'
                      : 'bg-slate-800/50 hover:bg-slate-800 text-slate-300 border border-transparent'
                    }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedTargetId(target.id)}
                    className="flex-1 text-left truncate"
                  >
                    {target.label}
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] font-mono text-slate-400">
                      {getPicklistValues(target.module, target.fieldKey).length}
                    </span>
                    {target.isCustomField && (
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomPicklist(target)}
                        className="text-slate-500 hover:text-rose-400 p-0.5 transition-colors"
                        title="Delete custom picklist"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Options Editor */}
        <div className="md:col-span-2 p-6 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-100">
                {activeTarget ? activeTarget.label : 'Select a Picklist'}
              </h3>
              <p className="text-[11px] text-slate-400">
                Order determines sequence in module dropdowns, pipeline bars, and workflow stage selectors.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {activeTarget && (
                <button
                  type="button"
                  onClick={() => {
                    setModalMode('edit');
                    setModalOpen(true);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-[11px] font-semibold text-indigo-300 flex items-center gap-1"
                >
                  <SlidersHorizontal className="w-3 h-3" /> Advanced Editor
                </button>
              )}
              {activeTarget && !activeTarget.isCustomField && (
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] text-slate-300 flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" /> Reset Default
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
            {options.map((opt, idx) => {
              const isEditing = editingIdx === idx;
              return (
                <div
                  key={`${opt}-${idx}`}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/40 border border-slate-700/60 text-xs text-slate-200 gap-2"
                >
                  <div className="flex items-center gap-2.5 flex-1 min-w-0">
                    <span className="text-[10px] font-mono text-slate-400 w-5 shrink-0">{idx + 1}.</span>
                    {isEditing ? (
                      <div className="flex items-center gap-1.5 flex-1">
                        <input
                          type="text"
                          autoFocus
                          value={editingVal}
                          onChange={(e) => setEditingVal(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleCommitRename(idx);
                            } else if (e.key === 'Escape') {
                              setEditingIdx(null);
                            }
                          }}
                          className="flex-1 px-2 py-1 text-xs font-mono bg-slate-950 border border-indigo-500 rounded-lg text-slate-100 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleCommitRename(idx)}
                          className="p-1 text-emerald-400 hover:text-emerald-300"
                          title="Save rename"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingIdx(null)}
                          className="p-1 text-slate-400 hover:text-slate-200"
                          title="Cancel"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span
                        className="font-mono font-medium truncate cursor-text"
                        onDoubleClick={() => handleStartRename(idx)}
                      >
                        {opt}
                      </span>
                    )}
                  </div>
                  {!isEditing && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartRename(idx)}
                        className="p-1 text-slate-400 hover:text-indigo-300"
                        title="Rename Option"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveOption(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 text-slate-400 hover:text-white disabled:opacity-30"
                        title="Move Up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveOption(idx, 1)}
                        disabled={idx === options.length - 1}
                        className="p-1 text-slate-400 hover:text-white disabled:opacity-30"
                        title="Move Down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setOptions(options.filter((_, i) => i !== idx))}
                        className="text-slate-400 hover:text-rose-400 p-1"
                        title="Remove Option"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <form onSubmit={handleAddOption} className="flex gap-2 pt-2 border-t border-slate-800">
            <input
              type="text"
              placeholder="Add new stage or option value (e.g. technical_review)"
              value={newOption}
              onChange={(e) => setNewOption(e.target.value)}
              className="flex-1 px-3 py-2 text-xs bg-slate-800 border border-slate-700 rounded-xl text-slate-100 placeholder-slate-400 focus:outline-none focus:border-indigo-500 font-mono"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white transition-colors shadow-sm flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Value
            </button>
          </form>
        </div>
      </div>

      {/* Full Customizable Picklist Designer & New Picklist Creator Modal */}
      <PicklistEditorModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        mode={modalMode}
        fieldName={activeTarget?.rawLabel || ''}
        initialValues={modalMode === 'edit' ? options : []}
        defaultValues={
          modalMode === 'edit' && activeTarget && !activeTarget.isCustomField
            ? MODULE_REGISTRY[activeTarget.module].defaultPicklists[activeTarget.fieldKey] || []
            : undefined
        }
        initialMetadata={
          modalMode === 'create'
            ? { module: selectedModule, blockId: currentModuleBlocks[0]?.blockId || '' }
            : {
              label: activeTarget?.rawLabel || '',
              fieldKey: activeTarget?.fieldKey || '',
              module: activeTarget?.module || selectedModule,
              blockId: activeCustomField?.blockId,
              defaultValue: activeCustomField?.defaultValue
                ? String(activeCustomField.defaultValue)
                : '',
              placeholder: activeCustomField?.placeholder || '',
              isRequired: Boolean(activeCustomField?.isRequired),
              isUnique: Boolean(activeCustomField?.isUnique),
            }
        }
        availableModules={MODULE_LIST.map((m) => ({
          id: m.id,
          label: getModuleMeta(m.id).label,
        }))}
        availableBlocks={
          modalMode === 'create' || activeTarget?.isCustomField ? currentModuleBlocks : []
        }
        allowMetadataEdit={modalMode === 'create' || Boolean(activeTarget?.isCustomField)}
        allowModuleSelection={true}
        onSave={persistActivePicklist}
        onCreatePicklist={handleCreatePicklist}
      />
    </div>
  );
};
