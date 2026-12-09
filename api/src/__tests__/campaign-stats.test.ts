import request from 'supertest';
import { buildTestEnv, register, withLeads } from './helpers';

const VALID = {
  name: 'Q1 outreach',
  tone: 'professional',
  fromName: 'Nicole',
  day3DelayHours: 48,
  day7DelayHours: 120,
};

describe('campaign settings', () => {
  it('saves and returns the settings', async () => {
    const env = buildTestEnv();
    const s = await register(env);
    const put = await request(env.app).put('/campaign').set(s.auth).send(VALID);
    expect(put.status).toBe(200);
    expect(put.body).toMatchObject(VALID);
    expect((await request(env.app).get('/campaign').set(s.auth)).body).toMatchObject(VALID);
  });

  it.each([
    [{ ...VALID, tone: 'sarcastic' }, /tone/],
    [{ ...VALID, fromName: '  ' }, /sender/i],
    [{ ...VALID, day3DelayHours: 0 }, /day3DelayHours/],
    [{ ...VALID, day3DelayHours: 100, day7DelayHours: 100 }, /after the first/],
    [{ ...VALID, day7DelayHours: 10, day3DelayHours: 48 }, /after the first/],
    [{ ...VALID, day3DelayHours: 1.5 }, /day3DelayHours/],
    [{ ...VALID, day3DelayHours: '48' }, /day3DelayHours/],
  ])('rejects %j', async (body, message) => {
    const env = buildTestEnv();
    const s = await register(env);
    const res = await request(env.app).put('/campaign').set(s.auth).send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(message);
  });

  it('the AI is told the campaign tone and sender name', async () => {
    const env = buildTestEnv();
    const s = await register(env);
    await request(env.app).put('/campaign').set(s.auth).send(VALID);
    await request(env.app)
      .post('/leads/import')
      .set(s.auth)
      .send({ rows: [{ name: 'Ana', email: 'ana@x.example' }] });
    await env.settle();
    expect(env.repo.followUps[0].body).toContain('(professional) from Nicole');
  });

  it('each user has their own campaign', async () => {
    const env = buildTestEnv();
    const a = await register(env);
    const b = await register(env);
    await request(env.app).put('/campaign').set(a.auth).send(VALID);
    expect((await request(env.app).get('/campaign').set(b.auth)).body.name).toBe('My campaign');
  });
});

describe('GET /stats', () => {
  it('is all zeros for a new account', async () => {
    const env = buildTestEnv();
    const s = await register(env);
    const res = await request(env.app).get('/stats').set(s.auth);
    expect(res.body).toMatchObject({
      total: 0,
      sentThisWeek: 0,
      replyRate: 0,
      contactedTotal: 0,
      repliedTotal: 0,
      awaiting: [],
    });
    expect(Object.keys(res.body.byStatus)).toHaveLength(8);
  });

  it('counts leads by status and lists drafts waiting on the user, best score first', async () => {
    const env = buildTestEnv();
    const { session } = await withLeads(env, [
      { name: 'Low', email: 'low@x.example' },
      { name: 'High', email: 'high@x.example' },
    ]);
    env.repo.leads.find((l) => l.name === 'Low')!.score = 10;
    env.repo.leads.find((l) => l.name === 'High')!.score = 90;

    const res = await request(env.app).get('/stats').set(session.auth);
    expect(res.body.total).toBe(2);
    expect(res.body.byStatus.awaiting_approval).toBe(2);
    expect(res.body.awaiting.map((a: { lead: { name: string } }) => a.lead.name)).toEqual([
      'High',
      'Low',
    ]);
    expect(res.body.awaiting[0].followUp.status).toBe('draft');
  });

  it('computes the reply rate over leads that were contacted', async () => {
    const env = buildTestEnv();
    const { session } = await withLeads(
      env,
      ['a', 'b', 'c', 'd', 'e'].map((n) => ({ name: n, email: `${n}@x.example` })),
    );
    const statuses = [
      'contacted',
      'contacted',
      'replied_interested',
      'replied_not_now',
      'awaiting_approval',
    ] as const;
    env.repo.leads.forEach((l, i) => (l.status = statuses[i]));

    const res = await request(env.app).get('/stats').set(session.auth);
    expect(res.body).toMatchObject({ contactedTotal: 4, repliedTotal: 2, replyRate: 0.5 });
  });

  it('counts only emails sent in the last 7 days', async () => {
    const env = buildTestEnv();
    const { session, leads } = await withLeads(env, [{ name: 'a', email: 'a@x.example' }]);
    const make = (sentAt: string) =>
      env.repo
        .createFollowUp({
          leadId: leads[0].id,
          sequenceNumber: 1,
          subject: 's',
          body: 'b',
          rationale: null,
        })
        .then((f) => env.repo.updateFollowUp(f.id, { status: 'sent', sentAt }));
    await make(new Date(Date.now() - 2 * 86_400_000).toISOString());
    await make(new Date(Date.now() - 20 * 86_400_000).toISOString());

    expect((await request(env.app).get('/stats').set(session.auth)).body.sentThisWeek).toBe(1);
  });
});
