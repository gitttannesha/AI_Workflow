import type {
  Campaign,
  ChangedBy,
  FollowUp,
  FollowUpStatus,
  ImportRow,
  Lead,
  LeadDetail,
  LeadSource,
  LeadStatus,
  Tone,
  User,
  UserWithPassword,
} from '../domain/types';

export interface NewFollowUp {
  leadId: string;
  sequenceNumber: number;
  subject: string;
  body: string;
  rationale: string | null;
}

export interface FollowUpPatch {
  subject?: string;
  body?: string;
  rationale?: string | null;
  status?: FollowUpStatus;
  sentAt?: string | null;
}

export interface CampaignPatch {
  name: string;
  tone: Tone;
  fromName: string;
  day3DelayHours: number;
  day7DelayHours: number;
}

/** Everything the app needs from the database. Prisma implements it for real; tests use an in-memory one. */
export interface Repository {
  // users
  createUserWithCampaign(input: {
    email: string;
    name: string;
    passwordHash: string;
  }): Promise<{ user: User; campaign: Campaign }>;
  findUserByEmail(email: string): Promise<UserWithPassword | null>;
  findUserById(id: string): Promise<User | null>;

  // campaign
  getCampaignForUser(userId: string): Promise<Campaign | null>;
  updateCampaign(userId: string, patch: CampaignPatch): Promise<Campaign | null>;

  // leads (scoped to the owner)
  listLeads(userId: string, filter: { status?: LeadStatus; q?: string }): Promise<Lead[]>;
  getLeadDetail(userId: string, leadId: string): Promise<LeadDetail | null>;
  /** Adds leads, skipping emails already in the campaign. Returns only the newly created ones. */
  createLeads(
    userId: string,
    campaignId: string,
    rows: ImportRow[],
    source: LeadSource,
  ): Promise<{ created: Lead[]; skipped: number }>;
  updateLead(
    userId: string,
    leadId: string,
    patch: { name?: string; company?: string | null },
  ): Promise<Lead | null>;
  deleteLead(userId: string, leadId: string): Promise<boolean>;

  // system-level access (n8n, unsubscribe links): no owner check
  getLead(leadId: string): Promise<Lead | null>;
  getCampaignById(campaignId: string): Promise<Campaign | null>;
    /** Every lead (across all users' campaigns) with this exact email. Email is stored lowercase. */
  findLeadsByEmail(email: string): Promise<Lead[]>;
  setLeadScore(leadId: string, score: number): Promise<void>;
  /** Moves a lead to a new status and records it in the history. Same status is allowed (records a note). */
  changeStatus(
    leadId: string,
    to: LeadStatus,
    info: { changedBy: ChangedBy; note: string | null },
  ): Promise<Lead>;

  // follow-ups
  createFollowUp(input: NewFollowUp): Promise<FollowUp>;
  getFollowUp(followUpId: string): Promise<FollowUp | null>;
  /** Returns the follow-up only if its lead belongs to this user. */
  getFollowUpForUser(userId: string, followUpId: string): Promise<FollowUp | null>;
  updateFollowUp(followUpId: string, patch: FollowUpPatch): Promise<FollowUp>;
  /**
   * Atomic compare-and-set: applies the patch only if the follow-up currently has status `from`.
   * Returns the updated follow-up, or null if it was not in that status (someone else got there first).
   * This is what stops a double-click from sending the same email twice.
   */
  claimFollowUp(
    followUpId: string,
    from: FollowUpStatus,
    patch: FollowUpPatch,
  ): Promise<FollowUp | null>;
  listFollowUps(leadId: string): Promise<FollowUp[]>;

  // stats
  listDraftFollowUps(userId: string): Promise<{ lead: Lead; followUp: FollowUp }[]>;
  countSentSince(userId: string, since: Date): Promise<number>;
}
