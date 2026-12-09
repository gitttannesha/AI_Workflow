import type { LeadStatus } from './types';

/** A follow-up email may only be approved and sent while the lead is in one of these states. */
export const SENDABLE_STATUSES: readonly LeadStatus[] = [
  'drafted',
  'awaiting_approval',
  'contacted',
];

/** Automatic follow-ups (day 3 / day 7) only continue while the lead has not replied or opted out. */
export const FOLLOW_UP_ELIGIBLE: readonly LeadStatus[] = ['contacted'];

export const canSendTo = (s: LeadStatus) => SENDABLE_STATUSES.includes(s);
export const isFollowUpEligible = (s: LeadStatus) => FOLLOW_UP_ELIGIBLE.includes(s);

/** A lead can be closed by the user unless it already opted out or is already closed. */
export const canClose = (s: LeadStatus) => s !== 'closed' && s !== 'unsubscribed';