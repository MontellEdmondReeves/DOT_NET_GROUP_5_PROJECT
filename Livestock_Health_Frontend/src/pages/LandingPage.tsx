import { ArrowRight, ShieldCheck, Stethoscope, Syringe } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { HillsBanner, ImigongoPattern, IshyoCareLogo } from '../components/Illustrations';
import { CornerSettingsButton } from '../components/SettingsModal';
import { Button, Card } from '../components/ui';
import { usePreferences } from '../hooks/usePreferences';

const SettingsModal = lazy(() => import('../components/SettingsModal').then((m) => ({ default: m.SettingsModal })));

export function LandingPage() {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { prefs } = usePreferences();
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    if (prefs.reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setScrollY(0);
      return;
    }
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setScrollY(Math.min(window.scrollY, 400)));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, [prefs.reducedMotion]);

  const pillars = [
    {
      title: 'Verified Veterinarians',
      desc: 'Locate approved clinic veterinarians by district and sector and request a farm visit in one compact step.',
      image: '/images/vet-field.jpg',
      icon: Stethoscope,
    },
    {
      title: 'Herd & Vaccination Tracking',
      desc: 'Maintain unique tag-number profiles with clear due-soon and overdue vaccination alerts.',
      image: '/images/herd-pasture.jpg',
      icon: Syringe,
    },
    {
      title: 'Secure Clinical Records',
      desc: 'Protected with HttpOnly encrypted sessions, two-factor authentication, and complete audit logging.',
      image: '/images/livestock-care.jpg',
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="min-h-screen text-[var(--ink)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 md:px-8">
          <Link to="/">
            <IshyoCareLogo />
          </Link>
          <div className="flex items-center gap-2">
            <Link to="/login">
              <Button type="button" variant="ghost">Sign In</Button>
            </Link>
            <Link to="/register">
              <Button type="button">
                Register
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-12 px-4 pb-16 pt-6 md:px-8">
        <section className="group animate-enter relative overflow-hidden rounded-3xl border border-[var(--border)] shadow-[var(--shadow-card)]">
          <img
            src="/images/hero-pasture.jpg"
            alt=""
            aria-hidden="true"
            className="lively-img absolute inset-0 h-full w-full object-cover group-hover:scale-105"
            style={{ transform: `translateY(${scrollY * 0.12}px) scale(${1.05 + scrollY * 0.0003})` }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0C2219]/92 via-[#123526]/84 to-[#1F6B4A]/55"
          />
          <ImigongoPattern className="pointer-events-none absolute right-0 top-0 h-28 w-72 text-white/40" />

          <div className="relative z-10 max-w-2xl space-y-5 p-8 text-white md:p-14">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-white backdrop-blur-sm">
              Rwanda Livestock Health &amp; Veterinary Care
            </span>
            <h1 className="font-display text-4xl font-bold leading-tight text-white md:text-5xl">
              Healthy herds across every hill.
            </h1>
            <p className="prose-limit text-lg text-white/90">
              Track your farm animals, vaccinations, and medical histories in one secure place.
              Connect directly with verified veterinarians in your district for timely care.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link to="/register">
                <Button type="button" variant="clay" className="px-6">
                  Get Started — Register
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                </Button>
              </Link>
              <Link to="/login">
                <Button
                  type="button"
                  variant="secondary"
                  className="border-white/30 bg-white/15 px-6 text-white hover:bg-white/25"
                >
                  Sign In
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                </Button>
              </Link>
            </div>
          </div>

          <HillsBanner className="pointer-events-none relative z-10 -mb-1 h-16 w-full" />
        </section>

        <section className="space-y-4">
          <div className="max-w-xl">
            <h2 className="font-display text-2xl font-bold md:text-3xl">
              Built for Rwanda&apos;s farmers &amp; veterinary clinics
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Replacing paper notebooks with fast, reliable digital care across District, Sector, Cell, and Village levels.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {pillars.map((p) => {
              const Icon = p.icon;
              return (
                <Card key={p.title} className="group overflow-hidden p-0">
                  <div className="relative h-44 overflow-hidden">
                    <img
                      src={p.image}
                      alt=""
                      aria-hidden="true"
                      className="lively-img h-full w-full object-cover group-hover:scale-108"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent"
                    />
                    <span className="absolute bottom-3 left-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--surface)] text-[var(--primary)] shadow-md">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                  </div>
                  <div className="space-y-1.5 p-5">
                    <h3 className="font-display text-lg font-bold">{p.title}</h3>
                    <p className="text-sm text-[var(--muted)]">{p.desc}</p>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border)] bg-[var(--surface)]/80 py-6 text-center text-xs text-[var(--muted)]">
        IshyoCare — Rwanda Livestock Health &amp; Veterinary Service Management System
      </footer>

      <CornerSettingsButton onClick={() => setSettingsOpen(true)} />
      {settingsOpen && (
        <Suspense fallback={null}>
          <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}
