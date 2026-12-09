import { LEAD_STATUSES, type LeadStatus, type Stats } from '../domain/types';
import { canSendTo } from '../domain/status';
import type { Repository } from '../repo/repository';

const WEEK_MS = 7 * 24 * 3600 * 1000;

export async function computeStats(repo: Repository, userId: string): Promise<Stats> {
  const [leads, drafts, sentThisWeek] = await Promise.all([
    repo.listLeads(userId, {}),
    repo.listDraftFollowUps(userId),
    repo.countSentSince(userId, new Date(Date.now() - WEEK_MS)),
  ]);

  const byStatus = Object.fromEntries(LEAD_STATUSES.map((s) => [s, 0])) as Record<
    LeadStatus,
    number
  >;
  for (const l of leads) byStatus[l.status]++;

  const repliedTotal = byStatus.replied_interested + byStatus.replied_not_now;
  const contactedTotal =
    byStatus.contacted + repliedTotal + byStatus.unsubscribed + byStatus.closed;

  // Only drafts that could still be sent are waiting on the user.
  const awaiting = drafts
    .filter((d) => canSendTo(d.lead.status))
    .sort((a, b) => (b.lead.score ?? 0) - (a.lead.score ?? 0));

  return {
    total: leads.length,
    byStatus,
    sentThisWeek,
    replyRate: contactedTotal ? repliedTotal / contactedTotal : 0,
    contactedTotal,
    repliedTotal,
    awaiting,
  };
}
