import type {
  Api,
  AuthResult,
  Campaign,
  FollowUp,
  ImportResult,
  ImportRow,
  Lead,
  LeadDetail,
  LeadSource,
  LeadStatus,
  StatusHistoryItem,
  Stats,
} from './types';
import { canClose } from "./close";
import { STATUS_ORDER } from './status';

// In-browser fake backend. Data lives in localStorage so it survives refreshes.
// Swap for the real API with NEXT_PUBLIC_USE_MOCK=false (see lib/api.ts).

const STORAGE_KEY = 'leadflow-mock-v1';
const DAY = 86_400_000;

interface Store {
  leads: Lead[];
  followUps: FollowUp[];
  history: StatusHistoryItem[];
  campaign: Campaign;
}

const wait = () =>
  process.env.NODE_ENV === 'test' ? Promise.resolve() : new Promise((r) => setTimeout(r, 120));

let counter = 0;
const uid = (prefix: string) => `${prefix}_${Date.now().toString(36)}${(counter++).toString(36)}`;
const ago = (days: number, hours = 0) =>
  new Date(Date.now() - days * DAY - hours * 3_600_000).toISOString();
const inFuture = (days: number) => new Date(Date.now() + days * DAY).toISOString();

const TEMPLATES = [
  (first: string, company: string, from: string) => ({
    subject: `Quick idea for ${company}`,
    body: `Hi ${first},\n\nThanks for your interest. Teams like ${company} usually come to us when follow-ups start slipping through the cracks. We take that off your plate: every lead gets a timely, personal reply without anyone chasing it by hand.\n\nWould a 15-minute call this week work?\n\nBest,\n${from}`,
  }),
  (first: string, company: string, from: string) => ({
    subject: `${first}, a short note about ${company}`,
    body: `Hi ${first},\n\nI saw you got in touch and wanted to follow up properly. If it helps, I can show you how a small team set up automatic follow-ups in an afternoon and stopped losing leads after the first email.\n\nTell me a day that suits you and I will send a calendar invite.\n\nThanks,\n${from}`,
  }),
  (first: string, company: string, from: string) => ({
    subject: `Next step for ${company}?`,
    body: `Hi ${first},\n\nA quick check-in. Is getting faster, more consistent follow-ups something ${company} wants to fix this quarter? If yes, I can share a two-minute walkthrough.\n\nRegards,\n${from}`,
  }),
];

function makeDraft(lead: Pick<Lead, 'name' | 'company'>, from: string, variant: number) {
  const first = lead.name.trim().split(/\s+/)[0];
  return TEMPLATES[variant % TEMPLATES.length](first, lead.company ?? 'your team', from);
}

