export interface EmailJob {
  followUpId: string;
  leadId: string;
  to: string;
  toName: string;
  subject: string;
  body: string;
  fromName: string;
  sequenceNumber: number;
  unsubscribeUrl: string;
  /** What n8n should schedule after sending, or null if this was the last email. */
  nextFollowUp: { sequenceNumber: number; delayHours: number } | null;
}

/** Hands an approved email to whatever actually sends it (n8n). */
export interface EmailNotifier {
  send(job: EmailJob): Promise<void>;
}

export class N8nNotifier implements EmailNotifier {
  constructor(
    private opts: {
      webhookUrl: string;
      secret: string;
      timeoutMs?: number;
      fetchImpl?: typeof fetch;
    },
  ) {}

  async send(job: EmailJob): Promise<void> {
    const doFetch = this.opts.fetchImpl ?? fetch;
    const res = await doFetch(this.opts.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-N8N-Secret': this.opts.secret },
      body: JSON.stringify(job),
      signal: AbortSignal.timeout(this.opts.timeoutMs ?? 10000),
    });
    if (!res.ok) throw new Error(`n8n webhook answered HTTP ${res.status}`);
  }
}
