import 'dotenv/config';
import { z } from 'zod';

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    CORS_ORIGIN: z.string().default('http://localhost:3000'),
    /** Public base URL of this API, used to build unsubscribe links in emails. */
    PUBLIC_API_URL: z.string().default('http://localhost:4000'),
    /** Set to 1 when running behind a proxy/load balancer (Caddy, Nginx, CloudFront) so rate limits see real IPs. */
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),

    DATABASE_URL: z.string().optional(),
    DIRECT_URL: z.string().optional(),

    JWT_SECRET: z.string().optional(),
    JWT_EXPIRES_IN: z.string().default('7d'),
    BCRYPT_COST: z.coerce.number().int().min(4).max(14).default(10),

    AI_SERVICE_URL: z.string().default('http://localhost:8000'),
    AI_SERVICE_KEY: z.string().optional(),
    AI_TIMEOUT_MS: z.coerce.number().int().positive().default(30000),

    /** If set, approved emails are sent through this n8n webhook. If empty, sending is simulated. */
    N8N_WEBHOOK_URL: z.string().optional(),
    /** Shared secret: n8n sends it as X-N8N-Secret, and we send it to n8n the same way. */
    N8N_CALLBACK_SECRET: z.string().optional(),
  })
  .superRefine((env, ctx) => {
    const fail = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message });

    if (env.NODE_ENV !== 'test') {
      if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) {
        fail('JWT_SECRET', 'must be set to a random string of 32 or more characters');
      } else if (env.NODE_ENV === 'production' && env.JWT_SECRET.startsWith('change-me')) {
        fail('JWT_SECRET', 'is still the placeholder from .env.example');
      }
    }
    if (env.N8N_WEBHOOK_URL && (!env.N8N_CALLBACK_SECRET || env.N8N_CALLBACK_SECRET.length < 16)) {
      fail('N8N_CALLBACK_SECRET', 'must be 16 or more characters when N8N_WEBHOOK_URL is set');
    }
  });

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:\n' + z.prettifyError(parsed.error));
  process.exit(1);
}

export const env = parsed.data;
