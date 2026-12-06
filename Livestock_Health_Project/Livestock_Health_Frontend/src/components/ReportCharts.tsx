import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card } from './ui';
import type { BreakdownItem } from '../types/api';

const PALETTE = ['#1F6B4A', '#B5532F', '#E0A526', '#2A6F97', '#B3261E'];

function BreakdownChart({
  title,
  items,
  color,
}: {
  title: string;
  items: BreakdownItem[];
  color?: string;
}) {
  return (
    <Card className="space-y-3">
      <h2 className="font-display text-lg font-bold">{title}</h2>
      {items.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">No data for current filters.</p>
      ) : (
        <>
          <div className="h-56 w-full" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={items} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fill: 'var(--muted)', fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    borderRadius: 12,
                    color: 'var(--ink)',
                  }}
                />
                <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                  {items.map((entry, idx) => (
                    <Cell key={entry.label} fill={color ?? PALETTE[idx % PALETTE.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          {/* Screen-reader & quick-scan summary list */}
          <ul className="flex flex-wrap gap-2 text-xs text-[var(--muted)]">
            {items.map((item) => (
              <li key={item.label} className="rounded-lg bg-[var(--surface-alt)] px-2.5 py-1">
                <strong className="text-[var(--ink)]">{item.label}:</strong> {item.count}
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

export function ReportCharts({
  bySpecies,
  byDistrict,
  byStatus,
  byDiagnosis,
}: {
  bySpecies: BreakdownItem[];
  byDistrict: BreakdownItem[];
  byStatus: BreakdownItem[];
  byDiagnosis: BreakdownItem[];
}) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <BreakdownChart title="Cases by Species" items={bySpecies} color="#1F6B4A" />
      <BreakdownChart title="Cases by District" items={byDistrict} color="#B5532F" />
      <BreakdownChart title="Cases by Status" items={byStatus} />
      <BreakdownChart title="Top Diagnoses" items={byDiagnosis.slice(0, 8)} color="#2A6F97" />
    </div>
  );
}