function seed(): Store {
  const campaign: Campaign = {
    id: 'camp_1',
    name: 'Demo campaign',
    tone: 'friendly',
    fromName: 'Demo Team',
    day3DelayHours: 72,
    day7DelayHours: 168,
  };

  type Step = [LeadStatus, number, ('system' | 'user')?, string?];
  const people: {
    name: string;
    company: string;
    source: LeadSource;
    score: number | null;
    steps: Step[];
    sent?: number[]; // days ago each email was sent, by sequence
    pendingSeq?: number;
  }[] = [
    {
      name: 'Priya Sharma',
      company: 'BrightPath Logistics',
      source: 'form',
      score: null,
      steps: [['new', 0]],
    },
    {
      name: 'Rahul Mehta',
      company: 'Nova Retail',
      source: 'csv',
      score: 74,
      steps: [
        ['new', 1],
        ['drafted', 1],
        ['awaiting_approval', 1],
      ],
      pendingSeq: 0,
    },
    {
      name: 'Daniel Okafor',
      company: 'Kestrel Health',
      source: 'form',
      score: 88,
      steps: [
        ['new', 0],
        ['drafted', 0],
        ['awaiting_approval', 0],
      ],
      pendingSeq: 0,
    },
    {
      name: 'Arjun Nair',
      company: 'Tidal Freight',
      source: 'form',
      score: 79,
      steps: [
        ['new', 0],
        ['drafted', 0],
      ],
      pendingSeq: 0,
    },
    {
      name: 'Ana Costa',
      company: 'Orbit Studio',
      source: 'webhook',
      score: 68,
      steps: [
        ['new', 2],
        ['drafted', 2],
        ['awaiting_approval', 2],
        ['contacted', 2, 'user', 'Draft approved'],
      ],
      sent: [2],
    },
    {
      name: 'Chloe Martin',
      company: 'Paperplane Co',
      source: 'form',
      score: 63,
      steps: [
        ['new', 4],
        ['drafted', 4],
        ['awaiting_approval', 4],
        ['contacted', 4, 'user', 'Draft approved'],
      ],
      sent: [4],
      pendingSeq: 1,
    },
    {
      name: 'Meera Iyer',
      company: 'Lumen Analytics',
      source: 'form',
      score: 91,
      steps: [
        ['new', 6],
        ['drafted', 6],
        ['awaiting_approval', 6],
        ['contacted', 6, 'user', 'Draft approved'],
        [
          'replied_interested',
          1,
          'system',
          'Reply classified as interested: wants a call next week',
        ],
      ],
      sent: [6, 3],
    },
    {
      name: 'Tom Becker',
      company: 'Alder & Finch',
      source: 'csv',
      score: 52,
      steps: [
        ['new', 8],
        ['drafted', 8],
        ['awaiting_approval', 8],
        ['contacted', 8, 'user', 'Draft approved'],
        ['replied_not_now', 3, 'system', 'Reply classified as not now: revisit next quarter'],
      ],
      sent: [8],
    },
    {
      name: 'Sofia Rossi',
      company: 'Verde Foods',
      source: 'webhook',
      score: 40,
      steps: [
        ['new', 9],
        ['drafted', 9],
        ['awaiting_approval', 9],
        ['contacted', 9, 'user', 'Draft approved'],
        ['unsubscribed', 7, 'system', 'Reply classified as unsubscribe'],
      ],
      sent: [9],
    },
    {
      name: 'Kenji Tanaka',
      company: 'Harbor Systems',
      source: 'csv',
      score: 85,
      steps: [
        ['new', 12],
        ['drafted', 12],
        ['awaiting_approval', 12],
        ['contacted', 12, 'user', 'Draft approved'],
        ['replied_interested', 9, 'system', 'Reply classified as interested'],
        ['closed', 5, 'user', 'Deal won'],
      ],
      sent: [12, 9],
    },
  ];

  const leads: Lead[] = [];
  const followUps: FollowUp[] = [];
  const history: StatusHistoryItem[] = [];

  people.forEach((p, i) => {
    const id = `lead_${i + 1}`;
    const email = `${p.name.split(' ')[0].toLowerCase()}@${p.company
      .split(' ')[0]
      .toLowerCase()
      .replace(/[^a-z]/g, '')}.example`;
    const last = p.steps[p.steps.length - 1];
    leads.push({
      id,
      name: p.name,
      email,
      company: p.company,
      source: p.source,
      status: last[0],
      score: p.score,
      campaignId: campaign.id,
      createdAt: ago(p.steps[0][1]),
      updatedAt: ago(last[1]),
    });

    p.steps.forEach((s, j) => {
      history.push({
        id: `hist_${i + 1}_${j}`,
        leadId: id,
        fromStatus: j === 0 ? null : p.steps[j - 1][0],
        toStatus: s[0],
        changedBy: s[2] ?? 'system',
        note:
          s[3] ??
          (s[0] === 'new'
            ? 'Lead added'
            : s[0] === 'drafted'
              ? 'Score ' + p.score + ' and first draft written by AI'
              : s[0] === 'awaiting_approval'
                ? 'Waiting for your approval'
                : null),
        createdAt: ago(s[1], ((p.steps.length - j) * 5) / 60),
      });
    });

    (p.sent ?? []).forEach((daysAgo, seq) => {
      const d = makeDraft({ name: p.name, company: p.company }, campaign.fromName, seq);
      followUps.push({
        id: `fu_${i + 1}_${seq}`,
        leadId: id,
        sequenceNumber: seq,
        subject: d.subject,
        body: d.body,
        rationale: null,
        status: 'sent',
        scheduledFor: null,
        sentAt: ago(daysAgo),
        createdAt: ago(daysAgo, 1),
      });
    });

    if (p.pendingSeq !== undefined) {
      const d = makeDraft(
        { name: p.name, company: p.company },
        campaign.fromName,
        p.pendingSeq + i,
      );
      followUps.push({
        id: `fu_${i + 1}_${p.pendingSeq}`,
        leadId: id,
        sequenceNumber: p.pendingSeq,
        subject: d.subject,
        body: d.body,
        rationale: `${p.name.split(' ')[0]} asked about ${p.company}'s workflow, so the draft leads with follow-up time saved and keeps the ask small.`,
        status: 'draft',
        scheduledFor: p.pendingSeq === 0 ? null : inFuture(0),
        sentAt: null,
        createdAt: ago(0, 1),
      });
    }
  });

  return { leads, followUps, history, campaign };
}

