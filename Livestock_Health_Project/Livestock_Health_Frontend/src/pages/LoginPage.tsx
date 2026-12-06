import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { apiClient, ApiError } from '../api/client';
import { ImigongoPattern, IshyoCareLogo } from '../components/Illustrations';
import { CornerSettingsButton } from '../components/CornerSettingsButton';
import { SettingsModal } from '../components/SettingsModal';
import { Button, Card, FormField, Input } from '../components/ui';
import type { AuthUser } from '../types/api';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Please enter your password.'),
});

type LoginForm = z.infer<typeof loginSchema>;

export function LoginPage({ onAuthenticated }: { onAuthenticated: (user: AuthUser) => void }) {
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginForm) => {
    setServerError(null);
    try {
      const res = await apiClient.login(values);
      if (res.requiresMfa) {
        navigate('/mfa-challenge');
        return;
      }
      const user: AuthUser = {
        userId: res.userId,
        fullName: res.fullName,
        role: res.role,
        mfaEnabled: res.mfaEnabled,
        mfaRequired: res.mfaRequired,
        isVerified: res.isVerified,
      };
      onAuthenticated(user);
      if (res.mfaSetupRequired) {
        navigate('/mfa-setup');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to sign in right now.');
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden p-4">
      <img
        src="/images/auth-bg.webp"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#0F291E]/80 via-[#153F2D]/70 to-[#1F6B4A]/65 backdrop-blur-[2px]"
      />
      <div className="animate-enter relative z-10 w-full max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-white hover:underline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to home
          </Link>
          <span className="rounded-xl bg-[var(--surface)]/95 px-3 py-1.5 shadow-sm">
            <IshyoCareLogo />
          </span>
        </div>

        <Card className="relative overflow-hidden p-7">
          <ImigongoPattern className="pointer-events-none absolute right-0 top-0 h-16 w-48 text-[var(--primary)]" />
          <div className="relative z-10">
            <h1 className="font-display text-2xl font-bold">Sign in</h1>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Enter your account email and password to continue.
            </p>

            {serverError && (
              <div role="alert" className="mt-4 rounded-xl bg-[var(--danger-soft)] p-3.5 text-sm font-bold text-[var(--danger)]">
                {serverError}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4" noValidate>
              <FormField id="login-email" label="Email address" error={errors.email?.message}>
                <Input id="login-email" type="email" autoComplete="email" {...register('email')} />
              </FormField>

              <FormField id="login-password" label="Password" error={errors.password?.message}>
                <Input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  {...register('password')}
                />
              </FormField>

              <Button type="submit" disabled={isSubmitting} className="w-full">
                {isSubmitting ? 'Signing in...' : 'Sign In'}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </Button>
            </form>

            <p className="mt-5 text-center text-sm text-[var(--muted)]">
              New here?{' '}
              <Link to="/register" className="font-bold text-[var(--primary)] underline">
                Create an account
              </Link>
            </p>
          </div>
        </Card>
      </div>
      <CornerSettingsButton onClick={() => setSettingsOpen(true)} />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
