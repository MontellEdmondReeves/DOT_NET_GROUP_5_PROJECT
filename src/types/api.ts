// TypeScript types matching the exact shapes returned and accepted by
// C:\Users\USER\Downloads\C#\Livestock_Health_App\Controllers\*.cs

export type UserRole = 'Farmer' | 'Veterinarian' | 'Admin';
export type Species = 'Cattle' | 'Goat' | 'Sheep' | 'Pig' | 'Poultry';
export type Sex = 'Male' | 'Female';
export type CaseStatus = 'Open' | 'Under Treatment' | 'Resolved';
export type AppointmentStatus =
  | 'Pending'
  | 'Accepted'
  | 'Completed'
  | 'Rejected'
  | 'Cancelled';
export type VaccinationStatus =
  | 'history'
  | 'completed'
  | 'overdue'
  | 'soon'
  | 'ok';

// ---------- Auth & MFA ----------
export interface AuthUser {
  userId: number;
  fullName: string;
  role: UserRole;
  mfaEnabled: boolean;
  mfaRequired: boolean;
  isVerified?: boolean;
}

export interface LoginResponse {
  requiresMfa: boolean;
  mfaSetupRequired: boolean;
  userId: number;
  fullName: string;
  role: UserRole;
  mfaEnabled: boolean;
  mfaRequired: boolean;
  isVerified?: boolean;
}

export interface MfaSetupResponse {
  secret: string;
  otpauthUri: string;
}

export interface MfaVerifyResponse {
  recoveryCodes: string[];
  message: string;
}

export interface AuditLogRow {
  auditId: number;
  userId: number | null;
  userEmail: string | null;
  action: string;
  entity: string | null;
  ipAddress: string | null;
  success: boolean;
  details: string | null;
  createdAt: string;
}

