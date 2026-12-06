import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Pencil, Plus, Trash2, Trees } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { apiClient, ApiError } from '../api/client';
import { ImigongoPattern } from '../components/Illustrations';
import { PageBanner } from '../components/PageBanner';
import { Modal } from '../components/Pagination';
import { useToast } from '../components/Toast';
import { Button, Card, FormField, Input, Skeleton } from '../components/ui';
import type { FarmRow } from '../types/api';

const farmSchema = z.object({
  farmName: z.string().min(2, 'Please enter the farm name.').max(100),
  district: z.string().min(2, 'Please enter the district.').max(100),
  sector: z.string().min(2, 'Please enter the sector.').max(100),
  cell: z.string().min(2, 'Please enter the cell.').max(100),
  village: z.string().min(2, 'Please enter the village.').max(100),
});

type FarmForm = z.infer<typeof farmSchema>;

export function FarmsPage() {
  const qc = useQueryClient();
  const { showToast } = useToast();
  const [editing, setEditing] = useState<FarmRow | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const { data: farms = [], isLoading } = useQuery({
    queryKey: ['farms'],
    queryFn: apiClient.getFarms,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FarmForm>({ resolver: zodResolver(farmSchema) });

  const openCreate = () => {
    setEditing(null);
    reset({ farmName: '', district: '', sector: '', cell: '', village: '' });
    setModalOpen(true);
  };

  const openEdit = (farm: FarmRow) => {
    setEditing(farm);
    reset({
      farmName: farm.farmName,
      district: farm.district,
      sector: farm.sector,
      cell: farm.cell,
      village: farm.village,
    });
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: (values: FarmForm) =>
      editing
        ? apiClient.updateFarm(editing.farmId, { ...values, farmId: editing.farmId })
        : apiClient.createFarm(values),
    onSuccess: (res) => {
      showToast(res.message);
      setModalOpen(false);
      qc.invalidateQueries({ queryKey: ['farms'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      showToast(err instanceof ApiError ? err.message : 'Could not save farm.', 'error');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiClient.deleteFarm(id),
    onSuccess: (res) => {
      showToast(res.message);
      qc.invalidateQueries({ queryKey: ['farms'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      showToast(err instanceof ApiError ? err.message : 'Could not delete farm.', 'error');
    },
  });

  return (
    <div className="animate-enter space-y-6">
      <PageBanner
        image="/images/herd-pasture.webp"
        title="My Farms"
        subtitle="Register each farm with its Rwanda administrative location so veterinarians can locate your herd."
        action={
          <Button type="button" variant="clay" onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Farm
          </Button>
        }
      />

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
        </div>
      ) : farms.length === 0 ? (
        <Card className="relative overflow-hidden py-12 text-center">
          <ImigongoPattern className="mx-auto mb-3 h-12 w-48 text-[var(--clay)]" />
          <Trees className="mx-auto mb-2 h-10 w-10 text-[var(--primary)]" aria-hidden="true" />
          <h2 className="font-display text-xl font-bold">No farms registered yet</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Add your first farm to start registering animals and booking veterinary visits.
          </p>
          <Button type="button" onClick={openCreate} className="mt-4">
            Add Your First Farm
          </Button>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {farms.map((f) => (
            <Card key={f.farmId} className="flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-display text-xl font-bold">{f.farmName}</h2>
                  <span className="rounded-full bg-[var(--info-soft)] px-3 py-1 text-xs font-bold text-[var(--info)]">
                    {f.animalCount} animals
                  </span>
                </div>
                <p className="mt-2 flex items-center gap-1.5 text-sm text-[var(--muted)]">
                  <MapPin className="h-4 w-4 shrink-0 text-[var(--clay)]" aria-hidden="true" />
                  <span>
                    {f.district} Â· {f.sector} Â· {f.cell} Â· {f.village}
                  </span>
                </p>
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={() => openEdit(f)}>
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  Edit
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  onClick={() => {
                    if (window.confirm(`Delete farm "${f.farmName}"?`)) {
                      deleteMutation.mutate(f.farmId);
                    }
                  }}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Delete
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} title={editing ? 'Edit Farm' : 'Add Farm'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
          <FormField
            id="farm-name"
            label="Farm name"
            helper="A short name you recognize, such as Kigali Hill Farm."
            error={errors.farmName?.message}
          >
            <Input id="farm-name" {...register('farmName')} />
          </FormField>

          <FormField
            id="farm-district"
            label="District"
            helper="Why we ask: helps match your farm with nearby district veterinarians."
            error={errors.district?.message}
          >
            <Input id="farm-district" {...register('district')} />
          </FormField>

          <FormField id="farm-sector" label="Sector" error={errors.sector?.message}>
            <Input id="farm-sector" {...register('sector')} />
          </FormField>

          <FormField id="farm-cell" label="Cell" error={errors.cell?.message}>
            <Input id="farm-cell" {...register('cell')} />
          </FormField>

          <FormField id="farm-village" label="Village" error={errors.village?.message}>
            <Input id="farm-village" {...register('village')} />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save Farm'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
