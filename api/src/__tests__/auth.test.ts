import request from 'supertest';
import { signSession, signUnsubscribe, verifySession } from '../lib/tokens';
import { buildTestEnv, register } from './helpers';

describe('POST /auth/register', () => {
  it('creates an account, returns a token, and sets up a default campaign', async () => {
    const env = buildTestEnv();
    const res = await request(env.app)
      .post('/auth/register')
      .send({ name: '  Nicole  ', email: 'Nicole@Example.com ', password: 'password123' });

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: 'Nicole', email: 'nicole@example.com' });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(typeof res.body.token).toBe('string');

    const campaign = await request(env.app)
      .get('/campaign')
      .set('Authorization', `Bearer ${res.body.token}`);
    expect(campaign.status).toBe(200);
    expect(campaign.body).toMatchObject({
      fromName: 'Nicole',
      tone: 'friendly',
      day3DelayHours: 72,
      day7DelayHours: 168,
    });
  });

  it('never stores the password in plain text', async () => {
    const env = buildTestEnv();
    await register(env);
    expect(env.repo.users[0].passwordHash).toMatch(/^\$2[aby]\$/);
    expect(env.repo.users[0].passwordHash).not.toContain('password123');
  });

  it('rejects a second account with the same email (any letter case)', async () => {
    const env = buildTestEnv();
    const body = { name: 'A', email: 'a@example.com', password: 'password123' };
    await request(env.app).post('/auth/register').send(body);
    const again = await request(env.app)
      .post('/auth/register')
      .send({ ...body, email: 'A@EXAMPLE.COM' });
    expect(again.status).toBe(409);
    expect(again.body.error).toMatch(/already exists/);
  });

  it.each([
    [{ name: '', email: 'a@b.com', password: 'password123' }, /name/i],
    [{ name: 'A', email: 'not-an-email', password: 'password123' }, /email/i],
    [{ name: 'A', email: 'a@b.com', password: 'short' }, /8 or more/],
    [{ name: 'A', email: 'a@b.com', password: 'x'.repeat(73) }, /too long/],
    [{}, /./],
  ])('rejects invalid input %j', async (body, message) => {
    const res = await request(buildTestEnv().app).post('/auth/register').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(message);
  });
});

describe('POST /auth/login', () => {
  it('logs in with the right password, ignoring email letter case', async () => {
    const env = buildTestEnv();
    const s = await register(env);
    const res = await request(env.app)
      .post('/auth/login')
      .send({ email: s.user.email.toUpperCase(), password: 'password123' });
    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(s.user.id);
    expect(verifySession(env.config.deps.tokens, res.body.token)).toBe(s.user.id);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const env = buildTestEnv();
    const s = await register(env);
    const wrongPassword = await request(env.app)
      .post('/auth/login')
      .send({ email: s.user.email, password: 'nope-nope' });
    const unknownEmail = await request(env.app)
      .post('/auth/login')
      .send({ email: 'ghost@example.com', password: 'password123' });
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
  });
});

describe('authentication on protected routes', () => {
  const protectedRoutes: [string, string][] = [
    ['get', '/leads'],
    ['get', '/stats'],
    ['get', '/campaign'],
    ['put', '/campaign'],
    ['post', '/leads/import'],
    ['patch', '/followups/x'],
    ['post', '/followups/x/approve'],
  ];

  it.each(protectedRoutes)('%s %s needs a token', async (method, path) => {
    const env = buildTestEnv();
    const res = await (request(env.app) as unknown as Record<string, (p: string) => request.Test>)[
      method
    ](path);
    expect(res.status).toBe(401);
  });

  it('rejects garbage, expired, and wrong-purpose tokens', async () => {
    const env = buildTestEnv();
    const s = await register(env);
    const cfg = env.config.deps.tokens;

    const expired = signSession({ ...cfg, expiresIn: '-10s' }, s.user.id);
    const wrongSecret = signSession(
      { ...cfg, secret: 'another-secret-another-secret-12345' },
      s.user.id,
    );
    const unsubscribeToken = signUnsubscribe(cfg, s.user.id);

    for (const token of ['garbage', expired, wrongSecret, unsubscribeToken]) {
      const res = await request(env.app).get('/leads').set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(401);
    }
  });

  it('rejects a valid token whose user no longer exists', async () => {
    const env = buildTestEnv();
    const s = await register(env);
    env.repo.users = [];
    const res = await request(env.app).get('/auth/me').set(s.auth);
    expect(res.status).toBe(401);
  });

  it('GET /auth/me returns the signed-in user', async () => {
    const env = buildTestEnv();
    const s = await register(env, 'Priya');
    const res = await request(env.app).get('/auth/me').set(s.auth);
    expect(res.body.user).toEqual(s.user);
  });
});
