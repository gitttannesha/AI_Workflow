import { formatDateTime } from '@/lib/format';
import { STATUS_LABEL } from '@/lib/status';
import type { StatusHistoryItem } from '@/lib/types';

export function Timeline({ items }: { items: StatusHistoryItem[] }) {
  if (items.length === 0) return <p className="text-ink-soft">No activity yet.</p>;

  return (
    <ol className="relative ml-2 border-l-2 border-line">
      {items.map((item, i) => {
        const latest = i === items.length - 1;
        return (
          <li key={item.id} className="relative pb-6 pl-6 last:pb-0">
            <span
              aria-hidden="true"
              className={`absolute -left-[7px] top-1.5 h-3 w-3 rounded-full border-2 border-mist ${
                latest ? 'bg-cobalt' : 'bg-[#9aa8c7]'
              }`}
            />
            <p className="font-semibold">{STATUS_LABEL[item.toStatus]}</p>
            {item.note && <p className="text-sm text-ink-soft">{item.note}</p>}
            <p className="text-xs text-ink-soft">
              {formatDateTime(item.createdAt)}
              {item.changedBy === 'user' ? ', by you' : ', automatic'}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
