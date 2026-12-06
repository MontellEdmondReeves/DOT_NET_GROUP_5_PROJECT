import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarPlus, MapPin, Phone, Stethoscope } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { apiClient, ApiError } from '../api/client';
import { PageBanner } from '../components/PageBanner';
import { Modal } from '../components/Pagination';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { Button, Card, FormField, Input, Select, Skeleton } from '../components/ui';
import { validateAppointmentDateTime } from '../lib/validation';
import type { VetRow } from '../types/api';

const LAST_ANIMAL_KEY = 'lh_last_animal_id';
const LAST_VET_KEY = 'lh_last_vet_id';

const requestSchema = z
  .object({
    vetId: z.coerce.number().min(1, 'Please select a veterinarian.'),
    animalId: z.coerce.number().min(1, 'Please select an animal.'),
    appointmentDate: z.string().min(1, 'Please choose a date and time.'),
    durationMinutes: z.coerce.number().min(15).max(240),
    detail: z.string().min(3, 'Please describe the reason for the visit.').max(500),
  })
  .superRefine((v, ctx) => {
    const err = validateAppointmentDateTime(v.appointmentDate);
    if (err) ctx.addIssue({ code: 'custom', path: ['appointmentDate'], message: err });
  });

type RequestForm = z.infer<typeof requestSchema>;

