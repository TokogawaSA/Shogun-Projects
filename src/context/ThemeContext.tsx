import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type ThemeMode = 'dark' | 'light' | 'system';
export type ResolvedTheme = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'nu_suite_theme';

interface ThemeContextValue {
  themeMode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setThemeMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function isValidThemeMode(value: unknown): value is ThemeMode {
  return value === 'dark' || value === 'light' || value === 'system';
}

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || !window.matchMedia) return 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function resolveTheme(mode: ThemeMode): ResolvedTheme {
  return mode === 'system' ? getSystemTheme() : mode;
}

function applyThemeToDocument(resolved: ResolvedTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', resolved === 'dark');
  root.style.colorScheme = resolved;
}

function readStoredThemeMode(): ThemeMode {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (isValidThemeMode(stored)) return stored;
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => readStoredThemeMode());
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveTheme(readStoredThemeMode())
  );

  const setThemeMode = useCallback((mode: ThemeMode) => {
    const safeMode: ThemeMode = isValidThemeMode(mode) ? mode : 'dark';
    setThemeModeState(safeMode);
    const resolved = resolveTheme(safeMode);
    setResolvedTheme(resolved);
    applyThemeToDocument(resolved);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, safeMode);
    } catch {
      // ignore storage errors
    }
  }, []);

  // Ensure DOM always reflects active theme on mount
  useEffect(() => {
    const resolved = resolveTheme(themeMode);
    setResolvedTheme(resolved);
    applyThemeToDocument(resolved);
  }, [themeMode]);

  // Listen to OS color-scheme changes when in 'system' mode
  useEffect(() => {
    if (themeMode !== 'system' || typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => {
      const next = mq.matches ? 'dark' : 'light';
      setResolvedTheme(next);
      applyThemeToDocument(next);
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [themeMode]);

  // Sync with SettingsContext tenant theme updates via custom event
  useEffect(() => {
    const onThemeSync = (evt: Event) => {
      const custom = evt as CustomEvent<{ themeMode?: ThemeMode }>;
      const next = custom.detail?.themeMode;
      if (isValidThemeMode(next)) {
        setThemeMode(next);
      }
    };
    window.addEventListener('nu-suite-theme-updated', onThemeSync);
    return () => window.removeEventListener('nu-suite-theme-updated', onThemeSync);
  }, [setThemeMode]);

  return (
    <ThemeContext.Provider value={{ themeMode, resolvedTheme, setThemeMode }}>
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
