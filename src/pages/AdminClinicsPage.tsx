import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, MapPin, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { apiClient, ApiError } from '../api/client';
import { PageBanner } from '../components/PageBanner';
import { Modal, Pagination, useDebouncedValue } from '../components/Pagination';
import { useToast } from '../components/Toast';
import { Button, Card, FormField, Input, Skeleton } from '../components/ui';
import type { ClinicRow } from '../types/api';

const clinicSchema = z.object({
  clinicName: z.string().min(2, 'Please enter the clinic name.').max(100),
  district: z.string().min(2, 'Please enter the district.').max(100),
  sector: z.string().min(2, 'Please enter the sector.').max(100),
  cell: z.string().min(2, 'Please enter the cell.').max(100),
  village: z.string().min(2, 'Please enter the village.').max(100),
});

type ClinicForm = z.infer<typeof clinicSchema>;

export function AdminClinicsPage() {
  const qc = useQueryClient();
  const { showToast } = useToast();
  const [searchInput, setSearchInput] = useState('');
  const search = useDebouncedValue(searchInput, 300);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ClinicRow | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-clinics', { search, page }],
    queryFn: () => apiClient.getClinicsPaged({ search, page, pageSize }),
  });

  const clinics = data?.items ?? [];
  const totalCount = data?.totalCount ?? 0;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ClinicForm>({ resolver: zodResolver(clinicSchema) });

  const openCreate = () => {
    setEditing(null);
    reset({ clinicName: '', district: '', sector: '', cell: '', village: '' });
    setModalOpen(true);
  };

  const openEdit = (c: ClinicRow) => {
    setEditing(c);
    reset({
      clinicName: c.clinicName,
      district: c.district,
      sector: c.sector,
      cell: c.cell,
      village: c.village,
    });
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: (v: ClinicForm) =>
      editing
        ? apiClient.updateClinic(editing.clinicId, { ...v, clinicId: editing.clinicId })
        : apiClient.createClinic(v),
    onSuccess: (res) => {
      showToast(res.message);
      setModalOpen(false);
      qc.invalidateQueries({ queryKey: ['admin-clinics'] });
      qc.invalidateQueries({ queryKey: ['registration-clinics'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => showToast(err instanceof ApiError ? err.message : 'Could not save clinic.', 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiClient.deleteClinic(id),
    onSuccess: (res) => {
      showToast(res.message);
      qc.invalidateQueries({ queryKey: ['admin-clinics'] });
      qc.invalidateQueries({ queryKey: ['registration-clinics'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => showToast(err instanceof ApiError ? err.message : 'Could not delete clinic.', 'error'),
  });

  return (
    <div className="animate-enter space-y-6">
      <PageBanner
        image="/images/vet-field.webp"
        title="Veterinary Clinics"
        subtitle="Manage approved clinics. Farmers search veterinarians by clinic district and sector."
        action={
          <Button type="button" variant="clay" onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Clinic
          </Button>
        }
      />

      <Card className="p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-[var(--muted)]" aria-hidden="true" />
          <label htmlFor="clinic-search" className="sr-only">Search clinics</label>
          <Input
            id="clinic-search"
            className="pl-11"
            placeholder="Search clinic name, district, or sector..."
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </Card>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : clinics.length === 0 ? (
        <Card className="py-12 text-center">
          <Building2 className="mx-auto mb-2 h-10 w-10 text-[var(--primary)]" aria-hidden="true" />
          <p className="font-bold">No clinics found.</p>
        </Card>
      ) : (
        <>
        <div className="grid gap-4 md:grid-cols-2">
          {clinics.map((c) => (
            <Card key={c.clinicId} className="flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-display text-xl font-bold">{c.clinicName}</h2>
                  <span className="rounded-full bg-[var(--info-soft)] px-3 py-1 text-xs font-bold text-[var(--info)]">
                    {c.vetCount} vets
                  </span>
                </div>
                <p className="flex items-center gap-1.5 text-sm text-[var(--muted)]">
                  <MapPin className="h-4 w-4 shrink-0 text-[var(--clay)]" aria-hidden="true" />
                  <span>{c.district} Â· {c.sector} Â· {c.cell} Â· {c.village}</span>
                </p>
                {c.vetNames && <p className="text-xs text-[var(--muted)]">Assigned: {c.vetNames}</p>}
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={() => openEdit(c)}>
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  Edit
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  onClick={() => {
                    if (window.confirm(`Delete clinic "${c.clinicName}"?`)) deleteMutation.mutate(c.clinicId);
                  }}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Delete
                </Button>
              </div>
            </Card>
          ))}
        </div>
        <Pagination page={page} pageSize={pageSize} totalCount={totalCount} onPageChange={setPage} />
        </>
      )}

      <Modal open={modalOpen} title={editing ? 'Edit Clinic' : 'Add Clinic'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
          <FormField id="cl-name" label="Clinic name" error={errors.clinicName?.message}>
            <Input id="cl-name" {...register('clinicName')} />
          </FormField>
          <FormField
            id="cl-dist"
            label="District"
            helper="Why we ask: used by farmers when searching for nearby veterinarians."
            error={errors.district?.message}
          >
            <Input id="cl-dist" {...register('district')} />
          </FormField>
          <FormField id="cl-sec" label="Sector" error={errors.sector?.message}>
            <Input id="cl-sec" {...register('sector')} />
          </FormField>
          <FormField id="cl-cell" label="Cell" error={errors.cell?.message}>
            <Input id="cl-cell" {...register('cell')} />
          </FormField>
          <FormField id="cl-vil" label="Village" error={errors.village?.message}>
            <Input id="cl-vil" {...register('village')} />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saveMutation.isPending}>Save Clinic</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
