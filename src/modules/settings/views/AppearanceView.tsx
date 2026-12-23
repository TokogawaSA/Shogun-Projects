import React, { useEffect, useState } from 'react';
import { Palette, Moon, Sun, Monitor, Save, CheckCircle2, Loader2 } from 'lucide-react';
import clsx from 'clsx';
import { ThemeMode, useTheme } from '../../../context/ThemeContext';
import { useSettings } from '../../../context/SettingsContext';
import { NuSuiteLogo } from '../../../components/NuSuiteLogo';

interface ThemeOptionCard {
  id: ThemeMode;
  title: string;
  subtitle: string;
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
}

const THEME_OPTIONS: ThemeOptionCard[] = [
  {
    id: 'dark',
    title: 'Dark Mode',
    subtitle: 'Neutral charcoal & graphite surfaces with subtle electric lime accents.',
    badge: 'Default',
    icon: Moon,
  },
  {
    id: 'light',
    title: 'Light Mode',
    subtitle: 'Clean daylight workspace with crisp graphite chrome and subtle lime highlights.',
    icon: Sun,
  },
  {
    id: 'system',
    title: 'System Sync',
    subtitle: 'Automatically follows your operating system light or dark preference.',
    icon: Monitor,
  },
];

const BRAND_SWATCHES = [
  { label: 'Canvas (Dark)', hex: '#0A0A0B', note: 'App background' },
  { label: 'Surface (Dark)', hex: '#141416', note: 'Cards & panels' },
  { label: 'Graphite', hex: '#27272A', note: 'Primary buttons & chrome' },
  { label: 'Logo Charcoal', hex: '#676767', note: 'NU-SUITE mark fill' },
  { label: 'Electric Lime', hex: '#7AF400', note: 'Subtle borders, dots & focus' },
];

