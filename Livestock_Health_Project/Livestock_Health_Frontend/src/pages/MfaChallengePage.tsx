import { KeyRound, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiClient, ApiError } from '../api/client';
import { CornerSettingsButton } from '../components/CornerSettingsButton';
import { SettingsModal } from '../components/SettingsModal';
import { Button, Card, FormField, Input } from '../components/ui';
import type { AuthUser } from '../types/api';

export function MfaChallengePage({ onAuthenticated }: { onAuthenticated: (user: AuthUser) => void }) {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const user = await apiClient.challengeMfa(code);
      onAuthenticated(user);
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] p-4">
      <Card className="w-full max-w-md p-7">
        <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]">
          <ShieldCheck className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="font-display text-2xl font-bold">Two-factor verification</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Enter the 6-digit code from your authenticator app, or one of your saved recovery codes.
        </p>

        {error && (
          <div role="alert" className="mt-4 rounded-xl bg-[var(--danger-soft)] p-3.5 text-sm font-bold text-[var(--danger)]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <FormField
            id="mfa-code"
            label="Authenticator or recovery code"
            helper="Why we ask: two-factor authentication protects animal health records from unauthorized access."
          >
            <Input
              id="mfa-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="123456 or XXXXX-XXXXX"
              required
              autoFocus
            />
          </FormField>

          <Button type="submit" disabled={busy} className="w-full">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            {busy ? 'Verifying...' : 'Verify & Continue'}
          </Button>
        </form>

        <p className="mt-5 text-center text-sm">
          <Link to="/login" className="font-bold text-[var(--primary)] underline">
            Back to sign in
          </Link>
        </p>
      </Card>
      <CornerSettingsButton onClick={() => setSettingsOpen(true)} />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
