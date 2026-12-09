import request from 'supertest';
import { buildTestEnv, N8N_SECRET, withLeads } from './helpers';

const ROW = {
  name: 'Priya Sharma',
  email: 'priya@brightpath.example',
  company: 'BrightPath Logistics',
};

async function setup() {
  const env = buildTestEnv({ withNotifier: true });
  const { session, leads } = await withLeads(env, [ROW]);
  const leadId = leads[0].id;
  const n8n = (method: 'get' | 'post', path: string, body?: object) =>
    request(env.app)[method](`/n8n${path}`).set('X-N8N-Secret', N8N_SECRET).send(body);
  const app = (method: 'get' | 'post', path: string, body?: object) =>
    request(env.app)[method](path).set(session.auth).send(body);

  /** Approves the first email and simulates n8n confirming it was sent. */
  const sendFirstEmail = async () => {
    const fu = env.repo.followUps[0];
    await app('post', `/followups/${fu.id}/approve`);
    await n8n('post', `/followups/${fu.id}/sent`);
    return fu.id;
  };
  return { env, session, leadId, n8n, app, sendFirstEmail };
}

describe('n8n authentication', () => {
  it('rejects a missing or wrong secret', async () => {
    const { env, leadId } = await setup();
    expect((await request(env.app).get(`/n8n/leads/${leadId}`)).status).toBe(401);
    expect(
      (await request(env.app).get(`/n8n/leads/${leadId}`).set('X-N8N-Secret', 'wrong')).status,
    ).toBe(401);
  });

  it('does not accept a user login token instead of the secret', async () => {
    const { env, session, leadId } = await setup();
    expect((await request(env.app).get(`/n8n/leads/${leadId}`).set(session.auth)).status).toBe(401);
  });

  it('answers 503 when no secret is configured on the server', async () => {
    const env = buildTestEnv({ n8nSecret: null });
    const res = await request(env.app).get('/n8n/leads/x').set('X-N8N-Secret', 'anything');
    expect(res.status).toBe(503);
  });
});

describe('the follow-up loop n8n drives', () => {
  it('reports whether a lead should still get follow-ups', async () => {
    const { n8n, leadId, sendFirstEmail } = await setup();
    expect((await n8n('get', `/leads/${leadId}`)).body).toMatchObject({
      status: 'awaiting_approval',
      eligibleForFollowUp: false,
    });
    await sendFirstEmail();
    expect((await n8n('get', `/leads/${leadId}`)).body).toMatchObject({
      status: 'contacted',
      eligibleForFollowUp: true,
      day3DelayHours: 72,
      day7DelayHours: 168,
    });
  });

  it('marks an email sent: the lead becomes contacted, and a repeat call changes nothing', async () => {
    const { env, n8n, app, leadId } = await setup();
    const fuId = env.repo.followUps[0].id;
    await app('post', `/followups/${fuId}/approve`);

    const first = await n8n('post', `/followups/${fuId}/sent`);
    expect(first.body).toMatchObject({ status: 'sent' });
    const historyLength = env.repo.history.length;

    const again = await n8n('post', `/followups/${fuId}/sent`);
    expect(again.status).toBe(200);
    expect(env.repo.history).toHaveLength(historyLength);
    expect((await n8n('get', `/leads/${leadId}`)).body.status).toBe('contacted');
  });

  it('refuses to mark an email sent that nobody approved', async () => {
    const { env, n8n } = await setup();
    expect((await n8n('post', `/followups/${env.repo.followUps[0].id}/sent`)).status).toBe(409);
  });

  it('writes the day 3 follow-up as a draft for approval, once even if n8n retries', async () => {
    const { env, n8n, app, leadId, sendFirstEmail } = await setup();
    await sendFirstEmail();

    const a = await n8n('post', `/leads/${leadId}/followup-draft`, { sequenceNumber: 1 });
    const b = await n8n('post', `/leads/${leadId}/followup-draft`, { sequenceNumber: 1 });
    expect(a.status).toBe(200);
    expect(a.body).toMatchObject({ sequenceNumber: 1, status: 'draft' });
    expect(b.body.id).toBe(a.body.id);
    expect(env.repo.followUps.filter((f) => f.sequenceNumber === 1)).toHaveLength(1);
    expect(a.body.body).toContain('Previous emails: 1'); // the AI was shown the first email

    const stats = (await app('get', '/stats')).body;
    expect(stats.awaiting.map((x: { followUp: { id: string } }) => x.followUp.id)).toContain(
      a.body.id,
    );
  });

  it('refuses to write a follow-up once the lead has replied, unsubscribed, or was never contacted', async () => {
    const { env, n8n, leadId } = await setup();
    const never = await n8n('post', `/leads/${leadId}/followup-draft`, { sequenceNumber: 1 });
    expect(never.status).toBe(409);
    expect(never.body.eligible).toBe(false);

    for (const status of ['replied_interested', 'unsubscribed', 'closed'] as const) {
      env.repo.leads[0].status = status;
      expect(
        (await n8n('post', `/leads/${leadId}/followup-draft`, { sequenceNumber: 1 })).status,
      ).toBe(409);
    }
  });

  it('rejects bad sequence numbers and unknown leads', async () => {
    const { n8n, leadId } = await setup();
    expect(
      (await n8n('post', `/leads/${leadId}/followup-draft`, { sequenceNumber: 0 })).status,
    ).toBe(400);
    expect(
      (await n8n('post', `/leads/${leadId}/followup-draft`, { sequenceNumber: 3 })).status,
    ).toBe(400);
    expect((await n8n('post', '/leads/nope/followup-draft', { sequenceNumber: 1 })).status).toBe(
      404,
    );
    expect((await n8n('get', '/leads/nope')).status).toBe(404);
  });
});

