/**
 * End-to-end check against a RUNNING API (and AI service). It signs up a throwaway user,
 * imports two leads, waits for the AI drafts, approves one, and reads the stats.
 *
 *   1. Terminal A:  cd ai-service && uvicorn app.main:app --port 8000
 *   2. Terminal B:  cd api && npm run dev
 *   3. Terminal C:  cd api && npm run smoke
 *
 * It leaves the throwaway user in your database (harmless; delete it in Supabase if you like).
 */
const BASE = process.env.API_URL ?? 'http://localhost:4000';
let failures = 0;

async function call(method: string, path: string, body?: unknown, token?: string) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

function check(label: string, ok: boolean, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok || !detail ? '' : `\n      ${detail}`}`);
  if (!ok) failures++;
}

async function main() {
  console.log(`Checking ${BASE}\n`);

  const health = await call('GET', '/health');
  check('API is up', health.status === 200, `got ${health.status}. Is "npm run dev" running?`);
  if (health.status !== 200) return;

  const email = `smoke-${Date.now()}@example.com`;
  const reg = await call('POST', '/auth/register', {
    name: 'Smoke Test',
    email,
    password: 'smoke-test-123',
  });
  check('Register works (database is connected)', reg.status === 201, JSON.stringify(reg.data));
  if (reg.status !== 201) return;
  const token = reg.data.token as string;

  const login = await call('POST', '/auth/login', { email, password: 'smoke-test-123' });
  check('Login works', login.status === 200);

  const wrong = await call('POST', '/auth/login', { email, password: 'wrong-password' });
  check('Wrong password is refused', wrong.status === 401);

  const noToken = await call('GET', '/leads');
  check('Leads need a login', noToken.status === 401);

  const campaign = await call('GET', '/campaign', undefined, token);
  check(
    'Default campaign exists',
    campaign.status === 200 && campaign.data?.fromName === 'Smoke Test',
  );

  const imp = await call(
    'POST',
    '/leads/import',
    {
      rows: [
        {
          name: 'Priya Sharma',
          email: `priya-${Date.now()}@brightpath.example`,
          company: 'BrightPath Logistics',
        },
        { name: 'Sam', email: `sam-${Date.now()}@gmail.com`, company: '' },
      ],
    },
    token,
  );
  check(
    'Import accepts 2 leads',
    imp.status === 200 && imp.data?.added === 2,
    JSON.stringify(imp.data),
  );

  process.stdout.write('      waiting for the AI to write drafts');
  let leads: { id: string; status: string; score: number | null }[] = [];
  for (let i = 0; i < 30; i++) {
    leads = (await call('GET', '/leads', undefined, token)).data ?? [];
    if (leads.length === 2 && leads.every((l) => l.status === 'awaiting_approval')) break;
    process.stdout.write('.');
    await new Promise((r) => setTimeout(r, 1000));
  }
  console.log();
  check(
    'AI scored and drafted both leads',
    leads.length === 2 && leads.every((l) => l.status === 'awaiting_approval' && l.score !== null),
    `statuses: ${leads.map((l) => l.status).join(', ')}. Is the AI service running on port 8000?`,
  );
  if (!leads.length) return;

  const detail = await call('GET', `/leads/${leads[0].id}`, undefined, token);
  const draft = detail.data?.followUps?.[0];
  check(
    'Lead has a draft email',
    draft?.status === 'draft' && !!draft?.subject,
    JSON.stringify(detail.data?.followUps),
  );

  const edit = await call(
    'PATCH',
    `/followups/${draft?.id}`,
    { subject: 'Edited by smoke test', body: draft?.body ?? 'x' },
    token,
  );
  check(
    'Draft can be edited',
    edit.status === 200 && edit.data?.subject === 'Edited by smoke test',
  );

  const approve = await call('POST', `/followups/${draft?.id}/approve`, undefined, token);
  const sentNow = approve.data?.followUps?.[0]?.status;
  check(
    'Draft can be approved',
    approve.status === 200 && (sentNow === 'sent' || sentNow === 'approved'),
    `status ${approve.status}: ${JSON.stringify(approve.data?.error ?? approve.data)}`,
  );
  if (approve.status === 200)
    console.log(
      `      mode: ${sentNow === 'sent' ? 'simulated sending (n8n not connected)' : 'handed to n8n'}`,
    );

  const again = await call('POST', `/followups/${draft?.id}/approve`, undefined, token);
  check('Approving twice is refused', again.status === 409);

  const stats = await call('GET', '/stats', undefined, token);
  check(
    'Stats add up',
    stats.status === 200 && stats.data?.total === 2,
    JSON.stringify(stats.data?.byStatus),
  );

  const unsub = await call('GET', '/unsubscribe/not-a-real-token');
  check('Bad unsubscribe link is refused', unsub.status === 400);
}

main()
  .catch((e) => {
    console.error('Smoke test crashed:', e instanceof Error ? e.message : e);
    failures++;
  })
  .finally(() => {
    console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll checks passed');
    process.exit(failures ? 1 : 0);
  });
