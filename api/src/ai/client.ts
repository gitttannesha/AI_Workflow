import { z } from 'zod';
import type { Tone } from '../domain/types';

export class AiError extends Error {}

export interface AiLeadInput {
  name: string;
  email?: string | null;
  company?: string | null;
  title?: string | null;
  message?: string | null;
}

export interface FollowupInput {
  lead: AiLeadInput;
  tone: Tone;
  fromName: string;
  sequenceNumber: number;
  previousEmails: { subject: string; body: string }[];
}

export interface FollowupResult {
  subject: string;
  body: string;
  rationale: string;
}

export interface ScoreResult {
  score: number;
  reasons: string[];
}

export type ReplyLabel = 'interested' | 'not_now' | 'unsubscribe' | 'other';

export interface ClassifyResult {
  label: ReplyLabel;
  confidence: number;
  summary: string;
}

/** What the rest of the app needs from the Python AI service. */
export interface AiClient {
  scoreLead(lead: AiLeadInput): Promise<ScoreResult>;
  generateFollowup(input: FollowupInput): Promise<FollowupResult>;
  classifyReply(input: { replyText: string; leadName?: string }): Promise<ClassifyResult>;
}

const scoreSchema = z.object({
  score: z.number().int().min(0).max(100),
  reasons: z.array(z.string()),
});
const followupSchema = z.object({
  subject: z.string().min(1),
  body: z.string().min(1),
  rationale: z.string(),
});
const classifySchema = z.object({
  label: z.enum(['interested', 'not_now', 'unsubscribe', 'other']),
  confidence: z.number().min(0).max(1),
  summary: z.string(),
});

export interface HttpAiClientOptions {
  baseUrl: string;
  serviceKey?: string;
  timeoutMs: number;
  fetchImpl?: typeof fetch;
}

export class HttpAiClient implements AiClient {
  private baseUrl: string;
  private fetchImpl: typeof fetch;

  constructor(private opts: HttpAiClientOptions) {
    this.baseUrl = opts.baseUrl.replace(/\/$/, '');
    this.fetchImpl = opts.fetchImpl ?? fetch;
  }

  private async post<T>(path: string, body: unknown, schema: z.ZodType<T>): Promise<T> {
    let res: Response;
    try {
      res = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(this.opts.serviceKey ? { 'X-Service-Key': this.opts.serviceKey } : {}),
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.opts.timeoutMs),
      });
    } catch {
      throw new AiError('Could not reach the AI service.');
    }
    if (!res.ok) throw new AiError(`The AI service answered HTTP ${res.status}.`);

    const parsed = schema.safeParse(await res.json().catch(() => null));
    if (!parsed.success) throw new AiError('The AI service sent an unexpected answer.');
    return parsed.data;
  }

  scoreLead(lead: AiLeadInput) {
    return this.post('/score-lead', { lead }, scoreSchema);
  }

  generateFollowup(input: FollowupInput) {
    return this.post(
      '/generate-followup',
      {
        lead: input.lead,
        tone: input.tone,
        from_name: input.fromName,
        sequence_number: input.sequenceNumber,
        previous_emails: input.previousEmails,
      },
      followupSchema,
    );
  }

  classifyReply(input: { replyText: string; leadName?: string }) {
    return this.post(
      '/classify-reply',
      { reply_text: input.replyText, lead_name: input.leadName },
      classifySchema,
    );
  }
}
