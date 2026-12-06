'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Empty, ErrorNote, Loading } from '@/components/PageState';
import { StatusBadge } from '@/components/StatusBadge';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { STATUS_LABEL, STATUS_ORDER } from '@/lib/status';
import type { LeadSource, LeadStatus } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

const SOURCE_LABEL: Record<LeadSource, string> = {
  form: 'Web form',
  csv: 'CSV import',
  webhook: 'Webhook',
};

function LeadsContent() {
  const params = useSearchParams();
  const initial = params.get('status') as LeadStatus | null;
  const [status, setStatus] = useState<LeadStatus | 'all'>(
    initial && STATUS_ORDER.includes(initial) ? initial : 'all',
  );
  const [q, setQ] = useState('');
  const { data: leads, error, reload } = useLoad(() => api.listLeads({ status, q }), [status, q]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-3xl md:text-4xl">Leads</h1>
        <p className="mt-1 text-ink-soft">
          {leads ? `${leads.length} ${leads.length === 1 ? 'lead' : 'leads'} shown` : ' '}
        </p>
      </header>

      <div className="flex flex-wrap gap-3">
        <div className="min-w-56 flex-1">
          <label htmlFor="search" className="sr-only">
            Search leads
          </label>
          <input
            id="search"
            type="search"
            placeholder="Search by name, company or email"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="field"
          />
        </div>
        <div>
          <label htmlFor="status" className="sr-only">
            Filter by status
          </label>
          <select
            id="status"
            value={status}
            onChange={(e) => setStatus(e.target.value as LeadStatus | 'all')}
            className="field"
          >
            <option value="all">All statuses</option>
            {STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <ErrorNote message={error} onRetry={reload} />}
      {!leads && !error && <Loading />}

      {leads && leads.length === 0 && (
        <Empty title="No leads match">
          {q || status !== 'all' ? (
            'Try a different search or clear the status filter.'
          ) : (
            <>
              Add leads from{' '}
              <Link href="/import/" className="font-semibold text-cobalt underline">
                Import leads
              </Link>
              .
            </>
          )}
        </Empty>
      )}

      {leads && leads.length > 0 && (
        <div className="overflow-x-auto rounded-md border border-line bg-sheet">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="border-b border-line bg-[#f6f8fb] text-ink-soft">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-semibold">
                  Lead
                </th>
                <th scope="col" className="px-4 py-2.5 font-semibold">
                  Status
                </th>
                <th scope="col" className="px-4 py-2.5 font-semibold">
                  Score
                </th>
                <th scope="col" className="px-4 py-2.5 font-semibold">
                  Source
                </th>
                <th scope="col" className="px-4 py-2.5 font-semibold">
                  Added
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {leads.map((lead) => (
                <tr key={lead.id} className="hover:bg-[#f6f8fb]">
                  <td className="px-4 py-3">
                    <Link
                      href={`/lead/?id=${lead.id}`}
                      className="font-semibold text-cobalt hover:underline"
                    >
                      {lead.name}
                    </Link>
                    <p className="text-ink-soft">{lead.company ?? lead.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={lead.status} />
                  </td>
                  <td className="px-4 py-3 tabular-nums">{lead.score ?? '–'}</td>
                  <td className="px-4 py-3">{SOURCE_LABEL[lead.source]}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{formatDate(lead.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function LeadsPage() {
  // useSearchParams needs a Suspense boundary for static export.
  return (
    <Suspense fallback={<Loading />}>
      <LeadsContent />
    </Suspense>
  );
}
