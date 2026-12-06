import { Settings } from 'lucide-react';

export function CornerSettingsButton({
  onClick,
  raisedOnMobile = false,
}: {
  onClick: () => void;
  raisedOnMobile?: boolean;
}) {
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
