import { ArrowLeft, Settings } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { HillsBanner, ImigongoPattern, SpeciesAvatar } from '../components/Illustrations';
import { SettingsModal } from '../components/SettingsModal';
import { StatusBadge } from '../components/StatusBadge';
import { Button, Card, FormField, Input, Select } from '../components/ui';

export function DesignSystemPage() {
  const [settingsOpen, setSettingsOpen] = useState(false);

  const tokens = [
    { name: 'Morning/Night Bg', css: 'var(--bg)' },
    { name: 'Surface', css: 'var(--surface)' },
    { name: 'Primary (Healthy)', css: 'var(--primary)' },
    { name: 'Clay (Secondary)', css: 'var(--clay)' },
    { name: 'Sun Gold (Due Soon)', css: 'var(--gold)' },
    { name: 'Danger (Overdue)', css: 'var(--danger)' },
    { name: 'Info (Neutral)', css: 'var(--info)' },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg)] px-4 py-8 text-[var(--ink)] md:px-10">
      <div className="mx-auto max-w-5xl space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--primary)]">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Landing
          </Link>
          <Button type="button" variant="secondary" onClick={() => setSettingsOpen(true)}>
            <Settings className="h-4 w-4" aria-hidden="true" />
            Test Theme / Text Size / High Contrast
          </Button>
        </div>

        <Card className="relative overflow-hidden p-8">
          <ImigongoPattern className="pointer-events-none absolute right-0 top-0 h-24 w-64 text-[var(--clay)]" />
          <h1 className="font-display text-4xl font-bold">Hills &amp; Herds — Style Tile</h1>
          <p className="prose-limit mt-2 text-[var(--muted)]">
            Living design-system preview. Switch between Morning Pasture (light), Night Pasture (dark),
            High Contrast, and text sizes using the Settings button above.
          </p>
          <HillsBanner className="pointer-events-none -mx-8 -mb-8 mt-6 h-20 w-[calc(100%+4rem)]" />
        </Card>

        <section className="space-y-3">
          <h2 className="font-display text-2xl font-bold">Color Tokens</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {tokens.map((t) => (
              <Card key={t.name} className="p-3">
                <div
                  className="mb-2 h-14 w-full rounded-xl border border-[var(--border)]"
                  style={{ backgroundColor: t.css }}
                />
                <p className="text-xs font-bold">{t.name}</p>
              </Card>
            ))}
          </div>
        </section>

        <section className="grid gap-6 md:grid-cols-2">
          <Card className="space-y-4">
            <h2 className="font-display text-2xl font-bold">Typography</h2>
            <p className="font-display text-3xl font-bold">Fraunces Display Heading</p>
            <p className="text-base">
              Atkinson Hyperlegible body text designed for effortless reading at 16px+ with 1.55 line height.
            </p>
            <p className="text-sm text-[var(--muted)]">
              Muted helper text explains why fields are requested.
            </p>
          </Card>

          <Card className="space-y-4">
            <h2 className="font-display text-2xl font-bold">Status Badges (Icon + Text)</h2>
            <div className="flex flex-wrap gap-2">
              <StatusBadge status="ok" label="Healthy" />
              <StatusBadge status="soon" label="Due in 5 days" />
              <StatusBadge status="overdue" label="Overdue" />
              <StatusBadge status="Pending" />
              <StatusBadge status="info" label="Information" />
            </div>
            <h3 className="pt-2 font-display text-lg font-bold">Species Avatars</h3>
            <div className="flex flex-wrap gap-3">
              {['Cattle', 'Goat', 'Sheep', 'Poultry', 'Pig'].map((s) => (
                <div key={s} className="flex items-center gap-2">
                  <SpeciesAvatar species={s} />
                  <span className="text-sm font-bold">{s}</span>
                </div>
              ))}
            </div>
          </Card>
        </section>

        <section className="grid gap-6 md:grid-cols-2">
          <Card className="space-y-4">
            <h2 className="font-display text-2xl font-bold">Buttons (≥ 44px Touch Target)</h2>
            <div className="flex flex-wrap gap-3">
              <Button type="button">Primary Action</Button>
              <Button type="button" variant="clay">Secondary Clay</Button>
              <Button type="button" variant="secondary">Outline</Button>
              <Button type="button" variant="danger">Destructive</Button>
            </div>
          </Card>

          <Card className="space-y-4">
            <h2 className="font-display text-2xl font-bold">Form Controls</h2>
            <FormField id="demo-input" label="Animal tag number" helper="Helper text explains why this is needed.">
              <Input id="demo-input" placeholder="e.g. RW-NYG-042" />
            </FormField>
            <FormField id="demo-select" label="Species">
              <Select id="demo-select">
                <option>Cattle</option>
                <option>Goat</option>
              </Select>
            </FormField>
          </Card>
        </section>
      </div>

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
