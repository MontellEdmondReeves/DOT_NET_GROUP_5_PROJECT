import { AlertTriangle, CheckCircle2, Clock, Info, XCircle } from 'lucide-react';

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const s = (status || '').toLowerCase();
  const text = label ?? (status || 'Unknown');

  if (['accepted', 'ok', 'completed', 'resolved', 'verified', 'healthy', 'success'].includes(s)) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--primary-soft)] px-3 py-1 text-xs font-bold text-[var(--primary)]">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{text}</span>
      </span>
    );
  }

  if (['pending', 'soon', 'under treatment', 'due soon', 'unverified'].includes(s)) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold-soft)] px-3 py-1 text-xs font-bold text-[var(--gold-ink)]">
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{text}</span>
      </span>
    );
  }

  if (['overdue', 'open', 'failed'].includes(s)) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--danger-soft)] px-3 py-1 text-xs font-bold text-[var(--danger)]">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{text}</span>
      </span>
    );
  }

  if (['rejected', 'cancelled'].includes(s)) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--danger-soft)] px-3 py-1 text-xs font-bold text-[var(--danger)]">
        <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{text}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--info-soft)] px-3 py-1 text-xs font-bold text-[var(--info)]">
      <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{text}</span>
    </span>
  );
}
