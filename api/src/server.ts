import { createApp } from './app';
import { HttpAiClient } from './ai/client';
import { env } from './config/env';
import { N8nNotifier } from './integrations/n8n';
import { prisma } from './lib/prisma';
import { PrismaRepository } from './repo/prisma';

const notifier =
  env.N8N_WEBHOOK_URL && env.N8N_CALLBACK_SECRET
    ? new N8nNotifier({ webhookUrl: env.N8N_WEBHOOK_URL, secret: env.N8N_CALLBACK_SECRET })
    : null;

const app = createApp({
  deps: {
    repo: new PrismaRepository(prisma),
    ai: new HttpAiClient({
      baseUrl: env.AI_SERVICE_URL,
      serviceKey: env.AI_SERVICE_KEY,
      timeoutMs: env.AI_TIMEOUT_MS,
    }),
    notifier,
    tokens: { secret: env.JWT_SECRET ?? '', expiresIn: env.JWT_EXPIRES_IN },
    publicApiUrl: env.PUBLIC_API_URL,
  },
  bcryptCost: env.BCRYPT_COST,
  corsOrigins: env.CORS_ORIGIN.split(',').map((s) => s.trim()),
  n8nSecret: env.N8N_CALLBACK_SECRET ?? null,
  trustProxy: env.TRUST_PROXY,
  rateLimits: { global: 600, auth: 20, ai: 20 },
  runInBackground: (work) => {
    work.catch((e) => console.error('Background task failed:', e instanceof Error ? e.message : e));
  },
});

const server = app.listen(env.PORT, () => {
  console.log(`LeadFlow API listening on http://localhost:${env.PORT}`);
  console.log(notifier ? 'Emails: sent through n8n' : 'Emails: simulated (n8n not connected)');
  console.log(`AI service: ${env.AI_SERVICE_URL}`);
});

function shutdown() {
  server.close(() => {
    void prisma.$disconnect().finally(() => process.exit(0));
  });
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