const ThemeMiniPreview: React.FC<{ mode: ThemeMode }> = ({ mode }) => {
  if (mode === 'dark') {
    return (
      <div className="h-24 w-full rounded-xl overflow-hidden border border-[#2A2A2E] bg-[#0A0A0B] p-2.5 flex gap-2">
        <div className="w-10 rounded-lg bg-[#141416] border border-[#2A2A2E] flex flex-col gap-1.5 p-1.5">
          <div className="h-2 w-full rounded bg-[#27272A] border-l-2 border-[#7AF400]" />
          <div className="h-1.5 w-3/4 rounded bg-[#27272A]" />
          <div className="h-1.5 w-5/6 rounded bg-[#27272A]" />
        </div>
        <div className="flex-1 flex flex-col gap-2">
          <div className="h-5 rounded-md bg-[#141416] border border-[#2A2A2E] flex items-center justify-between px-2">
            <div className="h-1.5 w-12 rounded bg-[#676767]" />
            <div className="w-1.5 h-1.5 rounded-full bg-[#7AF400]" />
          </div>
          <div className="flex-1 rounded-md bg-[#141416] border border-[#2A2A2E] p-2 flex flex-col justify-between">
            <div className="h-1.5 w-2/3 rounded bg-[#3F3F46]" />
            <div className="flex gap-1.5">
              <div className="h-3.5 w-12 rounded bg-[#27272A] border border-[#7AF400]/40" />
              <div className="h-3.5 w-8 rounded bg-[#1C1C1F]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'light') {
    return (
      <div className="h-24 w-full rounded-xl overflow-hidden border border-[#E4E4E7] bg-[#F7F7F8] p-2.5 flex gap-2">
        <div className="w-10 rounded-lg bg-white border border-[#E4E4E7] flex flex-col gap-1.5 p-1.5">
          <div className="h-2 w-full rounded bg-[#F0F0F2] border-l-2 border-[#7AF400]" />
          <div className="h-1.5 w-3/4 rounded bg-[#E4E4E7]" />
          <div className="h-1.5 w-5/6 rounded bg-[#E4E4E7]" />
        </div>
        <div className="flex-1 flex flex-col gap-2">
          <div className="h-5 rounded-md bg-white border border-[#E4E4E7] flex items-center justify-between px-2">
            <div className="h-1.5 w-12 rounded bg-[#676767]" />
            <div className="w-1.5 h-1.5 rounded-full bg-[#7AF400]" />
          </div>
          <div className="flex-1 rounded-md bg-white border border-[#E4E4E7] p-2 flex flex-col justify-between">
            <div className="h-1.5 w-2/3 rounded bg-[#D4D4D8]" />
            <div className="flex gap-1.5">
              <div className="h-3.5 w-12 rounded bg-[#27272A]" />
              <div className="h-3.5 w-8 rounded bg-[#F0F0F2]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-24 w-full rounded-xl overflow-hidden border border-slate-700 flex">
      <div className="w-1/2 bg-[#0A0A0B] p-2.5 flex flex-col gap-2">
        <div className="h-4 rounded bg-[#141416] border border-[#2A2A2E] flex items-center px-1.5 gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-[#7AF400]" />
          <span className="h-1.5 w-8 rounded bg-[#676767]" />
        </div>
        <div className="flex-1 rounded bg-[#141416] border border-[#2A2A2E] p-1.5">
          <div className="h-1.5 w-4/5 rounded bg-[#3F3F46]" />
        </div>
      </div>
      <div className="w-1/2 bg-[#F7F7F8] p-2.5 flex flex-col gap-2 border-l border-[#676767]/40">
        <div className="h-4 rounded bg-white border border-[#E4E4E7] flex items-center px-1.5 gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-[#7AF400]" />
          <span className="h-1.5 w-8 rounded bg-[#676767]" />
        </div>
        <div className="flex-1 rounded bg-white border border-[#E4E4E7] p-1.5">
          <div className="h-1.5 w-4/5 rounded bg-[#D4D4D8]" />
        </div>
      </div>
    </div>
  );
};

export const AppearanceView: React.FC = () => {
  const { themeMode, resolvedTheme, setThemeMode } = useTheme();
  const { systemConfig, saveSystemConfigPatch } = useSettings();
  const [selectedMode, setSelectedMode] = useState<ThemeMode>(
    systemConfig.appearance?.themeMode || themeMode
  );
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    setSelectedMode(themeMode);
  }, [themeMode]);

  const handleSelectMode = (mode: ThemeMode) => {
    setSelectedMode(mode);
    setThemeMode(mode); // Instant live preview
    setSaveSuccess(false);
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveSuccess(false);
    try {
      await saveSystemConfigPatch({
        appearance: { themeMode: selectedMode },
      });
      setThemeMode(selectedMode);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to save appearance settings:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-100 tracking-tight flex items-center gap-2">
            <Palette className="w-5 h-5 text-accent-muted" />
            Appearance & Theme
          </h2>
          <p className="text-xs text-slate-400">
            Configure the default Light, Dark, or System color mode for your NU-SUITE workspace.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {saveSuccess && (
            <span className="text-xs text-accent-muted flex items-center gap-1 font-semibold">
              <CheckCircle2 className="w-4 h-4" /> Theme Saved!
            </span>
          )}
          <button
            onClick={handleSave}
            disabled={saving}
            className="nu-primary-btn px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </div>

      {/* Theme Mode Cards */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-700 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-100">Color Mode</h3>
            <p className="text-[11px] text-slate-400">
              Preview updates instantly. Save Changes persists this setting tenant-wide across all browsers.
            </p>
          </div>
          <span className="text-[10px] font-mono uppercase px-2.5 py-1 rounded-full bg-slate-800 border border-slate-700 text-slate-300 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full nu-lime-dot" />
            Active: {resolvedTheme}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {THEME_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const isSelected = selectedMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectMode(opt.id)}
                className={clsx(
                  'text-left p-4 rounded-2xl border transition-all duration-150 space-y-3 bg-slate-950/60 hover:bg-slate-800/60',
                  isSelected
                    ? 'border-[#7AF400] shadow-lime-glow'
                    : 'border-slate-700 hover:border-slate-600'
                )}
              >
                <ThemeMiniPreview mode={opt.id} />

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-100 flex items-center gap-2">
                      <Icon className="w-4 h-4 text-slate-400" />
                      {opt.title}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {opt.badge && (
                        <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300">
                          {opt.badge}
                        </span>
                      )}
                      <span
                        className={clsx(
                          'w-4 h-4 rounded-full border flex items-center justify-center transition-colors',
                          isSelected
                            ? 'border-[#7AF400] bg-[#7AF400]/15'
                            : 'border-slate-600'
                        )}
                      >
                        {isSelected && <span className="w-2 h-2 rounded-full bg-[#7AF400]" />}
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{opt.subtitle}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* NU-SUITE Brand Identity & Swatches */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-700 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-700 pb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-100">NU-SUITE Brand Palette</h3>
            <p className="text-[11px] text-slate-400">
              Neutral charcoal UI chrome anchored to the logo mark, with electric lime reserved for subtle accents.
            </p>
          </div>
          <div className="px-4 py-2.5 rounded-xl bg-[#141416] border border-[#2A2A2E] inline-flex items-center justify-center">
            <NuSuiteLogo size="md" />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {BRAND_SWATCHES.map((swatch) => (
            <div
              key={swatch.hex}
              className="rounded-xl border border-slate-700 bg-slate-950/60 overflow-hidden"
            >
              <div
                className="h-12 w-full border-b border-slate-700/60"
                style={{ backgroundColor: swatch.hex }}
              />
              <div className="p-2.5 space-y-0.5">
                <p className="text-[11px] font-bold text-slate-100 truncate">{swatch.label}</p>
                <p className="text-[10px] font-mono text-slate-400">{swatch.hex}</p>
                <p className="text-[10px] text-slate-500 truncate">{swatch.note}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AppearanceView;
