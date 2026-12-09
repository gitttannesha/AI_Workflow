import { AiError, HttpAiClient } from '../ai/client';
import { N8nNotifier, type EmailJob } from '../integrations/n8n';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function recorder(answer: () => Response | Promise<Response>) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return answer();
  }) as unknown as typeof fetch;
  return { calls, fetchImpl };
}

describe('HttpAiClient', () => {
  const client = (fetchImpl: typeof fetch, serviceKey?: string) =>
    new HttpAiClient({ baseUrl: 'http://ai.test:8000/', serviceKey, timeoutMs: 500, fetchImpl });

  it('sends the service key and the field names the Python service expects', async () => {
    const { calls, fetchImpl } = recorder(() => json({ subject: 'S', body: 'B', rationale: 'R' }));
    const out = await client(fetchImpl, 'key-123').generateFollowup({
      lead: { name: 'Ana', company: 'Orbit' },
      tone: 'direct',
      fromName: 'Me',
      sequenceNumber: 2,
      previousEmails: [{ subject: 'a', body: 'b' }],
    });

    expect(out).toEqual({ subject: 'S', body: 'B', rationale: 'R' });
    expect(calls[0].url).toBe('http://ai.test:8000/generate-followup'); // no double slash
    expect((calls[0].init.headers as Record<string, string>)['X-Service-Key']).toBe('key-123');
    expect(JSON.parse(calls[0].init.body as string)).toEqual({
      lead: { name: 'Ana', company: 'Orbit' },
      tone: 'direct',
      from_name: 'Me',
      sequence_number: 2,
      previous_emails: [{ subject: 'a', body: 'b' }],
    });
  });

  it('omits the service key header when none is configured', async () => {
    const { calls, fetchImpl } = recorder(() => json({ score: 50, reasons: ['x'] }));
    await client(fetchImpl).scoreLead({ name: 'Ana' });
    expect(calls[0].init.headers).not.toHaveProperty('X-Service-Key');
  });

  it('maps classify-reply fields', async () => {
    const { calls, fetchImpl } = recorder(() =>
      json({ label: 'interested', confidence: 0.8, summary: 's' }),
    );
    const out = await client(fetchImpl).classifyReply({ replyText: 'yes', leadName: 'Ana' });
    expect(out.label).toBe('interested');
    expect(JSON.parse(calls[0].init.body as string)).toEqual({
      reply_text: 'yes',
      lead_name: 'Ana',
    });
  });

  it.each([
    ['an HTTP error', () => json({ detail: 'x' }, 502)],
    ['a bad shape', () => json({ score: 'high' })],
    ['an out-of-range value', () => json({ score: 500, reasons: [] })],
    ['non-JSON', () => new Response('<html>oops</html>', { status: 200 })],
  ])('raises AiError on %s', async (_name, answer) => {
    const { fetchImpl } = recorder(answer);
    await expect(client(fetchImpl).scoreLead({ name: 'Ana' })).rejects.toBeInstanceOf(AiError);
  });

  it('raises AiError when the service cannot be reached', async () => {
    const fetchImpl = (async () => {
      throw new TypeError('fetch failed');
    }) as unknown as typeof fetch;
    await expect(client(fetchImpl).scoreLead({ name: 'Ana' })).rejects.toBeInstanceOf(AiError);
  });

  it('gives up after the timeout', async () => {
    const slow = ((_url: string, init: RequestInit) =>
      new Promise((_res, rej) =>
        init.signal?.addEventListener('abort', () => rej(new Error('aborted'))),
      )) as unknown as typeof fetch;
    await expect(client(slow).scoreLead({ name: 'Ana' })).rejects.toBeInstanceOf(AiError);
  });
});

describe('N8nNotifier', () => {
  const job: EmailJob = {
    followUpId: 'f1',
    leadId: 'l1',
    to: 'a@b.com',
    toName: 'Ana',
    subject: 'S',
    body: 'B',
    fromName: 'Me',
    sequenceNumber: 0,
    unsubscribeUrl: 'https://x/unsubscribe/t',
    nextFollowUp: { sequenceNumber: 1, delayHours: 72 },
  };

  it('posts the job with the shared secret', async () => {
    const { calls, fetchImpl } = recorder(() => json({ ok: true }));
    await new N8nNotifier({
      webhookUrl: 'http://n8n.test/webhook/send',
      secret: 's3cret-s3cret-s3',
      fetchImpl,
    }).send(job);
    expect(calls[0].url).toBe('http://n8n.test/webhook/send');
    expect((calls[0].init.headers as Record<string, string>)['X-N8N-Secret']).toBe(
      's3cret-s3cret-s3',
    );
    expect(JSON.parse(calls[0].init.body as string)).toEqual(job);
  });

  it('throws when n8n answers with an error', async () => {
    const { fetchImpl } = recorder(() => json({}, 500));
    await expect(
      new N8nNotifier({ webhookUrl: 'http://n8n.test/x', secret: 'x'.repeat(16), fetchImpl }).send(
        job,
      ),
    ).rejects.toThrow(/500/);
  });
});