describe('replies', () => {
  it.each([
    ['interested', 'replied_interested'],
    ['not_now', 'replied_not_now'],
    ['unsubscribe', 'unsubscribed'],
  ] as const)('a "%s" reply moves the lead to %s', async (label, status) => {
    const { env, n8n, leadId, sendFirstEmail } = await setup();
    await sendFirstEmail();
    env.ai.nextLabel = label;
    const res = await n8n('post', `/leads/${leadId}/reply`, { replyText: 'whatever they wrote' });
    expect(res.body).toMatchObject({ label, status, confidence: 0.9 });
    expect((await n8n('get', `/leads/${leadId}`)).body.eligibleForFollowUp).toBe(false);
  });

  it('an unclear reply is logged but does not change the status', async () => {
    const { env, n8n, leadId, sendFirstEmail } = await setup();
    await sendFirstEmail();
    env.ai.nextLabel = 'other';
    const res = await n8n('post', `/leads/${leadId}/reply`, { replyText: 'out of office' });
    expect(res.body.status).toBe('contacted');
    expect(env.repo.history.at(-1)?.note).toMatch(/classified as other/);
  });

  it('never moves a lead out of unsubscribed or closed', async () => {
    const { env, n8n, leadId } = await setup();
    env.ai.nextLabel = 'interested';
    for (const status of ['unsubscribed', 'closed'] as const) {
      env.repo.leads[0].status = status;
      const res = await n8n('post', `/leads/${leadId}/reply`, { replyText: 'yes!' });
      expect(res.body.status).toBe(status);
    }
  });

  it('reports a clear error when the AI is down, and changes nothing', async () => {
    const { env, n8n, leadId, sendFirstEmail } = await setup();
    await sendFirstEmail();
    env.ai.failing = true;
    const res = await n8n('post', `/leads/${leadId}/reply`, { replyText: 'hello' });
    expect(res.status).toBe(502);
    expect((await n8n('get', `/leads/${leadId}`)).body.status).toBe('contacted');
  });

  it('rejects an empty reply', async () => {
    const { n8n, leadId } = await setup();
    expect((await n8n('post', `/leads/${leadId}/reply`, { replyText: '  ' })).status).toBe(400);
  });
});

describe('the whole journey of one lead', () => {
  it('draft, approve, send, follow up, reply, and the queue empties', async () => {
    const { env, n8n, app, leadId } = await setup();

    // 1. the AI wrote a first draft; it is waiting for the user
    expect((await app('get', '/stats')).body.awaiting).toHaveLength(1);

    // 2. user approves, n8n sends and confirms
    const first = env.repo.followUps[0];
    await app('post', `/followups/${first.id}/approve`);
    await n8n('post', `/followups/${first.id}/sent`);
    expect((await app('get', '/stats')).body.awaiting).toHaveLength(0);

    // 3. three days later n8n asks for a follow-up; the user approves it
    const second = (await n8n('post', `/leads/${leadId}/followup-draft`, { sequenceNumber: 1 }))
      .body;
    expect((await app('get', '/stats')).body.awaiting).toHaveLength(1);
    await app('post', `/followups/${second.id}/approve`);
    await n8n('post', `/followups/${second.id}/sent`);

    // 4. the lead replies with interest
    env.ai.nextLabel = 'interested';
    await n8n('post', `/leads/${leadId}/reply`, { replyText: 'Sounds good, call me' });

    const detail = (await app('get', `/leads/${leadId}`)).body;
    expect(detail.status).toBe('replied_interested');
    expect(detail.followUps.map((f: { status: string }) => f.status)).toEqual(['sent', 'sent']);
    const stats = (await app('get', '/stats')).body;
    expect(stats).toMatchObject({
      sentThisWeek: 2,
      repliedTotal: 1,
      contactedTotal: 1,
      replyRate: 1,
    });
    expect(env.notifier.jobs.map((j) => j.sequenceNumber)).toEqual([0, 1]);
  });
});
