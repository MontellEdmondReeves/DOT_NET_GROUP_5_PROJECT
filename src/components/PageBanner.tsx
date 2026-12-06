import { useEffect, useState, type ReactNode } from 'react';
import { usePreferences } from '../hooks/usePreferences';

export function PageBanner({
  image,
  title,
  subtitle,
  badge,
  action,
}: {
  image: string;
  title: string;
  subtitle: string;
  badge?: string;
  action?: ReactNode;
}) {
  const { prefs } = usePreferences();
  const [scrollOffset, setScrollOffset] = useState(0);

  useEffect(() => {
    if (prefs.reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setScrollOffset(0);
      return;
    }

    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const y = Math.min(window.scrollY, 280);
        setScrollOffset(y * 0.08);
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, [prefs.reducedMotion]);

  return (
    <section className="group animate-enter relative overflow-hidden rounded-3xl border border-[var(--border)] shadow-[var(--shadow-card)]">
      <img
        src={image}
        alt=""
        aria-hidden="true"
        className="lively-img absolute inset-0 h-full w-full object-cover group-hover:scale-105"
        style={{ transform: `translateY(${scrollOffset}px) scale(${1.04 + scrollOffset * 0.002})` }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#0F291E]/92 via-[#153F2D]/82 to-[#1F6B4A]/65"
      />
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 p-6 text-white md:p-8">
        <div className="max-w-2xl space-y-1.5">
          {badge && (
            <span className="inline-block rounded-full bg-white/15 px-3 py-0.5 text-xs font-bold uppercase tracking-wider text-white backdrop-blur-sm">
              {badge}
            </span>
          )}
          <h1 className="font-display text-2xl font-bold text-white md:text-3xl">{title}</h1>
          <p className="text-sm text-white/90">{subtitle}</p>
        </div>
        {action && <div className="relative z-10">{action}</div>}
      </div>
    </section>
  );
}
