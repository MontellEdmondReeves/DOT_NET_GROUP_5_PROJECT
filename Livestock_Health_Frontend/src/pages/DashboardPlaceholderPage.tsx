import { Calendar, FileBarChart2, ShieldCheck, Stethoscope, Syringe, Trees, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { HillsBanner } from '../components/Illustrations';
import { Card } from '../components/ui';
import type { AuthUser } from '../types/api';

function greetingByTime(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardPlaceholderPage({ user }: { user: AuthUser }) {
  const actions =
    user.role === 'Farmer'
      ? [
          { to: '/vets', label: 'Request Appointment', desc: 'Book a verified vet visit', icon: Stethoscope },
          { to: '/animals', label: 'Add Animal', desc: 'Register a new herd member', icon: Syringe },
          { to: '/farms', label: 'Manage Farms', desc: 'View or update farm locations', icon: Trees },
        ]
      : user.role === 'Veterinarian'
        ? [
            { to: '/appointments', label: 'Review Requests', desc: 'Accept or schedule visits', icon: Calendar },
            { to: '/vaccinations', label: 'Log Vaccination', desc: 'Record doses & due dates', icon: Syringe },
            { to: '/reports', label: 'Health Reports', desc: 'View & export case summaries', icon: FileBarChart2 },
          ]
        : [
            { to: '/admin/users', label: 'Verify Vets', desc: 'Approve pending veterinarians', icon: Users },
            { to: '/admin/clinics', label: 'Manage Clinics', desc: 'Add or edit clinic locations', icon: Stethoscope },
            { to: '/admin/audit-logs', label: 'View Audit Log', desc: 'Review security & activity', icon: ShieldCheck },
          ];

  return (
    <div className="space-y-6">
      <Card className="relative overflow-hidden p-6 md:p-8">
        <div className="relative z-10">
          <h1 className="font-display text-3xl font-bold">
            {greetingByTime()}, {user.fullName}
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {user.role} workspace · Choose a quick action below to get started.
          </p>
        </div>
        <HillsBanner className="pointer-events-none -mx-8 -mb-8 mt-4 h-16 w-[calc(100%+4rem)]" />
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        {actions.map((a) => {
          const Icon = a.icon;
          return (
            <Link key={a.to} to={a.to} className="block">
              <Card className="flex h-full items-start gap-4 transition-colors hover:border-[var(--primary)]">
                <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-bold">{a.label}</h2>
                  <p className="text-sm text-[var(--muted)]">{a.desc}</p>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>

      <Card>
        <p className="text-sm text-[var(--muted)]">
          Phase 2 active: Auth, 2FA, Accessibility Settings, and Layout are live. Role pages (Farmer, Vet, Admin) will be wired in Phases 3–5.
        </p>
      </Card>
    </div>
  );
}
