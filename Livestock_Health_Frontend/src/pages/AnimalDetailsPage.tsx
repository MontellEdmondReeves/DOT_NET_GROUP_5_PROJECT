import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Calendar, Pencil, Plus, Stethoscope, Syringe, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router-dom';
import { z } from 'zod';
import { apiClient, ApiError } from '../api/client';
import { SpeciesAvatar } from '../components/Illustrations';
import { Modal } from '../components/Pagination';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { Button, Card, FormField, Input, Select, Skeleton } from '../components/ui';
import { CASE_STATUS_LIST, validateVaccinationDates } from '../lib/validation';
import type { AuthUser, RecordEntry, VaccinationEntry } from '../types/api';

const recordSchema = z.object({
  diagnosis: z.string().min(2, 'Please enter a diagnosis.').max(200),
  treatment: z.string().max(200).optional(),
  caseStatus: z.enum(['Open', 'Under Treatment', 'Resolved']),
  description: z.string().max(500).optional(),
});

const vaccSchema = z
  .object({
    vaccineName: z.string().min(2, 'Please enter the vaccine name.').max(100),
    vaccinationDate: z.string().min(1, 'Please enter the date given.'),
    nextDueDate: z.string().optional(),
  })
  .superRefine((v, ctx) => {
    const err = validateVaccinationDates(v.vaccinationDate, v.nextDueDate);
    if (err) ctx.addIssue({ code: 'custom', path: ['nextDueDate'], message: err });
  });

type RecordForm = z.infer<typeof recordSchema>;
type VaccForm = z.infer<typeof vaccSchema>;

