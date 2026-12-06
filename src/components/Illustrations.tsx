export function IshyoCareLogo({ className = '', showText = true }: { className?: string; showText?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg
        aria-hidden="true"
        className="h-9 w-9 shrink-0"
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect width="40" height="40" rx="12" fill="var(--primary)" />
        {/* Layered green hills */}
        <path d="M5 29 C11 21, 18 27, 25 22 C30 18, 34 22, 36 24 L36 32 C36 34.2 34.2 36 32 36 L8 36 C5.8 36 4 34.2 4 32 Z" fill="#FFFFFF" opacity="0.22" />
        {/* Protective care cross + leaf */}
        <path d="M18.2 10.5 H21.8 V15.2 H26.5 V18.8 H21.8 V23.5 H18.2 V18.8 H13.5 V15.2 H18.2 Z" fill="#FAF6EE" />
        {/* Warm clay accent dot */}
        <circle cx="29" cy="11" r="3" fill="var(--gold)" />
      </svg>
      {showText && (
        <span className="font-display text-xl font-bold tracking-tight text-[var(--primary)]">
          Ishyo<span className="text-[var(--clay)]">Care</span>
        </span>
      )}
    </span>
  );
}

export function ImigongoPattern({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox="0 0 240 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g stroke="currentColor" strokeWidth="2.2" strokeLinecap="square" opacity="0.16">
        <path d="M0 40 L20 20 L40 40 L60 20 L80 40 L100 20 L120 40 L140 20 L160 40 L180 20 L200 40 L220 20 L240 40" />
        <path d="M0 60 L20 40 L40 60 L60 40 L80 60 L100 40 L120 60 L140 40 L160 60 L180 40 L200 60 L220 40 L240 60" />
        <path d="M20 8 L32 20 L20 32 L8 20 Z" />
        <path d="M100 8 L112 20 L100 32 L88 20 Z" />
        <path d="M180 8 L192 20 L180 32 L168 20 Z" />
      </g>
    </svg>
  );
}

export function HillsBanner({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox="0 0 1200 140"
      preserveAspectRatio="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M0 95 C 220 30, 420 120, 660 60 C 880 5, 1060 95, 1200 50 L1200 140 L0 140 Z"
        fill="var(--primary)"
        opacity="0.12"
      />
      <path
        d="M0 115 C 260 65, 520 135, 820 85 C 1010 55, 1120 105, 1200 90 L1200 140 L0 140 Z"
        fill="var(--primary)"
        opacity="0.2"
      />
    </svg>
  );
}

export function SpeciesIcon({ species, className = 'w-5 h-5' }: { species: string; className?: string }) {
  const s = species.toLowerCase();
  if (s === 'cattle') {
    return (
      <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 7c-1.5-2-1-4 1-4 1.2 0 2 1 3 2h8c1-1 1.8-2 3-2 2 0 2.5 2 1 4l-1.5 5.5A4 4 0 0 1 14.6 16H9.4a4 4 0 0 1-3.9-3.5L4 7Z" />
        <path d="M9 11h.01M15 11h.01M10 19h4" />
        <path d="M8 16v3a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-3" />
      </svg>
    );
  }
  if (s === 'goat') {
    return (
      <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7 6C6 3.5 4 2.5 3 3.5M17 6c1-2.5 3-3.5 4-2.5" />
        <path d="M7 7h10l-1.5 8a3.5 3.5 0 0 1-7 0L7 7Z" />
        <path d="M12 18.5V21M10 11h.01M14 11h.01" />
      </svg>
    );
  }
  if (s === 'sheep') {
    return (
      <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 10a4 4 0 0 1 3-3.87 4 4 0 0 1 6 0A4 4 0 0 1 18 10v3a5 5 0 0 1-10 0v-3Z" />
        <path d="M9 18v3M15 18v3M10 12h.01M14 12h.01" />
      </svg>
    );
  }
  if (s === 'poultry') {
    return (
      <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 4c2.5 0 4.5 2 4.5 4.5 0 1.4-.6 2.6-1.5 3.5l3 2-3 1.5V19H9v-3.5L6 14l3-2c-.9-.9-1.5-2.1-1.5-3.5C7.5 6 9.5 4 12 4Z" />
        <path d="M10 19v2M14 19v2" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="7" />
      <circle cx="10" cy="11" r="1" />
      <circle cx="14" cy="11" r="1" />
      <path d="M9 15h6" />
    </svg>
  );
}

export function SpeciesAvatar({ species }: { species: string }) {
  return (
    <span
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--primary-soft)] text-[var(--primary)]"
      title={species}
    >
      <SpeciesIcon species={species} className="h-5 w-5" />
    </span>
  );
}
