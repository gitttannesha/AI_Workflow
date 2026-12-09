import { randomUUID } from 'node:crypto';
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
  StatusHistoryItem,
  User,
  UserWithPassword,
} from '../domain/types';
import { DuplicateError } from '../lib/errors';
import type { CampaignPatch, FollowUpPatch, NewFollowUp, Repository } from './repository';

type StoredLead = Lead & { userId: string };
type StoredCampaign = Campaign & { userId: string };

/** In-memory Repository used by the tests. It follows the same rules as the Prisma one. */
export class MemoryRepository implements Repository {
  users: UserWithPassword[] = [];
  campaigns: StoredCampaign[] = [];
  leads: StoredLead[] = [];
  followUps: FollowUp[] = [];
  history: StatusHistoryItem[] = [];

  private now() {
    return new Date().toISOString();
  }

  private strip(l: StoredLead): Lead {
    const { userId: _userId, ...lead } = l;
    return { ...lead };
  }

  // ---- users ----
  async createUserWithCampaign(input: { email: string; name: string; passwordHash: string }) {
    if (this.users.some((u) => u.email === input.email)) throw new DuplicateError('email');
    const user: UserWithPassword = { id: randomUUID(), ...input };
    this.users.push(user);
    const campaign: StoredCampaign = {
      id: randomUUID(),
      userId: user.id,
      name: 'My campaign',
      tone: 'friendly',
      fromName: user.name,
      day3DelayHours: 72,
      day7DelayHours: 168,
    };
    this.campaigns.push(campaign);
    return {
      user: { id: user.id, name: user.name, email: user.email },
      campaign: this.publicCampaign(campaign),
    };
  }

  async findUserByEmail(email: string) {
    return this.users.find((u) => u.email === email) ?? null;
  }

  async findUserById(id: string): Promise<User | null> {
    const u = this.users.find((x) => x.id === id);
    return u ? { id: u.id, name: u.name, email: u.email } : null;
  }

  // ---- campaign ----
  private publicCampaign(c: StoredCampaign): Campaign {
    const { userId: _userId, ...campaign } = c;
    return { ...campaign };
  }

  async getCampaignForUser(userId: string) {
    const c = this.campaigns.find((x) => x.userId === userId);
    return c ? this.publicCampaign(c) : null;
  }

  async getCampaignById(campaignId: string) {
    const c = this.campaigns.find((x) => x.id === campaignId);
    return c ? this.publicCampaign(c) : null;
  }

  async updateCampaign(userId: string, patch: CampaignPatch) {
    const c = this.campaigns.find((x) => x.userId === userId);
    if (!c) return null;
    Object.assign(c, patch);
    return this.publicCampaign(c);
  }