export function AnimalDetailsPage({ user }: { user: AuthUser }) {
  const { id } = useParams();
  const animalId = Number(id);
  const isVet = user.role === 'Veterinarian';
  const qc = useQueryClient();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'timeline' | 'records' | 'vaccinations' | 'appointments'>('timeline');
  const [recModalOpen, setRecModalOpen] = useState(false);
  const [editingRec, setEditingRec] = useState<RecordEntry | null>(null);
  const [vaccModalOpen, setVaccModalOpen] = useState(false);
  const [editingVacc, setEditingVacc] = useState<VaccinationEntry | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['animal-details', animalId],
    queryFn: () => apiClient.getAnimalDetails(animalId),
    enabled: Number.isFinite(animalId) && animalId > 0,
  });

  const recForm = useForm<RecordForm>({ resolver: zodResolver(recordSchema) });
  const vaccForm = useForm<VaccForm>({ resolver: zodResolver(vaccSchema) });

  const saveRecordMut = useMutation({
    mutationFn: (v: RecordForm) => {
      const payload = {
        recordId: editingRec?.recordId ?? 0,
        diagnosis: v.diagnosis,
        treatment: v.treatment || null,
        caseStatus: v.caseStatus,
        description: v.description || null,
      };
      return editingRec
        ? apiClient.updateRecord(animalId, editingRec.recordId, payload)
        : apiClient.addRecord(animalId, payload);
    },
    onSuccess: (res) => {
      showToast(res.message);
      setRecModalOpen(false);
      qc.invalidateQueries({ queryKey: ['animal-details', animalId] });
    },
    onError: (err) => showToast(err instanceof ApiError ? err.message : 'Could not save record.', 'error'),
  });

  const saveVaccMut = useMutation({
    mutationFn: (v: VaccForm) => {
      const payload = {
        vaccinationId: editingVacc?.id ?? 0,
        vaccineName: v.vaccineName,
        vaccinationDate: v.vaccinationDate,
        nextDueDate: v.nextDueDate || null,
      };
      return editingVacc
        ? apiClient.updateAnimalVaccination(animalId, editingVacc.id, payload)
        : apiClient.addAnimalVaccination(animalId, payload);
    },
    onSuccess: (res) => {
      showToast(res.message);
      setVaccModalOpen(false);
      qc.invalidateQueries({ queryKey: ['animal-details', animalId] });
      qc.invalidateQueries({ queryKey: ['vaccinations'] });
    },
    onError: (err) => showToast(err instanceof ApiError ? err.message : 'Could not save vaccination.', 'error'),
  });

  const deleteVaccMut = useMutation({
    mutationFn: (vaccId: number) => apiClient.deleteAnimalVaccination(animalId, vaccId),
    onSuccess: (res) => {
      showToast(res.message);
      qc.invalidateQueries({ queryKey: ['animal-details', animalId] });
      qc.invalidateQueries({ queryKey: ['vaccinations'] });
    },
    onError: (err) => showToast(err instanceof ApiError ? err.message : 'Could not delete vaccination.', 'error'),
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card className="space-y-3">
        <p role="alert" className="font-bold text-[var(--danger)]">
          Animal not found or you do not have permission to view it.
        </p>
        <Link to="/animals">
          <Button type="button" variant="secondary">Back to Animals</Button>
        </Link>
      </Card>
    );
  }

  const { animal, records, vaccinations, appointments } = data;

  const timelineEvents = [
    ...records.map((r) => ({
      id: `rec-${r.recordId}`,
      date: r.date,
      kind: 'Health Record' as const,
      title: r.diagnosis || 'Diagnosis',
      detail: [r.treatment, r.description, r.vetName ? `Vet: ${r.vetName}` : null].filter(Boolean).join(' · '),
      status: r.caseStatus || 'Open',
      icon: Stethoscope,
    })),
    ...vaccinations.map((v) => ({
      id: `vac-${v.id}`,
      date: v.vaccinationDate,
      kind: 'Vaccination' as const,
      title: v.vaccineName,
      detail: v.nextDueDate ? `Next due: ${new Date(v.nextDueDate).toLocaleDateString()}` : 'Completed dose',
      status: v.nextDueDate && new Date(v.nextDueDate) < new Date() ? 'overdue' : 'ok',
      icon: Syringe,
    })),
    ...appointments.map((a, idx) => ({
      id: `app-${idx}-${a.date}`,
      date: a.date,
      kind: 'Visit' as const,
      title: `Visit with ${a.vetName}`,
      detail: a.detail || `${a.durationMinutes} min`,
      status: a.status,
      icon: Calendar,
    })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return (
    <div className="space-y-6">
      <Link to="/animals" className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--primary)]">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Animals
      </Link>

      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <SpeciesAvatar species={animal.species} />
          <div>
            <h1 className="font-display text-2xl font-bold">
              {animal.tagNumber} · {animal.species}
            </h1>
            <p className="text-sm text-[var(--muted)]">
              {animal.farmName} — {animal.district}, {animal.sector}, {animal.cell}, {animal.village}
            </p>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Breed: {animal.breed || '—'} · Sex: {animal.sex || '—'} · DOB:{' '}
              {animal.dateOfBirth ? new Date(animal.dateOfBirth).toLocaleDateString() : '—'}
            </p>
          </div>
        </div>
        <div className="text-sm">
          <p className="font-bold">Owner: {animal.ownerName}</p>
          <p className="text-xs text-[var(--muted)]">Phone: {animal.ownerPhone || '—'}</p>
        </div>
      </Card>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Animal history sections">
        {(
          [
            ['timeline', `Timeline (${timelineEvents.length})`],
            ['records', `Health Records (${records.length})`],
            ['vaccinations', `Vaccinations (${vaccinations.length})`],
            ['appointments', `Appointments (${appointments.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`min-h-[44px] rounded-full border px-4 py-2 text-sm font-bold transition-colors ${
              tab === key
                ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-ink)]'
                : 'border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-alt)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'timeline' && (
        <Card className="space-y-4">
          <h2 className="font-display text-xl font-bold">Health History Timeline</h2>
          {timelineEvents.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">No history recorded yet for this animal.</p>
          ) : (
            <ol className="relative space-y-5 border-l-2 border-[var(--border)] pl-6">
              {timelineEvents.map((ev) => {
                const Icon = ev.icon;
                return (
                  <li key={ev.id} className="relative">
                    <span className="absolute -left-[35px] top-1 inline-flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--primary)]">
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold uppercase text-[var(--muted)]">
                          {ev.kind} · {new Date(ev.date).toLocaleDateString()}
                        </p>
                        <p className="font-bold">{ev.title}</p>
                        {ev.detail && <p className="text-sm text-[var(--muted)]">{ev.detail}</p>}
                      </div>
                      <StatusBadge status={ev.status} />
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </Card>
      )}

      {tab === 'records' && (
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold">Health Records</h2>
            {isVet && (
              <Button
                type="button"
                onClick={() => {
                  setEditingRec(null);
                  recForm.reset({ diagnosis: '', treatment: '', caseStatus: 'Open', description: '' });
                  setRecModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add Health Record
              </Button>
            )}
          </div>
          {records.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">No health records yet.</p>
          ) : (
            <div className="space-y-3">
              {records.map((r) => (
                <div key={r.recordId} className="rounded-xl border border-[var(--border)] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs text-[var(--muted)]">
                        {new Date(r.date).toLocaleDateString()} · Vet: {r.vetName || '—'}
                      </p>
                      <p className="font-bold">{r.diagnosis}</p>
                      {r.treatment && <p className="text-sm">Treatment: {r.treatment}</p>}
                      {r.description && <p className="mt-1 text-sm text-[var(--muted)]">{r.description}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={r.caseStatus || 'Open'} />
                      {isVet && r.vetId === user.userId && (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => {
                            setEditingRec(r);
                            recForm.reset({
                              diagnosis: r.diagnosis ?? '',
                              treatment: r.treatment ?? '',
                              caseStatus: (r.caseStatus as RecordForm['caseStatus']) ?? 'Open',
                              description: r.description ?? '',
                            });
                            setRecModalOpen(true);
                          }}
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === 'vaccinations' && (
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold">Vaccinations</h2>
            {isVet && (
              <Button
                type="button"
                onClick={() => {
                  setEditingVacc(null);
                  vaccForm.reset({ vaccineName: '', vaccinationDate: '', nextDueDate: '' });
                  setVaccModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add Vaccination
              </Button>
            )}
          </div>
          {vaccinations.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">No vaccinations recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {vaccinations.map((v) => (
                <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] p-4">
                  <div>
                    <p className="font-bold">{v.vaccineName}</p>
                    <p className="text-xs text-[var(--muted)]">
                      Given: {new Date(v.vaccinationDate).toLocaleDateString()} · Next due:{' '}
                      {v.nextDueDate ? new Date(v.nextDueDate).toLocaleDateString() : 'Completed'}
                    </p>
                  </div>
                  {isVet && (
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          setEditingVacc(v);
                          vaccForm.reset({
                            vaccineName: v.vaccineName,
                            vaccinationDate: v.vaccinationDate.slice(0, 10),
                            nextDueDate: v.nextDueDate ? v.nextDueDate.slice(0, 10) : '',
                          });
                          setVaccModalOpen(true);
                        }}
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        onClick={() => {
                          if (window.confirm('Delete this vaccination?')) deleteVaccMut.mutate(v.id);
                        }}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === 'appointments' && (
        <Card className="space-y-3">
          <h2 className="font-display text-xl font-bold">Appointments</h2>
          {appointments.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">No appointments for this animal.</p>
          ) : (
            appointments.map((a, i) => (
              <div key={i} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] p-4">
                <div>
                  <p className="font-bold">
                    {new Date(a.date).toLocaleString()} ({a.durationMinutes} min)
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    Vet: {a.vetName} {a.detail ? `· ${a.detail}` : ''}
                  </p>
                </div>
                <StatusBadge status={a.status} />
              </div>
            ))
          )}
        </Card>
      )}

      {/* Vet Modals */}
      <Modal open={recModalOpen} title={editingRec ? 'Edit Health Record' : 'Add Health Record'} onClose={() => setRecModalOpen(false)}>
        <form onSubmit={recForm.handleSubmit((v) => saveRecordMut.mutate(v))} className="space-y-4">
          <FormField id="rec-diag" label="Diagnosis" error={recForm.formState.errors.diagnosis?.message}>
            <Input id="rec-diag" {...recForm.register('diagnosis')} />
          </FormField>
          <FormField id="rec-treat" label="Treatment (optional)">
            <Input id="rec-treat" {...recForm.register('treatment')} />
          </FormField>
          <FormField id="rec-status" label="Case status">
            <Select id="rec-status" {...recForm.register('caseStatus')}>
              {CASE_STATUS_LIST.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </FormField>
          <FormField id="rec-desc" label="Clinical notes (optional)">
            <Input id="rec-desc" {...recForm.register('description')} />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setRecModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saveRecordMut.isPending}>Save Record</Button>
          </div>
        </form>
      </Modal>

      <Modal open={vaccModalOpen} title={editingVacc ? 'Edit Vaccination' : 'Add Vaccination'} onClose={() => setVaccModalOpen(false)}>
        <form onSubmit={vaccForm.handleSubmit((v) => saveVaccMut.mutate(v))} className="space-y-4">
          <FormField id="av-name" label="Vaccine name" error={vaccForm.formState.errors.vaccineName?.message}>
            <Input id="av-name" {...vaccForm.register('vaccineName')} />
          </FormField>
          <FormField
            id="av-given"
            label="Date given"
            helper="Cannot be in the future."
            error={vaccForm.formState.errors.vaccinationDate?.message}
          >
            <Input id="av-given" type="date" {...vaccForm.register('vaccinationDate')} />
          </FormField>
          <FormField
            id="av-due"
            label="Next due date (optional)"
            helper="Why we ask: sets automatic reminders up to 5 years ahead."
            error={vaccForm.formState.errors.nextDueDate?.message}
          >
            <Input id="av-due" type="date" {...vaccForm.register('nextDueDate')} />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setVaccModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saveVaccMut.isPending}>Save Vaccination</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
