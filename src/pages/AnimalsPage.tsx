import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronUp, Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { apiClient, ApiError } from '../api/client';
import { ImigongoPattern, SpeciesAvatar } from '../components/Illustrations';
import { PageBanner } from '../components/PageBanner';
import { Modal, Pagination, useDebouncedValue } from '../components/Pagination';
import { useToast } from '../components/Toast';
import { Button, Card, FormField, Input, Select, Skeleton } from '../components/ui';
import { SEX_LIST, SPECIES_LIST, validateAnimalDob } from '../lib/validation';
import type { AnimalRow, AuthUser } from '../types/api';

const animalSchema = z
  .object({
    farmId: z.coerce.number().min(1, 'Please select a farm.'),
    species: z.enum(['Cattle', 'Goat', 'Sheep', 'Pig', 'Poultry']),
    tagNumber: z.string().min(1, 'Tag number is required.').max(50),
    breed: z.string().max(50).optional(),
    sex: z.enum(['', 'Male', 'Female']).optional(),
    dateOfBirth: z.string().optional(),
  })
  .superRefine((val, ctx) => {
    const dobErr = validateAnimalDob(val.dateOfBirth, val.species);
    if (dobErr) ctx.addIssue({ code: 'custom', path: ['dateOfBirth'], message: dobErr });
  });

type AnimalForm = z.infer<typeof animalSchema>;

