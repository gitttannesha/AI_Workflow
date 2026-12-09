import type { ReplyLabel } from '../ai/client';
import type { FollowUp, LeadStatus } from '../domain/types';
import { canSendTo, isFollowUpEligible } from '../domain/status';
import { conflict, notFound } from '../lib/errors';
import type { ServiceDeps } from './deps';
import { aiGuard, writeDraft } from './drafts';

const REPLY_STATUS: Partial<Record<ReplyLabel, LeadStatus>> = {
  interested: 'replied_interested',
  not_now: 'replied_not_now',
  unsubscribe: 'unsubscribed',
};

/** Statuses that a reply must never move a lead out of. */
const TERMINAL: readonly LeadStatus[] = ['unsubscribed', 'closed'];

export async function leadForN8n(deps: ServiceDeps, leadId: string) {
  const lead = await deps.repo.getLead(leadId);
  if (!lead) throw notFound('Lead not found.');
  const campaign = await deps.repo.getCampaignById(lead.campaignId);
  return {
    id: lead.id,
    status: lead.status,
    eligibleForFollowUp: isFollowUpEligible(lead.status),
    day3DelayHours: campaign?.day3DelayHours ?? 72,
    day7DelayHours: campaign?.day7DelayHours ?? 168,
  };
}

/** n8n has only the sender's address for an incoming reply. Prefer a lead we have already emailed. */
export async function findLeadByEmail(deps: ServiceDeps, email: string) {
  const matches = await deps.repo.findLeadsByEmail(email.trim().toLowerCase());
  if (matches.length === 0) throw notFound('No lead with that email.');
  const best = [...matches].sort(
    (a, b) =>
      Number(b.status === 'contacted') - Number(a.status === 'contacted') ||
      b.updatedAt.localeCompare(a.updatedAt),
  )[0];
  return leadForN8n(deps, best.id);
}

/** n8n calls this after waiting. It writes the follow-up as a draft for the user to approve. */
export async function createFollowUpDraft(
  deps: ServiceDeps,
  leadId: string,
  sequenceNumber: number,
): Promise<FollowUp> {
  const lead = await deps.repo.getLead(leadId);
  if (!lead) throw notFound('Lead not found.');
  if (!isFollowUpEligible(lead.status)) {
    throw conflict(`Lead is "${lead.status}", so no follow-up is needed.`, { eligible: false });
  }

  const existing = (await deps.repo.listFollowUps(leadId)).find(
    (f) => f.sequenceNumber === sequenceNumber,
  );
  if (existing) return existing; // n8n retried: do not write a second one

  const draft = await aiGuard(writeDraft(deps, lead, sequenceNumber));
  const fu = await deps.repo.createFollowUp({ leadId, sequenceNumber, ...draft });
  await deps.repo.changeStatus(lead.id, lead.status, {
    changedBy: 'system',
    note: `Follow-up ${sequenceNumber} written, waiting for your approval`,
  });
  return fu;
}

/** n8n calls this once the email has really been sent. Safe to call twice. */
export async function markSent(deps: ServiceDeps, followUpId: string): Promise<FollowUp> {
  const fu = await deps.repo.getFollowUp(followUpId);
  if (!fu) throw notFound('Email not found.');
  if (fu.status === 'sent') return fu;

  const sent = await deps.repo.claimFollowUp(followUpId, 'approved', {
    status: 'sent',
    sentAt: new Date().toISOString(),
  });
  if (!sent) throw conflict('This email has not been approved yet.');

  const lead = await deps.repo.getLead(fu.leadId);
  if (lead && canSendTo(lead.status)) {
    await deps.repo.changeStatus(lead.id, 'contacted', { changedBy: 'system', note: 'Email sent' });
  }
  return sent;
}

/** n8n forwards a lead's reply. The AI labels it and the lead's status follows. */
export async function handleReply(deps: ServiceDeps, leadId: string, replyText: string) {
  const lead = await deps.repo.getLead(leadId);
  if (!lead) throw notFound('Lead not found.');

  const result = await aiGuard(deps.ai.classifyReply({ replyText, leadName: lead.name }));
  const target = REPLY_STATUS[result.label];

  let status: LeadStatus = lead.status;
  if (target && !TERMINAL.includes(lead.status)) {
    await deps.repo.changeStatus(lead.id, target, {
      changedBy: 'system',
      note: `Reply classified as ${result.label}: ${result.summary}`,
    });
    status = target;
  } else {
    await deps.repo.changeStatus(lead.id, lead.status, {
      changedBy: 'system',
      note: `Reply received, classified as ${result.label}: ${result.summary}`,
    });
  }
  return { label: result.label, confidence: result.confidence, summary: result.summary, status };
}
