import { canClose } from '../domain/status';
import { conflict, notFound } from '../lib/errors';
import type { ServiceDeps } from './deps';

/** The user marks a lead as closed. The owner check happens through getLeadDetail. */
export async function closeLead(deps: ServiceDeps, userId: string, leadId: string) {
  const detail = await deps.repo.getLeadDetail(userId, leadId);
  if (!detail) throw notFound('Lead not found.');
  if (!canClose(detail.status)) {
    throw conflict(`A lead that is "${detail.status}" cannot be closed.`);
  }
  await deps.repo.changeStatus(leadId, 'closed', { changedBy: 'user', note: 'Closed by you' });
  const after = await deps.repo.getLeadDetail(userId, leadId);
  if (!after) throw notFound('Lead not found.');
  return after;
}