'use client';

import { useState } from 'react';
import { ErrorNote, Loading } from '@/components/PageState';
import { api } from '@/lib/api';
import type { Campaign, Tone } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

const TONES: { value: Tone; label: string; hint: string }[] = [
  { value: 'friendly', label: 'Friendly', hint: 'Warm and conversational' },
  { value: 'professional', label: 'Professional', hint: 'Polished and formal' },
  { value: 'direct', label: 'Direct', hint: 'Short and to the point' },
];

function CampaignForm({ campaign }: { campaign: Campaign }) {
  const [form, setForm] = useState({
    name: campaign.name,
    tone: campaign.tone,
    fromName: campaign.fromName,
    day3DelayHours: campaign.day3DelayHours,
    day7DelayHours: campaign.day7DelayHours,
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    if (!form.name.trim() || !form.fromName.trim()) {
      setError('Enter a campaign name and a sender name.');
      return;
    }
    if (form.day3DelayHours < 1 || form.day7DelayHours <= form.day3DelayHours) {
      setError('The second follow-up must come after the first, and both must be at least 1 hour.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.updateCampaign(form);
      setMessage('Campaign saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the campaign.');
    } finally {
      setBusy(false);
    }
  }

  const days = (h: number) => (h % 24 === 0 ? `${h / 24} days` : `${h} hours`);

  return (
    <form onSubmit={onSubmit} className="max-w-xl space-y-6">
      <div>
        <label htmlFor="name" className="mb-1 block text-sm font-medium">
          Campaign name
        </label>
        <input
          id="name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="field"
        />
      </div>

      <div>
        <label htmlFor="fromName" className="mb-1 block text-sm font-medium">
          Sender name
        </label>
        <input
          id="fromName"
          value={form.fromName}
          onChange={(e) => setForm({ ...form, fromName: e.target.value })}
          className="field"
        />
        <p className="mt-1 text-sm text-ink-soft">Shown as the signature on every email.</p>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Tone of the emails</legend>
        <div className="space-y-2">
          {TONES.map((t) => (
            <label
              key={t.value}
              className={`flex cursor-pointer items-start gap-3 rounded-md border px-4 py-3 ${
                form.tone === t.value ? 'border-cobalt bg-[#eef2ff]' : 'border-line bg-sheet'
              }`}
            >
              <input
                type="radio"
                name="tone"
                value={t.value}
                checked={form.tone === t.value}
                onChange={() => setForm({ ...form, tone: t.value })}
                className="mt-1"
              />
              <span>
                <span className="block font-medium">{t.label}</span>
                <span className="text-sm text-ink-soft">{t.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="d3" className="mb-1 block text-sm font-medium">
            First follow-up after (hours)
          </label>
          <input
            id="d3"
            type="number"
            min={1}
            value={form.day3DelayHours}
            onChange={(e) => setForm({ ...form, day3DelayHours: Number(e.target.value) })}
            className="field"
          />
          <p className="mt-1 text-sm text-ink-soft">
            {days(form.day3DelayHours)} after the first email
          </p>
        </div>
        <div>
          <label htmlFor="d7" className="mb-1 block text-sm font-medium">
            Second follow-up after (hours)
          </label>
          <input
            id="d7"
            type="number"
            min={2}
            value={form.day7DelayHours}
            onChange={(e) => setForm({ ...form, day7DelayHours: Number(e.target.value) })}
            className="field"
          />
          <p className="mt-1 text-sm text-ink-soft">
            {days(form.day7DelayHours)} after the first email
          </p>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm text-bad">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-sm font-semibold text-good">
          {message}
        </p>
      )}

      <button type="submit" disabled={busy} className="btn btn-primary">
        {busy ? 'Saving…' : 'Save campaign'}
      </button>
    </form>
  );
}

export default function CampaignPage() {
  const { data: campaign, error, reload } = useLoad(() => api.getCampaign(), []);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-3xl md:text-4xl">Campaign</h1>
        <p className="mt-2 max-w-xl text-ink-soft">
          These settings apply to every email the AI writes and to how long it waits before each
          follow-up.
        </p>
      </header>
      {error && <ErrorNote message={error} onRetry={reload} />}
      {!campaign && !error && <Loading />}
      {campaign && <CampaignForm campaign={campaign} />}
    </div>
  );
}
