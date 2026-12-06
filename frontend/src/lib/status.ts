import type { LeadStatus } from './types';

export const STATUS_ORDER: LeadStatus[] = [
  'new',
  'drafted',
  'awaiting_approval',
  'contacted',
  'replied_interested',
  'replied_not_now',
  'unsubscribed',
  'closed',
];

export const STATUS_LABEL: Record<LeadStatus, string> = {
  new: 'New',
  drafted: 'Draft ready',
  awaiting_approval: 'Needs approval',
  contacted: 'Contacted',
  replied_interested: 'Interested',
  replied_not_now: 'Not now',
  unsubscribed: 'Unsubscribed',
  closed: 'Closed',
};

// Full class strings so Tailwind can see them.
export const STATUS_BADGE: Record<LeadStatus, string> = {
  new: 'bg-[#e4e9f4] text-[#2f3f66]',
  drafted: 'bg-[#fdf1d6] text-[#7a4b00]',
  awaiting_approval: 'bg-[#fdf1d6] text-[#7a4b00]',
  contacted: 'bg-[#dfe7ff] text-[#1f3aa8]',
  replied_interested: 'bg-[#dcf1e6] text-[#14573b]',
  replied_not_now: 'bg-[#e9edf2] text-[#434d62]',
  unsubscribed: 'bg-[#f6e0dd] text-[#7d2a22]',
  closed: 'bg-[#e9edf2] text-[#434d62]',
};

export const STATUS_BAR: Record<LeadStatus, string> = {
  new: 'bg-[#9aa8c7]',
  drafted: 'bg-[#f2c35e]',
  awaiting_approval: 'bg-[#e8a317]',
  contacted: 'bg-[#2c4fd8]',
  replied_interested: 'bg-[#1f7a55]',
  replied_not_now: 'bg-[#8b94a7]',
  unsubscribed: 'bg-[#c0564b]',
  closed: 'bg-[#4f5970]',
};

export const SEQUENCE_LABEL: Record<number, string> = {
  0: 'First email',
  1: 'Day 3 follow-up',
  2: 'Day 7 follow-up',
};

export function sequenceLabel(n: number): string {
  return SEQUENCE_LABEL[n] ?? `Follow-up ${n}`;
}