  // ---- leads ----
  async listLeads(userId: string, filter: { status?: LeadStatus; q?: string }) {
    const q = filter.q?.trim().toLowerCase();
    return this.leads
      .filter((l) => l.userId === userId)
      .filter((l) => !filter.status || l.status === filter.status)
      .filter(
        (l) =>
          !q ||
          l.name.toLowerCase().includes(q) ||
          l.email.toLowerCase().includes(q) ||
          (l.company ?? '').toLowerCase().includes(q),
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((l) => this.strip(l));
  }

  async getLeadDetail(userId: string, leadId: string): Promise<LeadDetail | null> {
    const lead = this.leads.find((l) => l.id === leadId && l.userId === userId);
    if (!lead) return null;
    return {
      ...this.strip(lead),
      followUps: await this.listFollowUps(leadId),
      history: this.history.filter((h) => h.leadId === leadId).map((h) => ({ ...h })),
    };
  }

  async createLeads(userId: string, campaignId: string, rows: ImportRow[], source: LeadSource) {
    const existing = new Set(
      this.leads.filter((l) => l.campaignId === campaignId).map((l) => l.email),
    );
    const created: Lead[] = [];
    let skipped = 0;
    for (const row of rows) {
      const email = row.email.toLowerCase();
      if (existing.has(email)) {
        skipped++;
        continue;
      }
      existing.add(email);
      const now = this.now();
      const lead: StoredLead = {
        id: randomUUID(),
        userId,
        campaignId,
        name: row.name,
        email,
        company: row.company || null,
        source,
        status: 'new',
        score: null,
        createdAt: now,
        updatedAt: now,
      };
      this.leads.push(lead);
      this.history.push({
        id: randomUUID(),
        leadId: lead.id,
        fromStatus: null,
        toStatus: 'new',
        changedBy: 'system',
        note: source === 'csv' ? 'Imported from CSV' : 'Lead added',
        createdAt: now,
      });
      created.push(this.strip(lead));
    }
    return { created, skipped };
  }

  async updateLead(
    userId: string,
    leadId: string,
    patch: { name?: string; company?: string | null },
  ) {
    const lead = this.leads.find((l) => l.id === leadId && l.userId === userId);
    if (!lead) return null;
    if (patch.name !== undefined) lead.name = patch.name;
    if (patch.company !== undefined) lead.company = patch.company;
    lead.updatedAt = this.now();
    return this.strip(lead);
  }

  async deleteLead(userId: string, leadId: string) {
    const i = this.leads.findIndex((l) => l.id === leadId && l.userId === userId);
    if (i === -1) return false;
    this.leads.splice(i, 1);
    this.followUps = this.followUps.filter((f) => f.leadId !== leadId);
    this.history = this.history.filter((h) => h.leadId !== leadId);
    return true;
  }

  // ---- system-level ----
  async getLead(leadId: string) {
    const l = this.leads.find((x) => x.id === leadId);
    return l ? this.strip(l) : null;
  }
  
    async findLeadsByEmail(email: string) {
    const e = email.toLowerCase();
    return this.leads.filter((l) => l.email === e).map((l) => this.strip(l));
  }

  async setLeadScore(leadId: string, score: number) {
    const l = this.leads.find((x) => x.id === leadId);
    if (l) l.score = score;
  }

  async changeStatus(
    leadId: string,
    to: LeadStatus,
    info: { changedBy: ChangedBy; note: string | null },
  ) {
    const l = this.leads.find((x) => x.id === leadId);
    if (!l) throw new Error('lead not found');
    const now = this.now();
    this.history.push({
      id: randomUUID(),
      leadId,
      fromStatus: l.status,
      toStatus: to,
      changedBy: info.changedBy,
      note: info.note,
      createdAt: now,
    });
    l.status = to;
    l.updatedAt = now;
    return this.strip(l);
  }

  // ---- follow-ups ----
  async createFollowUp(input: NewFollowUp) {
    const fu: FollowUp = {
      id: randomUUID(),
      ...input,
      status: 'draft',
      scheduledFor: null,
      sentAt: null,
      createdAt: this.now(),
    };
    this.followUps.push(fu);
    return { ...fu };
  }

  async getFollowUp(id: string) {
    const f = this.followUps.find((x) => x.id === id);
    return f ? { ...f } : null;
  }

  async getFollowUpForUser(userId: string, id: string) {
    const f = this.followUps.find((x) => x.id === id);
    if (!f) return null;
    const owns = this.leads.some((l) => l.id === f.leadId && l.userId === userId);
    return owns ? { ...f } : null;
  }

  async updateFollowUp(id: string, patch: FollowUpPatch) {
    const f = this.followUps.find((x) => x.id === id);
    if (!f) throw new Error('follow-up not found');
    Object.assign(f, patch);
    return { ...f };
  }

  async claimFollowUp(id: string, from: FollowUpStatus, patch: FollowUpPatch) {
    const f = this.followUps.find((x) => x.id === id);
    if (!f || f.status !== from) return null;
    Object.assign(f, patch);
    return { ...f };
  }

  async listFollowUps(leadId: string) {
    return this.followUps
      .filter((f) => f.leadId === leadId)
      .sort((a, b) => a.sequenceNumber - b.sequenceNumber || a.createdAt.localeCompare(b.createdAt))
      .map((f) => ({ ...f }));
  }

  // ---- stats ----
  async listDraftFollowUps(userId: string) {
    return this.followUps
      .filter((f) => f.status === 'draft')
      .flatMap((f) => {
        const l = this.leads.find((x) => x.id === f.leadId && x.userId === userId);
        return l ? [{ lead: this.strip(l), followUp: { ...f } }] : [];
      });
  }

  async countSentSince(userId: string, since: Date) {
    return this.followUps.filter((f) => {
      if (f.status !== 'sent' || !f.sentAt || new Date(f.sentAt) <= since) return false;
      return this.leads.some((l) => l.id === f.leadId && l.userId === userId);
    }).length;
  }
}
