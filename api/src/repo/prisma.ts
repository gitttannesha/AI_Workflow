import type { Prisma, PrismaClient } from '@prisma/client';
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
  Tone,
} from '../domain/types';
import { DuplicateError } from '../lib/errors';
import type { CampaignPatch, FollowUpPatch, NewFollowUp, Repository } from './repository';

// Thin mapping layer between Prisma rows and the domain types. Keep logic out of here:
// business rules live in services/, which are tested against the in-memory repository.

type LeadRow = Prisma.LeadGetPayload<object>;
type FollowUpRow = Prisma.FollowUpGetPayload<object>;
type HistoryRow = Prisma.StatusHistoryGetPayload<object>;
type CampaignRow = Prisma.CampaignGetPayload<object>;

const iso = (d: Date) => d.toISOString();

const toLead = (l: LeadRow): Lead => ({
  id: l.id,
  name: l.name,
  email: l.email,
  company: l.company,
  source: l.source,
  status: l.status,
  score: l.score,
  campaignId: l.campaignId,
  createdAt: iso(l.createdAt),
  updatedAt: iso(l.updatedAt),
});

const toFollowUp = (f: FollowUpRow): FollowUp => ({
  id: f.id,
  leadId: f.leadId,
  sequenceNumber: f.sequenceNumber,
  subject: f.subject,
  body: f.body,
  rationale: f.rationale,
  status: f.status,
  scheduledFor: f.scheduledFor ? iso(f.scheduledFor) : null,
  sentAt: f.sentAt ? iso(f.sentAt) : null,
  createdAt: iso(f.createdAt),
});

const toHistory = (h: HistoryRow): StatusHistoryItem => ({
  id: h.id,
  leadId: h.leadId,
  fromStatus: h.fromStatus,
  toStatus: h.toStatus,
  changedBy: h.changedBy,
  note: h.note,
  createdAt: iso(h.createdAt),
});

const toCampaign = (c: CampaignRow): Campaign => ({
  id: c.id,
  name: c.name,
  tone: c.tone as Tone,
  fromName: c.fromName,
  day3DelayHours: c.day3DelayHours,
  day7DelayHours: c.day7DelayHours,
});

const isUniqueViolation = (e: unknown) =>
  typeof e === 'object' && e !== null && (e as { code?: string }).code === 'P2002';

export class PrismaRepository implements Repository {
  constructor(private db: PrismaClient) {}

