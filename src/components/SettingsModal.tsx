import { Contrast, Monitor, Moon, Settings, Sun, Type, X, ZapOff } from 'lucide-react';
import { usePreferences, type TextSize, type ThemeMode } from '../hooks/usePreferences';
import { Button } from './ui';

export function CornerSettingsButton({ onClick, raisedOnMobile = false }: { onClick: () => void; raisedOnMobile?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Open accessibility and display settings"
      title="Display & Accessibility Settings"
      className={`lively-btn fixed right-4 z-40 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)]/95 text-[var(--ink)] shadow-lg backdrop-blur hover:border-[var(--primary)] hover:text-[var(--primary)] ${
        raisedOnMobile ? 'bottom-24 md:bottom-4' : 'bottom-4'
      }`}
    >
      <Settings className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}

export function SettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { prefs, setPrefs } = usePreferences();

  if (!open) return null;

  const themes: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
    { id: 'light', label: 'Morning Pasture', icon: Sun },
    { id: 'dark', label: 'Night Pasture', icon: Moon },
    { id: 'system', label: 'System', icon: Monitor },
  ];

  const sizes: { id: TextSize; label: string }[] = [
    { id: 'small', label: 'Small' },
    { id: 'medium', label: 'Medium' },
    { id: 'large', label: 'Large' },
    { id: 'xl', label: 'Extra Large' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-dialog)]">
        <div className="mb-5 flex items-center justify-between">
          <h2 id="settings-title" className="text-xl font-bold">
            Accessibility &amp; Display Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)] hover:bg-[var(--surface-alt)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6">
          <div>
            <p className="mb-2 flex items-center gap-2 text-sm font-bold">
              <Sun className="h-4 w-4 text-[var(--clay)]" aria-hidden="true" />
              Theme
            </p>
            <div className="grid grid-cols-3 gap-2">
              {themes.map((t) => {
                const Icon = t.icon;
                const active = prefs.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setPrefs({ theme: t.id })}
                    aria-pressed={active}
                    className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                      active
                        ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                        : 'border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-alt)]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-2 flex items-center gap-2 text-sm font-bold">
              <Type className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
              Text Size
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {sizes.map((s) => {
                const active = prefs.textSize === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setPrefs({ textSize: s.id })}
                    aria-pressed={active}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                      active
                        ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                        : 'border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-alt)]'
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-[var(--border)] px-4 py-3">
              <span className="flex items-center gap-2.5 text-sm font-bold">
                <Contrast className="h-4 w-4 text-[var(--info)]" aria-hidden="true" />
                High-contrast mode
              </span>
              <input
                type="checkbox"
                checked={prefs.highContrast}
                onChange={(e) => setPrefs({ highContrast: e.target.checked })}
                className="h-5 w-5 accent-[var(--primary)]"
              />
            </label>

            <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-[var(--border)] px-4 py-3">
              <span className="flex items-center gap-2.5 text-sm font-bold">
                <ZapOff className="h-4 w-4 text-[var(--clay)]" aria-hidden="true" />
                Reduced motion
              </span>
              <input
                type="checkbox"
                checked={prefs.reducedMotion}
                onChange={(e) => setPrefs({ reducedMotion: e.target.checked })}
                className="h-5 w-5 accent-[var(--primary)]"
              />
            </label>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <Button type="button" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </div>
  );
}
