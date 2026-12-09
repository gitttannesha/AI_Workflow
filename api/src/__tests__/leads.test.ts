import request from 'supertest';
import { buildTestEnv, register, withLeads } from './helpers';

const ROWS = [
  { name: 'Priya Sharma', email: 'priya@brightpath.example', company: 'BrightPath Logistics' },
  { name: 'Rahul Mehta', email: 'rahul@nova.example', company: 'Nova Retail' },
];

describe('importing leads', () => {
  it('adds leads and the AI scores them and writes a first draft in the background', async () => {
    const env = buildTestEnv();
    const { session, importResponse } = await withLeads(env, ROWS);
    expect(importResponse.body).toEqual({ added: 2, skipped: 0 });

    const list = await request(env.app).get('/leads').set(session.auth);
    expect(list.body).toHaveLength(2);
    for (const lead of list.body) {
      expect(lead.status).toBe('awaiting_approval');
      expect(lead.score).toBe(77);
      expect(lead.userId).toBeUndefined();
    }

    const detail = await request(env.app).get(`/leads/${list.body[0].id}`).set(session.auth);
    expect(detail.body.followUps).toHaveLength(1);
    expect(detail.body.followUps[0]).toMatchObject({
      sequenceNumber: 0,
      status: 'draft',
      rationale: 'because tests',
    });
    expect(detail.body.history.map((h: { toStatus: string }) => h.toStatus)).toEqual([
      'new',
      'drafted',
      'awaiting_approval',
    ]);
  });

  it('returns before the AI work is finished', async () => {
    const env = buildTestEnv();
    const s = await register(env);
    let release!: () => void;
    env.ai.hold = new Promise<void>((resolve) => (release = resolve));

    const res = await request(env.app)
      .post('/leads/import')
      .set(s.auth)
      .send({ rows: [{ ...ROWS[0] }] });
    expect(res.status).toBe(200);
    expect((await request(env.app).get('/leads').set(s.auth)).body[0].status).toBe('new');

    release();
    await env.settle();
    expect((await request(env.app).get('/leads').set(s.auth)).body[0].status).toBe(
      'awaiting_approval',
    );
  });

  it('skips emails that already exist, in any letter case, and does not redraft them', async () => {
    const env = buildTestEnv();
    const { session } = await withLeads(env, ROWS);
    const callsBefore = env.ai.calls.length;

    const again = await request(env.app)
      .post('/leads/import')
      .set(session.auth)
      .send({
        rows: [
          { name: 'Priya', email: 'PRIYA@brightpath.example' },
          { name: 'New', email: 'new@x.example' },
        ],
      });
    await env.settle();

    expect(again.body).toEqual({ added: 1, skipped: 1 });
    // Only the one new lead is scored and drafted (2 AI calls). The duplicate costs nothing.
    expect(env.ai.calls.length - callsBefore).toBe(2);
  });

  it('treats repeated emails inside one import as one lead', async () => {
    const env = buildTestEnv();
    const s = await register(env);
    const res = await request(env.app)
      .post('/leads/import')
      .set(s.auth)
      .send({
        rows: [
          { name: 'A', email: 'dup@x.example' },
          { name: 'B', email: 'dup@x.example' },
        ],
      });
    expect(res.body).toEqual({ added: 1, skipped: 1 });
  });

  it.each([
    [{ rows: [] }, /at least one/i],
    [{ rows: [{ name: 'A', email: 'bad' }] }, /rows\.0\.email/],
    [{ rows: [{ name: '', email: 'a@b.com' }] }, /rows\.0\.name/],
    [
      { rows: Array.from({ length: 1001 }, (_, i) => ({ name: 'x', email: `u${i}@x.com` })) },
      /1000/,
    ],
    [{}, /./],
  ])('rejects invalid import %#', async (body, message) => {
    const env = buildTestEnv();
    const s = await register(env);
    const res = await request(env.app).post('/leads/import').set(s.auth).send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(message);
  });
});

describe('when the AI service is down', () => {
  beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => undefined));
  afterEach(() => jest.restoreAllMocks());

  it('keeps the lead as "new" with a note, and a retry works once the AI is back', async () => {
    const env = buildTestEnv();
    env.ai.failing = true;
    const { session, leads } = await withLeads(env, [ROWS[0]]);
    expect(leads[0].status).toBe('new');

    const detail = await request(env.app).get(`/leads/${leads[0].id}`).set(session.auth);
    expect(detail.body.history.at(-1).note).toMatch(/could not write a draft/);
    expect(detail.body.followUps).toHaveLength(0);

    const stillDown = await request(env.app)
      .post(`/leads/${leads[0].id}/process`)
      .set(session.auth);
    expect(stillDown.status).toBe(502);

    env.ai.failing = false;
    const retry = await request(env.app).post(`/leads/${leads[0].id}/process`).set(session.auth);
    expect(retry.status).toBe(200);
    expect(retry.body.status).toBe('awaiting_approval');
    expect(retry.body.followUps).toHaveLength(1);
  });

  it('refuses to retry a lead that already has a draft', async () => {
    const env = buildTestEnv();
    const { session, leads } = await withLeads(env, [ROWS[0]]);
    const res = await request(env.app).post(`/leads/${leads[0].id}/process`).set(session.auth);
    expect(res.status).toBe(409);
  });

  it('does not create a second first-draft if drafting is retried after a partial failure', async () => {
    const env = buildTestEnv();
    const { session, leads } = await withLeads(env, [ROWS[0]]);
    // simulate: draft exists but status never advanced
    env.repo.leads[0].status = 'new';
    await request(env.app).post(`/leads/${leads[0].id}/process`).set(session.auth);
    const detail = await request(env.app).get(`/leads/${leads[0].id}`).set(session.auth);
    expect(detail.body.followUps).toHaveLength(1);
  });
});

