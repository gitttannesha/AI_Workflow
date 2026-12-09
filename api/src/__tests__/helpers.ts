import request from 'supertest';
import { createApp, type AppConfig } from '../app';
import type {
  AiClient,
  ClassifyResult,
  FollowupInput,
  FollowupResult,
  ScoreResult,
} from '../ai/client';
import { AiError } from '../ai/client';
import type { EmailJob, EmailNotifier } from '../integrations/n8n';
import { MemoryRepository } from '../repo/memory';

/** Deterministic stand-in for the Python AI service. Can be switched into a failing state. */
export class FakeAi implements AiClient {
  failing = false;
  calls: string[] = [];
  nextLabel: ClassifyResult['label'] = 'other';
  /** While set, every call waits for it. Lets a test observe the app mid-way through background work. */
  hold: Promise<void> | null = null;
  private n = 0;

  private async check(name: string) {
    this.calls.push(name);
    if (this.hold) await this.hold;
    if (this.failing) throw new AiError('down');
  }

  async scoreLead(): Promise<ScoreResult> {
    await this.check('score');
    return { score: 77, reasons: ['test'] };
  }

  async generateFollowup(input: FollowupInput): Promise<FollowupResult> {
    await this.check('generate');
    this.n++;
    return {
      subject: `Subject ${input.sequenceNumber}.${this.n} for ${input.lead.company ?? input.lead.name}`,
      body: `Hi ${input.lead.name}, this is draft #${this.n} (${input.tone}) from ${input.fromName}. Previous emails: ${input.previousEmails.length}.`,
      rationale: 'because tests',
    };
  }

  async classifyReply(): Promise<ClassifyResult> {
    await this.check('classify');
    return { label: this.nextLabel, confidence: 0.9, summary: 'summary of reply' };
  }
}

export class FakeNotifier implements EmailNotifier {
  jobs: EmailJob[] = [];
  failing = false;
  async send(job: EmailJob) {
    if (this.failing) throw new Error('n8n down');
    this.jobs.push(job);
  }
}

export interface TestEnv {
  app: ReturnType<typeof createApp>;
  repo: MemoryRepository;
  ai: FakeAi;
  notifier: FakeNotifier;
  /** Waits for scoring/drafting that the API started in the background. */
  settle: () => Promise<void>;
  config: AppConfig;
}

export const N8N_SECRET = 'n8n-test-secret-1234567890';

export function buildTestEnv(
  opts: {
    withNotifier?: boolean;
    rateLimits?: AppConfig['rateLimits'];
    n8nSecret?: string | null;
  } = {},
): TestEnv {
  const repo = new MemoryRepository();
  const ai = new FakeAi();
  const notifier = new FakeNotifier();
  const pending: Promise<unknown>[] = [];

  const config: AppConfig = {
    deps: {
      repo,
      ai,
      notifier: opts.withNotifier ? notifier : null,
      tokens: { secret: 'test-secret-test-secret-test-secret-123', expiresIn: '1h' },
      publicApiUrl: 'https://api.example.test',
    },
    bcryptCost: 4,
    corsOrigins: ['http://localhost:3000'],
    n8nSecret: opts.n8nSecret === undefined ? N8N_SECRET : opts.n8nSecret,
    trustProxy: 0,
    rateLimits: opts.rateLimits ?? false,
    runInBackground: (work) => {
      pending.push(work);
    },
  };

  return {
    app: createApp(config),
    repo,
    ai,
    notifier,
    config,
    settle: async () => {
      await Promise.all(pending.splice(0));
    },
  };
}

export interface Session {
  token: string;
  user: { id: string; name: string; email: string };
  auth: { Authorization: string };
}

let counter = 0;

export async function register(env: TestEnv, name = 'Test User'): Promise<Session> {
  const email = `user${++counter}@example.com`;
  const res = await request(env.app)
    .post('/auth/register')
    .send({ name, email, password: 'password123' });
  if (res.status !== 201)
    throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return {
    token: res.body.token,
    user: res.body.user,
    auth: { Authorization: `Bearer ${res.body.token}` },
  };
}

/** Registers a user, imports leads, and waits until the AI has drafted them. */
export async function withLeads(
  env: TestEnv,
  rows: { name: string; email: string; company?: string }[],
) {
  const session = await register(env);
  const res = await request(env.app)
    .post('/leads/import')
    .set(session.auth)
    .send({ rows: rows.map((r) => ({ company: '', ...r })) });
  await env.settle();
  const list = await request(env.app).get('/leads').set(session.auth);
  return {
    session,
    importResponse: res,
    leads: list.body as { id: string; name: string; status: string }[],
  };
}
