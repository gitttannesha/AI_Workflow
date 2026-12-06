'use client';

import Link from 'next/link';
import { Empty, ErrorNote, Loading } from '@/components/PageState';
import { PipelineBar } from '@/components/PipelineBar';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { firstName } from '@/lib/format';
import { sequenceLabel } from '@/lib/status';
import { useLoad } from '@/lib/use-load';

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { data: stats, error, reload } = useLoad(() => api.getStats(), []);

  return (
    <div className="space-y-10">
      <header>
        <h1 className="font-display text-3xl md:text-4xl">
          {greeting()}
          {user ? `, ${firstName(user.name)}` : ''}
        </h1>
        {stats && (
          <p className="mt-2 text-lg text-ink-soft">
            {stats.awaiting.length === 0
              ? 'Nothing is waiting on you.'
              : stats.awaiting.length === 1
                ? '1 draft is waiting for your approval.'
                : `${stats.awaiting.length} drafts are waiting for your approval.`}
          </p>
        )}
      </header>

      {error && <ErrorNote message={error} onRetry={reload} />}
      {!stats && !error && <Loading />}

      {stats && (
        <>
          <section aria-labelledby="queue">
            <h2 id="queue" className="font-display mb-3 text-xl">
              Waiting for your approval
            </h2>
            {stats.awaiting.length === 0 ? (
              <Empty title="You are all caught up">
                New drafts show up here as leads come in. Add some from{' '}
                <Link href="/import/" className="font-semibold text-cobalt underline">
                  Import leads
                </Link>
                .
              </Empty>
            ) : (
              <ul className="divide-y divide-line overflow-hidden rounded-md border border-line bg-sheet">
                {stats.awaiting.map(({ lead, followUp }) => (
                  <li
                    key={followUp.id}
                    className="flex flex-wrap items-center gap-x-6 gap-y-3 border-l-4 border-l-signal px-4 py-3"
                  >
                    <div className="min-w-0 flex-1 basis-64">
                      <p className="font-semibold">
                        {lead.name}
                        <span className="font-normal text-ink-soft">
                          {lead.company ? `, ${lead.company}` : ''}
                        </span>
                      </p>
                      <p className="truncate text-sm text-ink-soft">
                        {sequenceLabel(followUp.sequenceNumber)}: {followUp.subject}
                      </p>
                    </div>
                    {lead.score !== null && (
                      <p className="text-sm text-ink-soft">
                        Lead score <span className="font-semibold text-ink">{lead.score}</span>
                      </p>
                    )}
                    <Link href={`/lead/?id=${lead.id}`} className="btn btn-primary">
                      Review draft
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="pipeline">
            <h2 id="pipeline" className="font-display mb-3 text-xl">
              Where your {stats.total} leads are
            </h2>
            <PipelineBar counts={stats.byStatus} />
          </section>

          <section aria-labelledby="week">
            <h2 id="week" className="font-display mb-3 text-xl">
              Results
            </h2>
            <dl className="grid gap-6 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-ink-soft">Reply rate</dt>
                <dd className="font-display text-4xl">{Math.round(stats.replyRate * 100)}%</dd>
                <dd className="text-sm text-ink-soft">
                  {stats.repliedTotal} of {stats.contactedTotal} contacted leads replied
                </dd>
              </div>
              <div>
                <dt className="text-sm text-ink-soft">Emails sent in the last 7 days</dt>
                <dd className="font-display text-4xl">{stats.sentThisWeek}</dd>
              </div>
            </dl>
          </section>
        </>
      )}
    </div>
  );
}
