import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';
export type TextSize = 'small' | 'medium' | 'large' | 'xl';

export interface AccessibilityPrefs {
  theme: ThemeMode;
  textSize: TextSize;
  highContrast: boolean;
  reducedMotion: boolean;
}

const DEFAULT_PREFS: AccessibilityPrefs = {
  theme: 'light',
  textSize: 'medium',
  highContrast: false,
  reducedMotion: false,
};

interface PreferencesContextValue {
  prefs: AccessibilityPrefs;
  setPrefs: (updater: Partial<AccessibilityPrefs>) => void;
  setUserKey: (userId: number | null) => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function storageKey(userId: number | null) {
  return userId ? `lh_prefs_u_${userId}` : 'lh_prefs_guest';
}

function loadPrefs(userId: number | null): AccessibilityPrefs {
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<number | null>(null);
  const [prefs, setPrefsState] = useState<AccessibilityPrefs>(() => loadPrefs(null));

  const setUserKey = (nextId: number | null) => {
    setUserId(nextId);
    setPrefsState(loadPrefs(nextId));
  };

  const setPrefs = (updater: Partial<AccessibilityPrefs>) => {
    setPrefsState((prev) => {
      const next = { ...prev, ...updater };
      try {
        window.localStorage.setItem(storageKey(userId), JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const resolved = prefs.theme === 'system' ? (mq.matches ? 'dark' : 'light') : prefs.theme;
      root.setAttribute('data-theme', resolved);
    };

    applyTheme();
    mq.addEventListener('change', applyTheme);

    root.setAttribute('data-text-size', prefs.textSize);
    root.setAttribute('data-contrast', prefs.highContrast ? 'high' : 'normal');
    root.setAttribute('data-reduced-motion', prefs.reducedMotion ? 'true' : 'false');

    return () => mq.removeEventListener('change', applyTheme);
  }, [prefs]);

  return (
    <PreferencesContext.Provider value={{ prefs, setPrefs, setUserKey }}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider');
  return ctx;
}
