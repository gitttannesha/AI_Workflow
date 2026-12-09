import request from 'supertest';
import type { LeadStatus } from '../domain/types';
import { buildTestEnv, N8N_SECRET, register, withLeads, type TestEnv } from './helpers';

const ROW = {
  name: 'Priya Sharma',
  email: 'priya@brightpath.example',
  company: 'BrightPath Logistics',
};

/** The in-memory copy of a lead, so a test can put it into any status. */
function stored(env: TestEnv, id: string) {
  const lead = env.repo.leads.find((l) => l.id === id);
  if (!lead) throw new Error('lead not in repo');
  return lead;
}

describe('finding a lead by the sender email (n8n)', () => {
  const byEmail = (env: TestEnv, email?: string) =>
    request(env.app)
      .get('/n8n/leads/by-email')
      .query(email === undefined ? {} : { email })
      .set('X-N8N-Secret', N8N_SECRET);

  it('finds the lead, ignoring upper case and spaces, in the same shape as /n8n/leads/:id', async () => {
    const env = buildTestEnv();
    const { leads } = await withLeads(env, [ROW]);
    const res = await byEmail(env, '  PRIYA@BrightPath.example ');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id: leads[0].id,
      status: 'awaiting_approval',
      eligibleForFollowUp: false,
      day3DelayHours: 72,
      day7DelayHours: 168,
    });
  });

  it('answers 404 when no lead has that email', async () => {
    const env = buildTestEnv();
    await withLeads(env, [ROW]);
    expect((await byEmail(env, 'nobody@example.com')).status).toBe(404);
  });

  it('rejects a missing or invalid email with 400', async () => {
    const env = buildTestEnv();
    expect((await byEmail(env)).status).toBe(400);
    expect((await byEmail(env, 'not-an-email')).status).toBe(400);
  });

  it('needs the n8n secret', async () => {
    const env = buildTestEnv();
    const res = await request(env.app).get('/n8n/leads/by-email').query({ email: ROW.email });
    expect(res.status).toBe(401);
  });

  it('prefers a lead we have already emailed when two users have the same email', async () => {
    const env = buildTestEnv();
    const a = await withLeads(env, [ROW]);
    const b = await withLeads(env, [ROW]);

    stored(env, b.leads[0].id).status = 'contacted';
    expect((await byEmail(env, ROW.email)).body.id).toBe(b.leads[0].id);

    stored(env, b.leads[0].id).status = 'awaiting_approval';
    stored(env, a.leads[0].id).status = 'contacted';
    expect((await byEmail(env, ROW.email)).body.id).toBe(a.leads[0].id);
  });

  it('otherwise picks the most recently updated lead', async () => {
    const env = buildTestEnv();
    const a = await withLeads(env, [ROW]);
    const b = await withLeads(env, [ROW]);
    stored(env, a.leads[0].id).updatedAt = '2030-01-01T00:00:00.000Z';
    expect((await byEmail(env, ROW.email)).body.id).toBe(a.leads[0].id);
    stored(env, b.leads[0].id).updatedAt = '2031-01-01T00:00:00.000Z';
    expect((await byEmail(env, ROW.email)).body.id).toBe(b.leads[0].id);
  });
});

describe('closing a lead', () => {
  async function setup() {
    const env = buildTestEnv();
    const { session, leads } = await withLeads(env, [ROW]);
    const leadId = leads[0].id;
    const close = (id = leadId, auth: Record<string, string> = session.auth) =>
      request(env.app).post(`/leads/${id}/close`).set(auth);
    return { env, session, leadId, close };
  }

  it('closes the lead and records that you did it', async () => {
    const { env, session, leadId, close } = await setup();
    const res = await close();
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('closed');
    expect(res.body.history.at(-1)).toMatchObject({
      fromStatus: 'awaiting_approval',
      toStatus: 'closed',
      changedBy: 'user',
    });

    const stats = (await request(env.app).get('/stats').set(session.auth)).body;
    expect(stats.byStatus.closed).toBe(1);
    expect(stored(env, leadId).status).toBe('closed');
  });

  it.each([
    'new',
    'drafted',
    'awaiting_approval',
    'contacted',
    'replied_interested',
    'replied_not_now',
  ] as LeadStatus[])('can close a lead that is "%s"', async (status) => {
    const { env, leadId, close } = await setup();
    stored(env, leadId).status = status;
    expect((await close()).status).toBe(200);
  });

  it.each(['unsubscribed', 'closed'] as LeadStatus[])(
    'refuses to close a lead that is "%s"',
    async (status) => {
      const { env, leadId, close } = await setup();
      stored(env, leadId).status = status;
      expect((await close()).status).toBe(409);
      expect(stored(env, leadId).status).toBe(status);
    },
  );

  it("treats another user's lead as not found and leaves it alone", async () => {
    const { env, leadId, close } = await setup();
    const other = await register(env);
    expect((await close(leadId, other.auth)).status).toBe(404);
    expect(stored(env, leadId).status).toBe('awaiting_approval');
  });

  it('answers 404 for an unknown lead and 401 without a login', async () => {
    const { close } = await setup();
    expect((await close('nope')).status).toBe(404);
    expect((await close(undefined, {})).status).toBe(401);
  });

  it('stops all follow-ups and replies from changing a closed lead', async () => {
    const { env, leadId, close } = await setup();
    stored(env, leadId).status = 'contacted';
    await close();

    const n8n = (path: string, body: object) =>
      request(env.app).post(`/n8n${path}`).set('X-N8N-Secret', N8N_SECRET).send(body);
    expect((await n8n(`/leads/${leadId}/followup-draft`, { sequenceNumber: 1 })).status).toBe(409);

    env.ai.nextLabel = 'interested';
    const reply = await n8n(`/leads/${leadId}/reply`, { replyText: 'yes!' });
    expect(reply.body.status).toBe('closed');
  });
});