export interface AuditLogsResponse {
  items: AuditLogRow[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  role: 'Farmer' | 'Veterinarian';
  clinicId?: number | null;
}

export interface RegistrationClinic {
  clinicId: number;
  clinicName: string;
  district: string;
}

// ---------- Dashboard ----------
export interface DashboardAppointmentRow {
  id: number;
  date: string;
  durationMinutes: number;
  status: string;
  tagNumber: string;
  species: string;
  personName: string;
}

export interface DashboardVaccinationRow {
  animalId: number;
  tagNumber: string;
  species: string;
  vaccineName: string;
  dueDate: string;
}

export interface FarmerDashboardResponse {
  fullName: string;
  role: 'Farmer';
  farmCount: number;
  animalCount: number;
  appointments: DashboardAppointmentRow[];
  dueVaccinations: DashboardVaccinationRow[];
}

export interface VetDashboardResponse {
  fullName: string;
  role: 'Veterinarian';
  isVerified: boolean;
  pendingRequests: number;
  appointments: DashboardAppointmentRow[];
  dueVaccinations: DashboardVaccinationRow[];
}

export interface AdminDashboardResponse {
  fullName: string;
  role: 'Admin';
  totalUsers: number;
  farmerCount: number;
  vetCount: number;
  clinicCount: number;
  totalFarms: number;
  totalAnimals: number;
  unverifiedVets: number;
}

export type DashboardResponse =
  | FarmerDashboardResponse
  | VetDashboardResponse
  | AdminDashboardResponse;

// ---------- Farms ----------
export interface FarmRow {
  farmId: number;
  farmName: string;
  district: string;
  sector: string;
  cell: string;
  village: string;
  animalCount: number;
}

export interface FarmInput {
  farmId?: number;
  farmName: string;
  district: string;
  sector: string;
  cell: string;
  village: string;
}

// ---------- Animals ----------
export interface AnimalRow {
  animalId: number;
  farmId: number;
  farmName: string;
  species: string;
  tagNumber: string;
  breed: string | null;
  sex: string | null;
  dateOfBirth: string | null;
  recordCount: number;
  ownerName: string;
  district: string;
}

export interface AnimalInput {
  animalId?: number;
  farmId: number;
  species: Species;
  tagNumber: string;
  breed?: string | null;
  sex?: Sex | null;
  dateOfBirth?: string | null;
}

export interface AnimalInfo {
  animalId: number;
  species: string;
  tagNumber: string;
  breed: string | null;
  sex: string | null;
  dateOfBirth: string | null;
  farmName: string;
  district: string;
  sector: string;
  cell: string;
  village: string;
  ownerName: string;
  ownerPhone: string | null;
}

export interface RecordEntry {
  recordId: number;
  date: string;
  diagnosis: string | null;
  treatment: string | null;
  caseStatus: string | null;
  description: string | null;
  vetId: number | null;
  vetName: string | null;
}

export interface VaccinationEntry {
  id: number;
  vaccineName: string;
  vaccinationDate: string;
  nextDueDate: string | null;
  isLatest: boolean;
}

export interface AnimalAppointment {
  date: string;
  durationMinutes: number;
  status: string;
  detail: string | null;
  vetName: string;
}

export interface AnimalDetailsResponse {
  animal: AnimalInfo;
  records: RecordEntry[];
  vaccinations: VaccinationEntry[];
  appointments: AnimalAppointment[];
}

export interface RecordInput {
  recordId?: number;
  diagnosis: string;
  treatment?: string | null;
  caseStatus: CaseStatus;
  description?: string | null;
}

export interface VaccinationInput {
  vaccinationId?: number;
  vaccineName: string;
  vaccinationDate: string;
  nextDueDate?: string | null;
}

// ---------- Vets & Appointments ----------
export interface VetRow {
  vetId: number;
  fullName: string;
  email: string;
  phone: string | null;
  clinicName: string;
  district: string;
  sector: string;
  cell: string;
  village: string;
}

export interface VetsResponse {
  vets: VetRow[];
  districtOptions: string[];
  sectorOptions: string[];
}

export interface AppointmentRequestInput {
  vetId?: number;
  animalId: number;
  appointmentDate: string;
  durationMinutes: number;
  detail: string;
}

export interface AppointmentItem {
  id: number;
  date: string;
  durationMinutes: number;
  status: string;
  detail: string | null;
  animalId: number;
  tagNumber: string;
  species: string;
  farmerName: string;
  farmerPhone: string | null;
  farmName: string;
  district: string;
  vetName: string;
  vetPhone: string | null;
  clinicName: string | null;
}

export interface AppointmentsResponse {
  appointments: AppointmentItem[];
  statusCounts: Record<string, number>;
  totalCount: number;
}

// ---------- Vaccinations ----------
export interface VaccRow {
  id: number;
  animalId: number;
  tagNumber: string;
  species: string;
  farmName: string;
  ownerName: string;
  vaccineName: string;
  vaccinationDate: string;
  nextDueDate: string | null;
  isLatest: boolean;
  status: VaccinationStatus;
  daysUntilDue: number;
}

export interface VaccinationsResponse {
  rows: VaccRow[];
  counts: Record<string, number>;
}

export interface VaccInput {
  vaccinationId?: number;
  tagNumber?: string | null;
  vaccineName: string;
  vaccinationDate: string;
  nextDueDate?: string | null;
}

// ---------- Admin ----------
export interface ClinicRow {
  clinicId: number;
  clinicName: string;
  district: string;
  sector: string;
  cell: string;
  village: string;
  vetCount: number;
  vetNames: string | null;
}

export interface ClinicInput {
  clinicId?: number;
  clinicName: string;
  district: string;
  sector: string;
  cell: string;
  village: string;
}

export interface UserRow {
  userId: number;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  clinicId: number | null;
  clinicName: string | null;
  isVerified: boolean;
}

export interface UsersResponse {
  users: UserRow[];
  counts: Record<string, number>;
}

export interface UserUpdateInput {
  userId?: number;
  fullName: string;
  phone?: string | null;
  clinicId?: number | null;
  email?: string | null;
  role?: string | null;
}

// ---------- Reports ----------
export interface BreakdownItem {
  label: string;
  count: number;
}

export interface CaseRow {
  date: string;
  animalId: number;
  tagNumber: string;
  species: string;
  district: string;
  diagnosis: string | null;
  treatment: string | null;
  caseStatus: string | null;
  vetName: string | null;
}

export interface ReportsResponse {
  totalCases: number;
  animalsAffected: number;
  openCases: number;
  underTreatment: number;
  resolvedCases: number;
  vaccinationsGiven: number;
  animalsVaccinated: number;
  overdueVaccinations: number;
  bySpecies: BreakdownItem[];
  byDiagnosis: BreakdownItem[];
  byDistrict: BreakdownItem[];
  byStatus: BreakdownItem[];
  cases: CaseRow[];
  casesTruncated: boolean;
  districtOptions: string[];
}

export interface ReportsFilterParams {
  from?: string;
  to?: string;
  species?: string;
  district?: string;
  diagnosis?: string;
  status?: string;
}

export interface ApiMessageResponse {
  message: string;
}