  // ---- users ----
  async createUserWithCampaign(input: { email: string; name: string; passwordHash: string }) {
    try {
      return await this.db.$transaction(async (tx) => {
        const user = await tx.user.create({ data: input });
        const campaign = await tx.campaign.create({
          data: { userId: user.id, name: 'My campaign', fromName: user.name },
        });
        return {
          user: { id: user.id, name: user.name, email: user.email },
          campaign: toCampaign(campaign),
        };
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw new DuplicateError('email');
      throw e;
    }
  }

  async findUserByEmail(email: string) {
    const u = await this.db.user.findUnique({ where: { email } });
    return u ? { id: u.id, name: u.name, email: u.email, passwordHash: u.passwordHash } : null;
  }

  async findUserById(id: string) {
    const u = await this.db.user.findUnique({ where: { id } });
    return u ? { id: u.id, name: u.name, email: u.email } : null;
  }

  // ---- campaign ----
  async getCampaignForUser(userId: string) {
    const c = await this.db.campaign.findFirst({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
    return c ? toCampaign(c) : null;
  }

  async getCampaignById(campaignId: string) {
    const c = await this.db.campaign.findUnique({ where: { id: campaignId } });
    return c ? toCampaign(c) : null;
  }

  async updateCampaign(userId: string, patch: CampaignPatch) {
    const existing = await this.db.campaign.findFirst({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
    if (!existing) return null;
    return toCampaign(await this.db.campaign.update({ where: { id: existing.id }, data: patch }));
  }

  // ---- leads ----
  async listLeads(userId: string, filter: { status?: LeadStatus; q?: string }) {
    const q = filter.q?.trim();
    const rows = await this.db.lead.findMany({
      where: {
        userId,
        ...(filter.status ? { status: filter.status } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { email: { contains: q, mode: 'insensitive' } },
                { company: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toLead);
  }

  async getLeadDetail(userId: string, leadId: string): Promise<LeadDetail | null> {
    const row = await this.db.lead.findFirst({
      where: { id: leadId, userId },
      include: {
        followUps: { orderBy: [{ sequenceNumber: 'asc' }, { createdAt: 'asc' }] },
        statusHistory: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!row) return null;
    return {
      ...toLead(row),
      followUps: row.followUps.map(toFollowUp),
      history: row.statusHistory.map(toHistory),
    };
  }

  async createLeads(userId: string, campaignId: string, rows: ImportRow[], source: LeadSource) {
    // createManyAndReturn + skipDuplicates relies on the unique (campaignId, email) constraint,
    // so it stays correct even if two imports run at the same time.
    const data = rows.map((r) => ({
      userId,
      campaignId,
      name: r.name,
      email: r.email.toLowerCase(),
      company: r.company || null,
      source,
    }));
    const created = await this.db.lead.createManyAndReturn({ data, skipDuplicates: true });
    if (created.length > 0) {
      await this.db.statusHistory.createMany({
        data: created.map((l) => ({
          leadId: l.id,
          toStatus: 'new' as const,
          changedBy: 'system' as const,
          note: source === 'csv' ? 'Imported from CSV' : 'Lead added',
        })),
      });
    }
    return { created: created.map(toLead), skipped: rows.length - created.length };
  }

  async updateLead(
    userId: string,
    leadId: string,
    patch: { name?: string; company?: string | null },
  ) {
    const { count } = await this.db.lead.updateMany({ where: { id: leadId, userId }, data: patch });
    if (count === 0) return null;
    const row = await this.db.lead.findUnique({ where: { id: leadId } });
    return row ? toLead(row) : null;
  }

  async deleteLead(userId: string, leadId: string) {
    const { count } = await this.db.lead.deleteMany({ where: { id: leadId, userId } });
    return count > 0;
  }

  // ---- system-level ----
  async getLead(leadId: string) {
    const l = await this.db.lead.findUnique({ where: { id: leadId } });
    return l ? toLead(l) : null;
  }

    async findLeadsByEmail(email: string) {
    const rows = await this.db.lead.findMany({ where: { email: email.toLowerCase() } });
    return rows.map(toLead);
  }

  async setLeadScore(leadId: string, score: number) {
    await this.db.lead.update({ where: { id: leadId }, data: { score } });
  }

  async changeStatus(
    leadId: string,
    to: LeadStatus,
    info: { changedBy: ChangedBy; note: string | null },
  ) {
    return this.db.$transaction(async (tx) => {
      const current = await tx.lead.findUniqueOrThrow({ where: { id: leadId } });
      const updated = await tx.lead.update({ where: { id: leadId }, data: { status: to } });
      await tx.statusHistory.create({
        data: {
          leadId,
          fromStatus: current.status,
          toStatus: to,
          changedBy: info.changedBy,
          note: info.note,
        },
      });
      return toLead(updated);
    });
  }

  // ---- follow-ups ----
  async createFollowUp(input: NewFollowUp) {
    return toFollowUp(await this.db.followUp.create({ data: input }));
  }

  async getFollowUp(id: string) {
    const f = await this.db.followUp.findUnique({ where: { id } });
    return f ? toFollowUp(f) : null;
  }

  async getFollowUpForUser(userId: string, id: string) {
    const f = await this.db.followUp.findFirst({ where: { id, lead: { userId } } });
    return f ? toFollowUp(f) : null;
  }

  async updateFollowUp(id: string, patch: FollowUpPatch) {
    const { sentAt, ...rest } = patch;
    const data: Prisma.FollowUpUpdateInput = { ...rest };
    if (sentAt !== undefined) data.sentAt = sentAt === null ? null : new Date(sentAt);
    return toFollowUp(await this.db.followUp.update({ where: { id }, data }));
  }

  async claimFollowUp(id: string, from: FollowUpStatus, patch: FollowUpPatch) {
    const { sentAt, ...rest } = patch;
    const data: Prisma.FollowUpUpdateManyMutationInput = { ...rest };
    if (sentAt !== undefined) data.sentAt = sentAt === null ? null : new Date(sentAt);
    // One SQL UPDATE ... WHERE status = from: only one concurrent caller can match.
    const { count } = await this.db.followUp.updateMany({ where: { id, status: from }, data });
    if (count === 0) return null;
    const row = await this.db.followUp.findUnique({ where: { id } });
    return row ? toFollowUp(row) : null;
  }

  async listFollowUps(leadId: string) {
    const rows = await this.db.followUp.findMany({
      where: { leadId },
      orderBy: [{ sequenceNumber: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map(toFollowUp);
  }

  // ---- stats ----
  async listDraftFollowUps(userId: string) {
    const rows = await this.db.followUp.findMany({
      where: { status: 'draft', lead: { userId } },
      include: { lead: true },
    });
    return rows.map(({ lead, ...f }) => ({
      lead: toLead(lead),
      followUp: toFollowUp(f as FollowUpRow),
    }));
  }

  async countSentSince(userId: string, since: Date) {
    return this.db.followUp.count({
      where: { status: 'sent', sentAt: { gt: since }, lead: { userId } },
    });
  }
}
