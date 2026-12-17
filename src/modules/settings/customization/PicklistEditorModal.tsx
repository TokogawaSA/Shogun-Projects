import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ListFilter,
  Plus,
  Trash2,
  X,
  Save,
  Edit3,
  Check,
  Star,
  ArrowUp,
  ArrowDown,
  ArrowDownAZ,
  ArrowUpZA,
  RotateCcw,
  GripVertical,
  Search,
  Copy,
  FileText,
  Sparkles,
  SlidersHorizontal,
  Eye,
  AlertCircle,
  Layers,
  Loader2,
} from 'lucide-react';
import { SupportedModule } from '../../../types/settings';
import { MODULE_LIST } from '../../../config/moduleRegistry';

export interface PicklistMetadata {
  label: string;
  fieldKey: string;
  module?: SupportedModule;
  blockId?: string;
  defaultValue?: string;
  placeholder?: string;
  isRequired?: boolean;
  isUnique?: boolean;
}

export interface PicklistEditorResult {
  values: string[];
  metadata: PicklistMetadata;
}

export interface PicklistEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** 'edit' edits an existing picklist; 'create' creates a brand-new picklist */
  mode?: 'edit' | 'create';
  /** Display name of the picklist field (used when initialMetadata.label is omitted) */
  fieldName?: string;
  /** Initial option values */
  initialValues?: string[];
  /** Optional factory default values to enable "Reset to Defaults" */
  defaultValues?: string[];
  /** Optional initial metadata for full field customization */
  initialMetadata?: Partial<PicklistMetadata>;
  /** Optional module list override (defaults to MODULE_LIST) */
  availableModules?: Array<{ id: SupportedModule; label: string }>;
  /** Optional layout blocks for the target module */
  availableBlocks?: Array<{ blockId: string; label: string }>;
  /** Allow editing field metadata (label, default value, placeholder, required) */
  allowMetadataEdit?: boolean;
  /** Allow selecting/changing the target module when creating */
  allowModuleSelection?: boolean;
  /** Save handler — receives values and optional updated metadata */
  onSave: (values: string[], metadata?: PicklistMetadata) => void | Promise<void>;
  /** Optional handler invoked when creating a new picklist (enables "+ New Picklist" switcher) */
  onCreatePicklist?: (result: PicklistEditorResult) => void | Promise<void>;
}

const OPTION_PRESETS: Array<{ name: string; values: string[] }> = [
  { name: 'Priority', values: ['Low', 'Medium', 'High', 'Urgent'] },
  { name: 'Approval', values: ['Draft', 'Pending Review', 'Approved', 'Rejected'] },
  { name: 'RAG Status', values: ['Green', 'Amber', 'Red'] },
  { name: 'Yes / No', values: ['Yes', 'No', 'N/A'] },
  { name: 'T-Shirt Size', values: ['XS', 'S', 'M', 'L', 'XL'] },
  {
    name: 'Template Categories',
    values: ['Delivery', 'Software', 'Onboarding', 'Marketing', 'AEC / Construction', 'Consulting', 'General'],
  },
];