export function AnimalsPage({ user }: { user: AuthUser }) {
  const isFarmer = user.role === 'Farmer';
  const qc = useQueryClient();
  const { showToast } = useToast();

  const [farmFilter, setFarmFilter] = useState(0);
  const [speciesFilter, setSpeciesFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AnimalRow | null>(null);

  const pageSize = 20;

  const { data: farms = [] } = useQuery({
    queryKey: ['farms'],
    queryFn: apiClient.getFarms,
    enabled: isFarmer,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['animals', { farmFilter, speciesFilter, search: debouncedSearch, page }],
    queryFn: () =>
      apiClient.getAnimalsPaged({
        farmFilter: isFarmer ? farmFilter : undefined,
        speciesFilter: isFarmer ? speciesFilter : undefined,
        search: !isFarmer ? debouncedSearch : undefined,
        page,
        pageSize,
      }),
    enabled: isFarmer || debouncedSearch.trim().length > 0,
  });

  const animals = data?.items ?? [];
  const totalCount = data?.totalCount ?? 0;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AnimalForm>({
    resolver: zodResolver(animalSchema) as never,
  });

  const openCreate = () => {
    if (farms.length === 0) {
      showToast('Please register a farm first before adding an animal.', 'error');
      return;
    }
    setEditing(null);
    reset({
      farmId: farms[0].farmId,
      species: 'Cattle',
      tagNumber: '',
      breed: '',
      sex: '',
      dateOfBirth: '',
    });
    setModalOpen(true);
  };

  const openEdit = (a: AnimalRow) => {
    setEditing(a);
    reset({
      farmId: a.farmId,
      species: a.species as AnimalForm['species'],
      tagNumber: a.tagNumber,
      breed: a.breed ?? '',
      sex: (a.sex as AnimalForm['sex']) ?? '',
      dateOfBirth: a.dateOfBirth ? a.dateOfBirth.slice(0, 10) : '',
    });
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: (v: AnimalForm) => {
      const payload = {
        animalId: editing?.animalId ?? 0,
        farmId: v.farmId,
        species: v.species,
        tagNumber: v.tagNumber,
        breed: v.breed || null,
        sex: v.sex ? (v.sex as 'Male' | 'Female') : null,
        dateOfBirth: v.dateOfBirth || null,
      };
      return editing ? apiClient.updateAnimal(editing.animalId, payload) : apiClient.createAnimal(payload);
    },
    onSuccess: (res) => {
      showToast(res.message);
      setModalOpen(false);
      qc.invalidateQueries({ queryKey: ['animals'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['farms'] });
    },
    onError: (err) => showToast(err instanceof ApiError ? err.message : 'Could not save animal.', 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiClient.deleteAnimal(id),
    onSuccess: (res) => {
      showToast(res.message);
      qc.invalidateQueries({ queryKey: ['animals'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['farms'] });
    },
    onError: (err) => showToast(err instanceof ApiError ? err.message : 'Could not delete animal.', 'error'),
  });

  return (
    <div className="animate-enter space-y-6">
      <PageBanner
        image="/images/herd-pasture.webp"
        title={isFarmer ? 'My Animals' : 'Animal Search'}
        subtitle={
          isFarmer
            ? 'Each animal has a unique tag number for tracking treatments and vaccinations.'
            : 'Search by animal tag number to view medical records and vaccination history.'
        }
        action={
          isFarmer ? (
            <Button type="button" variant="clay" onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Animal
            </Button>
          ) : undefined
        }
      />

      <Card className="flex flex-wrap items-center gap-3 p-4">
        {isFarmer ? (
          <>
            <div className="min-w-[180px] flex-1">
              <label htmlFor="animal-farm-filter" className="sr-only">Filter by farm</label>
              <Select
                id="animal-farm-filter"
                value={farmFilter}
                onChange={(e) => {
                  setFarmFilter(Number(e.target.value));
                  setPage(1);
                }}
              >
                <option value={0}>All farms</option>
                {farms.map((f) => (
                  <option key={f.farmId} value={f.farmId}>
                    {f.farmName}
                  </option>
                ))}
              </Select>
            </div>
            <div className="min-w-[160px] flex-1">
              <label htmlFor="animal-species-filter" className="sr-only">Filter by species</label>
              <Select
                id="animal-species-filter"
                value={speciesFilter}
                onChange={(e) => {
                  setSpeciesFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All species</option>
                {SPECIES_LIST.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </div>
          </>
        ) : (
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-[var(--muted)]" aria-hidden="true" />
            <label htmlFor="vet-tag-search" className="sr-only">Search by tag number</label>
            <Input
              id="vet-tag-search"
              className="pl-11"
              placeholder="Enter animal tag number..."
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
            />
          </div>
        )}
      </Card>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : animals.length === 0 ? (
        <Card className="relative overflow-hidden py-12 text-center">
          <ImigongoPattern className="mx-auto mb-3 h-12 w-48 text-[var(--primary)]" />
          <h2 className="font-display text-xl font-bold">
            {isFarmer ? 'No animals yet' : 'Search by tag number'}
          </h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {isFarmer
              ? 'Add your first animal to start its health record.'
              : 'Type an animal tag number above to inspect its records.'}
          </p>
        </Card>
      ) : (
        <>
          {/* Mobile compact cards with expandable secondary details */}
          <div className="space-y-3 md:hidden">
            {animals.map((a) => {
              const expanded = expandedId === a.animalId;
              return (
                <Card key={a.animalId} className="space-y-3 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <SpeciesAvatar species={a.species} />
                      <div>
                        <p className="font-bold">{a.tagNumber}</p>
                        <p className="text-xs text-[var(--muted)]">
                          {a.species} Â· {a.farmName}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : a.animalId)}
                      aria-expanded={expanded}
                      aria-label="Toggle animal details"
                      className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)]"
                    >
                      {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </button>
                  </div>

                  {expanded && (
                    <div className="space-y-1 border-t border-[var(--border)] pt-2 text-xs text-[var(--muted)]">
                      <p>Breed: {a.breed || 'â€”'} Â· Sex: {a.sex || 'â€”'}</p>
                      <p>DOB: {a.dateOfBirth ? new Date(a.dateOfBirth).toLocaleDateString() : 'â€”'}</p>
                      {!isFarmer && <p>Owner: {a.ownerName} ({a.district})</p>}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <Link to={`/animals/${a.animalId}`} className="flex-1">
                      <Button type="button" className="w-full">
                        <Eye className="h-4 w-4" aria-hidden="true" />
                        Profile
                      </Button>
                    </Link>
                    {isFarmer && (
                      <>
                        <Button type="button" variant="secondary" onClick={() => openEdit(a)}>
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="danger"
                          onClick={() => {
                            if (window.confirm(`Delete animal ${a.tagNumber}?`)) deleteMutation.mutate(a.animalId);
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

          {/* Desktop table */}
          <Card className="hidden overflow-x-auto p-0 md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border)] bg-[var(--surface-alt)] text-xs uppercase text-[var(--muted)]">
                <tr>
                  <th className="px-4 py-3">Animal</th>
                  <th className="px-4 py-3">Breed / Sex</th>
                  <th className="px-4 py-3">Farm</th>
                  <th className="px-4 py-3">{isFarmer ? 'Records' : 'Owner / District'}</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {animals.map((a) => (
                  <tr key={a.animalId} className="hover:bg-[var(--surface-alt)]/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <SpeciesAvatar species={a.species} />
                        <div>
                          <p className="font-bold">{a.tagNumber}</p>
                          <p className="text-xs text-[var(--muted)]">{a.species}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[var(--muted)]">
                      {a.breed || 'â€”'} Â· {a.sex || 'â€”'}
                    </td>
                    <td className="px-4 py-3">{a.farmName}</td>
                    <td className="px-4 py-3">
                      {isFarmer ? `${a.recordCount} entries` : `${a.ownerName} (${a.district})`}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Link to={`/animals/${a.animalId}`}>
                          <Button type="button" variant="secondary">
                            <Eye className="h-4 w-4" aria-hidden="true" />
                            Details
                          </Button>
                        </Link>
                        {isFarmer && (
                          <>
                            <Button type="button" variant="secondary" onClick={() => openEdit(a)}>
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                              Edit
                            </Button>
                            <Button
                              type="button"
                              variant="danger"
                              onClick={() => {
                                if (window.confirm(`Delete animal ${a.tagNumber}?`)) deleteMutation.mutate(a.animalId);
                              }}
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <Pagination page={page} pageSize={pageSize} totalCount={totalCount} onPageChange={setPage} />
        </>
      )}

      <Modal open={modalOpen} title={editing ? 'Edit Animal' : 'Register Animal'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
          <FormField id="an-farm" label="Farm" error={errors.farmId?.message}>
            <Select id="an-farm" {...register('farmId')}>
              {farms.map((f) => (
                <option key={f.farmId} value={f.farmId}>
                  {f.farmName}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField id="an-species" label="Species" error={errors.species?.message}>
            <Select id="an-species" {...register('species')}>
              {SPECIES_LIST.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField
            id="an-tag"
            label="Ear tag / unique ID"
            helper="Why we ask: veterinarians use this unique tag to locate the animal's medical record."
            error={errors.tagNumber?.message}
          >
            <Input id="an-tag" {...register('tagNumber')} />
          </FormField>

          <FormField id="an-breed" label="Breed (optional)" error={errors.breed?.message}>
            <Input id="an-breed" {...register('breed')} />
          </FormField>

          <FormField id="an-sex" label="Sex (optional)" error={errors.sex?.message}>
            <Select id="an-sex" {...register('sex')}>
              <option value="">-- Optional --</option>
              {SEX_LIST.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField
            id="an-dob"
            label="Date of birth (optional)"
            helper="Cannot be in the future or exceed realistic age for the selected species."
            error={errors.dateOfBirth?.message}
          >
            <Input id="an-dob" type="date" {...register('dateOfBirth')} />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save Animal'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
