// Domain types. They mirror frontend/src/lib/types.ts so JSON goes straight to the UI.
// Dates are ISO strings.

export const LEAD_STATUSES = [
  'new',
  'drafted',
  'awaiting_approval',
  'contacted',
  'replied_interested',
  'replied_not_now',
  'unsubscribed',
  'closed',
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export type LeadSource = 'form' | 'csv' | 'webhook';
export type FollowUpStatus = 'draft' | 'approved' | 'sent';
export type ChangedBy = 'system' | 'user';
export type Tone = 'friendly' | 'professional' | 'direct';

export interface User {
  id: string;
  name: string;
  email: string;
}

export interface UserWithPassword extends User {
  passwordHash: string;
}

export interface Lead {
  id: string;
  name: string;
  email: string;
  company: string | null;
  source: LeadSource;
  status: LeadStatus;
  score: number | null;
  campaignId: string;
  createdAt: string;
  updatedAt: string;
}

export interface FollowUp {
  id: string;
  leadId: string;
  /** 0 = first email, 1 = day 3 follow-up, 2 = day 7 follow-up */
  sequenceNumber: number;
  subject: string;
  body: string;
  rationale: string | null;
  status: FollowUpStatus;
  scheduledFor: string | null;
  sentAt: string | null;
  createdAt: string;
}

export interface StatusHistoryItem {
  id: string;
  leadId: string;
  fromStatus: LeadStatus | null;
  toStatus: LeadStatus;
  changedBy: ChangedBy;
  note: string | null;
  createdAt: string;
}

export interface LeadDetail extends Lead {
  followUps: FollowUp[];
  history: StatusHistoryItem[];
}

export interface Campaign {
  id: string;
  name: string;
  tone: Tone;
  fromName: string;
  day3DelayHours: number;
  day7DelayHours: number;
}

export interface AwaitingItem {
  lead: Lead;
  followUp: FollowUp;
}

export interface Stats {
  total: number;
  byStatus: Record<LeadStatus, number>;
  sentThisWeek: number;
  replyRate: number;
  contactedTotal: number;
  repliedTotal: number;
  awaiting: AwaitingItem[];
}

export interface ImportRow {
  name: string;
  email: string;
  company: string;
}
