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
import { canClose} from '@/lib/close';

function LeadContent() {
  const id = useSearchParams().get('id');
  const [message, setMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [closing, setClosing] = useState(false);
  const [closeError, setCloseError] = useState<string | null>(null);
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

  const closeThisLead = async () => {
    setClosing(true);
    setCloseError(null);
    try {
      const updated = await api.closeLead(lead.id);
      setData({ lead: updated });
      setMessage('Lead closed. No more follow-ups will be sent.');
      setConfirming(false);
    } catch (e) {
      setCloseError(e instanceof Error ? e.message : 'Could not close this lead.');
    } finally {
      setClosing(false);
    }
  };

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
      {canClose(lead.status) && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {confirming ? (
            <>
              <span className="text-ink-soft">
                Close this lead? All follow-ups for it will stop.
              </span>
              <button
                type="button"
                onClick={closeThisLead}
                disabled={closing}
                className="rounded border border-ink px-3 py-1.5 font-semibold disabled:opacity-60"
              >
                {closing ? 'Closing...' : 'Yes, close it'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirming(false);
                  setCloseError(null);
                }}
                disabled={closing}
                className="px-3 py-1.5 text-ink-soft underline"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="rounded border border-ink/30 px-3 py-1.5 font-semibold text-ink-soft hover:border-ink"
            >
              Close lead
            </button>
          )}
          {closeError && (
            <span role="alert" className="font-semibold text-red-700">
              {closeError}
            </span>
          )}
        </div>
      )}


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