function load(): Store {
  if (typeof window === 'undefined') return seed();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Store;
  } catch {
    // fall through to a fresh seed
  }
  const fresh = seed();
  save(fresh);
  return fresh;
}

function save(store: Store) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // storage full or blocked: changes last until refresh
  }
}

export function resetMockData() {
  if (typeof window !== 'undefined') window.localStorage.removeItem(STORAGE_KEY);
}

function detail(store: Store, id: string): LeadDetail | null {
  const lead = store.leads.find((l) => l.id === id);
  if (!lead) return null;
  return {
    ...lead,
    followUps: store.followUps
      .filter((f) => f.leadId === id)
      .sort((a, b) => a.sequenceNumber - b.sequenceNumber),
    history: store.history
      .filter((h) => h.leadId === id)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  };
}

function authFor(email: string, name?: string): AuthResult {
  const nice = name?.trim() || email.split('@')[0].replace(/[._-]+/g, ' ');
  return {
    token: 'mock-token',
    user: { id: 'user_1', email, name: nice.replace(/\b\w/g, (c) => c.toUpperCase()) },
  };
}

export const mockApi: Api = {
  async login(email, password) {
    await wait();
    if (!email.includes('@') || password.length < 6) {
      throw new Error('Check your email and password (6 or more characters).');
    }
    return authFor(email, email === 'demo@leadflow.dev' ? 'Demo User' : undefined);
  },

  async register(name, email, password) {
    await wait();
    if (!name.trim()) throw new Error('Enter your name.');
    if (!email.includes('@')) throw new Error('Enter a valid email address.');
    if (password.length < 8) throw new Error('Use a password with 8 or more characters.');
    return authFor(email, name);
  },

  async listLeads({ status, q }) {
    await wait();
    const term = q?.trim().toLowerCase();
    return load()
      .leads.filter((l) => !status || status === 'all' || l.status === status)
      .filter(
        (l) =>
          !term ||
          l.name.toLowerCase().includes(term) ||
          l.email.toLowerCase().includes(term) ||
          (l.company ?? '').toLowerCase().includes(term),
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async getLead(id) {
    await wait();
    return detail(load(), id);
  },

  async saveDraft(followUpId, data) {
    await wait();
    const store = load();
    const fu = store.followUps.find((f) => f.id === followUpId);
    if (!fu) throw new Error('Draft not found.');
    if (fu.status !== 'draft') throw new Error('This email was already sent and cannot be edited.');
    fu.subject = data.subject;
    fu.body = data.body;
    save(store);
    return fu;
  },

  async approveDraft(followUpId) {
    await wait();
    const store = load();
    const fu = store.followUps.find((f) => f.id === followUpId);
    if (!fu) throw new Error('Draft not found.');
    if (fu.status !== 'draft') throw new Error('This email was already sent.');
    const lead = store.leads.find((l) => l.id === fu.leadId)!;
    const now = new Date().toISOString();

    fu.status = 'sent';
    fu.sentAt = now;
    fu.scheduledFor = null;

    if (lead.status !== 'contacted') {
      store.history.push({
        id: uid('hist'),
        leadId: lead.id,
        fromStatus: lead.status,
        toStatus: 'contacted',
        changedBy: 'user',
        note: 'Draft approved and sent',
        createdAt: now,
      });
      lead.status = 'contacted';
    } else {
      store.history.push({
        id: uid('hist'),
        leadId: lead.id,
        fromStatus: 'contacted',
        toStatus: 'contacted',
        changedBy: 'user',
        note: 'Follow-up approved and sent',
        createdAt: now,
      });
    }
    lead.updatedAt = now;
    save(store);
    return detail(store, lead.id)!;
  },

  async regenerateDraft(followUpId) {
    await wait();
    const store = load();
    const fu = store.followUps.find((f) => f.id === followUpId);
    if (!fu) throw new Error('Draft not found.');
    if (fu.status !== 'draft') throw new Error('This email was already sent.');
    const lead = store.leads.find((l) => l.id === fu.leadId)!;
    const options = TEMPLATES.map((_, i) => makeDraft(lead, store.campaign.fromName, i)).filter(
      (d) => d.subject !== fu.subject,
    );
    const d = options[Math.floor(Math.random() * options.length)];
    fu.subject = d.subject;
    fu.body = d.body;
    save(store);
    return fu;
  },

    async closeLead(leadId) {
    await wait();
    const store = load();
    const lead = store.leads.find((l) => l.id === leadId);
    if (!lead) throw new Error('Lead not found.');
    if (!canClose(lead.status)) {
      throw new Error(`A lead that is "${lead.status}" cannot be closed.`);
    }
    const now = new Date().toISOString();
    store.history.push({
      id: uid('hist'),
      leadId: lead.id,
      fromStatus: lead.status,
      toStatus: 'closed',
      changedBy: 'user',
      note: 'Closed by you',
      createdAt: now,
    });
    lead.status = 'closed';
    lead.updatedAt = now;
    save(store);
    return detail(store, lead.id)!;
  },

  async importLeads(rows: ImportRow[]): Promise<ImportResult> {
    await wait();
    const store = load();
    const existing = new Set(store.leads.map((l) => l.email.toLowerCase()));
    let added = 0;
    let skipped = 0;
    for (const row of rows) {
      const email = row.email.toLowerCase();
      if (existing.has(email)) {
        skipped++;
        continue;
      }
      existing.add(email);
      const now = new Date().toISOString();
      const id = uid('lead');
      store.leads.push({
        id,
        name: row.name,
        email,
        company: row.company || null,
        source: 'csv',
        status: 'new',
        score: null,
        campaignId: store.campaign.id,
        createdAt: now,
        updatedAt: now,
      });
      store.history.push({
        id: uid('hist'),
        leadId: id,
        fromStatus: null,
        toStatus: 'new',
        changedBy: 'system',
        note: 'Imported from CSV',
        createdAt: now,
      });
      added++;
    }
    save(store);
    return { added, skipped };
  },

  async getCampaign() {
    await wait();
    return load().campaign;
  },

  async updateCampaign(data) {
    await wait();
    const store = load();
    store.campaign = { ...store.campaign, ...data };
    save(store);
    return store.campaign;
  },

  async getStats(): Promise<Stats> {
    await wait();
    const store = load();
    const byStatus = Object.fromEntries(STATUS_ORDER.map((s) => [s, 0])) as Record<
      LeadStatus,
      number
    >;
    store.leads.forEach((l) => byStatus[l.status]++);

    const weekAgo = Date.now() - 7 * DAY;
    const sentThisWeek = store.followUps.filter(
      (f) => f.sentAt && new Date(f.sentAt).getTime() > weekAgo,
    ).length;

    const repliedTotal = byStatus.replied_interested + byStatus.replied_not_now;
    const contactedTotal =
      byStatus.contacted + repliedTotal + byStatus.unsubscribed + byStatus.closed;

    const awaiting = store.followUps
      .filter((f) => f.status === 'draft')
      .map((followUp) => ({ followUp, lead: store.leads.find((l) => l.id === followUp.leadId)! }))
      .filter(
        (x) => x.lead && ['drafted', 'awaiting_approval', 'contacted'].includes(x.lead.status),
      )
      .sort((a, b) => (b.lead.score ?? 0) - (a.lead.score ?? 0));

    return {
      total: store.leads.length,
      byStatus,
      sentThisWeek,
      replyRate: contactedTotal ? repliedTotal / contactedTotal : 0,
      contactedTotal,
      repliedTotal,
      awaiting,
    };
  },
};
