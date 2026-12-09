import request from 'supertest';
import { signSession, signUnsubscribe } from '../lib/tokens';
import { buildTestEnv, withLeads } from './helpers';

async function setup() {
  const env = buildTestEnv();
  const { session, leads } = await withLeads(env, [{ name: 'Priya', email: 'priya@x.example' }]);
  const token = signUnsubscribe(env.config.deps.tokens, leads[0].id);
  return { env, session, leadId: leads[0].id, token };
}

describe('unsubscribe link', () => {
  it('GET only shows a confirmation page and changes nothing (so email scanners cannot unsubscribe people)', async () => {
    const { env, token, leadId } = await setup();
    const res = await request(env.app).get(`/unsubscribe/${token}`);
    expect(res.status).toBe(200);
    expect(res.type).toBe('text/html');
    expect(res.text).toContain('<form method="post">');
    expect(env.repo.leads.find((l) => l.id === leadId)?.status).toBe('awaiting_approval');
  });

  it('POST unsubscribes the lead and records it', async () => {
    const { env, token, leadId } = await setup();
    const res = await request(env.app).post(`/unsubscribe/${token}`);
    expect(res.status).toBe(200);
    expect(res.text).toContain('You are unsubscribed');
    expect(env.repo.leads.find((l) => l.id === leadId)?.status).toBe('unsubscribed');
    expect(env.repo.history.at(-1)).toMatchObject({
      toStatus: 'unsubscribed',
      changedBy: 'system',
    });
  });

  it('works a second time without adding another history entry', async () => {
    const { env, token } = await setup();
    await request(env.app).post(`/unsubscribe/${token}`);
    const count = env.repo.history.length;
    const again = await request(env.app).post(`/unsubscribe/${token}`);
    expect(again.status).toBe(200);
    expect(env.repo.history).toHaveLength(count);
  });

  it('needs no login', async () => {
    const { env, token } = await setup();
    expect((await request(env.app).post(`/unsubscribe/${token}`)).status).toBe(200);
  });

  it('rejects forged, tampered and wrong-purpose tokens', async () => {
    const { env, token, leadId } = await setup();
    const cfg = env.config.deps.tokens;
    const forged = signUnsubscribe(
      { ...cfg, secret: 'another-secret-another-secret-12345' },
      leadId,
    );
    const sessionToken = signSession(cfg, leadId);

    for (const bad of ['nonsense', `${token}x`, forged, sessionToken]) {
      expect((await request(env.app).get(`/unsubscribe/${bad}`)).status).toBe(400);
      expect((await request(env.app).post(`/unsubscribe/${bad}`)).status).toBe(400);
    }
    expect(env.repo.leads.find((l) => l.id === leadId)?.status).toBe('awaiting_approval');
  });

  it('a token for a deleted lead is rejected', async () => {
    const { env, token } = await setup();
    env.repo.leads = [];
    expect((await request(env.app).post(`/unsubscribe/${token}`)).status).toBe(400);
  });

  it('after unsubscribing, the lead is no longer in the approval queue and cannot be emailed', async () => {
    const { env, session, token } = await setup();
    await request(env.app).post(`/unsubscribe/${token}`);
    const stats = await request(env.app).get('/stats').set(session.auth);
    expect(stats.body.awaiting).toEqual([]);
    expect(stats.body.byStatus.unsubscribed).toBe(1);
    const approve = await request(env.app)
      .post(`/followups/${env.repo.followUps[0].id}/approve`)
      .set(session.auth);
    expect(approve.status).toBe(409);
  });
});
