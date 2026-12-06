import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query';
import { lazy, Suspense, useCallback, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { apiClient, ApiError } from './api/client';
import { ToastProvider } from './components/Toast';
import { Skeleton } from './components/ui';
import { useIdleSession } from './hooks/useIdleSession';
import { PreferencesProvider, usePreferences } from './hooks/usePreferences';
import { LandingPage } from './pages/LandingPage';
import type { AuthUser, UserRole } from './types/api';

const AppLayout = lazy(() => import('./components/AppLayout').then((m) => ({ default: m.AppLayout })));
const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage })));
const MfaChallengePage = lazy(() => import('./pages/MfaChallengePage').then((m) => ({ default: m.MfaChallengePage })));
const MfaSetupPage = lazy(() => import('./pages/MfaSetupPage').then((m) => ({ default: m.MfaSetupPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const FarmsPage = lazy(() => import('./pages/FarmsPage').then((m) => ({ default: m.FarmsPage })));
const AnimalsPage = lazy(() => import('./pages/AnimalsPage').then((m) => ({ default: m.AnimalsPage })));
const AnimalDetailsPage = lazy(() => import('./pages/AnimalDetailsPage').then((m) => ({ default: m.AnimalDetailsPage })));
const FindVetPage = lazy(() => import('./pages/FindVetPage').then((m) => ({ default: m.FindVetPage })));
const AppointmentsPage = lazy(() => import('./pages/AppointmentsPage').then((m) => ({ default: m.AppointmentsPage })));
const VaccinationsPage = lazy(() => import('./pages/VaccinationsPage').then((m) => ({ default: m.VaccinationsPage })));
const ReportsPage = lazy(() => import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const AdminClinicsPage = lazy(() => import('./pages/AdminClinicsPage').then((m) => ({ default: m.AdminClinicsPage })));
const AdminUsersPage = lazy(() => import('./pages/AdminUsersPage').then((m) => ({ default: m.AdminUsersPage })));
const AdminAuditLogPage = lazy(() => import('./pages/AdminAuditLogPage').then((m) => ({ default: m.AdminAuditLogPage })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      gcTime: 10 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: (count, err) => {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) return false;
        return count < 1;
      },
    },
  },
});

function Protected({
  user,
  isLoading,
  roles,
  isPaused,
  onLogout,
  children,
}: {
  user: AuthUser | null | undefined;
  isLoading: boolean;
  roles?: UserRole[];
  isPaused: boolean;
  onLogout: () => void;
  children: ReactNode;
}) {
  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-8">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-44 w-full" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (user.mfaRequired && !user.mfaEnabled) return <Navigate to="/mfa-setup" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return (
    <AppLayout user={user} isIdlePaused={isPaused} onLogout={onLogout}>
      {children}
    </AppLayout>
  );
}

function AppRoutes() {
  const qc = useQueryClient();
  const { setUserKey } = usePreferences();

  const { data: user, isLoading } = useQuery<AuthUser | null>({
    queryKey: ['auth-me'],
    queryFn: async () => {
      try {
        const u = await apiClient.me();
        setUserKey(u.userId);
        return u;
      } catch (err) {
        if (err instanceof ApiError && (err.status === 401 || err.status >= 500 || err.status === 404)) {
          setUserKey(null);
          return null;
        }
        setUserKey(null);
        return null;
      }
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const handleLogout = useCallback(async () => {
    try {
      await apiClient.logout();
    } catch {
      // ignore if already signed out
    }
    setUserKey(null);
    qc.setQueryData(['auth-me'], null);
    qc.clear();
  }, [qc, setUserKey]);

  const { isPaused } = useIdleSession({
    enabled: Boolean(user),
    onSignOut: handleLogout,
  });

  const handleAuthenticated = (nextUser: AuthUser) => {
    setUserKey(nextUser.userId);
    qc.setQueryData(['auth-me'], nextUser);
  };

  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl space-y-4 p-8">
          <Skeleton className="h-12 w-52" />
          <Skeleton className="h-40 w-full" />
        </div>
      }
    >
      <Routes>
        <Route path="/" element={user ? <Navigate to="/dashboard" replace /> : <LandingPage />} />
        <Route
          path="/login"
          element={user ? <Navigate to="/dashboard" replace /> : <LoginPage onAuthenticated={handleAuthenticated} />}
        />
        <Route path="/register" element={user ? <Navigate to="/dashboard" replace /> : <RegisterPage />} />
        <Route path="/mfa-challenge" element={<MfaChallengePage onAuthenticated={handleAuthenticated} />} />

        <Route
          path="/mfa-setup"
          element={
            user ? (
              <AppLayout user={user} isIdlePaused={isPaused} onLogout={handleLogout}>
                <MfaSetupPage user={user} onUserUpdated={handleAuthenticated} />
              </AppLayout>
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route
          path="/dashboard"
          element={
            <Protected user={user} isLoading={isLoading} isPaused={isPaused} onLogout={handleLogout}>
              {user && <DashboardPage user={user} />}
            </Protected>
          }
        />
        <Route
          path="/farms"
          element={
            <Protected user={user} isLoading={isLoading} roles={['Farmer']} isPaused={isPaused} onLogout={handleLogout}>
              <FarmsPage />
            </Protected>
          }
        />
        <Route
          path="/animals"
          element={
            <Protected user={user} isLoading={isLoading} roles={['Farmer', 'Veterinarian']} isPaused={isPaused} onLogout={handleLogout}>
              {user && <AnimalsPage user={user} />}
            </Protected>
          }
        />
        <Route
          path="/animals/:id"
          element={
            <Protected user={user} isLoading={isLoading} roles={['Farmer', 'Veterinarian']} isPaused={isPaused} onLogout={handleLogout}>
              {user && <AnimalDetailsPage user={user} />}
            </Protected>
          }
        />
        <Route
          path="/vets"
          element={
            <Protected user={user} isLoading={isLoading} roles={['Farmer']} isPaused={isPaused} onLogout={handleLogout}>
              <FindVetPage />
            </Protected>
          }
        />
        <Route
          path="/appointments"
          element={
            <Protected user={user} isLoading={isLoading} roles={['Farmer', 'Veterinarian']} isPaused={isPaused} onLogout={handleLogout}>
              {user && <AppointmentsPage user={user} />}
            </Protected>
          }
        />
        <Route
          path="/vaccinations"
          element={
            <Protected user={user} isLoading={isLoading} roles={['Farmer', 'Veterinarian']} isPaused={isPaused} onLogout={handleLogout}>
              {user && <VaccinationsPage user={user} />}
            </Protected>
          }
        />
        <Route
          path="/reports"
          element={
            <Protected user={user} isLoading={isLoading} roles={['Veterinarian', 'Admin']} isPaused={isPaused} onLogout={handleLogout}>
              <ReportsPage />
            </Protected>
          }
        />
        <Route
          path="/admin/clinics"
          element={
            <Protected user={user} isLoading={isLoading} roles={['Admin']} isPaused={isPaused} onLogout={handleLogout}>
              <AdminClinicsPage />
            </Protected>
          }
        />
        <Route
          path="/admin/users"
          element={
            <Protected user={user} isLoading={isLoading} roles={['Admin']} isPaused={isPaused} onLogout={handleLogout}>
              {user && <AdminUsersPage user={user} />}
            </Protected>
          }
        />
        <Route
          path="/admin/audit-logs"
          element={
            <Protected user={user} isLoading={isLoading} roles={['Admin']} isPaused={isPaused} onLogout={handleLogout}>
              <AdminAuditLogPage />
            </Protected>
          }
        />

        <Route path="*" element={<Navigate to={user ? '/dashboard' : '/'} replace />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <PreferencesProvider>
        <ToastProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </ToastProvider>
      </PreferencesProvider>
    </QueryClientProvider>
  );
}
