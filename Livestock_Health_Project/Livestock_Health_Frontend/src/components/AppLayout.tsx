import {
  Activity,
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  FileBarChart2,
  LayoutDashboard,
  LogOut,
  Menu,
  PauseCircle,
  Plus,
  ShieldCheck,
  Stethoscope,
  Syringe,
  Trees,
  Users,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { AuthUser } from '../types/api';
import { IshyoCareLogo } from './Illustrations';
import { CornerSettingsButton } from './CornerSettingsButton';
import { SettingsModal } from './SettingsModal';
import { Button } from './ui';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
}

function getNavForRole(role: AuthUser['role']): NavItem[] {
  if (role === 'Farmer') {
    return [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/farms', label: 'My Farms', icon: Trees },
      { to: '/animals', label: 'My Animals', icon: Activity },
      { to: '/vets', label: 'Find a Vet', icon: Stethoscope },
      { to: '/appointments', label: 'Appointments', icon: Calendar },
      { to: '/vaccinations', label: 'Vaccinations', icon: Syringe },
    ];
  }
  if (role === 'Veterinarian') {
    return [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/animals', label: 'Animals', icon: Activity },
      { to: '/appointments', label: 'Appointments', icon: Calendar },
      { to: '/vaccinations', label: 'Vaccinations', icon: Syringe },
      { to: '/reports', label: 'Reports', icon: FileBarChart2 },
    ];
  }
  return [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/admin/clinics', label: 'Clinics', icon: Building2 },
    { to: '/admin/users', label: 'Users & Vets', icon: Users },
    { to: '/admin/audit-logs', label: 'Audit Log', icon: ShieldCheck },
    { to: '/reports', label: 'Reports', icon: FileBarChart2 },
  ];
}

export function AppLayout({
  user,
  isIdlePaused,
  onLogout,
  children,
}: {
  user: AuthUser;
  isIdlePaused: boolean;
  onLogout: () => void;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const nav = getNavForRole(user.role);
  const mobileNav = nav.slice(0, 3);
  const moreNav: NavItem[] = [
    ...nav.slice(3),
    { to: '/mfa-setup', label: 'Security (2FA)', icon: ShieldCheck },
  ];

  const primaryActionPath =
    user.role === 'Farmer'
      ? '/vets'
      : user.role === 'Veterinarian'
        ? '/vaccinations'
        : '/admin/users';

  return (
    <div className="flex min-h-screen text-[var(--ink)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-[var(--primary)] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-[var(--primary-ink)]"
      >
        Skip to main content
      </a>
      {/* Desktop collapsible sidebar */}
      <aside
        aria-label="Primary navigation"
        className={`hidden md:flex md:flex-col md:border-r md:border-[var(--border)] md:bg-[var(--surface)]/92 md:backdrop-blur transition-all ${
          collapsed ? 'md:w-20' : 'md:w-64'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-4">
          {!collapsed && (
            <Link to="/dashboard">
              <IshyoCareLogo />
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)] hover:bg-[var(--surface-alt)]"
          >
            {collapsed ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {nav.map((item) => {
            const Icon = item.icon;
            const active = location.pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-bold transition-colors ${
                  active
                    ? 'bg-[var(--primary)] text-[var(--primary-ink)]'
                    : 'text-[var(--ink)] hover:bg-[var(--surface-alt)]'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                {!collapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-[var(--border)] p-3">
          <Link
            to="/mfa-setup"
            className="flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-bold hover:bg-[var(--surface-alt)]"
          >
            <ShieldCheck className="h-5 w-5 shrink-0 text-[var(--primary)]" aria-hidden="true" />
            {!collapsed && <span>Security (2FA)</span>}
          </Link>
          <button
            type="button"
            onClick={onLogout}
            className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 py-2 text-left text-sm font-bold text-[var(--danger)] hover:bg-[var(--danger-soft)]"
          >
            <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
            {!collapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col pb-24 md:pb-0">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)]/90 px-4 py-3 backdrop-blur md:px-8">
          <div className="flex items-center gap-3">
            <Link to="/dashboard" className="md:hidden">
              <IshyoCareLogo />
            </Link>
            <span className="hidden text-sm text-[var(--muted)] md:inline">
              Signed in as <strong className="text-[var(--ink)]">{user.fullName}</strong> ({user.role})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" onClick={onLogout} className="md:hidden px-3" aria-label="Sign out">
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </header>

        {isIdlePaused && (
          <div
            role="status"
            className="flex items-center justify-center gap-2 border-b border-[var(--border)] bg-[var(--gold-soft)] px-4 py-2.5 text-sm font-bold text-[var(--gold-ink)]"
          >
            <PauseCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Session paused due to inactivity — background updates are paused. Move or press any key to resume.
            </span>
          </div>
        )}

        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 p-4 md:p-8">{children}</main>
      </div>

      {/* Mobile bottom navigation + floating primary action */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--surface)] md:hidden">
        {mobileMenuOpen && (
          <nav
            id="mobile-more-menu"
            aria-label="More pages"
            className="absolute inset-x-0 bottom-full max-h-[60vh] overflow-y-auto border-t border-[var(--border)] bg-[var(--surface)] p-2 shadow-[var(--shadow-dialog)]"
          >
            {moreNav.map((item) => {
              const Icon = item.icon;
              const active = location.pathname.startsWith(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-[48px] items-center gap-3 rounded-xl px-4 text-sm font-bold ${
                    active
                      ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
                      : 'text-[var(--ink)] hover:bg-[var(--surface-alt)]'
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        )}
        {!mobileMenuOpen && (
          <Link
            to={primaryActionPath}
            aria-label="Quick primary action"
            className="absolute -top-6 right-4 inline-flex h-14 w-14 items-center justify-center rounded-full bg-[var(--clay)] text-[var(--clay-ink)] shadow-lg"
          >
            <Plus className="h-6 w-6" aria-hidden="true" />
          </Link>
        )}
        <nav aria-label="Mobile navigation" className="grid grid-cols-4 gap-1 px-2 py-1.5">
          {mobileNav.map((item) => {
            const Icon = item.icon;
            const active = location.pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl text-[11px] font-bold ${
                  active ? 'text-[var(--primary)]' : 'text-[var(--muted)]'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            aria-controls="mobile-more-menu"
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close more navigation' : 'Open more navigation'}
            onClick={() => setMobileMenuOpen((open) => !open)}
            className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl text-[11px] font-bold ${
              mobileMenuOpen ? 'text-[var(--primary)]' : 'text-[var(--muted)]'
            }`}
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
            <span>More</span>
          </button>
        </nav>
      </div>

      <CornerSettingsButton raisedOnMobile onClick={() => setSettingsOpen(true)} />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