describe('listing and searching', () => {
  it('filters by status and searches name, company and email, ignoring case', async () => {
    const env = buildTestEnv();
    const { session } = await withLeads(env, ROWS);
    const get = (qs: string) => request(env.app).get(`/leads${qs}`).set(session.auth);

    expect((await get('?status=awaiting_approval')).body).toHaveLength(2);
    expect((await get('?status=contacted')).body).toHaveLength(0);
    expect((await get('?status=all')).body).toHaveLength(2);
    expect((await get('?q=BRIGHTPATH')).body.map((l: { name: string }) => l.name)).toEqual([
      'Priya Sharma',
    ]);
    expect((await get('?q=rahul@nova')).body).toHaveLength(1);
    expect((await get('?q=nobody')).body).toHaveLength(0);
  });

  it('rejects an unknown status filter', async () => {
    const env = buildTestEnv();
    const s = await register(env);
    const res = await request(env.app).get('/leads?status=bogus').set(s.auth);
    expect(res.status).toBe(400);
  });
});

describe('creating, updating and deleting a lead', () => {
  it('creates one lead, which then gets a draft', async () => {
    const env = buildTestEnv();
    const s = await register(env);
    const res = await request(env.app)
      .post('/leads')
      .set(s.auth)
      .send({ name: 'Ana', email: 'Ana@Orbit.example', company: 'Orbit' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      name: 'Ana',
      email: 'ana@orbit.example',
      source: 'form',
      status: 'new',
    });
    await env.settle();
    const detail = await request(env.app).get(`/leads/${res.body.id}`).set(s.auth);
    expect(detail.body.status).toBe('awaiting_approval');
  });

  it('refuses a duplicate email in the same campaign', async () => {
    const env = buildTestEnv();
    const s = await register(env);
    const body = { name: 'Ana', email: 'ana@orbit.example' };
    await request(env.app).post('/leads').set(s.auth).send(body);
    const again = await request(env.app).post('/leads').set(s.auth).send(body);
    expect(again.status).toBe(409);
  });

  it('updates name and company, and can clear the company', async () => {
    const env = buildTestEnv();
    const { session, leads } = await withLeads(env, [ROWS[0]]);
    const patch = (body: object) =>
      request(env.app).patch(`/leads/${leads[0].id}`).set(session.auth).send(body);

    expect((await patch({ name: 'Priya S.' })).body.name).toBe('Priya S.');
    expect((await patch({ company: '' })).body.company).toBeNull();
    expect((await patch({})).status).toBe(400);
  });

  it('deletes a lead together with its drafts and history', async () => {
    const env = buildTestEnv();
    const { session, leads } = await withLeads(env, [ROWS[0]]);
    const del = await request(env.app).delete(`/leads/${leads[0].id}`).set(session.auth);
    expect(del.status).toBe(204);
    expect((await request(env.app).get(`/leads/${leads[0].id}`).set(session.auth)).status).toBe(
      404,
    );
    expect(env.repo.followUps).toHaveLength(0);
    expect(env.repo.history).toHaveLength(0);
  });
});

describe("one user can never see or change another user's leads", () => {
  it('returns 404 for every route that takes a lead or draft id', async () => {
    const env = buildTestEnv();
    const { leads } = await withLeads(env, [ROWS[0]]);
    const detail = env.repo.followUps[0];
    const mallory = await register(env, 'Mallory');

    const as = (m: 'get' | 'patch' | 'delete' | 'post', path: string, body?: object) =>
      request(env.app)[m](path).set(mallory.auth).send(body);

    expect((await as('get', `/leads/${leads[0].id}`)).status).toBe(404);
    expect((await as('patch', `/leads/${leads[0].id}`, { name: 'hacked' })).status).toBe(404);
    expect((await as('delete', `/leads/${leads[0].id}`)).status).toBe(404);
    expect((await as('post', `/leads/${leads[0].id}/process`)).status).toBe(404);
    expect((await as('patch', `/followups/${detail.id}`, { subject: 's', body: 'b' })).status).toBe(
      404,
    );
    expect((await as('post', `/followups/${detail.id}/approve`)).status).toBe(404);
    expect((await as('post', `/followups/${detail.id}/regenerate`)).status).toBe(404);

    expect((await as('get', '/leads')).body).toEqual([]);
    expect((await as('get', '/stats')).body.total).toBe(0);
    expect(env.repo.leads[0].name).toBe('Priya Sharma'); // untouched
  });

  it('lets two users import the same email without clashing', async () => {
    const env = buildTestEnv();
    await withLeads(env, [ROWS[0]]);
    const other = await withLeads(env, [ROWS[0]]);
    expect(other.importResponse.body).toEqual({ added: 1, skipped: 0 });
  });
});
