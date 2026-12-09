import request from 'supertest';
import { buildTestEnv, register } from './helpers';

describe('rate limiting', () => {
  it('blocks repeated login attempts from one address', async () => {
    const env = buildTestEnv({ rateLimits: { global: 1000, auth: 3, ai: 50 } });
    const attempt = () =>
      request(env.app).post('/auth/login').send({ email: 'a@b.com', password: 'wrong-password' });
    expect([(await attempt()).status, (await attempt()).status, (await attempt()).status]).toEqual([
      401, 401, 401,
    ]);
    const blocked = await attempt();
    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toMatch(/too many/i);
  });

  it('limits the costly AI routes per signed-in user, not per address', async () => {
    const env = buildTestEnv({ rateLimits: { global: 1000, auth: 100, ai: 2 } });
    const alice = await register(env);
    const bob = await register(env);
    const import1 = (s: typeof alice, n: number) =>
      request(env.app)
        .post('/leads/import')
        .set(s.auth)
        .send({ rows: [{ name: 'x', email: `x${n}@x.example` }] });

    expect((await import1(alice, 1)).status).toBe(200);
    expect((await import1(alice, 2)).status).toBe(200);
    expect((await import1(alice, 3)).status).toBe(429);
    expect((await import1(bob, 4)).status).toBe(200); // Bob is not punished for Alice
  });

  it('keeps /health available while rate limited', async () => {
    const env = buildTestEnv({ rateLimits: { global: 1, auth: 1, ai: 1 } });
    await request(env.app).get('/nothing');
    await request(env.app).get('/nothing');
    expect((await request(env.app).get('/health')).status).toBe(200);
  });
});

describe('request handling', () => {
  it('answers malformed JSON with 400, not a crash', async () => {
    const res = await request(buildTestEnv().app)
      .post('/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/JSON/);
  });

  it('rejects bodies over 1 MB', async () => {
    const env = buildTestEnv();
    const s = await register(env);
    const res = await request(env.app)
      .post('/leads/import')
      .set(s.auth)
      .send({ rows: [{ name: 'x'.repeat(1_100_000), email: 'a@b.com' }] });
    expect(res.status).toBe(413);
  });

  it('never leaks internals on unexpected errors', async () => {
    const env = buildTestEnv();
    const s = await register(env);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    env.repo.listLeads = async () => {
      throw new Error('connection to db.secret-host.internal:5432 refused, password=hunter2');
    };
    const res = await request(env.app).get('/leads').set(s.auth);
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'Something went wrong on our side.' });
    expect(res.text).not.toMatch(/secret-host|hunter2|stack/i);
    jest.restoreAllMocks();
  });

  it('sets security headers', async () => {
    const res = await request(buildTestEnv().app).get('/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBeDefined();
  });
});

describe('CORS', () => {
  it('allows the frontend origin and not others', async () => {
    const { app } = buildTestEnv();
    const ok = await request(app).get('/health').set('Origin', 'http://localhost:3000');
    const other = await request(app).get('/health').set('Origin', 'https://evil.example');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('answers the browser preflight for authenticated requests', async () => {
    const res = await request(buildTestEnv().app)
      .options('/leads')
      .set('Origin', 'http://localhost:3000')
      .set('Access-Control-Request-Method', 'GET')
      .set('Access-Control-Request-Headers', 'authorization,content-type');
    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-headers']).toMatch(/authorization/i);
  });
});
