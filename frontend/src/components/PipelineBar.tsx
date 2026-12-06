import Link from 'next/link';
import { STATUS_BAR, STATUS_LABEL, STATUS_ORDER } from '@/lib/status';
import type { LeadStatus } from '@/lib/types';

export function PipelineBar({ counts }: { counts: Record<LeadStatus, number> }) {
  const present = STATUS_ORDER.filter((s) => counts[s] > 0);

  return (
    <div>
      <div
        className="flex h-4 overflow-hidden rounded-full bg-line"
        role="img"
        aria-label="Leads by status"
      >
        {present.map((s) => (
          <Link
            key={s}
            href={`/leads/?status=${s}`}
            title={`${STATUS_LABEL[s]}: ${counts[s]}`}
            style={{ flexGrow: counts[s] }}
            className={`${STATUS_BAR[s]} border-r-2 border-mist last:border-r-0`}
          >
            <span className="sr-only">
              {STATUS_LABEL[s]}: {counts[s]}
            </span>
          </Link>
        ))}
      </div>

      <ul className="mt-5 grid gap-x-8 gap-y-2 sm:grid-cols-2">
        {STATUS_ORDER.map((s) => (
          <li key={s} className="flex items-center justify-between border-b border-line py-1.5">
            <Link href={`/leads/?status=${s}`} className="flex items-center gap-2 hover:underline">
              <span className={`h-3 w-3 rounded-sm ${STATUS_BAR[s]}`} aria-hidden="true" />
              {STATUS_LABEL[s]}
            </Link>
            <span className="font-semibold tabular-nums">{counts[s]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
