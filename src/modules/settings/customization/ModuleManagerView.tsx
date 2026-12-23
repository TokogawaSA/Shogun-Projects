import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Layers,
  Save,
  CheckCircle2,
  ToggleLeft,
  ToggleRight,
  FolderKanban,
  Kanban,
  Building2,
  Users,
  DollarSign,
  Sparkles,
  Package,
  FileSpreadsheet,
  Receipt,
  Calendar,
  FileSignature,
  Share2,
  Landmark,
  ShoppingBag,
  Loader2,
  TableProperties,
  Workflow,
  Edit3,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  ActiveModules,
  ModuleCustomizationOverride,
  ModuleOverridesMap,
  SupportedModule,
} from '../../../types/settings';
import { MODULE_LIST, ModuleMetadata } from '../../../config/moduleRegistry';
import { useSettings } from '../../../context/SettingsContext';

const MODULE_ICONS: Record<SupportedModule, React.ComponentType<{ className?: string }>> = {
  leads: Sparkles,
  accounts: Building2,
  contacts: Users,
  deals: DollarSign,
  documentation: FileSignature,
  projects: FolderKanban,
  tasks: Kanban,
  catalog: Package,
  quotes: FileSpreadsheet,
  invoices: Receipt,
  bookings: Calendar,
  social: Share2,
  accounting: Landmark,
  ecommerce: ShoppingBag,
};

