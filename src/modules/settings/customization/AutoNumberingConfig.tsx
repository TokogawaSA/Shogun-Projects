import React, { useState, useEffect } from 'react';
import { Hash, Save, CheckCircle2, Loader2 } from 'lucide-react';
import { AutoNumberingConfig, AutoNumberingRule } from '../../../types/settings';
import { MODULE_LIST } from '../../../config/moduleRegistry';
import { useSettings } from '../../../context/SettingsContext';

export const AutoNumberingConfigView: React.FC = () => {
  const { systemConfig, loading, getModuleMeta, saveSystemConfigPatch } = useSettings();

  const [sequences, setSequences] = useState<AutoNumberingConfig>(systemConfig.autoNumbering);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    setSequences(systemConfig.autoNumbering);
  }, [systemConfig.autoNumbering]);

  const updateSequence = (moduleKey: string, field: keyof AutoNumberingRule, value: any) => {
    setSequences((prev) => ({
      ...prev,
      [moduleKey]: {
        ...(prev[moduleKey] || { prefix: 'REC-', nextNumber: 1001, padZeroes: 4 }),
        [field]: value,
      },
    }));
  };

  const handleSaveSequences = async () => {
    setSaving(true);
    setSaveSuccess(false);
    try {
      await saveSystemConfigPatch({ autoNumbering: sequences });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to save auto-numbering sequences:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-100 tracking-tight flex items-center gap-2">
            <Hash className="w-5 h-5 text-indigo-400" />
            Auto-Numbering Sequences & Serial IDs
          </h2>
          <p className="text-xs text-slate-400">
            Configure atomic prefixes, padding lengths, and sequence counters enforced on record creation across all {MODULE_LIST.length} modules.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {saveSuccess && (
            <span className="text-xs text-emerald-400 flex items-center gap-1 font-semibold">
              <CheckCircle2 className="w-4 h-4" /> Sequences Saved!
            </span>
          )}
          <button
            onClick={handleSaveSequences}
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-md shadow-indigo-600/20 flex items-center gap-2"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? 'Saving...' : 'Save Sequences'}</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-400 mx-auto mb-2" />
          <p className="text-xs">Loading numbering configuration...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {MODULE_LIST.map((mod) => {
            const seq = sequences[mod.id] || mod.defaultAutoNumbering;
            const sampleId = `${seq.prefix || ''}${String(seq.nextNumber || 1).padStart(
              seq.padZeroes || 4,
              '0'
            )}`;

            return (
              <div
                key={mod.id}
                className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-4 backdrop-blur-md hover:border-slate-700 transition-all shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-100 tracking-wide">
                      {getModuleMeta(mod.id).label}
                    </h3>
                    <span className="text-[10px] text-slate-400 font-mono uppercase">
                      {mod.category}
                    </span>
                  </div>
                  <div className="px-2.5 py-1 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 font-mono text-[11px] font-bold">
                    Next: <span className="text-white">{sampleId}</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[10px] text-slate-400 font-mono uppercase font-semibold">
                      Prefix
                    </label>
                    <input
                      type="text"
                      value={seq.prefix}
                      onChange={(e) => updateSequence(mod.id, 'prefix', e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-slate-800 border border-slate-700 rounded-xl text-slate-100 font-mono focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] text-slate-400 font-mono uppercase font-semibold">
                      Next Number
                    </label>
                    <input
                      type="number"
                      value={seq.nextNumber}
                      onChange={(e) => updateSequence(mod.id, 'nextNumber', Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs bg-slate-800 border border-slate-700 rounded-xl text-slate-100 font-mono focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] text-slate-400 font-mono uppercase font-semibold">
                      Zero Padding
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={seq.padZeroes}
                      onChange={(e) => updateSequence(mod.id, 'padZeroes', Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs bg-slate-800 border border-slate-700 rounded-xl text-slate-100 font-mono focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AutoNumberingConfigView;
