import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Check, ChevronDown, ChevronUp, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient, ApiError } from '../api/client';
import { SpeciesAvatar } from '../components/Illustrations';
import { PageBanner } from '../components/PageBanner';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { Button, Card, Skeleton } from '../components/ui';
import { formatTimeOnly, groupByDate } from '../lib/validation';
import type { AuthUser } from '../types/api';

const STATUSES = ['All', 'Pending', 'Accepted', 'Completed', 'Rejected', 'Cancelled'] as const;

export function AppointmentsPage({ user }: { user: AuthUser }) {
  const isVet = user.role === 'Veterinarian';
  const qc = useQueryClient();
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState<string>(isVet ? 'Pending' : 'All');
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['appointments', statusFilter],
    queryFn: () => apiClient.getAppointments({ statusFilter }),
  });

  const actionMutation = useMutation({
    mutationFn: ({ id, action }: { id: number; action: 'cancel' | 'accept' | 'reject' | 'complete' }) => {
      if (action === 'cancel') return apiClient.cancelAppointment(id);
      if (action === 'accept') return apiClient.acceptAppointment(id);
      if (action === 'reject') return apiClient.rejectAppointment(id);
      return apiClient.completeAppointment(id);
    },
    onSuccess: (res) => {
      showToast(res.message);
      qc.invalidateQueries({ queryKey: ['appointments'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => showToast(err instanceof ApiError ? err.message : 'Action failed.', 'error'),
  });

  const appointments = data?.appointments ?? [];
  const statusCounts = data?.statusCounts ?? {};
  const totalCount = data?.totalCount ?? 0;
  const grouped = groupByDate(appointments, (a) => a.date);

  return (
    <div className="animate-enter space-y-6">
      <PageBanner
        image="/images/vet-field.webp"
        title="Appointments"
        subtitle={
          isVet
            ? 'Review farmer visit requests and mark accepted visits complete.'
            : 'Track your visit requests. At the clinic, identify yourself by your phone number.'
        }
      />

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter appointments by status">
        {STATUSES.map((s) => {
          const count = s === 'All' ? totalCount : statusCounts[s] ?? 0;
          const active = statusFilter === s;
          return (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setStatusFilter(s)}
              className={`min-h-[44px] rounded-full border px-4 py-2 text-sm font-bold transition-colors ${
                active
                  ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-ink)]'
                  : 'border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-alt)]'
              }`}
            >
              {s} ({count})
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : grouped.length === 0 ? (
        <Card className="py-12 text-center">
          <Calendar className="mx-auto mb-2 h-10 w-10 text-[var(--primary)]" aria-hidden="true" />
          <p className="font-bold">No appointments in this category.</p>
        </Card>
      ) : (
        <div className="space-y-6">
          {grouped.map((group) => (
            <section key={group.dateLabel} className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                {group.dateLabel}
              </h2>
              <div className="space-y-3">
                {group.items.map((a) => {
                  const expanded = expandedId === a.id;
                  return (
                    <Card key={a.id} className="space-y-3 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <SpeciesAvatar species={a.species} />
                          <div>
                            <Link to={`/animals/${a.animalId}`} className="font-bold text-[var(--primary)] underline">
                              {a.tagNumber} ({a.species})
                            </Link>
                            <p className="text-xs text-[var(--muted)]">
                              {formatTimeOnly(a.date)} Â· {a.durationMinutes} min Â·{' '}
                              {isVet ? `${a.farmerName} (${a.farmName})` : `${a.vetName} (${a.clinicName || 'Clinic'})`}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <StatusBadge status={a.status} />
                          <button
                            type="button"
                            onClick={() => setExpandedId(expanded ? null : a.id)}
                            aria-expanded={expanded}
                            aria-label="Toggle appointment details"
                            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)]"
                          >
                            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>

                      {expanded && (
                        <div className="space-y-1 border-t border-[var(--border)] pt-2 text-sm text-[var(--muted)]">
                          <p><strong>Reason:</strong> {a.detail || 'No details provided'}</p>
                          <p>
                            <strong>Contact:</strong>{' '}
                            {isVet ? `${a.farmerPhone || 'N/A'} Â· ${a.district}` : a.vetPhone || 'N/A'}
                          </p>
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2">
                        {!isVet && (a.status === 'Pending' || a.status === 'Accepted') && (
                          <Button
                            type="button"
                            variant="danger"
                            disabled={actionMutation.isPending}
                            onClick={() => actionMutation.mutate({ id: a.id, action: 'cancel' })}
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                            Cancel
                          </Button>
                        )}
                        {isVet && a.status === 'Pending' && (
                          <>
                            <Button
                              type="button"
                              disabled={actionMutation.isPending}
                              onClick={() => actionMutation.mutate({ id: a.id, action: 'accept' })}
                            >
                              <Check className="h-4 w-4" aria-hidden="true" />
                              Accept
                            </Button>
                            <Button
                              type="button"
                              variant="danger"
                              disabled={actionMutation.isPending}
                              onClick={() => actionMutation.mutate({ id: a.id, action: 'reject' })}
                            >
                              <X className="h-4 w-4" aria-hidden="true" />
                              Reject
                            </Button>
                          </>
                        )}
                        {isVet && a.status === 'Accepted' && (
                          <Button
                            type="button"
                            disabled={actionMutation.isPending}
                            onClick={() => actionMutation.mutate({ id: a.id, action: 'complete' })}
                          >
                            <Check className="h-4 w-4" aria-hidden="true" />
                            Mark Completed
                          </Button>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
