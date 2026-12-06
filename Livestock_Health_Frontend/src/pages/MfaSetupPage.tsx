import { CheckCircle2, Copy, ShieldAlert, ShieldCheck } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient, ApiError } from '../api/client';
import { Button, Card, FormField, Input } from '../components/ui';
import type { AuthUser, MfaSetupResponse } from '../types/api';

export function MfaSetupPage({
  user,
  onUserUpdated,
}: {
  user: AuthUser;
  onUserUpdated: (user: AuthUser) => void;
}) {
  const navigate = useNavigate();
  const [setupData, setSetupData] = useState<MfaSetupResponse | null>(null);
  const [code, setCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const startSetup = async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await apiClient.setupMfa();
      setSetupData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not start MFA setup.');
    } finally {
      setBusy(false);
    }
  };

  const verifySetup = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await apiClient.verifyMfaSetup(code);
      setRecoveryCodes(res.recoveryCodes);
      onUserUpdated({ ...user, mfaEnabled: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Invalid code.');
    } finally {
      setBusy(false);
    }
  };

  const disableMfa = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await apiClient.disableMfa(code);
      onUserUpdated({ ...user, mfaEnabled: false });
      setCode('');
      setSetupData(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not disable MFA.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Two-Factor Authentication (2FA)</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {user.mfaRequired
            ? 'Required for Veterinarian and Admin accounts to protect medical and system records.'
            : 'Optional extra protection for your Farmer account using an authenticator app.'}
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-xl bg-[var(--danger-soft)] p-3.5 text-sm font-bold text-[var(--danger)]">
          {error}
        </div>
      )}

      {recoveryCodes ? (
        <Card className="space-y-4">
          <div className="flex items-center gap-2 text-[var(--primary)]">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold">Save your recovery codes</h2>
          </div>
          <p className="text-sm text-[var(--muted)]">
            Store these one-time codes somewhere safe. Each code can be used once if you lose access to your authenticator app.
          </p>
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] p-4 font-mono text-sm">
            {recoveryCodes.map((c) => (
              <div key={c}>{c}</div>
            ))}
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => navigator.clipboard.writeText(recoveryCodes.join('\n'))}
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
              Copy codes
            </Button>
            <Button type="button" onClick={() => navigate('/dashboard')}>
              Continue to Dashboard
            </Button>
          </div>
        </Card>
      ) : user.mfaEnabled ? (
        <Card className="space-y-4">
          <div className="flex items-center gap-2 text-[var(--primary)]">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold">2FA is active</h2>
          </div>
          <p className="text-sm text-[var(--muted)]">
            Your account is protected with a TOTP authenticator app.
          </p>
          {!user.mfaRequired && (
            <form onSubmit={disableMfa} className="space-y-3 border-t border-[var(--border)] pt-4">
              <FormField id="disable-code" label="Enter 6-digit code to disable 2FA">
                <Input
                  id="disable-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="123456"
                  required
                />
              </FormField>
              <Button type="submit" variant="danger" disabled={busy}>
                Disable 2FA
              </Button>
            </form>
          )}
        </Card>
      ) : !setupData ? (
        <Card className="space-y-4">
          <div className="flex items-center gap-2 text-[var(--clay)]">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold">Set up authenticator app</h2>
          </div>
          <p className="text-sm text-[var(--muted)]">
            Use Google Authenticator, Microsoft Authenticator, or Authy to scan a QR code and generate 6-digit login codes.
          </p>
          <Button type="button" onClick={startSetup} disabled={busy}>
            {busy ? 'Preparing...' : 'Begin 2FA Setup'}
          </Button>
        </Card>
      ) : (
        <Card className="space-y-5">
          <h2 className="font-display text-xl font-bold">Scan QR code</h2>
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-[var(--border)] bg-white p-5 sm:flex-row">
            <QRCodeSVG value={setupData.otpauthUri} size={168} />
            <div className="space-y-2 text-sm text-[#1F2A24]">
              <p className="font-bold">Cannot scan the QR code?</p>
              <p>Enter this secret key manually in your authenticator app:</p>
              <code className="block break-all rounded-lg bg-[#FAF6EE] px-3 py-2 font-mono text-xs font-bold">
                {setupData.secret}
              </code>
            </div>
          </div>

          <form onSubmit={verifySetup} className="space-y-4">
            <FormField id="verify-code" label="Enter the 6-digit code from your app">
              <Input
                id="verify-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
                required
              />
            </FormField>
            <Button type="submit" disabled={busy}>
              {busy ? 'Verifying...' : 'Verify & Enable 2FA'}
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}
