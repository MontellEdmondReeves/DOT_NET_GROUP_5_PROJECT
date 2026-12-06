import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Syringe, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { apiClient, ApiError } from '../api/client';
import { SpeciesAvatar } from '../components/Illustrations';
import { PageBanner } from '../components/PageBanner';
import { Modal, useDebouncedValue } from '../components/Pagination';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { Button, Card, FormField, Input, Select, Skeleton } from '../components/ui';
import { SPECIES_LIST, validateVaccinationDates } from '../lib/validation';
import type { AuthUser, VaccRow } from '../types/api';

const TABS = [
  ['attention', 'Needs action'],
  ['overdue', 'Overdue'],
  ['soon', 'Due soon'],
  ['ok', 'Up to date'],
  ['completed', 'Completed'],
  ['all', 'All current'],
  ['history', 'Previous doses'],
] as const;

const vaccSchema = z
  .object({
    tagNumber: z.string().optional(),
    vaccineName: z.string().min(2, 'Please enter the vaccine name.').max(100),
    vaccinationDate: z.string().min(1, 'Please enter the vaccination date.'),
    nextDueDate: z.string().optional(),
  })
  .superRefine((v, ctx) => {
    const err = validateVaccinationDates(v.vaccinationDate, v.nextDueDate);
    if (err) ctx.addIssue({ code: 'custom', path: ['nextDueDate'], message: err });
  });

type VaccForm = z.infer<typeof vaccSchema>;

export function VaccinationsPage({ user }: { user: AuthUser }) {
  const isVet = user.role === 'Veterinarian';
  const qc = useQueryClient();
  const { showToast } = useToast();

  const [tab, setTab] = useState('attention');
  const [species, setSpecies] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 300);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<VaccRow | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['vaccinations', { tab, species, search: debouncedSearch }],
    queryFn: () => apiClient.getVaccinations({ tab, species, search: debouncedSearch }),
  });

  const rows = data?.rows ?? [];
  const counts = data?.counts ?? {};

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<VaccForm>({ resolver: zodResolver(vaccSchema) });

  const openCreate = () => {
    setEditing(null);
    reset({ tagNumber: '', vaccineName: '', vaccinationDate: '', nextDueDate: '' });
    setModalOpen(true);
  };

  const openEdit = (r: VaccRow) => {
    setEditing(r);
    reset({
      tagNumber: r.tagNumber,
      vaccineName: r.vaccineName,
      vaccinationDate: r.vaccinationDate.slice(0, 10),
      nextDueDate: r.nextDueDate ? r.nextDueDate.slice(0, 10) : '',
    });
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: (v: VaccForm) => {
      const payload = {
        vaccinationId: editing?.id ?? 0,
        tagNumber: editing ? null : v.tagNumber,
        vaccineName: v.vaccineName,
        vaccinationDate: v.vaccinationDate,
        nextDueDate: v.nextDueDate || null,
      };
      return editing ? apiClient.updateVaccination(editing.id, payload) : apiClient.createVaccination(payload);
    },
    onSuccess: (res) => {
      showToast(res.message);
      setModalOpen(false);
      qc.invalidateQueries({ queryKey: ['vaccinations'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => showToast(err instanceof ApiError ? err.message : 'Could not save vaccination.', 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiClient.deleteVaccination(id),
    onSuccess: (res) => {
      showToast(res.message);
      qc.invalidateQueries({ queryKey: ['vaccinations'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => showToast(err instanceof ApiError ? err.message : 'Could not delete vaccination.', 'error'),
  });

  return (
    <div className="animate-enter space-y-6">
      <PageBanner
        image="/images/livestock-care.webp"
        title="Vaccinations"
        subtitle="Track booster schedules so overdue or upcoming doses are never missed."
        action={
          isVet ? (
            <Button type="button" variant="clay" onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Log Vaccination
            </Button>
          ) : undefined
        }
      />

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Vaccination status filters">
        {TABS.map(([key, label]) => {
          const count =
            key === 'attention' ? (counts.overdue ?? 0) + (counts.soon ?? 0) : counts[key] ?? 0;
          const active = tab === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(key)}
              className={`min-h-[44px] rounded-full border px-4 py-2 text-sm font-bold transition-colors ${
                active
                  ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-ink)]'
                  : 'border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-alt)]'
              }`}
            >
              {label} ({count})
            </button>
          );
        })}
      </div>

      <Card className="flex flex-wrap gap-3 p-4">
        <div className="min-w-[160px]">
          <label htmlFor="vacc-species" className="sr-only">Filter by species</label>
          <Select id="vacc-species" value={species} onChange={(e) => setSpecies(e.target.value)}>
            <option value="">All species</option>
            {SPECIES_LIST.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>
        </div>
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-[var(--muted)]" aria-hidden="true" />
          <label htmlFor="vacc-search" className="sr-only">Search tag or vaccine</label>
          <Input
            id="vacc-search"
            className="pl-11"
            placeholder="Search by tag number or vaccine..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
      </Card>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : rows.length === 0 ? (
        <Card className="py-12 text-center">
          <Syringe className="mx-auto mb-2 h-10 w-10 text-[var(--primary)]" aria-hidden="true" />
          <p className="font-bold">No vaccination records match this filter.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {rows.map((r) => {
            const label =
              r.status === 'overdue'
                ? 'Overdue'
                : r.status === 'soon'
                  ? `Due in ${r.daysUntilDue}d`
                  : r.status === 'ok'
                    ? 'Healthy'
                    : r.status === 'completed'
                      ? 'Completed'
                      : 'History';
            return (
              <Card key={r.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div className="flex items-center gap-3">
                  <SpeciesAvatar species={r.species} />
                  <div>
                    <Link to={`/animals/${r.animalId}`} className="font-bold text-[var(--primary)] underline">
                      {r.tagNumber} Â· {r.vaccineName}
                    </Link>
                    <p className="text-xs text-[var(--muted)]">
                      {r.farmName} Â· Given {new Date(r.vaccinationDate).toLocaleDateString()} Â· Next due{' '}
                      {r.nextDueDate ? new Date(r.nextDueDate).toLocaleDateString() : 'Completed'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={r.status} label={label} />
                  {isVet && (
                    <>
                      <Button type="button" variant="secondary" onClick={() => openEdit(r)}>
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        onClick={() => {
                          if (window.confirm('Delete this vaccination?')) deleteMutation.mutate(r.id);
                        }}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} title={editing ? 'Edit Vaccination' : 'Log Vaccination'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
          {!editing && (
            <FormField id="v-tag" label="Animal tag number" error={errors.tagNumber?.message}>
              <Input id="v-tag" required {...register('tagNumber')} />
            </FormField>
          )}
          <FormField id="v-name" label="Vaccine name" error={errors.vaccineName?.message}>
            <Input id="v-name" {...register('vaccineName')} />
          </FormField>
          <FormField
            id="v-given"
            label="Date given"
            helper="Cannot be in the future."
            error={errors.vaccinationDate?.message}
          >
            <Input id="v-given" type="date" {...register('vaccinationDate')} />
          </FormField>
          <FormField
            id="v-due"
            label="Next due date (optional)"
            helper="Why we ask: due dates trigger automatic reminders up to 5 years ahead."
            error={errors.nextDueDate?.message}
          >
            <Input id="v-due" type="date" {...register('nextDueDate')} />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saveMutation.isPending}>Save Vaccination</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
