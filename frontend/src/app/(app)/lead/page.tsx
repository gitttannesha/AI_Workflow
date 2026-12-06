'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { DraftSheet } from '@/components/DraftSheet';
import { Empty, ErrorNote, Loading } from '@/components/PageState';
import { StatusBadge } from '@/components/StatusBadge';
import { Timeline } from '@/components/Timeline';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/use-load';

function LeadContent() {
  const id = useSearchParams().get('id');
  const [message, setMessage] = useState<string | null>(null);
  // Wrapped so "still loading" (data is null) differs from "lead not found" (data.lead is null).
  const { data, error, reload, setData } = useLoad(
    () => (id ? api.getLead(id).then((lead) => ({ lead })) : Promise.resolve({ lead: null })),
    [id],
  );

  if (!id) {
    return (
      <Empty title="No lead selected">
        Pick one from the{' '}
        <Link href="/leads/" className="font-semibold text-cobalt underline">
          leads list
        </Link>
        .
      </Empty>
    );
  }
  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (data === null) return <Loading />;
  const lead = data.lead;
  if (lead === null) {
    return (
      <Empty title="Lead not found">
        It may have been removed. Go back to the{' '}
        <Link href="/leads/" className="font-semibold text-cobalt underline">
          leads list
        </Link>
        .
      </Empty>
    );
  }

  return (
    <div className="space-y-8">
      <Link href="/leads/" className="inline-block text-sm text-ink-soft underline">
        Back to leads
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl md:text-4xl">{lead.name}</h1>
          <p className="mt-1 text-ink-soft">
            {lead.company ? `${lead.company}, ` : ''}
            {lead.email}
          </p>
        </div>
        <div className="flex items-center gap-4">
          {lead.score !== null && (
            <p className="text-sm text-ink-soft">
              Lead score <span className="font-display text-2xl text-ink">{lead.score}</span>
            </p>
          )}
          <StatusBadge status={lead.status} />
        </div>
      </header>

      <p role="status" aria-live="polite" className="min-h-6 text-sm font-semibold text-good">
        {message}
      </p>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <section aria-labelledby="emails" className="space-y-5">
          <h2 id="emails" className="font-display text-xl">
            Emails
          </h2>
          {lead.followUps.length === 0 ? (
            <Empty title="No emails yet">
              The AI writes the first draft as soon as the lead is scored.
            </Empty>
          ) : (
            lead.followUps.map((fu) => (
              <DraftSheet
                // Remount when content changes elsewhere so local edits reset.
                key={`${fu.id}-${fu.status}-${fu.subject}-${fu.body}`}
                followUp={fu}
                leadEmail={lead.email}
                onChanged={(msg, updated) => {
                  setMessage(msg);
                  if (updated) setData({ lead: updated });
                  else reload();
                }}
              />
            ))
          )}
        </section>

        <section aria-labelledby="history">
          <h2 id="history" className="font-display mb-4 text-xl">
            History
          </h2>
          <Timeline items={lead.history} />
        </section>
      </div>
    </div>
  );
}

export default function LeadPage() {
  return (
    <Suspense fallback={<Loading />}>
      <LeadContent />
    </Suspense>
  );
}
