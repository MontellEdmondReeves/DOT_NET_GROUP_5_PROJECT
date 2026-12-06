import type {
  AnimalDetailsResponse,
  AnimalInput,
  AnimalRow,
  ApiMessageResponse,
  AppointmentRequestInput,
  AppointmentsResponse,
  AuditLogsResponse,
  AuthUser,
  ClinicInput,
  ClinicRow,
  DashboardResponse,
  FarmInput,
  FarmRow,
  LoginRequest,
  LoginResponse,
  MfaSetupResponse,
  MfaVerifyResponse,
  RecordInput,
  RegisterRequest,
  RegistrationClinic,
  ReportsFilterParams,
  ReportsResponse,
  UserUpdateInput,
  UsersResponse,
  VaccInput,
  VaccinationInput,
  VaccinationsResponse,
  VetsResponse,
} from '../types/api';

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

function buildQuery(params?: Record<string, string | number | undefined | null>): string {
  if (!params) return '';
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  }
  const str = search.toString();
  return str ? `?${str}` : '';
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    // Custom header required for CSRF defense-in-depth on state-changing requests
    ...(method !== 'GET' && method !== 'HEAD' ? { 'X-Requested-With': 'XMLHttpRequest' } : {}),
    ...((options.headers as Record<string, string>) ?? {}),
  };

  const response = await fetch(apiUrl(url), {
    ...options,
    credentials: 'include',
    headers,
  });

  const text = await response.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text };
  }

  if (!response.ok) {
    const obj = data as { message?: string; title?: string; errors?: Record<string, string[]> } | null;
    let message = obj?.message || obj?.title || `Request failed (${response.status})`;
    if (obj?.errors && typeof obj.errors === 'object') {
      const firstErr = Object.values(obj.errors).flat()[0];
      if (firstErr) message = firstErr;
    }
    throw new ApiError(message, response.status, data);
  }

  return data as T;
}

