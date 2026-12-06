import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Building2,
  Calendar,
  FileBarChart2,
  ShieldCheck,
  Stethoscope,
  Syringe,
  Trees,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiClient } from '../api/client';
import { SpeciesAvatar } from '../components/Illustrations';
import { PageBanner } from '../components/PageBanner';
import { StatusBadge } from '../components/StatusBadge';
import { Button, Card, Skeleton } from '../components/ui';
import { formatTimeOnly, groupByDate } from '../lib/validation';
import type { AuthUser } from '../types/api';

function greetingByTime(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardPage({ user }: { user: AuthUser }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard', user.userId],
    queryFn: apiClient.dashboard,
  });

  const actions =
    user.role === 'Farmer'
      ? [
          { to: '/vets', label: 'Request Appointment', desc: 'Book a verified veterinarian', icon: Stethoscope },
          { to: '/animals', label: 'Add Animal', desc: 'Register a herd member', icon: Activity },
          { to: '/farms', label: 'Manage Farms', desc: 'Update your farm locations', icon: Trees },
        ]
      : user.role === 'Veterinarian'
        ? [
            { to: '/appointments', label: 'Review Requests', desc: 'Accept or schedule visits', icon: Calendar },
            { to: '/vaccinations', label: 'Log Vaccination', desc: 'Record doses & due dates', icon: Syringe },
            { to: '/reports', label: 'Health Reports', desc: 'View & export case summaries', icon: FileBarChart2 },
          ]
        : [
            { to: '/admin/users', label: 'Verify Vets', desc: 'Approve pending veterinarians', icon: Users },
            { to: '/admin/clinics', label: 'Manage Clinics', desc: 'Add or edit clinic locations', icon: Building2 },
            { to: '/admin/audit-logs', label: 'View Audit Log', desc: 'Review security & activity', icon: ShieldCheck },
          ];

  return (
    <div className="animate-enter space-y-6">
      <PageBanner
        image="/images/africa-livestock.webp"
        badge={`${user.role} Workspace`}
        title={`${greetingByTime()}, ${user.fullName}`}
        subtitle="Here is what needs your attention today across your herds and veterinary schedule."
      />

      {data?.role === 'Veterinarian' && !data.isVerified && (
        <Card className="border-[var(--gold)] bg-[var(--gold-soft)]">
          <div className="flex items-start gap-3 text-[var(--gold-ink)]">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-bold">Account Awaiting Administrator Verification</h2>
              <p className="text-sm">
                Your veterinarian account is pending clinic verification by an Administrator. You will appear in
                farmers&apos; vet search and gain access to clinical endpoints once verified.
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* 3 Big Quick Action Buttons */}
      <div className="grid gap-4 md:grid-cols-3">
        {actions.map((a) => {
          const Icon = a.icon;
          return (
            <Link key={a.to} to={a.to} className="group block">
              <Card className="flex h-full items-center justify-between gap-4 transition-colors hover:border-[var(--primary)]">
                <div className="flex items-start gap-4">
                  <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]">
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="font-display text-lg font-bold">{a.label}</h2>
                    <p className="text-sm text-[var(--muted)]">{a.desc}</p>
                  </div>
                </div>
                <ArrowRight
                  className="h-5 w-5 shrink-0 text-[var(--muted)] transition-transform group-hover:translate-x-1 group-hover:text-[var(--primary)]"
                  aria-hidden="true"
                />
              </Card>
            </Link>
          );
        })}
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-52" />
          <Skeleton className="h-52" />
        </div>
      ) : error ? (
        <Card>
          <p role="alert" className="text-sm font-bold text-[var(--danger)]">
            Could not load dashboard summary. Please check that the API and database are running.
          </p>
        </Card>
      ) : data?.role === 'Admin' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <p className="text-xs font-bold uppercase text-[var(--muted)]">Total Users</p>
            <p className="mt-2 font-display text-3xl font-bold">{data.totalUsers}</p>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {data.farmerCount} farmers Â· {data.vetCount} vets
            </p>
          </Card>
          <Card>
            <p className="text-xs font-bold uppercase text-[var(--muted)]">Unverified Vets</p>
            <p className="mt-2 font-display text-3xl font-bold text-[var(--clay)]">{data.unverifiedVets}</p>
            <Link to="/admin/users" className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-[var(--primary)] underline">
              Review now <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Card>
          <Card>
            <p className="text-xs font-bold uppercase text-[var(--muted)]">Clinics</p>
            <p className="mt-2 font-display text-3xl font-bold">{data.clinicCount}</p>
          </Card>
          <Card>
            <p className="text-xs font-bold uppercase text-[var(--muted)]">Farms &amp; Animals</p>
            <p className="mt-2 font-display text-3xl font-bold">
              {data.totalFarms} / {data.totalAnimals}
            </p>
          </Card>
        </div>
      ) : data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data.role === 'Farmer' ? (
              <>
                <Card>
                  <p className="text-xs font-bold uppercase text-[var(--muted)]">Registered Farms</p>
                  <p className="mt-2 font-display text-3xl font-bold">{data.farmCount}</p>
                </Card>
                <Card>
                  <p className="text-xs font-bold uppercase text-[var(--muted)]">Registered Animals</p>
                  <p className="mt-2 font-display text-3xl font-bold">{data.animalCount}</p>
                </Card>
              </>
            ) : (
              <Card>
                <p className="text-xs font-bold uppercase text-[var(--muted)]">Pending Requests</p>
                <p className="mt-2 font-display text-3xl font-bold text-[var(--clay)]">{data.pendingRequests}</p>
              </Card>
            )}
            <Card>
              <p className="text-xs font-bold uppercase text-[var(--muted)]">
                {data.role === 'Farmer' ? 'Upcoming Visits' : "Today's Visits"}
              </p>
              <p className="mt-2 font-display text-3xl font-bold">{data.appointments.length}</p>
            </Card>
            <Card>
              <p className="text-xs font-bold uppercase text-[var(--muted)]">Vaccinations Due</p>
              <p className="mt-2 font-display text-3xl font-bold text-[var(--danger)]">
                {data.dueVaccinations.length}
              </p>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold">
                  {data.role === 'Farmer' ? 'Upcoming Appointments' : "Today's Schedule"}
                </h2>
                <Link to="/appointments">
                  <Button type="button" variant="secondary" className="min-h-[38px] px-3 py-1.5 text-xs">
                    View all
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                  </Button>
                </Link>
              </div>
              {data.appointments.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">No appointments scheduled.</p>
              ) : (
                <div className="space-y-4">
                  {groupByDate(data.appointments, (a) => a.date).map((group) => (
                    <div key={group.dateLabel} className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
                        {group.dateLabel}
                      </h3>
                      {group.items.map((a) => (
                        <div
                          key={a.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3.5 py-2.5"
                        >
                          <div className="flex items-center gap-3">
                            <SpeciesAvatar species={a.species} />
                            <div>
                              <p className="text-sm font-bold">
                                {a.tagNumber} Â· {formatTimeOnly(a.date)}
                              </p>
                              <p className="text-xs text-[var(--muted)]">
                                {data.role === 'Farmer' ? `Vet: ${a.personName}` : `Farmer: ${a.personName}`}
                              </p>
                            </div>
                          </div>
                          <StatusBadge status={a.status} />
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold">Vaccinations Needing Attention</h2>
                <Link to="/vaccinations">
                  <Button type="button" variant="secondary" className="min-h-[38px] px-3 py-1.5 text-xs">
                    View all
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                  </Button>
                </Link>
              </div>
              {data.dueVaccinations.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">All herds are up to date on vaccinations.</p>
              ) : (
                <div className="space-y-2">
                  {data.dueVaccinations.map((v, idx) => {
                    const isOverdue = new Date(v.dueDate) < new Date(new Date().toDateString());
                    return (
                      <Link
                        key={`${v.animalId}-${v.vaccineName}-${idx}`}
                        to={`/animals/${v.animalId}`}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] px-3.5 py-2.5 transition-colors hover:border-[var(--primary)]"
                      >
                        <div className="flex items-center gap-3">
                          <SpeciesAvatar species={v.species} />
                          <div>
                            <p className="text-sm font-bold">
                              {v.tagNumber} â€” {v.vaccineName}
                            </p>
                            <p className="text-xs text-[var(--muted)]">
                              Due {new Date(v.dueDate).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <StatusBadge
                          status={isOverdue ? 'overdue' : 'soon'}
                          label={isOverdue ? 'Overdue' : 'Due soon'}
                        />
                      </Link>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
