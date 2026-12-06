import { useQuery } from '@tanstack/react-query';
import { Search, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { apiClient } from '../api/client';
import { PageBanner } from '../components/PageBanner';
import { Pagination, useDebouncedValue } from '../components/Pagination';
import { StatusBadge } from '../components/StatusBadge';
import { Card, Input, Select, Skeleton } from '../components/ui';
import { formatTimeOnly, groupByDate } from '../lib/validation';

const ACTIONS = [
  'LOGIN_SUCCESS',
  'LOGIN_SUCCESS_MFA',
  'LOGIN_FAILED',
  'MFA_ENABLED',
  'MFA_CHALLENGE_FAILED',
  'REGISTER_SUCCESS',
  'VET_VERIFIED',
  'VET_REVOKED',
  'FARM_CREATED',
  'ANIMAL_CREATED',
  'APPOINTMENT_REQUESTED',
  'REPORT_EXPORTED',
];

export function AdminAuditLogPage() {
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const search = useDebouncedValue(searchInput, 300);

  const pageSize = 25;

  const { data, isLoading } = useQuery({
    queryKey: ['audit-logs', { page, action, search }],
    queryFn: () => apiClient.getAuditLogs({ page, pageSize, action, search }),
  });

  const items = data?.items ?? [];
  const totalCount = data?.totalCount ?? 0;
  const grouped = groupByDate(items, (i) => i.createdAt);

  return (
    <div className="animate-enter space-y-6">
      <PageBanner
        image="/images/africa-livestock.webp"
        title="Security Audit Log"
        subtitle="Oversight of authentication events, MFA changes, verifications, and record mutations."
      />

      <Card className="flex flex-wrap gap-3 p-4">
        <div className="min-w-[200px]">
          <label htmlFor="audit-action" className="sr-only">Filter by action</label>
          <Select
            id="audit-action"
            value={action}
            onChange={(e) => {
              setAction(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All actions</option>
            {ACTIONS.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </Select>
        </div>
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-[var(--muted)]" aria-hidden="true" />
          <label htmlFor="audit-search" className="sr-only">Search audit logs</label>
          <Input
            id="audit-search"
            className="pl-11"
            placeholder="Search email, entity, or details..."
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </Card>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : grouped.length === 0 ? (
        <Card className="py-12 text-center">
          <ShieldCheck className="mx-auto mb-2 h-10 w-10 text-[var(--primary)]" aria-hidden="true" />
          <p className="font-bold">No audit events found.</p>
        </Card>
      ) : (
        <>
          <div className="space-y-5">
            {grouped.map((g) => (
              <section key={g.dateLabel} className="space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                  {g.dateLabel}
                </h2>
                <div className="space-y-2">
                  {g.items.map((log) => (
                    <Card key={log.auditId} className="flex flex-wrap items-center justify-between gap-3 p-4">
                      <div>
                        <p className="font-mono text-sm font-bold">{log.action}</p>
                        <p className="text-xs text-[var(--muted)]">
                          {formatTimeOnly(log.createdAt)} Â· {log.userEmail || (log.userId ? `User #${log.userId}` : 'Anonymous')}
                          {log.entity ? ` Â· ${log.entity}` : ''}
                          {log.ipAddress ? ` Â· IP ${log.ipAddress}` : ''}
                        </p>
                        {log.details && <p className="mt-1 text-xs text-[var(--muted)]">{log.details}</p>}
                      </div>
                      <StatusBadge
                        status={log.success ? 'success' : 'failed'}
                        label={log.success ? 'Success' : 'Failed'}
                      />
                    </Card>
                  ))}
                </div>
              </section>
            ))}
          </div>

          <Pagination page={page} pageSize={pageSize} totalCount={totalCount} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
