import request from 'supertest';
import { verifyUnsubscribe } from '../lib/tokens';
import { buildTestEnv, withLeads, type TestEnv } from './helpers';

const ROW = {
  name: 'Priya Sharma',
  email: 'priya@brightpath.example',
  company: 'BrightPath Logistics',
};

async function setup(opts: Parameters<typeof buildTestEnv>[0] = {}) {
  const env = buildTestEnv(opts);
  const { session, leads } = await withLeads(env, [ROW]);
  const followUpId = env.repo.followUps[0].id;
  const detail = () =>
    request(env.app)
      .get(`/leads/${leads[0].id}`)
      .set(session.auth)
      .then((r) => r.body);
  const call = (method: 'patch' | 'post', path: string, body?: object) =>
    request(env.app)[method](`/followups/${followUpId}${path}`).set(session.auth).send(body);
  return { env, session, lead: leads[0], followUpId, detail, call };
}

describe('editing a draft', () => {
  it('saves a new subject and body', async () => {
    const { call, detail } = await setup();
    const res = await call('patch', '', { subject: '  New subject ', body: 'New body' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ subject: 'New subject', body: 'New body', status: 'draft' });
    expect((await detail()).followUps[0].subject).toBe('New subject');
  });

  it.each([
    { subject: '', body: 'x' },
    { subject: 'x', body: '   ' },
    { subject: 'x' },
    { subject: 'x'.repeat(301), body: 'b' },
  ])('rejects %j', async (body) => {
    const { call } = await setup();
    expect((await call('patch', '', body)).status).toBe(400);
  });
});

describe('approving without n8n (sending is simulated)', () => {
  it('marks the email sent and the lead contacted', async () => {
    const { call } = await setup();
    const res = await call('post', '/approve');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('contacted');
    expect(res.body.followUps[0]).toMatchObject({ status: 'sent' });
    expect(res.body.followUps[0].sentAt).toEqual(expect.any(String));
    expect(res.body.history.at(-1)).toMatchObject({ toStatus: 'contacted', changedBy: 'user' });
  });

  it('cannot approve or edit the same email again', async () => {
    const { call } = await setup();
    await call('post', '/approve');
    expect((await call('post', '/approve')).status).toBe(409);
    expect((await call('patch', '', { subject: 's', body: 'b' })).status).toBe(409);
    expect((await call('post', '/regenerate')).status).toBe(409);
  });

  it('sends the edited text, not the original draft', async () => {
    const { call } = await setup();
    await call('patch', '', { subject: 'Edited', body: 'Edited body' });
    const res = await call('post', '/approve');
    expect(res.body.followUps[0]).toMatchObject({ subject: 'Edited', body: 'Edited body' });
  });
});

describe('approving with n8n connected', () => {
  it('hands the email to n8n and waits for n8n to confirm it was sent', async () => {
    const { env, call, lead } = await setup({ withNotifier: true });
    await call('patch', '', { subject: 'Edited', body: 'Edited body' });
    const res = await call('post', '/approve');

    expect(res.status).toBe(200);
    expect(res.body.followUps[0].status).toBe('approved');
    expect(res.body.status).toBe('awaiting_approval'); // not "contacted" until n8n confirms

    expect(env.notifier.jobs).toHaveLength(1);
    const job = env.notifier.jobs[0];
    expect(job).toMatchObject({
      leadId: lead.id,
      to: 'priya@brightpath.example',
      toName: 'Priya Sharma',
      subject: 'Edited',
      body: 'Edited body',
      sequenceNumber: 0,
      nextFollowUp: { sequenceNumber: 1, delayHours: 72 },
    });
    expect(job.unsubscribeUrl).toMatch(/^https:\/\/api\.example\.test\/unsubscribe\//);
    expect(verifyUnsubscribe(env.config.deps.tokens, job.unsubscribeUrl.split('/').pop()!)).toBe(
      lead.id,
    );
  });

  it('puts the draft back if n8n cannot be reached, so the user can try again', async () => {
    const { env, call, detail } = await setup({ withNotifier: true });
    env.notifier.failing = true;
    const res = await call('post', '/approve');
    expect(res.status).toBe(502);
    expect(res.body.error).toMatch(/nothing was sent/);
    expect((await detail()).followUps[0].status).toBe('draft');

    env.notifier.failing = false;
    expect((await call('post', '/approve')).status).toBe(200);
    expect(env.notifier.jobs).toHaveLength(1);
  });

  it('sends only once when approve is clicked twice at the same time', async () => {
    const { env, call } = await setup({ withNotifier: true });

    // Make the fake database slow like a real one, so both requests really overlap.
    const slow =
      <A extends unknown[], R>(fn: (...a: A) => Promise<R>) =>
      async (...a: A) => {
        await new Promise((r) => setTimeout(r, 15));
        return fn.apply(env.repo, a);
      };
    env.repo.getFollowUpForUser = slow(env.repo.getFollowUpForUser);
    env.repo.getLead = slow(env.repo.getLead);

    const [a, b] = await Promise.all([call('post', '/approve'), call('post', '/approve')]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    expect(env.notifier.jobs).toHaveLength(1);
  });

  it('computes the delay to the day 7 follow-up from the campaign settings', async () => {
    const { env, session, lead } = await setup({ withNotifier: true });
    await request(env.app)
      .put('/campaign')
      .set(session.auth)
      .send({ name: 'C', tone: 'direct', fromName: 'Me', day3DelayHours: 48, day7DelayHours: 120 });
    // a day 3 follow-up draft, as n8n would create it
    env.repo.leads[0].status = 'contacted';
    const fu = await env.repo.createFollowUp({
      leadId: lead.id,
      sequenceNumber: 1,
      subject: 's',
      body: 'b',
      rationale: null,
    });
    await request(env.app).post(`/followups/${fu.id}/approve`).set(session.auth);
    expect(env.notifier.jobs[0].nextFollowUp).toEqual({ sequenceNumber: 2, delayHours: 72 });
  });
});

describe('approving is blocked when the lead should not be emailed', () => {
  it.each(['unsubscribed', 'closed', 'replied_interested', 'replied_not_now'] as const)(
    'lead is %s',
    async (status) => {
      const { env, call } = await setup({ withNotifier: true });
      env.repo.leads[0].status = status;
      const res = await call('post', '/approve');
      expect(res.status).toBe(409);
      expect(env.notifier.jobs).toHaveLength(0);
    },
  );
});

describe('writing a new draft', () => {
  it('replaces the text with a fresh AI draft', async () => {
    const { call, detail } = await setup();
    const before = (await detail()).followUps[0];
    const res = await call('post', '/regenerate');
    expect(res.status).toBe(200);
    expect(res.body.subject).not.toBe(before.subject);
    expect(res.body.status).toBe('draft');
  });

  it('leaves the draft alone when the AI is down', async () => {
    const { env, call, detail } = await setup();
    const before = (await detail()).followUps[0];
    env.ai.failing = true;
    const res = await call('post', '/regenerate');
    expect(res.status).toBe(502);
    expect(res.body.error).toMatch(/AI service/);
    expect((await detail()).followUps[0].subject).toBe(before.subject);
  });
});

export type { TestEnv };
