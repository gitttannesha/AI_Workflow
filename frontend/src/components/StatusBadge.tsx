import { STATUS_BADGE, STATUS_LABEL } from '@/lib/status';
import type { LeadStatus } from '@/lib/types';

export function StatusBadge({ status }: { status: LeadStatus }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE[status]}`}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}
