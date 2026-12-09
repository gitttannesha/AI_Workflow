import type { FollowUp, LeadDetail } from '../domain/types';
import { canSendTo } from '../domain/status';
import type { EmailJob } from '../integrations/n8n';
import { badGateway, conflict, notFound } from '../lib/errors';
import { signUnsubscribe } from '../lib/tokens';
import type { ServiceDeps } from './deps';
import { aiGuard, writeDraft } from './drafts';

const ALREADY = 'This email was already approved or sent, so it can no longer be changed.';

async function loadDraftForUser(
  deps: ServiceDeps,
  userId: string,
  followUpId: string,
): Promise<FollowUp> {
  const fu = await deps.repo.getFollowUpForUser(userId, followUpId);
  if (!fu) throw notFound('Draft not found.');
  if (fu.status !== 'draft') throw conflict(ALREADY);
  return fu;
}

async function detailOrThrow(
  deps: ServiceDeps,
  userId: string,
  leadId: string,
): Promise<LeadDetail> {
  const detail = await deps.repo.getLeadDetail(userId, leadId);
  if (!detail) throw notFound('Lead not found.');
  return detail;
}

export function unsubscribeUrl(deps: ServiceDeps, leadId: string): string {
  return `${deps.publicApiUrl.replace(/\/$/, '')}/unsubscribe/${signUnsubscribe(deps.tokens, leadId)}`;
}

export async function editDraft(
  deps: ServiceDeps,
  userId: string,
  followUpId: string,
  data: { subject: string; body: string },
): Promise<FollowUp> {
  await loadDraftForUser(deps, userId, followUpId);
  // Compare-and-set: fails if the email was approved a moment ago in another tab.
  const updated = await deps.repo.claimFollowUp(followUpId, 'draft', data);
  if (!updated) throw conflict(ALREADY);
  return updated;
}

export async function regenerateDraft(
  deps: ServiceDeps,
  userId: string,
  followUpId: string,
): Promise<FollowUp> {
  const fu = await loadDraftForUser(deps, userId, followUpId);
  const lead = await deps.repo.getLead(fu.leadId);
  if (!lead) throw notFound('Lead not found.');

  const draft = await aiGuard(writeDraft(deps, lead, fu.sequenceNumber));
  const updated = await deps.repo.claimFollowUp(followUpId, 'draft', draft);
  if (!updated) throw conflict(ALREADY);
  return updated;
}

export async function approveDraft(
  deps: ServiceDeps,
  userId: string,
  followUpId: string,
): Promise<LeadDetail> {
  const { repo, notifier } = deps;
  const fu = await loadDraftForUser(deps, userId, followUpId);
  const lead = await repo.getLead(fu.leadId);
  if (!lead) throw notFound('Lead not found.');
  if (!canSendTo(lead.status)) {
    throw conflict(`This lead is marked "${lead.status}", so no email will be sent.`);
  }

  if (!notifier) {
    // n8n is not connected yet: pretend the email went out so the rest of the app can be used.
    const sent = await repo.claimFollowUp(fu.id, 'draft', {
      status: 'sent',
      sentAt: new Date().toISOString(),
    });
    if (!sent) throw conflict(ALREADY);
    await repo.changeStatus(lead.id, 'contacted', {
      changedBy: 'user',
      note: 'Approved and marked as sent. Real sending starts once n8n is connected.',
    });
    return detailOrThrow(deps, userId, lead.id);
  }

  // Claim first, so two clicks cannot hand the same email to n8n twice.
  const claimed = await repo.claimFollowUp(fu.id, 'draft', { status: 'approved' });
  if (!claimed) throw conflict(ALREADY);

  const campaign = await repo.getCampaignById(lead.campaignId);
  const next =
    fu.sequenceNumber === 0
      ? { sequenceNumber: 1, delayHours: campaign?.day3DelayHours ?? 72 }
      : fu.sequenceNumber === 1
        ? {
            sequenceNumber: 2,
            delayHours: Math.max(
              1,
              (campaign?.day7DelayHours ?? 168) - (campaign?.day3DelayHours ?? 72),
            ),
          }
        : null;

  const job: EmailJob = {
    followUpId: fu.id,
    leadId: lead.id,
    to: lead.email,
    toName: lead.name,
    subject: fu.subject,
    body: fu.body,
    fromName: campaign?.fromName ?? '',
    sequenceNumber: fu.sequenceNumber,
    unsubscribeUrl: unsubscribeUrl(deps, lead.id),
    nextFollowUp: next,
  };

  try {
    await notifier.send(job);
  } catch {
    await repo.claimFollowUp(fu.id, 'approved', { status: 'draft' }); // put it back so the user can retry
    throw badGateway('Could not reach n8n, so nothing was sent. Please try again.');
  }

  await repo.changeStatus(lead.id, lead.status, {
    changedBy: 'user',
    note: 'Approved, sending through n8n',
  });
  return detailOrThrow(deps, userId, lead.id);
}