function defaultTomorrowMorning(): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + 1);
  dt.setHours(9, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:00`;
}

export function FindVetPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { showToast } = useToast();

  const [district, setDistrict] = useState('');
  const [sector, setSector] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const { data: vetsData, isLoading } = useQuery({
    queryKey: ['vets', { district, sector }],
    queryFn: () => apiClient.getVets({ district, sector }),
  });

  const { data: animals = [] } = useQuery({
    queryKey: ['animals-options'],
    queryFn: () => apiClient.getAnimals({ page: 1, pageSize: 100 }),
  });

  const vets = vetsData?.vets ?? [];
  const districtOptions = vetsData?.districtOptions ?? [];
  const sectorOptions = vetsData?.sectorOptions ?? [];

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<RequestForm>({
    resolver: zodResolver(requestSchema) as never,
  });

  const openQuickRequest = (vet?: VetRow) => {
    if (animals.length === 0) {
      showToast('Please register an animal first before requesting an appointment.', 'error');
      return;
    }
    if (vets.length === 0) {
      showToast('No verified veterinarians are available right now.', 'error');
      return;
    }

    const savedVet = Number(window.sessionStorage.getItem(LAST_VET_KEY) || 0);
    const savedAnimal = Number(window.sessionStorage.getItem(LAST_ANIMAL_KEY) || 0);
    const defaultVetId = vet?.vetId ?? (vets.some((v) => v.vetId === savedVet) ? savedVet : vets[0].vetId);
    const defaultAnimalId = animals.some((a) => a.animalId === savedAnimal) ? savedAnimal : animals[0].animalId;

    reset({
      vetId: defaultVetId,
      animalId: defaultAnimalId,
      appointmentDate: defaultTomorrowMorning(),
      durationMinutes: 60,
      detail: '',
    });
    setModalOpen(true);
  };

  const requestMutation = useMutation({
    mutationFn: (v: RequestForm) => {
      window.sessionStorage.setItem(LAST_VET_KEY, String(v.vetId));
      window.sessionStorage.setItem(LAST_ANIMAL_KEY, String(v.animalId));
      return apiClient.requestAppointment(v.vetId, {
        vetId: v.vetId,
        animalId: v.animalId,
        appointmentDate: v.appointmentDate,
        durationMinutes: v.durationMinutes,
        detail: v.detail,
      });
    },
    onSuccess: (res) => {
      showToast(res.message);
      setModalOpen(false);
      qc.invalidateQueries({ queryKey: ['appointments'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      navigate('/appointments');
    },
    onError: (err) => showToast(err instanceof ApiError ? err.message : 'Could not request appointment.', 'error'),
  });

  return (
    <div className="animate-enter space-y-6">
      <PageBanner
        image="/images/vet-field.webp"
        title="Find a Veterinarian"
        subtitle="Search verified clinic veterinarians. At the clinic, reception identifies you by your phone number."
        action={
          <Button type="button" variant="clay" onClick={() => openQuickRequest()}>
            <CalendarPlus className="h-4 w-4" aria-hidden="true" />
            Quick Request
          </Button>
        }
      />

      <Card className="flex flex-wrap gap-3 p-4">
        <div className="min-w-[180px] flex-1">
          <label htmlFor="vet-district" className="sr-only">Filter by district</label>
          <Select
            id="vet-district"
            value={district}
            onChange={(e) => {
              setDistrict(e.target.value);
              setSector('');
            }}
          >
            <option value="">All districts</option>
            {districtOptions.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </Select>
        </div>
        <div className="min-w-[180px] flex-1">
          <label htmlFor="vet-sector" className="sr-only">Filter by sector</label>
          <Select
            id="vet-sector"
            value={sector}
            disabled={!district}
            onChange={(e) => setSector(e.target.value)}
          >
            <option value="">All sectors</option>
            {sectorOptions.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>
        </div>
      </Card>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : vets.length === 0 ? (
        <Card className="py-10 text-center">
          <Stethoscope className="mx-auto mb-2 h-10 w-10 text-[var(--primary)]" aria-hidden="true" />
          <p className="font-bold">No verified veterinarians found for this filter.</p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {vets.map((v) => (
            <Card key={v.vetId} className="flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-xl font-bold">{v.fullName}</h2>
                    <p className="text-sm font-bold text-[var(--clay)]">{v.clinicName}</p>
                  </div>
                  <StatusBadge status="verified" label="Verified" />
                </div>
                <p className="flex items-center gap-1.5 text-sm text-[var(--muted)]">
                  <MapPin className="h-4 w-4 shrink-0 text-[var(--primary)]" aria-hidden="true" />
                  <span>{v.district} â†’ {v.sector} â†’ {v.cell}</span>
                </p>
                {v.phone && (
                  <p className="flex items-center gap-1.5 text-sm text-[var(--muted)]">
                    <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{v.phone}</span>
                  </p>
                )}
              </div>
              <Button type="button" onClick={() => openQuickRequest(v)}>
                <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                Request Appointment
              </Button>
            </Card>
          ))}
        </div>
      )}

      {/* One compact form â€” no wizard */}
      <Modal open={modalOpen} title="Request Veterinary Visit" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit((v) => requestMutation.mutate(v))} className="space-y-4">
          <FormField id="req-animal" label="Animal" error={errors.animalId?.message}>
            <Select id="req-animal" {...register('animalId')}>
              {animals.map((a) => (
                <option key={a.animalId} value={a.animalId}>
                  {a.tagNumber} Â· {a.species} ({a.farmName})
                </option>
              ))}
            </Select>
          </FormField>

          <FormField id="req-vet" label="Veterinarian" error={errors.vetId?.message}>
            <Select id="req-vet" {...register('vetId')}>
              {vets.map((v) => (
                <option key={v.vetId} value={v.vetId}>
                  {v.fullName} â€” {v.clinicName} ({v.district})
                </option>
              ))}
            </Select>
          </FormField>

          <FormField
            id="req-date"
            label="Preferred date & time"
            helper="Choose a future date within the next 12 months."
            error={errors.appointmentDate?.message}
          >
            <Input id="req-date" type="datetime-local" {...register('appointmentDate')} />
          </FormField>

          <FormField id="req-dur" label="Duration (minutes)" error={errors.durationMinutes?.message}>
            <Input id="req-dur" type="number" min={15} max={240} {...register('durationMinutes')} />
          </FormField>

          <FormField
            id="req-detail"
            label="Reason for visit"
            helper="Briefly describe symptoms or checkup needed so the vet arrives prepared."
            error={errors.detail?.message}
          >
            <Input id="req-detail" placeholder="e.g. Fever and reduced appetite" {...register('detail')} />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={requestMutation.isPending}>
              {requestMutation.isPending ? 'Sending...' : 'Request Appointment'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
