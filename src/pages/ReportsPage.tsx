import { useQuery } from '@tanstack/react-query';
import { Download, FileBarChart2 } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient } from '../api/client';
import { PageBanner } from '../components/PageBanner';
import { StatusBadge } from '../components/StatusBadge';
import { useDebouncedValue } from '../components/Pagination';
import { Button, Card, FormField, Input, Select, Skeleton } from '../components/ui';
import { CASE_STATUS_LIST, SPECIES_LIST, groupByDate } from '../lib/validation';
import type { ReportsFilterParams } from '../types/api';

const ReportCharts = lazy(() =>
  import('../components/ReportCharts').then((m) => ({ default: m.ReportCharts }))
);

export function ReportsPage() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [species, setSpecies] = useState('');
  const [district, setDistrict] = useState('');
  const [status, setStatus] = useState('');
  const [diagnosisInput, setDiagnosisInput] = useState('');
  const diagnosis = useDebouncedValue(diagnosisInput, 350);

  const filters: ReportsFilterParams = { from, to, species, district, status, diagnosis };

  const { data, isLoading, error } = useQuery({
    queryKey: ['reports', filters],
    queryFn: () => apiClient.getReports(filters),
  });

  const groupedCases = groupByDate(data?.cases ?? [], (c) => c.date);

  return (
    <div className="animate-enter space-y-6">
      <PageBanner
        image="/images/livestock-care.webp"
        title="Health & Vaccination Reports"
        subtitle="Filter clinical cases and export sanitized CSV summaries for surveillance and clinic reviews."
        action={
          <a href={apiClient.exportReportsUrl(filters)} target="_blank" rel="noreferrer">
            <Button type="button" variant="clay">
              <Download className="h-4 w-4" aria-hidden="true" />
              Export CSV
            </Button>
          </a>
        }
      />

      <Card className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <FormField id="rep-from" label="From date">
          <Input id="rep-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </FormField>
        <FormField id="rep-to" label="To date">
          <Input id="rep-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </FormField>
        <FormField id="rep-species" label="Species">
          <Select id="rep-species" value={species} onChange={(e) => setSpecies(e.target.value)}>
            <option value="">All species</option>
            {SPECIES_LIST.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>
        </FormField>
        <FormField id="rep-district" label="District">
          <Select id="rep-district" value={district} onChange={(e) => setDistrict(e.target.value)}>
            <option value="">All districts</option>
            {(data?.districtOptions ?? []).map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </Select>
        </FormField>
        <FormField id="rep-status" label="Case status">
          <Select id="rep-status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {CASE_STATUS_LIST.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>
        </FormField>
        <FormField id="rep-diag" label="Diagnosis">
          <Input
            id="rep-diag"
            placeholder="e.g. Mastitis"
            value={diagnosisInput}
            onChange={(e) => setDiagnosisInput(e.target.value)}
          />
        </FormField>
      </Card>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : error || !data ? (
        <Card>
          <p role="alert" className="text-sm font-bold text-[var(--danger)]">
            Could not load report data.
          </p>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <p className="text-xs font-bold uppercase text-[var(--muted)]">Total Cases</p>
              <p className="mt-2 font-display text-3xl font-bold">{data.totalCases}</p>
              <p className="text-xs text-[var(--muted)]">{data.animalsAffected} animals affected</p>
            </Card>
            <Card>
              <p className="text-xs font-bold uppercase text-[var(--muted)]">Active Cases</p>
              <p className="mt-2 font-display text-3xl font-bold text-[var(--clay)]">
                {data.openCases + data.underTreatment}
              </p>
              <p className="text-xs text-[var(--muted)]">
                {data.openCases} open Â· {data.underTreatment} under treatment
              </p>
            </Card>
            <Card>
              <p className="text-xs font-bold uppercase text-[var(--muted)]">Resolved</p>
              <p className="mt-2 font-display text-3xl font-bold text-[var(--primary)]">
                {data.resolvedCases}
              </p>
            </Card>
            <Card>
              <p className="text-xs font-bold uppercase text-[var(--muted)]">Vaccinations</p>
              <p className="mt-2 font-display text-3xl font-bold">{data.vaccinationsGiven}</p>
              <p className="text-xs font-bold text-[var(--danger)]">
                {data.overdueVaccinations} overdue
              </p>
            </Card>
          </div>

          <Suspense fallback={<Skeleton className="h-64" />}>
            <ReportCharts
              bySpecies={data.bySpecies}
              byDistrict={data.byDistrict}
              byStatus={data.byStatus}
              byDiagnosis={data.byDiagnosis}
            />
          </Suspense>

          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold">Case List</h2>
              {data.casesTruncated && (
                <span className="text-xs text-[var(--muted)]">
                  Showing first 200 matching cases â€” export CSV for the full list.
                </span>
              )}
            </div>

            {groupedCases.length === 0 ? (
              <div className="py-8 text-center">
                <FileBarChart2 className="mx-auto mb-2 h-8 w-8 text-[var(--muted)]" aria-hidden="true" />
                <p className="text-sm text-[var(--muted)]">No cases match these filters.</p>
              </div>
            ) : (
              <div className="space-y-5">
                {groupedCases.map((group) => (
                  <div key={group.dateLabel} className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
                      {group.dateLabel}
                    </h3>
                    <div className="space-y-2">
                      {group.items.map((c, idx) => (
                        <div
                          key={`${c.animalId}-${idx}`}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] p-3.5"
                        >
                          <div>
                            <Link to={`/animals/${c.animalId}`} className="font-bold text-[var(--primary)] underline">
                              {c.tagNumber} ({c.species})
                            </Link>
                            <p className="text-sm font-bold">{c.diagnosis || 'No diagnosis'}</p>
                            <p className="text-xs text-[var(--muted)]">
                              {c.district} Â· Treatment: {c.treatment || 'â€”'} Â· Vet: {c.vetName || 'â€”'}
                            </p>
                          </div>
                          <StatusBadge status={c.caseStatus || 'Open'} />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
