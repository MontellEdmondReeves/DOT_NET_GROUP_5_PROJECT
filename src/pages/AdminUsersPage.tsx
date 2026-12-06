import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Pencil, Search, ShieldOff, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { apiClient, ApiError } from '../api/client';
import { PageBanner } from '../components/PageBanner';
import { Modal, Pagination, useDebouncedValue } from '../components/Pagination';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { Button, Card, FormField, Input, Select, Skeleton } from '../components/ui';
import type { AuthUser, UserRow } from '../types/api';

const FILTERS = ['All', 'Unverified', 'Farmer', 'Veterinarian', 'Admin'] as const;

const userSchema = z.object({
  fullName: z.string().min(2, 'Please enter full name.').max(100),
  phone: z.string().max(20).optional(),
  clinicId: z.string().optional(),
});

type UserForm = z.infer<typeof userSchema>;

export function AdminUsersPage({ user }: { user: AuthUser }) {
  const qc = useQueryClient();
  const { showToast } = useToast();
  const [filter, setFilter] = useState<string>('All');
  const [searchInput, setSearchInput] = useState('');
  const search = useDebouncedValue(searchInput, 300);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [editing, setEditing] = useState<UserRow | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-users', { filter, search, page }],
    queryFn: () => apiClient.getUsersPaged({ filter, search, page, pageSize }),
  });

  const { data: clinics = [] } = useQuery({
    queryKey: ['admin-clinics', 'all'],
    queryFn: () => apiClient.getClinics({ pageSize: 100 }),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UserForm>({ resolver: zodResolver(userSchema) });

  const verifyMut = useMutation({
    mutationFn: ({ id, verify }: { id: number; verify: boolean }) =>
      verify ? apiClient.verifyUser(id) : apiClient.revokeUser(id),
    onSuccess: (res) => {
      showToast(res.message);
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => showToast(err instanceof ApiError ? err.message : 'Action failed.', 'error'),
  });

  const updateMut = useMutation({
    mutationFn: (v: UserForm) =>
      apiClient.updateUser(editing!.userId, {
        userId: editing!.userId,
        fullName: v.fullName,
        phone: v.phone || null,
        clinicId: editing!.role === 'Veterinarian' && v.clinicId ? Number(v.clinicId) : null,
      }),
    onSuccess: (res) => {
      showToast(res.message);
      setEditing(null);
      qc.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (err) => showToast(err instanceof ApiError ? err.message : 'Could not update user.', 'error'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => apiClient.deleteUser(id),
    onSuccess: (res) => {
      showToast(res.message);
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => showToast(err instanceof ApiError ? err.message : 'Could not delete user.', 'error'),
  });

  const users = data?.users ?? [];
  const counts = data?.counts ?? {};
  const totalCount = data?.totalCount ?? 0;

  return (
    <div className="animate-enter space-y-6">
      <PageBanner
        image="/images/africa-livestock.webp"
        title="Users & Vet Verification"
        subtitle="Verify veterinarian credentials before they appear in farmers' clinic search."
      />

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter users">
        {FILTERS.map((f) => {
          const active = filter === f;
          return (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setFilter(f);
                setPage(1);
              }}
              className={`min-h-[44px] rounded-full border px-4 py-2 text-sm font-bold transition-colors ${
                active
                  ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-ink)]'
                  : 'border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-alt)]'
              }`}
            >
              {f} ({counts[f] ?? 0})
            </button>
          );
        })}
      </div>

      <Card className="p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-[var(--muted)]" aria-hidden="true" />
          <label htmlFor="user-search" className="sr-only">Search users</label>
          <Input
            id="user-search"
            className="pl-11"
            placeholder="Search by full name or email..."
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
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : users.length === 0 ? (
        <Card className="py-12 text-center">
          <Users className="mx-auto mb-2 h-10 w-10 text-[var(--primary)]" aria-hidden="true" />
          <p className="font-bold">No users match this filter.</p>
        </Card>
      ) : (
        <>
        <div className="space-y-3">
          {users.map((u) => (
            <Card key={u.userId} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-bold">{u.fullName}</p>
                  <StatusBadge status="info" label={u.role} />
                  {u.role === 'Veterinarian' && (
                    <StatusBadge
                      status={u.isVerified ? 'verified' : 'unverified'}
                      label={u.isVerified ? 'Verified' : 'Unverified'}
                    />
                  )}
                </div>
                <p className="text-xs text-[var(--muted)]">
                  {u.email} Â· {u.phone || 'No phone'}
                  {u.clinicName ? ` Â· Clinic: ${u.clinicName}` : ''}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {u.role === 'Veterinarian' && !u.isVerified && (
                  <Button type="button" onClick={() => verifyMut.mutate({ id: u.userId, verify: true })}>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    Verify
                  </Button>
                )}
                {u.role === 'Veterinarian' && u.isVerified && (
                  <Button type="button" variant="secondary" onClick={() => verifyMut.mutate({ id: u.userId, verify: false })}>
                    <ShieldOff className="h-4 w-4" aria-hidden="true" />
                    Revoke
                  </Button>
                )}
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setEditing(u);
                    reset({
                      fullName: u.fullName,
                      phone: u.phone ?? '',
                      clinicId: u.clinicId ? String(u.clinicId) : '',
                    });
                  }}
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  Edit
                </Button>
                {u.userId !== user.userId && (
                  <Button
                    type="button"
                    variant="danger"
                    onClick={() => {
                      if (window.confirm(`Delete account "${u.fullName}"?`)) deleteMut.mutate(u.userId);
                    }}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
        <Pagination page={page} pageSize={pageSize} totalCount={totalCount} onPageChange={setPage} />
        </>
      )}

      <Modal open={Boolean(editing)} title={`Edit User Â· ${editing?.fullName ?? ''}`} onClose={() => setEditing(null)}>
        <form onSubmit={handleSubmit((v) => updateMut.mutate(v))} className="space-y-4">
          <FormField id="eu-name" label="Full name" error={errors.fullName?.message}>
            <Input id="eu-name" {...register('fullName')} />
          </FormField>
          <FormField id="eu-phone" label="Phone number">
            <Input id="eu-phone" {...register('phone')} />
          </FormField>
          {editing?.role === 'Veterinarian' && (
            <FormField id="eu-clinic" label="Assigned clinic">
              <Select id="eu-clinic" {...register('clinicId')}>
                <option value="">-- Select clinic --</option>
                {clinics.map((c) => (
                  <option key={c.clinicId} value={c.clinicId}>
                    {c.clinicName} ({c.district})
                  </option>
                ))}
              </Select>
            </FormField>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="submit" disabled={updateMut.isPending}>Save Changes</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
