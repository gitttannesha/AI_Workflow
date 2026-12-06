'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { SAMPLE_CSV, leadsFromCsv } from '@/lib/csv';
import type { ImportResult } from '@/lib/types';

export default function ImportPage() {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);

  const preview = useMemo(() => leadsFromCsv(text), [text]);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setResult(null);
    setText(await file.text());
  }

  async function onImport() {
    setBusy(true);
    setError(null);
    try {
      setResult(await api.importLeads(preview.rows));
      setText('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The import failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-8">
      <header>
        <h1 className="font-display text-3xl md:text-4xl">Import leads</h1>
        <p className="mt-2 text-ink-soft">
          Upload a CSV or paste it below. The first row must have <strong>name</strong> and{' '}
          <strong>email</strong> columns. A <strong>company</strong> column is optional.
        </p>
      </header>

      {result && (
        <div role="status" className="rounded-md bg-[#dcf1e6] px-4 py-3 text-[#14573b]">
          <p className="font-semibold">
            Added {result.added} {result.added === 1 ? 'lead' : 'leads'}.
            {result.skipped > 0 && ` Skipped ${result.skipped} that already exist.`}
          </p>
          <p className="mt-1 text-sm">
            The AI will score them and write first drafts.{' '}
            <Link href="/leads/" className="font-semibold underline">
              See your leads
            </Link>
          </p>
        </div>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="file" className="btn btn-quiet cursor-pointer">
            Choose a CSV file
          </label>
          <input
            id="file"
            type="file"
            accept=".csv,text/csv"
            onChange={onFile}
            className="sr-only"
          />
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => {
              setResult(null);
              setText(SAMPLE_CSV);
            }}
          >
            Use sample data
          </button>
        </div>

        <div>
          <label htmlFor="csv" className="mb-1 block text-sm font-medium">
            CSV contents
          </label>
          <textarea
            id="csv"
            value={text}
            onChange={(e) => {
              setResult(null);
              setText(e.target.value);
            }}
            rows={8}
            spellCheck={false}
            placeholder={'name,email,company\nJane Doe,jane@example.com,Example Inc'}
            className="field font-mono text-sm"
          />
        </div>
      </section>

      {text.trim() !== '' && (
        <section aria-labelledby="preview" className="space-y-4">
          <h2 id="preview" className="font-display text-xl">
            Preview
          </h2>

          {preview.errors.length > 0 && (
            <div
              role="alert"
              className="rounded-md border border-[#e3b4af] bg-bad-bg px-4 py-3 text-bad"
            >
              <p className="font-semibold">
                {preview.errors.length} {preview.errors.length === 1 ? 'row has' : 'rows have'} a
                problem and will be skipped:
              </p>
              <ul className="mt-1 list-disc pl-5 text-sm">
                {preview.errors.slice(0, 8).map((er) => (
                  <li key={`${er.line}-${er.message}`}>
                    Line {er.line}: {er.message}
                  </li>
                ))}
                {preview.errors.length > 8 && <li>and {preview.errors.length - 8} more.</li>}
              </ul>
            </div>
          )}

          {preview.rows.length > 0 && (
            <>
              <div className="overflow-x-auto rounded-md border border-line bg-sheet">
                <table className="w-full min-w-[28rem] text-left text-sm">
                  <thead className="border-b border-line bg-[#f6f8fb] text-ink-soft">
                    <tr>
                      <th scope="col" className="px-4 py-2 font-semibold">
                        Name
                      </th>
                      <th scope="col" className="px-4 py-2 font-semibold">
                        Email
                      </th>
                      <th scope="col" className="px-4 py-2 font-semibold">
                        Company
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {preview.rows.slice(0, 5).map((r) => (
                      <tr key={r.email}>
                        <td className="px-4 py-2">{r.name}</td>
                        <td className="px-4 py-2">{r.email}</td>
                        <td className="px-4 py-2">{r.company || '–'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {preview.rows.length > 5 && (
                <p className="text-sm text-ink-soft">Showing 5 of {preview.rows.length} leads.</p>
              )}
            </>
          )}

          {error && (
            <p role="alert" className="text-sm text-bad">
              {error}
            </p>
          )}

          <button
            className="btn btn-primary"
            disabled={busy || preview.rows.length === 0}
            onClick={onImport}
          >
            {busy
              ? 'Importing…'
              : `Import ${preview.rows.length} ${preview.rows.length === 1 ? 'lead' : 'leads'}`}
          </button>
        </section>
      )}
    </div>
  );
}
