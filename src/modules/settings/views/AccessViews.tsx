import React, { useState, useEffect } from 'react';
import { Share2, Save, CheckCircle2, Loader2 } from 'lucide-react';
import { SharingAccessLevel, SharingRulesConfig } from '../../../types/settings';
import { MODULE_LIST, buildDefaultSharingRules } from '../../../config/moduleRegistry';
import { useSettings } from '../../../context/SettingsContext';

export const DataSharingRulesView: React.FC = () => {
  const { systemConfig, saveSystemConfigPatch } = useSettings();
  const [rules, setRules] = useState<SharingRulesConfig>(
    systemConfig.sharingRules || buildDefaultSharingRules()
  );
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    if (systemConfig.sharingRules) {
      setRules(systemConfig.sharingRules);
    }
  }, [systemConfig.sharingRules]);

  const updateModuleAccess = (modId: string, access: SharingAccessLevel) => {
    setRules((prev) => ({
      ...prev,
      [modId]: {
        ...(prev[modId] || { module: modId as any, allowHierarchyOverride: true }),
        defaultAccess: access,
      },
    }));
  };

  const toggleHierarchyOverride = (modId: string) => {
    setRules((prev) => ({
      ...prev,
      [modId]: {
        ...(prev[modId] || { module: modId as any, defaultAccess: 'public_read_write' }),
        allowHierarchyOverride: !(prev[modId]?.allowHierarchyOverride ?? true),
      },
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveSuccess(false);
    try {
      await saveSystemConfigPatch({ sharingRules: rules });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to save sharing rules:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-100 tracking-tight flex items-center gap-2">
            <Share2 className="w-5 h-5 text-sky-400" />
            Data Sharing Rules & Organization Defaults
          </h2>
          <p className="text-xs text-slate-400">
            Configure organization-wide baseline visibility and role-hierarchy overrides across all 11 modules.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {saveSuccess && (
            <span className="text-xs text-emerald-400 flex items-center gap-1 font-semibold">
              <CheckCircle2 className="w-4 h-4" /> Sharing Rules Saved!
            </span>
          )}
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-all shadow-md shadow-sky-600/20 flex items-center gap-2"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? 'Saving...' : 'Save Sharing Policy'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {MODULE_LIST.map((mod) => {
          const current = rules[mod.id] || {
            module: mod.id,
            defaultAccess: 'public_read_write',
            allowHierarchyOverride: true,
          };
          return (
            <div
              key={mod.id}
              className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-3 hover:border-slate-700 transition-colors"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-100">{mod.label}</h3>
                  <span className="text-[10px] text-slate-400 font-mono uppercase">{mod.category}</span>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30 font-mono font-semibold">
                  Org Default
                </span>
              </div>

              <select
                value={current.defaultAccess}
                onChange={(e) => updateModuleAccess(mod.id, e.target.value as SharingAccessLevel)}
                className="w-full px-3 py-2 text-xs bg-slate-800 border border-slate-700 rounded-xl text-slate-100 focus:outline-none focus:border-sky-500"
              >
                <option value="private">Private (Record Owner & Role Ancestors Only)</option>
                <option value="public_read_only">Public Read-Only (All Tenant Members View)</option>
                <option value="public_read_write">Public Read/Write (Full Team Collaboration)</option>
              </select>

              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={current.allowHierarchyOverride}
                  onChange={() => toggleHierarchyOverride(mod.id)}
                  className="rounded bg-slate-800 border-slate-700 text-sky-500"
                />
                <span>Grant automatic visibility to parent roles in Role Hierarchy</span>
              </label>
            </div>
          );
        })}
      </div>
    </div>
  );
};
