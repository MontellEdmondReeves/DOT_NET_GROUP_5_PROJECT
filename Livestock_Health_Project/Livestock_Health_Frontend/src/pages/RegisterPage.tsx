import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { apiClient, ApiError } from '../api/client';
import { IshyoCareLogo } from '../components/Illustrations';
import { CornerSettingsButton } from '../components/CornerSettingsButton';
import { SettingsModal } from '../components/SettingsModal';
import { Button, Card, FormField, Input, Select } from '../components/ui';

const registerSchema = z
  .object({
    fullName: z.string().min(2, 'Please enter your full name.'),
    email: z.string().email('Please enter a valid email address.'),
    phone: z.string().min(7, 'Please enter a valid phone number.'),
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    role: z.enum(['Farmer', 'Veterinarian']),
    clinicId: z.string().optional(),
  })
  .refine((d) => d.role !== 'Veterinarian' || (d.clinicId && d.clinicId.length > 0), {
    path: ['clinicId'],
    message: 'Veterinarians must select their clinic.',
  });

type RegisterForm = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const { data: clinics = [] } = useQuery({
    queryKey: ['registration-clinics'],
    queryFn: apiClient.registrationClinics,
    staleTime: 10 * 60 * 1000,
  });

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { role: 'Farmer', clinicId: '' },
  });

  const selectedRole = watch('role');

  const onSubmit = async (values: RegisterForm) => {
    setServerError(null);
    try {
      await apiClient.register({
        fullName: values.fullName,
        email: values.email,
        phone: values.phone,
        password: values.password,
        role: values.role,
        clinicId: values.role === 'Veterinarian' && values.clinicId ? Number(values.clinicId) : null,
      });
      navigate('/login');
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Registration failed.');
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden p-4 py-8">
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
      <div className="animate-enter relative z-10 w-full max-w-lg space-y-4">
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-white hover:underline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to home
          </Link>
          <span className="rounded-xl bg-[var(--surface)]/95 px-3 py-1.5 shadow-sm">
            <IshyoCareLogo />
          </span>
        </div>

        <Card className="p-7">
          <h1 className="font-display text-2xl font-bold">Create your account</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Register to manage your herd or provide veterinary care.
          </p>

          {serverError && (
            <div role="alert" className="mt-4 rounded-xl bg-[var(--danger-soft)] p-3.5 text-sm font-bold text-[var(--danger)]">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4" noValidate>
            <FormField id="reg-name" label="Full name" error={errors.fullName?.message}>
              <Input id="reg-name" autoComplete="name" {...register('fullName')} />
            </FormField>

            <FormField id="reg-email" label="Email address" error={errors.email?.message}>
              <Input id="reg-email" type="email" autoComplete="email" {...register('email')} />
            </FormField>

            <FormField
              id="reg-phone"
              label="Phone number"
              helper="Why we ask: at the clinic, reception identifies you by your phone number—never a booking code."
              error={errors.phone?.message}
            >
              <Input id="reg-phone" type="tel" autoComplete="tel" {...register('phone')} />
            </FormField>

            <FormField
              id="reg-role"
              label="Account role"
              helper="Why we ask: Farmers manage farms and appointments; Veterinarians record diagnoses and vaccinations after admin verification."
              error={errors.role?.message}
            >
              <Select id="reg-role" {...register('role')}>
                <option value="Farmer">Farmer</option>
                <option value="Veterinarian">Veterinarian</option>
              </Select>
            </FormField>

            {selectedRole === 'Veterinarian' && (
              <FormField
                id="reg-clinic"
                label="Veterinary clinic"
                helper="Why we ask: farmers search by clinic location, and an administrator verifies your clinic assignment."
                error={errors.clinicId?.message}
              >
                <Select id="reg-clinic" {...register('clinicId')}>
                  <option value="">-- Select your clinic --</option>
                  {clinics.map((c) => (
                    <option key={c.clinicId} value={c.clinicId}>
                      {c.clinicName} ({c.district})
                    </option>
                  ))}
                </Select>
              </FormField>
            )}

            <FormField
              id="reg-password"
              label="Password"
              helper="Use at least 8 characters."
              error={errors.password?.message}
            >
              <Input
                id="reg-password"
                type="password"
                autoComplete="new-password"
                {...register('password')}
              />
            </FormField>

            <Button type="submit" disabled={isSubmitting} className="w-full">
              {isSubmitting ? 'Creating account...' : 'Create Account'}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-[var(--muted)]">
            Already registered?{' '}
            <Link to="/login" className="font-bold text-[var(--primary)] underline">
              Sign in
            </Link>
          </p>
        </Card>
      </div>
      <CornerSettingsButton onClick={() => setSettingsOpen(true)} />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
