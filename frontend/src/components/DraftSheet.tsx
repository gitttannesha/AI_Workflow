'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { sequenceLabel } from '@/lib/status';
import type { FollowUp, LeadDetail } from '@/lib/types';

interface Props {
  followUp: FollowUp;
  leadEmail: string;
  onChanged: (message: string, lead?: LeadDetail) => void;
}

export function DraftSheet({ followUp, leadEmail, onChanged }: Props) {
  const isDraft = followUp.status === 'draft';
  const [subject, setSubject] = useState(followUp.subject);
  const [body, setBody] = useState(followUp.body);
  const [busy, setBusy] = useState<null | 'save' | 'approve' | 'regenerate'>(null);
  const [error, setError] = useState<string | null>(null);

  const dirty = subject !== followUp.subject || body !== followUp.body;

  async function run<T>(
    kind: 'save' | 'approve' | 'regenerate',
    fn: () => Promise<T>,
    after: (r: T) => void,
  ) {
    setBusy(kind);
    setError(null);
    try {
      after(await fn());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <article className="overflow-hidden rounded-md border border-line bg-paper">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line bg-sheet px-5 py-3">
        <h3 className="font-display text-lg">{sequenceLabel(followUp.sequenceNumber)}</h3>
        <p className="text-sm text-ink-soft">
          {isDraft
            ? 'Draft, not sent yet'
            : followUp.status === 'approved'
              ? 'Approved, being sent'
              : followUp.sentAt
                ? `Sent ${formatDateTime(followUp.sentAt)}`
                : 'Sent'}
        </p>
      </header>

      <div className="space-y-4 px-5 py-4">
        <p className="text-sm text-ink-soft">To: {leadEmail}</p>

        {isDraft ? (
          <>
            <div>
              <label htmlFor={`subject-${followUp.id}`} className="mb-1 block text-sm font-medium">
                Subject
              </label>
              <input
                id={`subject-${followUp.id}`}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="field font-display"
              />
            </div>
            <div>
              <label htmlFor={`body-${followUp.id}`} className="mb-1 block text-sm font-medium">
                Message
              </label>
              <textarea
                id={`body-${followUp.id}`}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={11}
                className="field font-display leading-relaxed"
              />
            </div>

            {followUp.rationale && (
              <p className="rounded-md bg-signal-bg px-3 py-2 text-sm text-signal-ink">
                Why the AI wrote it this way: {followUp.rationale}
              </p>
            )}

            {error && (
              <p role="alert" className="text-sm text-bad">
                {error}
              </p>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                className="btn btn-primary"
                disabled={busy !== null || !subject.trim() || !body.trim()}
                onClick={() =>
                  run(
                    'approve',
                    async () => {
                      if (dirty) await api.saveDraft(followUp.id, { subject, body });
                      return api.approveDraft(followUp.id);
                    },
                    (lead) => onChanged('Approved and sent.', lead),
                  )
                }
              >
                {busy === 'approve' ? 'Sending…' : 'Approve and send'}
              </button>
              <button
                className="btn btn-quiet"
                disabled={busy !== null || !dirty}
                onClick={() =>
                  run(
                    'save',
                    () => api.saveDraft(followUp.id, { subject, body }),
                    () => onChanged('Changes saved.'),
                  )
                }
              >
                {busy === 'save' ? 'Saving…' : 'Save changes'}
              </button>
              <button
                className="btn btn-quiet"
                disabled={busy !== null}
                onClick={() =>
                  run(
                    'regenerate',
                    () => api.regenerateDraft(followUp.id),
                    (fu) => {
                      setSubject(fu.subject);
                      setBody(fu.body);
                      onChanged('Wrote a new draft.');
                    },
                  )
                }
              >
                {busy === 'regenerate' ? 'Writing…' : 'Write a new draft'}
              </button>
            </div>
          </>
        ) : (
          <div className="font-display">
            <p className="mb-3 text-lg">{followUp.subject}</p>
            <p className="whitespace-pre-wrap leading-relaxed">{followUp.body}</p>
          </div>
        )}
      </div>
    </article>
  );
}
