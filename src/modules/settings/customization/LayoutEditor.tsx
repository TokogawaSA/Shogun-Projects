import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  TableProperties,
  Plus,
  Save,
  Trash2,
  ListFilter,
  CheckCircle2,
  Loader2,
  Edit3,
  Eye,
  EyeOff,
  RotateCcw,
  SlidersHorizontal,
  ArrowUp,
  ArrowDown,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { apiClient } from '../../../services/api';
import {
  LayoutBlock,
  CustomField,
  FieldType,
  ModuleSchema,
  StandardFieldOverride,
  SupportedModule,
} from '../../../types/settings';
import {
  PicklistEditorModal,
  PicklistEditorResult,
  PicklistMetadata,
} from './PicklistEditorModal';
import { useCurrency } from '../../../context/CurrencyContext';
import {
  MODULE_LIST,
  MODULE_REGISTRY,
  StandardModuleFieldMeta,
  isSupportedModule,
} from '../../../config/moduleRegistry';
import { useSettings } from '../../../context/SettingsContext';

interface ActivePicklistTarget {
  kind: 'custom' | 'standard';
  fieldKey: string;
  label: string;
  values: string[];
  defaultValues?: string[];
  metadata?: Partial<PicklistMetadata>;
}

export const LayoutEditor: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { currencySymbol } = useCurrency();
  const {
    systemConfig,
    getModuleMeta,
    getStandardFieldOverrides,
    getPicklistValues,
    saveModuleSchema,
    saveSystemConfigPatch,
  } = useSettings();

  const initialModParam = searchParams.get('module');
  const [selectedModule, setSelectedModule] = useState<SupportedModule>(
    isSupportedModule(initialModParam) ? initialModParam : 'deals'
  );
  const [blocks, setBlocks] = useState<LayoutBlock[]>([]);
  const [fields, setFields] = useState<CustomField[]>([]);
  const [standardOverrides, setStandardOverrides] = useState<
    Record<string, StandardFieldOverride>
  >({});
  const [editingStdKey, setEditingStdKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showStandardFields, setShowStandardFields] = useState(true);
  const [stdSearch, setStdSearch] = useState('');

  // New Block Form
  const [newBlockLabel, setNewBlockLabel] = useState('');

  // New Field Form
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<FieldType>('text');
  const [newFieldBlockId, setNewFieldBlockId] = useState('');
  const [newFieldRequired, setNewFieldRequired] = useState(false);

  // Picklist Modal State (works for both Standard, Custom, and New picklists)
  const [picklistModalOpen, setPicklistModalOpen] = useState(false);
  const [picklistModalMode, setPicklistModalMode] = useState<'edit' | 'create'>('edit');
  const [activePicklistTarget, setActivePicklistTarget] =
    useState<ActivePicklistTarget | null>(null);

  useEffect(() => {
    const qMod = searchParams.get('module');
    if (isSupportedModule(qMod) && qMod !== selectedModule) {
      setSelectedModule(qMod);
    }
  }, [searchParams]);

  // Load Schema & Standard Field Overrides for Selected Module
  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setEditingStdKey(null);
    setStdSearch('');

    const loadSchema = async () => {
      try {
        const data = await apiClient
          .get<ModuleSchema>(`/settings/schemas/${selectedModule}`)
          .catch(() => null);
        if (isMounted) {
          const loadedBlocks = data?.blocks || [];
          setBlocks(loadedBlocks);
          setFields(data?.fields || []);
          setNewFieldBlockId(loadedBlocks[0]?.blockId || '');
          const loadedStd =
            data?.standardFieldOverrides ||
            getStandardFieldOverrides(selectedModule) ||
            {};
          setStandardOverrides({ ...loadedStd });
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadSchema();
    return () => {
      isMounted = false;
    };
  }, [selectedModule]);

  const handleSelectModule = (mod: SupportedModule) => {
    setSelectedModule(mod);
    setSearchParams({ module: mod });
  };

  const moduleMeta = getModuleMeta(selectedModule);
  const rawStandardFields = MODULE_REGISTRY[selectedModule].standardFields;

  // Compute merged & ordered standard fields from draft overrides
  const effectiveStandardFields = useMemo(() => {
    return rawStandardFields
      .map((sf, idx) => {
        const ov = standardOverrides[sf.key] || {};
        const isCustomized = Object.keys(ov).some(
          (k) => (ov as Record<string, any>)[k] !== undefined
        );
        return {
          ...sf,
          defaultLabel: sf.label,
          defaultIsRequired: Boolean(sf.isRequired),
          defaultIsReadOnly: Boolean(sf.isReadOnly),
          label: ov.label !== undefined && ov.label.trim() !== '' ? ov.label : sf.label,
          isRequired: ov.isRequired !== undefined ? ov.isRequired : Boolean(sf.isRequired),
          isReadOnly: ov.isReadOnly !== undefined ? ov.isReadOnly : Boolean(sf.isReadOnly),
          isHidden: Boolean(ov.isHidden),
          placeholder: ov.placeholder !== undefined ? ov.placeholder : sf.placeholder || '',
          tooltip: ov.tooltip !== undefined ? ov.tooltip : sf.tooltip || '',
          defaultValue: ov.defaultValue !== undefined ? ov.defaultValue : sf.defaultValue ?? '',
          sortOrder: ov.sortOrder !== undefined ? ov.sortOrder : idx + 1,
          isCustomized,
        };
      })
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [rawStandardFields, standardOverrides]);

  const filteredStandardFields = useMemo(() => {
    const q = stdSearch.trim().toLowerCase();
    if (!q) return effectiveStandardFields;
    return effectiveStandardFields.filter(
      (f) =>
        f.label.toLowerCase().includes(q) ||
        f.key.toLowerCase().includes(q) ||
        f.defaultLabel.toLowerCase().includes(q) ||
        f.type.toLowerCase().includes(q)
    );
  }, [effectiveStandardFields, stdSearch]);

  const customizedStdCount = useMemo(
    () => effectiveStandardFields.filter((f) => f.isCustomized).length,
    [effectiveStandardFields]
  );

  const patchStandardField = (
    fieldKey: string,
    patch: Partial<StandardFieldOverride>
  ) => {
    setStandardOverrides((prev) => {
      const current = prev[fieldKey] || {};
      const next: StandardFieldOverride = { ...current, ...patch };
      return {
        ...prev,
        [fieldKey]: next,
      };
    });
  };

  const resetStandardField = (fieldKey: string) => {
    setStandardOverrides((prev) => {
      const next = { ...prev };
      delete next[fieldKey];
      return next;
    });
    if (editingStdKey === fieldKey) {
      setEditingStdKey(null);
    }
  };

  const resetAllStandardFields = () => {
    setStandardOverrides({});
    setEditingStdKey(null);
  };

  const moveStandardField = (fieldKey: string, direction: -1 | 1) => {
    const ordered = [...effectiveStandardFields];
    const idx = ordered.findIndex((f) => f.key === fieldKey);
    const targetIdx = idx + direction;
    if (idx < 0 || targetIdx < 0 || targetIdx >= ordered.length) return;

    const [moved] = ordered.splice(idx, 1);
    ordered.splice(targetIdx, 0, moved);

    setStandardOverrides((prev) => {
      const next = { ...prev };
      ordered.forEach((f, i) => {
        next[f.key] = {
          ...(next[f.key] || {}),
          sortOrder: i + 1,
        };
      });
      return next;
    });
  };

  const handleAddBlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBlockLabel.trim()) return;

    const newBlock: LayoutBlock = {
      blockId: `blk_${Date.now()}`,
      label: newBlockLabel.trim(),
      sortOrder: blocks.length + 1,
      isCollapsible: true,
    };

    const nextBlocks = [...blocks, newBlock];
    setBlocks(nextBlocks);
    setNewBlockLabel('');
    if (!newFieldBlockId) {
      setNewFieldBlockId(newBlock.blockId);
    }
  };

  const handleRemoveBlock = (blockId: string) => {
    const nextBlocks = blocks.filter((b) => b.blockId !== blockId);
    setBlocks(nextBlocks);
    setFields(fields.filter((f) => f.blockId !== blockId));
    if (newFieldBlockId === blockId) {
      setNewFieldBlockId(nextBlocks[0]?.blockId || '');
    }
  };

  const handleAddField = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFieldLabel.trim()) return;

    let targetBlockId = newFieldBlockId;
    let currentBlocks = blocks;

    if (!targetBlockId) {
      const defaultBlk: LayoutBlock = {
        blockId: `blk_${Date.now()}`,
        label: 'Custom Attributes',
        sortOrder: 1,
        isCollapsible: true,
      };
      currentBlocks = [defaultBlk];
      setBlocks(currentBlocks);
      targetBlockId = defaultBlk.blockId;
      setNewFieldBlockId(targetBlockId);
    }

    const slugKey = newFieldLabel
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');

    const newField: CustomField = {
      fieldId: slugKey || `field_${Date.now()}`,
      blockId: targetBlockId,
      label: newFieldLabel.trim(),
      type: newFieldType,
      isRequired: newFieldRequired,
      isUnique: false,
      sortOrder: fields.length + 1,
      picklistValues: newFieldType === 'picklist' ? ['Option 1', 'Option 2'] : undefined,
    };

    setFields([...fields, newField]);
    setNewFieldLabel('');
    setNewFieldRequired(false);
  };

  const handleRemoveField = (fieldId: string) => {
    setFields(fields.filter((f) => f.fieldId !== fieldId));
  };

  const handleUpdateCustomField = (fieldId: string, patch: Partial<CustomField>) => {
    setFields(fields.map((f) => (f.fieldId === fieldId ? { ...f, ...patch } : f)));
  };

  const openPicklistModalForCustomField = (field: CustomField) => {
    setPicklistModalMode('edit');
    setActivePicklistTarget({
      kind: 'custom',
      fieldKey: field.fieldId,
      label: field.label,
      values: field.picklistValues || [],
      metadata: {
        label: field.label,
        fieldKey: field.fieldId,
        module: selectedModule,
        blockId: field.blockId,
        defaultValue: field.defaultValue ? String(field.defaultValue) : '',
        placeholder: field.placeholder || '',
        isRequired: Boolean(field.isRequired),
        isUnique: Boolean(field.isUnique),
      },
    });
    setPicklistModalOpen(true);
  };

  const openPicklistModalForStandardField = (
    sf: StandardModuleFieldMeta & {
      label: string;
      defaultValue?: any;
      placeholder?: string;
      isRequired?: boolean;
    }
  ) => {
    const currentVals = getPicklistValues(selectedModule, sf.key);
    const factoryDefaults = MODULE_REGISTRY[selectedModule].defaultPicklists[sf.key] || [];
    setPicklistModalMode('edit');
    setActivePicklistTarget({
      kind: 'standard',
      fieldKey: sf.key,
      label: `${sf.label} (${selectedModule}.${sf.key})`,
      values: currentVals,
      defaultValues: factoryDefaults,
      metadata: {
        label: sf.label,
        fieldKey: sf.key,
        module: selectedModule,
        defaultValue: sf.defaultValue ? String(sf.defaultValue) : '',
        placeholder: sf.placeholder || '',
        isRequired: Boolean(sf.isRequired),
      },
    });
    setPicklistModalOpen(true);
  };

  const openCreatePicklistModal = () => {
    setPicklistModalMode('create');
    setActivePicklistTarget(null);
    setPicklistModalOpen(true);
  };

  const handleCreateNewPicklist = async ({ values, metadata }: PicklistEditorResult) => {
    const targetMod = metadata.module || selectedModule;
    const baseKey =
      metadata.fieldKey ||
      metadata.label
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '') ||
      `picklist_${Date.now()}`;

    if (targetMod === selectedModule) {
      let targetBlockId = metadata.blockId || newFieldBlockId || blocks[0]?.blockId || '';
      let nextBlocks = [...blocks];

      if (!targetBlockId) {
        const defaultBlk: LayoutBlock = {
          blockId: `blk_${Date.now()}`,
          label: 'Custom Picklists',
          sortOrder: nextBlocks.length + 1,
          isCollapsible: true,
        };
        nextBlocks = [...nextBlocks, defaultBlk];
        setBlocks(nextBlocks);
        targetBlockId = defaultBlk.blockId;
        setNewFieldBlockId(targetBlockId);
      }

      const uniqueFieldId = fields.some((f) => f.fieldId === baseKey)
        ? `${baseKey}_${Date.now().toString().slice(-4)}`
        : baseKey;

      const createdField: CustomField = {
        fieldId: uniqueFieldId,
        blockId: targetBlockId,
        label: metadata.label,
        type: 'picklist',
        isRequired: Boolean(metadata.isRequired),
        isUnique: Boolean(metadata.isUnique),
        picklistValues: values,
        defaultValue: metadata.defaultValue || undefined,
        placeholder: metadata.placeholder || undefined,
        sortOrder: fields.length + 1,
      };

      const nextFields = [...fields, createdField];
      setFields(nextFields);

      await saveModuleSchema(selectedModule, {
        blocks: nextBlocks,
        fields: nextFields,
        standardFieldOverrides: standardOverrides,
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } else {
      const targetSchema = await apiClient
        .get<ModuleSchema>(`/settings/schemas/${targetMod}`)
        .catch(() => null);
      const nextBlocks = [...(targetSchema?.blocks || [])];
      let targetBlockId = nextBlocks[0]?.blockId || '';
      if (!targetBlockId) {
        const defaultBlk: LayoutBlock = {
          blockId: `blk_${Date.now()}`,
          label: 'Custom Picklists',
          sortOrder: 1,
          isCollapsible: true,
        };
        nextBlocks.push(defaultBlk);
        targetBlockId = defaultBlk.blockId;
      }

      const existingFields = targetSchema?.fields || [];
      const uniqueFieldId = existingFields.some((f) => f.fieldId === baseKey)
        ? `${baseKey}_${Date.now().toString().slice(-4)}`
        : baseKey;

      const createdField: CustomField = {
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
        blocks: nextBlocks,
        fields: [...existingFields, createdField],
        standardFieldOverrides: targetSchema?.standardFieldOverrides,
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    }
  };

  const handleSavePicklistOptions = async (
    updatedValues: string[],
    metadata?: PicklistMetadata
  ) => {
    if (!activePicklistTarget) return;
    if (activePicklistTarget.kind === 'custom') {
      setFields(
        fields.map((f) =>
          f.fieldId === activePicklistTarget.fieldKey
            ? {
              ...f,
              picklistValues: updatedValues,
              label: metadata?.label?.trim() || f.label,
              defaultValue: metadata?.defaultValue ?? f.defaultValue,
              placeholder: metadata?.placeholder ?? f.placeholder,
              isRequired:
                metadata?.isRequired !== undefined ? metadata.isRequired : f.isRequired,
              isUnique: metadata?.isUnique !== undefined ? metadata.isUnique : f.isUnique,
              blockId: metadata?.blockId || f.blockId,
            }
            : f
        )
      );
    } else {
      const compositeKey = `${selectedModule}.${activePicklistTarget.fieldKey}`;
      await saveSystemConfigPatch({
        systemPicklists: {
          ...(systemConfig.systemPicklists || {}),
          [compositeKey]: updatedValues,
        },
      });
      if (metadata) {
        patchStandardField(activePicklistTarget.fieldKey, {
          label: metadata.label?.trim() || undefined,
          defaultValue: metadata.defaultValue || undefined,
          placeholder: metadata.placeholder || undefined,
          isRequired: metadata.isRequired,
        });
      }
    }
  };

  const handleSaveSchema = async () => {
    setSaving(true);
    setSaveSuccess(false);
    setSaveError(null);

    try {
      await saveModuleSchema(selectedModule, {
        blocks,
        fields,
        standardFieldOverrides: standardOverrides,
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      console.error('Failed to save module schema:', err);
      setSaveError(err?.message || 'Failed to save module schema. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & All-Module Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-100 tracking-tight flex items-center gap-2">
            <TableProperties className="w-5 h-5 text-indigo-400" />
            Layout, Standard & Custom Fields Designer
          </h2>
          <p className="text-xs text-slate-400">
            Customize built-in standard fields (labels, visibility, required, read-only, defaults, order, picklists) and custom layout blocks across all {MODULE_LIST.length} frontend & server modules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-900 border border-slate-700 px-3 py-1.5 rounded-xl">
            <span className="text-xs text-slate-400 font-medium">Module:</span>
            <select
              value={selectedModule}
              onChange={(e) => handleSelectModule(e.target.value as SupportedModule)}
              className="bg-slate-900 text-xs font-bold text-indigo-300 focus:outline-none cursor-pointer"
            >
              {MODULE_LIST.map((mod) => (
                <option key={mod.id} value={mod.id}>
                  {getModuleMeta(mod.id).label} ({mod.category})
                </option>
              ))}
            </select>
          </div>

          {saveSuccess && (
            <span className="text-xs text-emerald-400 flex items-center gap-1 font-semibold">
              <CheckCircle2 className="w-4 h-4" /> Live Schema Saved!
            </span>
          )}
          {saveError && (
            <span className="text-xs text-rose-400 flex items-center gap-1 font-semibold">
              {saveError}
            </span>
          )}

          <button
            type="button"
            onClick={openCreatePicklistModal}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-indigo-500/40 text-indigo-300 hover:text-white text-xs font-bold transition-all flex items-center gap-1.5"
          >
            <ListFilter className="w-3.5 h-3.5" />
            <span>+ New Picklist</span>
          </button>

          <button
            onClick={handleSaveSchema}
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-md shadow-indigo-600/20 flex items-center gap-2"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? 'Saving Schema...' : 'Save Schema Layout'}</span>
          </button>
        </div>
      </div>

      {/* Interactive Standard System Fields Customizer */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden shadow-lg">
        <div className="px-5 py-3.5 bg-slate-900/90 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setShowStandardFields((prev) => !prev)}
            className="flex items-center gap-2.5 text-left"
          >
            <SlidersHorizontal className="w-4 h-4 text-indigo-400" />
            <span className="text-xs font-bold text-slate-100 uppercase tracking-wider font-mono">
              Standard {moduleMeta.singularLabel} Fields ({effectiveStandardFields.length})
            </span>
            {customizedStdCount > 0 && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-mono font-semibold flex items-center gap-1">
                <Sparkles className="w-2.5 h-2.5" />
                {customizedStdCount} Customized
              </span>
            )}
          </button>

          <div className="flex items-center gap-2">
            {showStandardFields && (
              <input
                type="text"
                placeholder="Filter standard fields..."
                value={stdSearch}
                onChange={(e) => setStdSearch(e.target.value)}
                className="px-2.5 py-1 text-[11px] bg-slate-800 border border-slate-700 rounded-lg text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500 w-44"
              />
            )}
            {customizedStdCount > 0 && (
              <button
                type="button"
                onClick={resetAllStandardFields}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] text-slate-300 flex items-center gap-1 transition-colors"
                title="Reset all standard fields for this module to defaults"
              >
                <RotateCcw className="w-3 h-3" /> Reset All
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowStandardFields((prev) => !prev)}
              className="text-[11px] text-slate-400 hover:text-slate-200 px-2 py-1"
            >
              {showStandardFields ? 'Collapse' : 'Expand'}
            </button>
          </div>
        </div>

        {showStandardFields && (
          <div className="p-4 space-y-3">
            <p className="text-[11px] text-slate-400">
              Click any standard field to rename its label, toggle visibility, enforce required/read-only rules, set placeholders/defaults, reorder, or edit picklist values. Click <strong className="text-slate-200">Save Schema Layout</strong> to publish live.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {filteredStandardFields.map((sf, idx) => {
                const isEditing = editingStdKey === sf.key;
                const picklistCount =
                  sf.type === 'picklist' ? getPicklistValues(selectedModule, sf.key).length : 0;

                return (
                  <div
                    key={sf.key}
                    className={`rounded-xl border transition-all ${sf.isHidden
                        ? 'bg-slate-950/40 border-slate-800/60 opacity-65'
                        : sf.isCustomized
                          ? 'bg-indigo-950/20 border-indigo-500/40'
                          : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                      }`}
                  >
                    <div className="p-3 flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p
                            className={`text-xs font-bold truncate ${sf.isHidden ? 'text-slate-500 line-through' : 'text-slate-100'
                              }`}
                          >
                            {sf.label}
                          </p>
                          {sf.isCustomized && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-mono">
                              Custom
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] font-mono text-slate-500 truncate mt-0.5">
                          {sf.key}
                          {sf.label !== sf.defaultLabel && (
                            <span className="text-slate-600"> (was: {sf.defaultLabel})</span>
                          )}
                        </p>
                        <div className="flex items-center flex-wrap gap-1.5 mt-2">
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono uppercase">
                            {sf.type}
                          </span>
                          {sf.isRequired && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 font-mono font-semibold">
                              Required
                            </span>
                          )}
                          {sf.isReadOnly && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-mono font-semibold">
                              Read-Only
                            </span>
                          )}
                          {sf.isHidden && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700 font-mono">
                              Hidden
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveStandardField(sf.key, -1)}
                          disabled={idx === 0}
                          className="p-1 text-slate-500 hover:text-slate-200 disabled:opacity-25"
                          title="Move Earlier"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveStandardField(sf.key, 1)}
                          disabled={idx === filteredStandardFields.length - 1}
                          className="p-1 text-slate-500 hover:text-slate-200 disabled:opacity-25"
                          title="Move Later"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            patchStandardField(sf.key, { isHidden: !sf.isHidden })
                          }
                          className={`p-1 rounded transition-colors ${sf.isHidden
                              ? 'text-slate-500 hover:text-emerald-400'
                              : 'text-slate-400 hover:text-amber-300'
                            }`}
                          title={sf.isHidden ? 'Show Field' : 'Hide Field'}
                        >
                          {sf.isHidden ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingStdKey(isEditing ? null : sf.key)
                          }
                          className={`p-1 rounded transition-colors ${isEditing
                              ? 'text-indigo-300 bg-indigo-500/20'
                              : 'text-slate-400 hover:text-indigo-300'
                            }`}
                          title="Customize Standard Field"
                        >
                          {isEditing ? (
                            <X className="w-3.5 h-3.5" />
                          ) : (
                            <Edit3 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Inline Standard Field Customizer Drawer */}
                    {isEditing && (
                      <div className="px-3 pb-3 pt-2.5 border-t border-slate-800/80 space-y-2.5 bg-slate-900/70 rounded-b-xl">
                        <div className="space-y-1">
                          <label className="text-[10px] font-mono uppercase text-slate-400">
                            Display Label
                          </label>
                          <input
                            type="text"
                            value={sf.label}
                            onChange={(e) =>
                              patchStandardField(sf.key, { label: e.target.value })
                            }
                            className="w-full px-2.5 py-1.5 text-xs bg-slate-950 border border-slate-700 rounded-lg text-slate-100 focus:outline-none focus:border-indigo-500"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div className="space-y-1">
                            <label className="text-[10px] font-mono uppercase text-slate-400">
                              Placeholder
                            </label>
                            <input
                              type="text"
                              value={sf.placeholder}
                              placeholder="Optional hint..."
                              onChange={(e) =>
                                patchStandardField(sf.key, { placeholder: e.target.value })
                              }
                              className="w-full px-2 py-1 text-[11px] bg-slate-950 border border-slate-700 rounded-lg text-slate-200 focus:outline-none focus:border-indigo-500"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-mono uppercase text-slate-400">
                              Default Value
                            </label>
                            <input
                              type="text"
                              value={String(sf.defaultValue ?? '')}
                              placeholder="Optional default..."
                              onChange={(e) =>
                                patchStandardField(sf.key, {
                                  defaultValue: e.target.value || undefined,
                                })
                              }
                              className="w-full px-2 py-1 text-[11px] bg-slate-950 border border-slate-700 rounded-lg text-slate-200 focus:outline-none focus:border-indigo-500"
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] font-mono uppercase text-slate-400">
                            Help Tooltip
                          </label>
                          <input
                            type="text"
                            value={sf.tooltip}
                            placeholder="Guidance shown to users on hover..."
                            onChange={(e) =>
                              patchStandardField(sf.key, { tooltip: e.target.value })
                            }
                            className="w-full px-2 py-1 text-[11px] bg-slate-950 border border-slate-700 rounded-lg text-slate-200 focus:outline-none focus:border-indigo-500"
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={sf.isRequired}
                              onChange={(e) =>
                                patchStandardField(sf.key, { isRequired: e.target.checked })
                              }
                              className="rounded border-slate-700 bg-slate-950 text-indigo-500"
                            />
                            <span>Required</span>
                          </label>
                          <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={sf.isReadOnly}
                              onChange={(e) =>
                                patchStandardField(sf.key, { isReadOnly: e.target.checked })
                              }
                              className="rounded border-slate-700 bg-slate-950 text-amber-500"
                            />
                            <span>Read-Only</span>
                          </label>
                          <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={sf.isHidden}
                              onChange={(e) =>
                                patchStandardField(sf.key, { isHidden: e.target.checked })
                              }
                              className="rounded border-slate-700 bg-slate-950 text-rose-500"
                            />
                            <span>Hidden</span>
                          </label>
                        </div>

                        <div className="flex items-center justify-between pt-1.5 border-t border-slate-800/80">
                          {sf.type === 'picklist' ? (
                            <button
                              type="button"
                              onClick={() => openPicklistModalForStandardField(sf)}
                              className="px-2.5 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-[11px] font-semibold text-indigo-300 flex items-center gap-1"
                            >
                              <ListFilter className="w-3 h-3" />
                              <span>Edit Options ({picklistCount})</span>
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-500 flex items-center gap-1">
                              <ShieldCheck className="w-3 h-3 text-slate-500" /> Key: {sf.key}
                            </span>
                          )}

                          {sf.isCustomized && (
                            <button
                              type="button"
                              onClick={() => resetStandardField(sf.key)}
                              className="text-[11px] text-slate-400 hover:text-rose-300 flex items-center gap-1"
                            >
                              <RotateCcw className="w-3 h-3" /> Reset
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Add Block & Add Field Toolbars */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form
          onSubmit={handleAddBlock}
          className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-center gap-3 backdrop-blur-md"
        >
          <div className="flex-1 space-y-1">
            <label className="text-[11px] font-semibold text-slate-200 font-mono uppercase">
              Add Custom Layout Block
            </label>
            <input
              type="text"
              placeholder="e.g. Compliance & SLA Metadata"
              value={newBlockLabel}
              onChange={(e) => setNewBlockLabel(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-slate-800 border border-slate-700 rounded-xl text-slate-100 placeholder-slate-400 focus:outline-none focus:border-indigo-500"
            />
          </div>
          <button
            type="submit"
            className="mt-4 px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-100 transition-all flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5 text-indigo-400" />
            <span>Create Block</span>
          </button>
        </form>

        <form
          onSubmit={handleAddField}
          className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-wrap items-center gap-3 backdrop-blur-md"
        >
          <div className="flex-1 min-w-[140px] space-y-1">
            <label className="text-[11px] font-semibold text-slate-300 font-mono uppercase">
              Custom Field Label
            </label>
            <input
              type="text"
              placeholder="e.g. SLA Response Tier"
              value={newFieldLabel}
              onChange={(e) => setNewFieldLabel(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-300 font-mono uppercase">Type</label>
            <select
              value={newFieldType}
              onChange={(e) => setNewFieldType(e.target.value as FieldType)}
              className="px-3 py-1.5 text-xs bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-indigo-500 font-sans"
            >
              <option value="text">Text</option>
              <option value="textarea">Long Text</option>
              <option value="number">Number</option>
              <option value="currency">Currency ({currencySymbol})</option>
              <option value="date">Date</option>
              <option value="picklist">Picklist</option>
              <option value="boolean">Checkbox</option>
              <option value="email">Email</option>
              <option value="phone">Phone</option>
              <option value="url">URL</option>
              <option value="user">User Ref</option>
            </select>
          </div>

          {blocks.length > 0 && (
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300 font-mono uppercase">Block</label>
              <select
                value={newFieldBlockId}
                onChange={(e) => setNewFieldBlockId(e.target.value)}
                className="px-3 py-1.5 text-xs bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-indigo-500 font-sans"
              >
                {blocks.map((b) => (
                  <option key={b.blockId} value={b.blockId}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <label className="mt-4 flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={newFieldRequired}
              onChange={(e) => setNewFieldRequired(e.target.checked)}
              className="rounded border-slate-700 bg-slate-800 text-indigo-500"
            />
            <span>Required</span>
          </label>

          <button
            type="submit"
            className="mt-4 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white transition-all flex items-center gap-1 shadow-md shadow-indigo-600/20"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Insert Field</span>
          </button>
        </form>
      </div>

      {/* Render Custom Layout Blocks */}
      {loading ? (
        <div className="p-12 text-center text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-400 mx-auto mb-2" />
          <p className="text-xs">Loading {moduleMeta.label} schema blocks...</p>
        </div>
      ) : blocks.length === 0 ? (
        <div className="p-8 rounded-2xl bg-slate-900/60 border border-slate-800 text-center text-slate-400 text-xs">
          No custom blocks configured yet for <strong className="text-slate-200">{moduleMeta.label}</strong>. Add a block or insert a custom field above — it will automatically appear in {moduleMeta.label} forms and detail views once saved.
        </div>
      ) : (
        <div className="space-y-5">
          {blocks.map((block) => {
            const blockFields = fields.filter((f) => f.blockId === block.blockId);

            return (
              <div
                key={block.blockId}
                className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden backdrop-blur-md shadow-lg"
              >
                <div className="px-5 py-3.5 bg-slate-800/60 border-b border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-indigo-500" />
                    <h3 className="text-xs font-bold text-slate-100 uppercase tracking-wider font-mono">
                      {block.label}
                    </h3>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 font-mono">
                      {blockFields.length} field{blockFields.length !== 1 ? 's' : ''}
                    </span>
                  </div>

                  <button
                    onClick={() => handleRemoveBlock(block.blockId)}
                    className="text-slate-400 hover:text-rose-400 p-1 transition-colors"
                    title="Delete Block"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="p-5">
                  {blockFields.length === 0 ? (
                    <div className="p-4 rounded-xl border border-dashed border-slate-800 text-center text-[11px] text-slate-400 font-mono">
                      Insert custom fields into this block using the toolbar above.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      {blockFields.map((field) => (
                        <div
                          key={field.fieldId}
                          className="p-3.5 rounded-xl bg-slate-800/40 border border-slate-700/60 hover:border-indigo-500/40 transition-all flex flex-col justify-between gap-3 group/field"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <input
                                type="text"
                                value={field.label}
                                onChange={(e) =>
                                  handleUpdateCustomField(field.fieldId, { label: e.target.value })
                                }
                                className="w-full bg-transparent text-xs font-bold text-slate-100 focus:bg-slate-900 focus:px-1.5 focus:py-0.5 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                              />
                              <p className="text-[10px] font-mono text-slate-400 mt-0.5">
                                customFields.{field.fieldId}
                              </p>
                              <div className="flex items-center gap-2 mt-1.5">
                                <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 font-mono uppercase font-semibold">
                                  {field.type}
                                </span>
                                <label className="flex items-center gap-1 text-[10px] text-slate-300 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(field.isRequired)}
                                    onChange={(e) =>
                                      handleUpdateCustomField(field.fieldId, {
                                        isRequired: e.target.checked,
                                      })
                                    }
                                    className="rounded border-slate-700 bg-slate-900 text-rose-500 w-3 h-3"
                                  />
                                  <span className={field.isRequired ? 'text-rose-300 font-semibold' : 'text-slate-400'}>
                                    Required
                                  </span>
                                </label>
                              </div>
                            </div>

                            <button
                              onClick={() => handleRemoveField(field.fieldId)}
                              className="text-slate-400 hover:text-rose-400 p-1 opacity-60 group-hover/field:opacity-100 transition-opacity"
                              title="Delete Field"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {field.type === 'picklist' && (
                            <button
                              type="button"
                              onClick={() => openPicklistModalForCustomField(field)}
                              className="w-full py-1.5 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700/80 border border-slate-700 text-[11px] font-semibold text-indigo-300 hover:text-white flex items-center justify-between transition-colors"
                            >
                              <span className="flex items-center gap-1.5">
                                <ListFilter className="w-3 h-3 text-indigo-400" />
                                <span>Options ({field.picklistValues?.length || 0})</span>
                              </span>
                              <Edit3 className="w-3 h-3 text-slate-400" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {picklistModalOpen && (picklistModalMode === 'create' || activePicklistTarget) && (
        <PicklistEditorModal
          isOpen={picklistModalOpen}
          onClose={() => setPicklistModalOpen(false)}
          mode={picklistModalMode}
          fieldName={activePicklistTarget?.label || ''}
          initialValues={activePicklistTarget?.values || []}
          defaultValues={activePicklistTarget?.defaultValues}
          initialMetadata={
            picklistModalMode === 'create'
              ? { module: selectedModule, blockId: newFieldBlockId || blocks[0]?.blockId || '' }
              : activePicklistTarget?.metadata
          }
          availableBlocks={
            picklistModalMode === 'create' || activePicklistTarget?.kind === 'custom'
              ? blocks.map((b) => ({ blockId: b.blockId, label: b.label }))
              : []
          }
          allowMetadataEdit={true}
          allowModuleSelection={true}
          onSave={handleSavePicklistOptions}
          onCreatePicklist={handleCreateNewPicklist}
        />
      )}
    </div>
  );
};

export default LayoutEditor;