function slugifyFieldKey(label: string): string {
  return label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export const PicklistEditorModal: React.FC<PicklistEditorModalProps> = ({
  isOpen,
  onClose,
  mode = 'edit',
  fieldName = '',
  initialValues = [],
  defaultValues,
  initialMetadata,
  availableModules,
  availableBlocks = [],
  allowMetadataEdit = true,
  allowModuleSelection = true,
  onSave,
  onCreatePicklist,
}) => {
  const [activeMode, setActiveMode] = useState<'edit' | 'create'>(mode);

  // Picklist Options State
  const [options, setOptions] = useState<string[]>(initialValues || []);
  const [newOption, setNewOption] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  // Bulk Import / Export State
  const [showBulkPanel, setShowBulkPanel] = useState(false);
  const [bulkInput, setBulkInput] = useState('');
  const [bulkReplace, setBulkReplace] = useState(false);
  const [copiedFeedback, setCopiedFeedback] = useState(false);

  // Metadata / Settings State
  const [showSettings, setShowSettings] = useState(mode === 'create');
  const [label, setLabel] = useState(initialMetadata?.label || fieldName || '');
  const [fieldKey, setFieldKey] = useState(initialMetadata?.fieldKey || '');
  const [keyManuallyEdited, setKeyManuallyEdited] = useState(false);
  const [targetModule, setTargetModule] = useState<SupportedModule>(
    initialMetadata?.module || 'deals'
  );
  const [blockId, setBlockId] = useState(
    initialMetadata?.blockId || availableBlocks[0]?.blockId || ''
  );
  const [defaultValue, setDefaultValue] = useState(initialMetadata?.defaultValue || '');
  const [placeholder, setPlaceholder] = useState(initialMetadata?.placeholder || '');
  const [isRequired, setIsRequired] = useState(Boolean(initialMetadata?.isRequired));
  const [isUnique, setIsUnique] = useState(Boolean(initialMetadata?.isUnique));

  // UI Feedback
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [previewValue, setPreviewValue] = useState('');

  const addInputRef = useRef<HTMLInputElement>(null);

  const moduleOptions = useMemo(
    () =>
      availableModules ||
      MODULE_LIST.map((m) => ({
        id: m.id,
        label: m.label,
      })),
    [availableModules]
  );

  // Sync modal state whenever opened or target props change
  useEffect(() => {
    if (!isOpen) return;
    setActiveMode(mode);
    setErrorMsg(null);
    setSearchQuery('');
    setEditingIdx(null);
    setEditingValue('');
    setShowBulkPanel(false);
    setBulkInput('');
    setBulkReplace(false);
    setNewOption('');

    if (mode === 'create') {
      setOptions(initialValues && initialValues.length > 0 ? [...initialValues] : []);
      setLabel(initialMetadata?.label || '');
      setFieldKey(initialMetadata?.fieldKey || '');
      setKeyManuallyEdited(Boolean(initialMetadata?.fieldKey));
      setTargetModule(initialMetadata?.module || 'deals');
      setBlockId(initialMetadata?.blockId || availableBlocks[0]?.blockId || '');
      setDefaultValue(initialMetadata?.defaultValue || '');
      setPlaceholder(initialMetadata?.placeholder || '');
      setIsRequired(Boolean(initialMetadata?.isRequired));
      setIsUnique(Boolean(initialMetadata?.isUnique));
      setShowSettings(true);
      setPreviewValue(initialMetadata?.defaultValue || '');
    } else {
      const vals = Array.isArray(initialValues) ? [...initialValues] : [];
      setOptions(vals);
      setLabel(initialMetadata?.label || fieldName || '');
      setFieldKey(initialMetadata?.fieldKey || '');
      setKeyManuallyEdited(true);
      setTargetModule(initialMetadata?.module || 'deals');
      setBlockId(initialMetadata?.blockId || availableBlocks[0]?.blockId || '');
      const initDef = initialMetadata?.defaultValue || '';
      setDefaultValue(initDef);
      setPlaceholder(initialMetadata?.placeholder || '');
      setIsRequired(Boolean(initialMetadata?.isRequired));
      setIsUnique(Boolean(initialMetadata?.isUnique));
      setShowSettings(false);
      setPreviewValue(initDef);
    }
  }, [isOpen, mode, fieldName, initialValues, initialMetadata, availableBlocks]);

  // Close on Escape (unless inline-editing an option)
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingIdx !== null) {
          setEditingIdx(null);
          setEditingValue('');
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, editingIdx, onClose]);

  const switchToCreateMode = () => {
    setActiveMode('create');
    setOptions([]);
    setLabel('');
    setFieldKey('');
    setKeyManuallyEdited(false);
    setDefaultValue('');
    setPlaceholder('');
    setIsRequired(false);
    setIsUnique(false);
    setShowSettings(true);
    setErrorMsg(null);
    setSearchQuery('');
    setEditingIdx(null);
  };

  const switchToEditMode = () => {
    setActiveMode('edit');
    setOptions(Array.isArray(initialValues) ? [...initialValues] : []);
    setLabel(initialMetadata?.label || fieldName || '');
    setFieldKey(initialMetadata?.fieldKey || '');
    setKeyManuallyEdited(true);
    setDefaultValue(initialMetadata?.defaultValue || '');
    setPlaceholder(initialMetadata?.placeholder || '');
    setIsRequired(Boolean(initialMetadata?.isRequired));
    setIsUnique(Boolean(initialMetadata?.isUnique));
    setShowSettings(false);
    setErrorMsg(null);
    setSearchQuery('');
    setEditingIdx(null);
  };

  const handleLabelChange = (nextLabel: string) => {
    setLabel(nextLabel);
    if (activeMode === 'create' && !keyManuallyEdited) {
      setFieldKey(slugifyFieldKey(nextLabel));
    }
    if (errorMsg) setErrorMsg(null);
  };

  const filteredIndexedOptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return options
      .map((value, index) => ({ value, index }))
      .filter((item) => (!q ? true : item.value.toLowerCase().includes(q)));
  }, [options, searchQuery]);

  if (!isOpen) return null;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newOption.trim();
    if (!trimmed) return;
    if (options.some((opt) => opt.toLowerCase() === trimmed.toLowerCase())) {
      setErrorMsg(`"${trimmed}" already exists in this picklist.`);
      return;
    }
    setOptions([...options, trimmed]);
    setNewOption('');
    setErrorMsg(null);
    addInputRef.current?.focus();
  };

  const handleBulkApply = () => {
    const parsed = bulkInput
      .split(/[\r\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (parsed.length === 0) {
      setErrorMsg('Enter at least one option (separated by commas or new lines).');
      return;
    }

    const base = bulkReplace ? [] : [...options];
    const seen = new Set(base.map((v) => v.toLowerCase()));
    const merged = [...base];
    for (const item of parsed) {
      if (!seen.has(item.toLowerCase())) {
        seen.add(item.toLowerCase());
        merged.push(item);
      }
    }

    setOptions(merged);
    if (defaultValue && !merged.includes(defaultValue)) {
      setDefaultValue('');
    }
    setBulkInput('');
    setShowBulkPanel(false);
    setErrorMsg(null);
  };

  const handleApplyPreset = (presetValues: string[]) => {
    setOptions([...presetValues]);
    if (defaultValue && !presetValues.includes(defaultValue)) {
      setDefaultValue('');
    }
    setErrorMsg(null);
  };

  const handleStartEdit = (index: number) => {
    setEditingIdx(index);
    setEditingValue(options[index]);
    setErrorMsg(null);
  };

  const handleCommitEdit = (index: number) => {
    const trimmed = editingValue.trim();
    if (!trimmed) {
      setErrorMsg('Option label cannot be empty.');
      return;
    }
    const isDuplicate = options.some(
      (opt, i) => i !== index && opt.toLowerCase() === trimmed.toLowerCase()
    );
    if (isDuplicate) {
      setErrorMsg(`"${trimmed}" already exists in this picklist.`);
      return;
    }
    const previous = options[index];
    const updated = [...options];
    updated[index] = trimmed;
    setOptions(updated);
    if (defaultValue === previous) {
      setDefaultValue(trimmed);
    }
    setEditingIdx(null);
    setEditingValue('');
    setErrorMsg(null);
  };

  const handleRemove = (index: number) => {
    const removed = options[index];
    setOptions(options.filter((_, i) => i !== index));
    if (defaultValue === removed) {
      setDefaultValue('');
    }
    if (editingIdx === index) {
      setEditingIdx(null);
      setEditingValue('');
    }
  };

  const handleMove = (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= options.length) return;
    const updated = [...options];
    const [moved] = updated.splice(index, 1);
    updated.splice(targetIdx, 0, moved);
    setOptions(updated);
  };

  const handleDragStart = (index: number) => {
    setDragIdx(index);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (dragOverIdx !== index) {
      setDragOverIdx(index);
    }
  };

  const handleDrop = (targetIndex: number) => {
    if (dragIdx === null || dragIdx === targetIndex) {
      setDragIdx(null);
      setDragOverIdx(null);
      return;
    }
    const updated = [...options];
    const [moved] = updated.splice(dragIdx, 1);
    updated.splice(targetIndex, 0, moved);
    setOptions(updated);
    setDragIdx(null);
    setDragOverIdx(null);
  };

  const handleSort = (direction: 'asc' | 'desc') => {
    const sorted = [...options].sort((a, b) =>
      direction === 'asc' ? a.localeCompare(b) : b.localeCompare(a)
    );
    setOptions(sorted);
  };

  const handleResetDefaults = () => {
    if (!defaultValues) return;
    setOptions([...defaultValues]);
    if (defaultValue && !defaultValues.includes(defaultValue)) {
      setDefaultValue('');
    }
    setErrorMsg(null);
  };

  const handleCopyOptions = async () => {
    try {
      await navigator.clipboard.writeText(options.join('\n'));
      setCopiedFeedback(true);
      setTimeout(() => setCopiedFeedback(false), 2000);
    } catch {
      // Fallback ignored if clipboard unavailable
    }
  };

  const handleToggleDefault = (opt: string) => {
    const next = defaultValue === opt ? '' : opt;
    setDefaultValue(next);
    setPreviewValue(next);
  };

  const handleSave = async () => {
    setErrorMsg(null);

    if (activeMode === 'create') {
      if (!label.trim()) {
        setErrorMsg('Please enter a display label for the new picklist.');
        setShowSettings(true);
        return;
      }
      if (options.length === 0) {
        setErrorMsg('Add at least one option value before creating the picklist.');
        return;
      }
    }

    const resolvedKey =
      fieldKey.trim() || slugifyFieldKey(label) || `picklist_${Date.now()}`;

    const metadata: PicklistMetadata = {
      label: label.trim() || fieldName || resolvedKey,
      fieldKey: resolvedKey,
      module: targetModule,
      blockId: blockId || undefined,
      defaultValue: defaultValue || undefined,
      placeholder: placeholder.trim() || undefined,
      isRequired,
      isUnique,
    };

    setSaving(true);
    try {
      if (activeMode === 'create' && onCreatePicklist) {
        await onCreatePicklist({ values: options, metadata });
      } else {
        await onSave(options, metadata);
      }
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save picklist changes.');
    } finally {
      setSaving(false);
    }
  };

  const canSwitchToCreate = Boolean(onCreatePicklist) && mode === 'edit';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 flex items-center justify-between border-b border-slate-800 bg-slate-900/95 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center shrink-0">
              <ListFilter className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-100 truncate">
                {activeMode === 'create' ? (
                  'Create New Picklist'
                ) : (
                  <>
                    Picklist Designer:{' '}
                    <span className="text-indigo-400 font-mono font-semibold">
                      {label || fieldName || 'Custom Picklist'}
                    </span>
                  </>
                )}
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                {activeMode === 'create'
                  ? 'Define a new dropdown field, configure its metadata, and populate selectable values.'
                  : 'Add, rename, reorder, bulk-import, or set a default value for this picklist.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canSwitchToCreate && (
              <div className="flex items-center rounded-lg bg-slate-800 p-0.5 border border-slate-700">
                <button
                  type="button"
                  onClick={switchToEditMode}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                    activeMode === 'edit'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Edit Current
                </button>
                <button
                  type="button"
                  onClick={switchToCreateMode}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors flex items-center gap-1 ${
                    activeMode === 'create'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Plus className="w-3 h-3" />
                  New Picklist
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-800 transition-colors"
              aria-label="Close picklist modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Error Banner */}
          {errorMsg && (
            <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span className="flex-1">{errorMsg}</span>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="text-rose-400 hover:text-rose-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Picklist Field Configuration / Metadata Panel */}
          {(activeMode === 'create' || allowMetadataEdit) && (
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowSettings((prev) => !prev)}
                className="w-full px-4 py-2.5 flex items-center justify-between text-left bg-slate-900/70 hover:bg-slate-800/60 transition-colors"
              >
                <span className="text-[11px] font-bold uppercase tracking-wider font-mono text-slate-300 flex items-center gap-2">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-400" />
                  {activeMode === 'create'
                    ? 'New Picklist Definition'
                    : 'Field Settings & Metadata'}
                </span>
                <span className="text-[11px] text-slate-400">
                  {showSettings ? 'Hide' : 'Customize'}
                </span>
              </button>

              {showSettings && (
                <div className="p-4 space-y-3 border-t border-slate-800/80">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono uppercase text-slate-400">
                        Picklist Label {activeMode === 'create' && <span className="text-rose-400">*</span>}
                      </label>
                      <input
                        type="text"
                        value={label}
                        onChange={(e) => handleLabelChange(e.target.value)}
                        placeholder="e.g. Project Tier, SLA Priority"
                        className="w-full px-3 py-1.5 text-xs bg-slate-900 border border-slate-700 rounded-lg text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-mono uppercase text-slate-400">
                        Field Key (API Slug)
                      </label>
                      <input
                        type="text"
                        value={fieldKey}
                        disabled={activeMode === 'edit'}
                        onChange={(e) => {
                          setKeyManuallyEdited(true);
                          setFieldKey(e.target.value.replace(/[^a-zA-Z0-9_]/g, '_'));
                        }}
                        placeholder="e.g. project_tier"
                        className="w-full px-3 py-1.5 text-xs font-mono bg-slate-900 border border-slate-700 rounded-lg text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500 disabled:opacity-50"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activeMode === 'create' && allowModuleSelection && (
                      <div className="space-y-1">
                        <label className="text-[10px] font-mono uppercase text-slate-400 flex items-center gap-1">
                          <Layers className="w-3 h-3 text-indigo-400" /> Target Module
                        </label>
                        <select
                          value={targetModule}
                          onChange={(e) => {
                            const nextMod = e.target.value as SupportedModule;
                            setTargetModule(nextMod);
                            if (nextMod !== (initialMetadata?.module || 'deals')) {
                              setBlockId('');
                            } else {
                              setBlockId(initialMetadata?.blockId || availableBlocks[0]?.blockId || '');
                            }
                          }}
                          className="w-full px-3 py-1.5 text-xs bg-slate-900 border border-slate-700 rounded-lg text-slate-100 focus:outline-none focus:border-indigo-500"
                        >
                          {moduleOptions.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {availableBlocks.length > 0 &&
                      (activeMode === 'edit' || targetModule === (initialMetadata?.module || 'deals')) && (
                      <div className="space-y-1">
                        <label className="text-[10px] font-mono uppercase text-slate-400">
                          Layout Block
                        </label>
                        <select
                          value={blockId}
                          onChange={(e) => setBlockId(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs bg-slate-900 border border-slate-700 rounded-lg text-slate-100 focus:outline-none focus:border-indigo-500"
                        >
                          {availableBlocks.map((b) => (
                            <option key={b.blockId} value={b.blockId}>
                              {b.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="space-y-1">
                      <label className="text-[10px] font-mono uppercase text-slate-400">
                        Placeholder Text
                      </label>
                      <input
                        type="text"
                        value={placeholder}
                        onChange={(e) => setPlaceholder(e.target.value)}
                        placeholder="e.g. Select an option..."
                        className="w-full px-3 py-1.5 text-xs bg-slate-900 border border-slate-700 rounded-lg text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-mono uppercase text-slate-400">
                        Default Selected Value
                      </label>
                      <select
                        value={defaultValue}
                        onChange={(e) => {
                          setDefaultValue(e.target.value);
                          setPreviewValue(e.target.value);
                        }}
                        className="w-full px-3 py-1.5 text-xs bg-slate-900 border border-slate-700 rounded-lg text-slate-100 focus:outline-none focus:border-indigo-500"
                      >
                        <option value="">None (empty by default)</option>
                        {options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isRequired}
                        onChange={(e) => setIsRequired(e.target.checked)}
                        className="rounded border-slate-700 bg-slate-900 text-indigo-500"
                      />
                      <span>Required Field</span>
                    </label>

                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isUnique}
                        onChange={(e) => setIsUnique(e.target.checked)}
                        className="rounded border-slate-700 bg-slate-900 text-indigo-500"
                      />
                      <span>Unique Value Constraint</span>
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Quick Add & Toolbar */}
          <div className="space-y-2.5">
            <form onSubmit={handleAdd} className="flex gap-2">
              <input
                ref={addInputRef}
                type="text"
                placeholder="Type new option label and press Enter..."
                value={newOption}
                onChange={(e) => {
                  setNewOption(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                className="flex-1 px-3.5 py-2 text-xs bg-slate-800 border border-slate-700 rounded-xl text-slate-100 placeholder-slate-400 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Option</span>
              </button>
            </form>

            {/* Utility Controls Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowBulkPanel((prev) => !prev)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                    showBulkPanel
                      ? 'bg-indigo-500/20 border-indigo-500/40 text-indigo-300'
                      : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <FileText className="w-3 h-3" />
                  <span>Bulk Paste</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSort('asc')}
                  disabled={options.length < 2}
                  className="px-2 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-300 disabled:opacity-40 flex items-center gap-1"
                  title="Sort A to Z"
                >
                  <ArrowDownAZ className="w-3.5 h-3.5" />
                  <span>A-Z</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSort('desc')}
                  disabled={options.length < 2}
                  className="px-2 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-300 disabled:opacity-40 flex items-center gap-1"
                  title="Sort Z to A"
                >
                  <ArrowUpZA className="w-3.5 h-3.5" />
                  <span>Z-A</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyOptions}
                  disabled={options.length === 0}
                  className="px-2 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-300 disabled:opacity-40 flex items-center gap-1"
                  title="Copy options to clipboard"
                >
                  {copiedFeedback ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span className="text-emerald-400">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>

                {defaultValues && defaultValues.length > 0 && activeMode === 'edit' && (
                  <button
                    type="button"
                    onClick={handleResetDefaults}
                    className="px-2 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-[11px] text-amber-300 flex items-center gap-1"
                    title="Reset to system defaults"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                )}

                {options.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setOptions([]);
                      setDefaultValue('');
                      setEditingIdx(null);
                    }}
                    className="px-2 py-1 rounded-lg bg-slate-800/80 hover:bg-rose-950/60 border border-slate-700 hover:border-rose-500/40 text-[11px] text-slate-400 hover:text-rose-300 transition-colors"
                  >
                    Clear All
                  </button>
                )}
              </div>

              {options.length > 3 && (
                <div className="relative">
                  <Search className="w-3 h-3 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter options..."
                    className="pl-7 pr-2.5 py-1 text-[11px] bg-slate-800 border border-slate-700 rounded-lg text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500 w-36"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Bulk Paste Drawer */}
          {showBulkPanel && (
            <div className="p-3.5 rounded-xl bg-slate-950/80 border border-indigo-500/30 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-indigo-300">
                  Bulk Add Options (comma or line-separated)
                </span>
                <label className="flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bulkReplace}
                    onChange={(e) => setBulkReplace(e.target.checked)}
                    className="rounded border-slate-700 bg-slate-900 text-indigo-500"
                  />
                  <span>Replace existing options</span>
                </label>
              </div>
              <textarea
                rows={3}
                value={bulkInput}
                onChange={(e) => setBulkInput(e.target.value)}
                placeholder={'Option A\nOption B\nOption C'}
                className="w-full px-3 py-2 text-xs font-mono bg-slate-900 border border-slate-700 rounded-lg text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowBulkPanel(false)}
                  className="px-3 py-1 text-[11px] text-slate-400 hover:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleBulkApply}
                  className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-[11px] font-bold text-white"
                >
                  {bulkReplace ? 'Replace Options' : 'Append Options'}
                </button>
              </div>
            </div>
          )}

          {/* Quick Presets (shown when creating or list is empty) */}
          {(activeMode === 'create' || options.length === 0) && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-mono uppercase text-slate-500 flex items-center gap-1 mr-1">
                <Sparkles className="w-3 h-3 text-indigo-400" /> Presets:
              </span>
              {OPTION_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => handleApplyPreset(preset.values)}
                  className="px-2 py-0.5 rounded-full bg-slate-800 hover:bg-indigo-500/20 border border-slate-700 hover:border-indigo-500/40 text-[10px] font-medium text-slate-300 hover:text-indigo-200 transition-colors"
                >
                  {preset.name}
                </button>
              ))}
            </div>
          )}

          {/* Option List */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
              <span>
                Options ({options.length})
                {searchQuery && ` · Showing ${filteredIndexedOptions.length}`}
              </span>
              <span className="text-[10px] text-slate-500">
                Drag to reorder · Double-click to rename · Star to set default
              </span>
            </div>

            <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
              {filteredIndexedOptions.length === 0 ? (
                <div className="text-xs text-slate-400 text-center py-6 rounded-xl border border-dashed border-slate-800 bg-slate-950/40">
                  {options.length === 0
                    ? 'No picklist options configured yet. Add an option above or pick a preset.'
                    : `No options match "${searchQuery}".`}
                </div>
              ) : (
                filteredIndexedOptions.map(({ value: opt, index: idx }) => {
                  const isEditing = editingIdx === idx;
                  const isDefault = defaultValue === opt;
                  const isDragTarget = dragOverIdx === idx && dragIdx !== idx;

                  return (
                    <div
                      key={`${opt}-${idx}`}
                      draggable={!isEditing && !searchQuery}
                      onDragStart={() => handleDragStart(idx)}
                      onDragOver={(e) => handleDragOver(e, idx)}
                      onDrop={() => handleDrop(idx)}
                      onDragEnd={() => {
                        setDragIdx(null);
                        setDragOverIdx(null);
                      }}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs transition-all ${
                        isDragTarget
                          ? 'bg-indigo-500/15 border-indigo-400'
                          : isDefault
                            ? 'bg-indigo-950/30 border-indigo-500/40 text-slate-100'
                            : 'bg-slate-800/50 border-slate-700/60 text-slate-200 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        {!searchQuery && (
                          <GripVertical className="w-3.5 h-3.5 text-slate-500 cursor-grab shrink-0" />
                        )}
                        <span className="text-[10px] font-mono text-slate-500 w-5 shrink-0">
                          {idx + 1}.
                        </span>

                        {isEditing ? (
                          <div className="flex items-center gap-1.5 flex-1">
                            <input
                              type="text"
                              autoFocus
                              value={editingValue}
                              onChange={(e) => setEditingValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleCommitEdit(idx);
                                } else if (e.key === 'Escape') {
                                  e.stopPropagation();
                                  setEditingIdx(null);
                                  setEditingValue('');
                                }
                              }}
                              className="flex-1 px-2 py-1 text-xs bg-slate-950 border border-indigo-500 rounded-lg text-slate-100 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleCommitEdit(idx)}
                              className="p-1 text-emerald-400 hover:text-emerald-300"
                              title="Save rename"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingIdx(null);
                                setEditingValue('');
                              }}
                              className="p-1 text-slate-400 hover:text-slate-200"
                              title="Cancel rename"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div
                            className="flex items-center gap-2 flex-1 min-w-0 cursor-text"
                            onDoubleClick={() => handleStartEdit(idx)}
                          >
                            <span className="font-medium text-slate-100 truncate">{opt}</span>
                            {isDefault && (
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-mono uppercase shrink-0">
                                Default
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {!isEditing && (
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleDefault(opt)}
                            className={`p-1 rounded transition-colors ${
                              isDefault
                                ? 'text-amber-400 hover:text-amber-300'
                                : 'text-slate-500 hover:text-amber-300'
                            }`}
                            title={isDefault ? 'Clear default value' : 'Set as default value'}
                          >
                            <Star
                              className="w-3.5 h-3.5"
                              fill={isDefault ? 'currentColor' : 'none'}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartEdit(idx)}
                            className="p-1 text-slate-400 hover:text-indigo-300 transition-colors"
                            title="Rename option"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMove(idx, 'up')}
                            className="p-1 text-slate-400 hover:text-slate-200 disabled:opacity-25"
                            title="Move up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === options.length - 1}
                            onClick={() => handleMove(idx, 'down')}
                            className="p-1 text-slate-400 hover:text-slate-200 disabled:opacity-25"
                            title="Move down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemove(idx)}
                            className="p-1 text-slate-400 hover:text-rose-400 transition-colors ml-0.5"
                            title="Remove option"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Live Dropdown Preview */}
          <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase text-slate-400 flex items-center gap-1.5">
                <Eye className="w-3 h-3 text-indigo-400" /> Live Dropdown Preview
              </span>
              {isRequired && (
                <span className="text-[9px] font-mono uppercase text-rose-400">Required</span>
              )}
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-200 block">
                {label || fieldName || 'Untitled Picklist'}
                {isRequired && <span className="text-rose-400 ml-0.5">*</span>}
              </label>
              <select
                value={previewValue}
                onChange={(e) => setPreviewValue(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-900 border border-slate-700 rounded-xl text-slate-100 focus:outline-none focus:border-indigo-500"
              >
                <option value="">{placeholder || `-- Select ${label || fieldName || 'Option'} --`}</option>
                {options.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 flex items-center justify-between gap-3 border-t border-slate-800 bg-slate-900/95 shrink-0">
          <div className="text-[11px] text-slate-500 font-mono">
            {options.length} option{options.length !== 1 ? 's' : ''}
            {defaultValue ? ` · Default: "${defaultValue}"` : ''}
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-slate-200 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-md shadow-indigo-600/20"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : activeMode === 'create' ? (
                <Plus className="w-3.5 h-3.5" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>
                {saving
                  ? 'Saving...'
                  : activeMode === 'create'
                    ? 'Create Picklist'
                    : 'Apply Options'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PicklistEditorModal;