export const ModuleManagerView: React.FC = () => {
  const {
    systemConfig,
    loading,
    getModuleCustomFields,
    getStandardFields,
    saveSystemConfigPatch,
  } = useSettings();

  const [activeModules, setActiveModules] = useState<ActiveModules>(systemConfig.activeModules);
  const [moduleOverrides, setModuleOverrides] = useState<ModuleOverridesMap>(
    systemConfig.moduleOverrides || {}
  );
  const [editingModId, setEditingModId] = useState<SupportedModule | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    setActiveModules(systemConfig.activeModules);
  }, [systemConfig.activeModules]);

  useEffect(() => {
    setModuleOverrides(systemConfig.moduleOverrides || {});
  }, [systemConfig.moduleOverrides]);

  const toggleModule = (mod: SupportedModule) => {
    setActiveModules((prev) => ({
      ...prev,
      [mod]: !(prev[mod] ?? true),
    }));
  };

  const patchModuleOverride = (
    mod: SupportedModule,
    patch: Partial<ModuleCustomizationOverride>
  ) => {
    setModuleOverrides((prev) => ({
      ...prev,
      [mod]: {
        ...(prev[mod] || {}),
        ...patch,
      },
    }));
  };

  const resetModuleOverride = (mod: SupportedModule) => {
    setModuleOverrides((prev) => {
      const next = { ...prev };
      delete next[mod];
      return next;
    });
  };

  const handleSaveModules = async () => {
    setSaving(true);
    setSaveSuccess(false);
    try {
      await saveSystemConfigPatch({ activeModules, moduleOverrides });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to save module configurations:', err);
    } finally {
      setSaving(false);
    }
  };

  const categories: Array<{ id: ModuleMetadata['category']; label: string }> = [
    { id: 'crm', label: 'CRM' },
    { id: 'delivery', label: 'Project Delivery' },
    { id: 'commerce', label: 'Commerce & Billing' },
    { id: 'engagement', label: 'Engagement' },
    { id: 'integrations', label: 'Server Integrations (Accounting & E-Commerce)' },
  ];

  const activeCount = MODULE_LIST.filter((m) => activeModules[m.id] !== false).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-100 tracking-tight flex items-center gap-2">
            <Layers className="w-5 h-5 text-indigo-400" />
            Unified Module Registry ({activeCount}/{MODULE_LIST.length} Active)
          </h2>
          <p className="text-xs text-slate-400">
            Enable, disable, rename, and configure standard & custom fields across all {MODULE_LIST.length} frontend and server modules.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {saveSuccess && (
            <span className="text-xs text-emerald-400 flex items-center gap-1 font-semibold">
              <CheckCircle2 className="w-4 h-4" /> Live Navigation Updated!
            </span>
          )}
          <button
            onClick={handleSaveModules}
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-md shadow-indigo-600/20 flex items-center gap-2"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? 'Saving...' : 'Save Module Settings'}</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-400 mx-auto mb-2" />
          <p className="text-xs">Loading module registry...</p>
        </div>
      ) : (
        <div className="space-y-6">
          {categories.map((category) => {
            const items = MODULE_LIST.filter((m) => m.category === category.id);
            if (items.length === 0) return null;
            return (
              <div key={category.id} className="space-y-3">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider font-mono px-1">
                  {category.label} ({items.length})
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {items.map((mod) => {
                    const isActive = activeModules[mod.id] !== false;
                    const Icon = MODULE_ICONS[mod.id] || Layers;
                    const customFieldCount = getModuleCustomFields(mod.id).length;
                    const stdFields = getStandardFields(mod.id);
                    const customizedStdCount = stdFields.filter((f) => f.isCustomized).length;
                    const ov = moduleOverrides[mod.id];
                    const effectiveLabel = ov?.label?.trim() || mod.label;
                    const effectiveDesc = ov?.description?.trim() || mod.description;
                    const isEditing = editingModId === mod.id;
                    const hasModOverride = Boolean(
                      ov && (ov.label || ov.singularLabel || ov.description)
                    );

                    return (
                      <div
                        key={mod.id}
                        className={`p-5 rounded-2xl border flex flex-col justify-between gap-4 backdrop-blur-md transition-all ${isActive
                            ? 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                            : 'bg-slate-950/50 border-slate-800/50 opacity-75'
                          }`}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-start gap-3.5 min-w-0">
                            <div
                              className={`w-10 h-10 rounded-xl flex items-center justify-center border flex-shrink-0 ${mod.accentColor}`}
                            >
                              <Icon className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h4 className="text-sm font-bold text-slate-100 truncate">
                                  {effectiveLabel}
                                </h4>
                                <span
                                  className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-semibold ${isActive
                                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                                    }`}
                                >
                                  {isActive ? 'Active' : 'Disabled'}
                                </span>
                                {mod.sourceScope === 'server' && (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-fuchsia-500/15 text-fuchsia-300 border border-fuchsia-500/30 font-mono">
                                    Server Adapter
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                                {effectiveDesc}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 flex-shrink-0">
                            <button
                              type="button"
                              onClick={() => setEditingModId(isEditing ? null : mod.id)}
                              className={`p-1.5 rounded-lg transition-colors ${isEditing
                                  ? 'bg-indigo-500/20 text-indigo-300'
                                  : 'text-slate-400 hover:text-indigo-300 hover:bg-slate-800'
                                }`}
                              title="Customize Module Label & Description"
                            >
                              {isEditing ? (
                                <X className="w-4 h-4" />
                              ) : (
                                <Edit3 className="w-4 h-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleModule(mod.id)}
                              className="p-1 text-slate-400 hover:text-white transition-colors"
                              title={isActive ? 'Disable Module' : 'Enable Module'}
                            >
                              {isActive ? (
                                <ToggleRight className="w-8 h-8 text-indigo-400" />
                              ) : (
                                <ToggleLeft className="w-8 h-8 text-slate-600" />
                              )}
                            </button>
                          </div>
                        </div>

                        {isEditing && (
                          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2.5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div className="space-y-1">
                                <label className="text-[10px] font-mono uppercase text-slate-400">
                                  Display Label
                                </label>
                                <input
                                  type="text"
                                  value={ov?.label ?? mod.label}
                                  onChange={(e) =>
                                    patchModuleOverride(mod.id, { label: e.target.value })
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs bg-slate-900 border border-slate-700 rounded-lg text-slate-100 focus:outline-none focus:border-indigo-500"
                                />
                              </div>
                              <div className="space-y-1">
                                <label className="text-[10px] font-mono uppercase text-slate-400">
                                  Singular Label
                                </label>
                                <input
                                  type="text"
                                  value={ov?.singularLabel ?? mod.singularLabel}
                                  onChange={(e) =>
                                    patchModuleOverride(mod.id, {
                                      singularLabel: e.target.value,
                                    })
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs bg-slate-900 border border-slate-700 rounded-lg text-slate-100 focus:outline-none focus:border-indigo-500"
                                />
                              </div>
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] font-mono uppercase text-slate-400">
                                Module Description
                              </label>
                              <input
                                type="text"
                                value={ov?.description ?? mod.description}
                                onChange={(e) =>
                                  patchModuleOverride(mod.id, { description: e.target.value })
                                }
                                className="w-full px-2.5 py-1.5 text-xs bg-slate-900 border border-slate-700 rounded-lg text-slate-100 focus:outline-none focus:border-indigo-500"
                              />
                            </div>
                            {hasModOverride && (
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => resetModuleOverride(mod.id)}
                                  className="text-[11px] text-slate-400 hover:text-rose-300 flex items-center gap-1"
                                >
                                  <RotateCcw className="w-3 h-3" /> Reset Default Label
                                </button>
                              </div>
                            )}
                          </div>
                        )}

                        <div className="pt-3 border-t border-slate-800/70 flex items-center justify-between text-[11px]">
                          <span className="text-slate-400 font-mono">
                            {stdFields.length} std
                            {customizedStdCount > 0 && (
                              <span className="text-indigo-300"> ({customizedStdCount} edited)</span>
                            )}{' '}
                            • {customFieldCount} custom
                          </span>
                          <div className="flex items-center gap-3">
                            <Link
                              to={`/settings/customization/layouts?module=${mod.id}`}
                              className="text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1"
                            >
                              <TableProperties className="w-3 h-3" /> Fields
                            </Link>
                            <Link
                              to={`/settings/automation/workflows?module=${mod.id}`}
                              className="text-amber-400 hover:text-amber-300 font-semibold flex items-center gap-1"
                            >
                              <Workflow className="w-3 h-3" /> Workflows
                            </Link>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ModuleManagerView;