export const apiClient = {
  // Auth & MFA
  me: () => request<AuthUser>('/api/auth/me'),
  login: (body: LoginRequest) =>
    request<LoginResponse>('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  register: (body: RegisterRequest) =>
    request<ApiMessageResponse>('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => request<ApiMessageResponse>('/api/auth/logout', { method: 'POST' }),
  registrationClinics: () => request<RegistrationClinic[]>('/api/auth/clinics'),
  setupMfa: () => request<MfaSetupResponse>('/api/auth/mfa/setup', { method: 'POST' }),
  verifyMfaSetup: (code: string) =>
    request<MfaVerifyResponse>('/api/auth/mfa/verify', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
  challengeMfa: (code: string) =>
    request<AuthUser>('/api/auth/mfa/challenge', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
  disableMfa: (code: string) =>
    request<ApiMessageResponse>('/api/auth/mfa/disable', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),

  // Dashboard
  dashboard: () => request<DashboardResponse>('/api/dashboard'),

  // Farms
  getFarms: () => request<FarmRow[]>('/api/farms'),
  createFarm: (body: FarmInput) =>
    request<{ farmId: number; message: string }>('/api/farms', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateFarm: (id: number, body: FarmInput) =>
    request<ApiMessageResponse>(`/api/farms/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  deleteFarm: (id: number) =>
    request<ApiMessageResponse>(`/api/farms/${id}`, { method: 'DELETE' }),

  // Animals
  getAnimals: (params?: { farmFilter?: number; speciesFilter?: string; search?: string; page?: number; pageSize?: number }) =>
    request<AnimalRow[]>(`/api/animals${buildQuery(params)}`),
  getAnimalsPaged: async (params?: { farmFilter?: number; speciesFilter?: string; search?: string; page?: number; pageSize?: number }) => {
    const url = `/api/animals${buildQuery(params)}`;
    const response = await fetch(apiUrl(url), { credentials: 'include' });
    if (!response.ok) {
      let msg = `Request failed (${response.status})`;
      try {
        const body = (await response.json()) as { message?: string };
        if (body?.message) msg = body.message;
      } catch { /* ignore */ }
      throw new ApiError(msg, response.status);
    }
    const items = (await response.json()) as AnimalRow[];
    const totalCount = Number(response.headers.get('X-Total-Count') ?? items.length);
    return { items, totalCount };
  },
  getAnimalDetails: (id: number) => request<AnimalDetailsResponse>(`/api/animals/${id}`),
  createAnimal: (body: AnimalInput) =>
    request<{ animalId: number; message: string }>('/api/animals', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateAnimal: (id: number, body: AnimalInput) =>
    request<ApiMessageResponse>(`/api/animals/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  deleteAnimal: (id: number) =>
    request<ApiMessageResponse>(`/api/animals/${id}`, { method: 'DELETE' }),
  addRecord: (animalId: number, body: RecordInput) =>
    request<{ recordId: number; message: string }>(`/api/animals/${animalId}/records`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateRecord: (animalId: number, recordId: number, body: RecordInput) =>
    request<ApiMessageResponse>(`/api/animals/${animalId}/records/${recordId}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  addAnimalVaccination: (animalId: number, body: VaccinationInput) =>
    request<{ vaccinationId: number; message: string }>(`/api/animals/${animalId}/vaccinations`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateAnimalVaccination: (animalId: number, vaccinationId: number, body: VaccinationInput) =>
    request<ApiMessageResponse>(`/api/animals/${animalId}/vaccinations/${vaccinationId}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  deleteAnimalVaccination: (animalId: number, vaccinationId: number) =>
    request<ApiMessageResponse>(`/api/animals/${animalId}/vaccinations/${vaccinationId}`, {
      method: 'DELETE',
    }),

  // Vets
  getVets: (params?: { district?: string; sector?: string }) =>
    request<VetsResponse>(`/api/vets${buildQuery(params)}`),
  requestAppointment: (vetId: number, body: AppointmentRequestInput) =>
    request<{ appointmentId: number; message: string }>(`/api/vets/${vetId}/appointments`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  // Appointments
  getAppointments: (params?: { statusFilter?: string; page?: number; pageSize?: number }) =>
    request<AppointmentsResponse>(`/api/appointments${buildQuery(params)}`),
  cancelAppointment: (id: number) =>
    request<ApiMessageResponse>(`/api/appointments/${id}/cancel`, { method: 'POST' }),
  acceptAppointment: (id: number) =>
    request<ApiMessageResponse>(`/api/appointments/${id}/accept`, { method: 'POST' }),
  rejectAppointment: (id: number) =>
    request<ApiMessageResponse>(`/api/appointments/${id}/reject`, { method: 'POST' }),
  completeAppointment: (id: number) =>
    request<ApiMessageResponse>(`/api/appointments/${id}/complete`, { method: 'POST' }),

  // Vaccinations
  getVaccinations: (params?: { tab?: string; species?: string; search?: string }) =>
    request<VaccinationsResponse>(`/api/vaccinations${buildQuery(params)}`),
  createVaccination: (body: VaccInput) =>
    request<{ vaccinationId: number; message: string }>('/api/vaccinations', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateVaccination: (id: number, body: VaccInput) =>
    request<ApiMessageResponse>(`/api/vaccinations/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  deleteVaccination: (id: number) =>
    request<ApiMessageResponse>(`/api/vaccinations/${id}`, { method: 'DELETE' }),

  // Admin
  getClinics: (params?: { search?: string; page?: number; pageSize?: number }) =>
    request<ClinicRow[]>(`/api/admin/clinics${buildQuery(params)}`),
  getClinicsPaged: async (params?: { search?: string; page?: number; pageSize?: number }) => {
    const response = await fetch(apiUrl(`/api/admin/clinics${buildQuery(params)}`), { credentials: 'include' });
    if (!response.ok) throw new ApiError(`Request failed (${response.status})`, response.status);
    const items = (await response.json()) as ClinicRow[];
    const totalCount = Number(response.headers.get('X-Total-Count') ?? items.length);
    return { items, totalCount };
  },
  createClinic: (body: ClinicInput) =>
    request<{ clinicId: number; message: string }>('/api/admin/clinics', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateClinic: (id: number, body: ClinicInput) =>
    request<ApiMessageResponse>(`/api/admin/clinics/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  deleteClinic: (id: number) =>
    request<ApiMessageResponse>(`/api/admin/clinics/${id}`, { method: 'DELETE' }),

  getUsers: (params?: { filter?: string; search?: string; page?: number; pageSize?: number }) =>
    request<UsersResponse>(`/api/admin/users${buildQuery(params)}`),
  getUsersPaged: async (params?: { filter?: string; search?: string; page?: number; pageSize?: number }) => {
    const response = await fetch(apiUrl(`/api/admin/users${buildQuery(params)}`), { credentials: 'include' });
    if (!response.ok) throw new ApiError(`Request failed (${response.status})`, response.status);
    const data = (await response.json()) as UsersResponse;
    const totalCount = Number(response.headers.get('X-Total-Count') ?? data.users.length);
    return { ...data, totalCount };
  },
  verifyUser: (id: number) =>
    request<ApiMessageResponse>(`/api/admin/users/${id}/verify`, { method: 'POST' }),
  revokeUser: (id: number) =>
    request<ApiMessageResponse>(`/api/admin/users/${id}/revoke`, { method: 'POST' }),
  updateUser: (id: number, body: UserUpdateInput) =>
    request<ApiMessageResponse>(`/api/admin/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  deleteUser: (id: number) =>
    request<ApiMessageResponse>(`/api/admin/users/${id}`, { method: 'DELETE' }),
  getAuditLogs: (params?: { page?: number; pageSize?: number; action?: string; search?: string }) =>
    request<AuditLogsResponse>(`/api/admin/audit-logs${buildQuery(params)}`),

  // Reports
  getReports: (params?: ReportsFilterParams) =>
    request<ReportsResponse>(`/api/reports${buildQuery(params as Record<string, string | undefined>)}`),
  exportReportsUrl: (params?: ReportsFilterParams) =>
    apiUrl(`/api/reports/export${buildQuery(params as Record<string, string | undefined>)}`),
};
