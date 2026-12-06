import {
  ArrowRight,
  CheckCircle2,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Stethoscope,
  Syringe,
} from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { HillsBanner, ImigongoPattern, IshyoCareLogo } from '../components/Illustrations';
import { CornerSettingsButton } from '../components/CornerSettingsButton';
import { Button } from '../components/ui';
import { usePreferences } from '../hooks/usePreferences';

const SettingsModal = lazy(() => import('../components/SettingsModal').then((m) => ({ default: m.SettingsModal })));

export function LandingPage() {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { prefs } = usePreferences();
  const heroImageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (prefs.reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (heroImageRef.current) {
        heroImageRef.current.style.transform = 'translateY(0px) scale(1.05)';
      }
      return;
    }
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const image = heroImageRef.current;
        if (!image) return;
        const scrollY = Math.min(window.scrollY, 500);
        image.style.transform = `translateY(${scrollY * 0.16}px) scale(${1.05 + scrollY * 0.0003})`;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, [prefs.reducedMotion]);

  const pillars = [
    {
      title: 'Verified Veterinarians',
      desc: 'Locate approved clinic veterinarians by district and sector and request a farm visit in one compact step.',
      image: '/images/vet-field.webp',
      cta: 'Find a Vet',
      to: '/register',
      icon: Stethoscope,
    },
    {
      title: 'Herd & Vaccination Tracking',
      desc: 'Maintain unique ear-tag profiles with automated due-soon and overdue vaccination reminders.',
      image: '/images/herd-pasture.webp',
      cta: 'Manage Herds',
      to: '/register',
      icon: Syringe,
    },
    {
      title: 'Secure Clinical Records',
      desc: 'Protected with encrypted sessions, two-factor authentication, and complete audit oversight.',
      image: '/images/livestock-care.webp',
      cta: 'Sign In',
      to: '/login',
      icon: ShieldCheck,
    },
  ];

  const socials = [
    { label: 'Facebook', text: 'f' },
    { label: 'X', text: '𝕏' },
    { label: 'YouTube', text: '▶' },
    { label: 'LinkedIn', text: 'in' },
    { label: 'Instagram', text: '◎' },
  ];

  return (
    <div className="min-h-screen text-[var(--ink)]">
      {/* Top Contact & Social Info Bar (display only) */}
      <div className="bg-[#0F291E] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2 text-xs md:px-8">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 text-[#E0A526]" aria-hidden="true" />
              <span>+250 796 880 749</span>
            </span>
            <span className="hidden text-white/35 sm:inline" aria-hidden="true">|</span>
            <span className="inline-flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 text-[#E0A526]" aria-hidden="true" />
              <span>care@ishyocare.rw</span>
            </span>
            <span className="hidden text-white/35 md:inline" aria-hidden="true">|</span>
            <span className="hidden items-center gap-1.5 md:inline-flex">
              <MapPin className="h-3.5 w-3.5 text-[#E0A526]" aria-hidden="true" />
              <span>Kigali, Rwanda</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5">
              {socials.map((s) => (
                <a
                  key={s.label}
                  href="#contact"
                  aria-label={s.label}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-[11px] font-bold text-white transition-colors hover:bg-white/25"
                >
                  <span aria-hidden="true">{s.text}</span>
                </a>
              ))}
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1F6B4A] px-3 py-1 font-bold text-white">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#5CC48F]" aria-hidden="true" />
              <span>24/7 Veterinary Support</span>
            </span>
          </div>
        </div>
      </div>

      {/* Main Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/92 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 md:px-8">
          <Link to="/" aria-label="IshyoCare Home">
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

      <main>
        {/* Full-Bleed Edge-to-Edge Hero (no bordered box) */}
        <section className="group relative flex min-h-[76vh] w-full items-center overflow-hidden">
          <img
            ref={heroImageRef}
            src="/images/hero-pasture.webp"
            alt=""
            aria-hidden="true"
            fetchPriority="high"
            className="lively-img absolute inset-0 h-full w-full object-cover group-hover:scale-105"
            style={{ transform: 'translateY(0px) scale(1.05)' }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0B1F16]/90 via-[#123526]/78 to-[#1F6B4A]/45"
          />
          <ImigongoPattern className="pointer-events-none absolute right-0 top-6 h-28 w-72 text-white/35" />

          <div className="animate-enter relative z-10 mx-auto w-full max-w-7xl px-4 py-20 text-white md:px-8">
            <div className="max-w-2xl space-y-5">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-white backdrop-blur-sm">
                Rwanda Livestock Health &amp; Veterinary Care
              </span>
              <h1 className="font-display text-4xl font-bold leading-tight text-white md:text-6xl">
                Healthy herds across every hill.
              </h1>
              <p className="prose-limit text-lg text-white/90 md:text-xl">
                Track your farm animals, vaccinations, and medical histories in one secure place.
                Connect directly with verified veterinarians in your district for timely care.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link to="/register">
                  <Button type="button" variant="clay" className="px-7 py-3 text-base">
                    Get Started — Register
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                  </Button>
                </Link>
                <Link to="/login">
                  <Button
                    type="button"
                    variant="secondary"
                    className="border-white/35 bg-white/15 px-7 py-3 text-base text-white hover:bg-white/25"
                  >
                    Sign In
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>

          <HillsBanner className="pointer-events-none absolute bottom-0 left-0 right-0 z-10 h-16 w-full" />
        </section>

        <section className="bg-[var(--surface-alt)] px-4 py-16 text-center md:py-20">
          <div className="mx-auto max-w-3xl space-y-3">
            <span className="text-xs font-bold uppercase tracking-widest text-[var(--clay)]">
              One connected system
            </span>
            <h2 className="font-display text-3xl font-bold md:text-4xl">
              Practical care for every herd
            </h2>
            <p className="mx-auto max-w-2xl text-[var(--muted)]">
              Find trusted veterinary help, keep health records organized, and stay ahead of vaccinations—all in one place.
            </p>
          </div>
        </section>

        {/* Full-Bleed 3-Column Overlay Panels (words directly on top of full-bleed images) */}
        <section className="grid w-full md:grid-cols-3">
          {pillars.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.title}
                className="group relative flex min-h-[380px] flex-col justify-end overflow-hidden p-8 text-white md:min-h-[430px]"
              >
                <img
                  src={p.image}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  className="lively-img absolute inset-0 h-full w-full object-cover group-hover:scale-110"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#091A13]/92 via-[#0F291E]/65 to-[#0F291E]/30 transition-opacity duration-300 group-hover:opacity-95"
                />
                <div className="relative z-10 space-y-3 transition-transform duration-300 group-hover:-translate-y-1">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 text-[#F2C14E] backdrop-blur-sm">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h2 className="font-display text-2xl font-bold text-white">{p.title}</h2>
                  <p className="text-sm leading-relaxed text-white/90">{p.desc}</p>
                  <div className="pt-1">
                    <Link to={p.to}>
                      <Button type="button" variant="clay" className="px-5">
                        {p.cta}
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </section>

        {/* Editorial Split Section (borderless photo + story) */}
        <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:px-8">
          <div className="group relative overflow-hidden rounded-2xl">
            <img
              src="/images/auth-bg.webp"
              alt="Farmer caring for healthy dairy cattle in green pasture"
              loading="lazy"
              className="lively-img h-80 w-full object-cover group-hover:scale-105 md:h-96"
            />
          </div>
          <div className="space-y-4">
            <span className="text-xs font-bold uppercase tracking-widest text-[var(--clay)]">
              Built for Rwanda&apos;s Livestock Sector
            </span>
            <h2 className="font-display text-3xl font-bold leading-snug md:text-4xl">
              Empowering farmers and veterinarians with connected care
            </h2>
            <p className="prose-limit text-[var(--muted)]">
              From District to Village level, IshyoCare replaces scattered paper notebooks with instant
              medical histories, verified clinic consultations, and timely vaccination alerts.
            </p>
            <div className="pt-2">
              <Link to="/register">
                <Button type="button" className="px-6">
                  Join IshyoCare Today
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer id="contact" className="border-t border-[var(--border)] bg-[#0F291E] py-8 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 text-xs md:px-8">
          <span className="font-display text-base font-bold">
            Ishyo<span className="text-[#E0A526]">Care</span>
          </span>
          <span className="text-white/80">
            +250 796 880 749 · care@ishyocare.rw · Kigali, Rwanda
          </span>
          <span className="text-white/65">
            Rwanda Livestock Health &amp; Veterinary Service Management System
          </span>
        </div>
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
