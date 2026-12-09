export type LeadStatus =
  | 'new'
  | 'drafted'
  | 'awaiting_approval'
  | 'contacted'
  | 'replied_interested'
  | 'replied_not_now'
  | 'unsubscribed'
  | 'closed';

export type LeadSource = 'form' | 'csv' | 'webhook';
export type FollowUpStatus = 'draft' | 'approved' | 'sent';
export type Tone = 'friendly' | 'professional' | 'direct';

export interface User {
  id: string;
  name: string;
  email: string;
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
  changedBy: 'system' | 'user';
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
  /** Share of contacted leads that replied, 0 to 1 */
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

export interface ImportResult {
  added: number;
  skipped: number;
}

export interface AuthResult {
  token: string;
  user: User;
}

export interface Api {
  login(email: string, password: string): Promise<AuthResult>;
  register(name: string, email: string, password: string): Promise<AuthResult>;
  listLeads(params: { status?: LeadStatus | 'all'; q?: string }): Promise<Lead[]>;
  getLead(id: string): Promise<LeadDetail | null>;
  saveDraft(followUpId: string, data: { subject: string; body: string }): Promise<FollowUp>;
  approveDraft(followUpId: string): Promise<LeadDetail>;
  regenerateDraft(followUpId: string): Promise<FollowUp>;
  closeLead(leadId: string): Promise<LeadDetail>;
  importLeads(rows: ImportRow[]): Promise<ImportResult>;
  getCampaign(): Promise<Campaign>;
  updateCampaign(data: Omit<Campaign, 'id'>): Promise<Campaign>;
  getStats(): Promise<Stats>;
}
