import { AiError } from '../ai/client';
import type { FollowUp, Lead } from '../domain/types';
import { badGateway } from '../lib/errors';
import type { ServiceDeps } from './deps';

/** Turns "the AI service is down" into an error message that is safe to show. */
export async function aiGuard<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (e) {
    if (e instanceof AiError)
      throw badGateway('The AI service is not available right now. Please try again in a moment.');
    throw e;
  }
}

async function previousEmails(deps: ServiceDeps, leadId: string) {
  const all = await deps.repo.listFollowUps(leadId);
  return all.filter((f) => f.status !== 'draft').map((f) => ({ subject: f.subject, body: f.body }));
}

/** Asks the AI for an email for this lead at this point in the sequence. Does not save anything. */
export async function writeDraft(deps: ServiceDeps, lead: Lead, sequenceNumber: number) {
  const campaign = await deps.repo.getCampaignById(lead.campaignId);
  if (!campaign) throw new Error('Lead has no campaign.');
  return deps.ai.generateFollowup({
    lead: { name: lead.name, email: lead.email, company: lead.company },
    tone: campaign.tone,
    fromName: campaign.fromName,
    sequenceNumber,
    previousEmails: await previousEmails(deps, lead.id),
  });
}

/**
 * Scores a new lead and writes its first email. Runs in the background after a lead is added.
 * It never throws: if the AI fails the lead stays "new" with a note, and can be retried.
 */
export async function processNewLead(deps: ServiceDeps, leadId: string): Promise<void> {
  const { repo, ai } = deps;
  const lead = await repo.getLead(leadId);
  if (!lead || lead.status !== 'new') return;

  try {
    const scored = await ai.scoreLead({
      name: lead.name,
      email: lead.email,
      company: lead.company,
    });
    await repo.setLeadScore(lead.id, scored.score);

    const existing = (await repo.listFollowUps(lead.id)).find((f) => f.sequenceNumber === 0);
    if (!existing) {
      const draft = await writeDraft(deps, lead, 0);
      await repo.createFollowUp({ leadId: lead.id, sequenceNumber: 0, ...draft });
    }

    await repo.changeStatus(lead.id, 'drafted', {
      changedBy: 'system',
      note: `Score ${scored.score} and first draft written by AI`,
    });
    await repo.changeStatus(lead.id, 'awaiting_approval', {
      changedBy: 'system',
      note: 'Waiting for your approval',
    });
  } catch (e) {
    console.error(
      `Drafting failed for lead ${leadId}:`,
      e instanceof Error ? e.message : 'unknown error',
    );
    await repo
      .changeStatus(lead.id, 'new', {
        changedBy: 'system',
        note: 'The AI could not write a draft. You can retry from the lead page.',
      })
      .catch(() => undefined);
  }
}

/** Processes several leads, a few at a time so a big import does not flood the AI service. */
export async function processLeads(
  deps: ServiceDeps,
  leads: Lead[],
  concurrency = 3,
): Promise<void> {
  const queue = [...leads];
  const workers = Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    for (let lead = queue.shift(); lead; lead = queue.shift()) {
      await processNewLead(deps, lead.id);
    }
  });
  await Promise.all(workers);
}

export type { FollowUp };
