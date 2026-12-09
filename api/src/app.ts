import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import type { RouteContext } from './http/context';
import {
  errorHandler,
  ipLimiter,
  notFoundHandler,
  requireN8nSecret,
  requireUser,
  userLimiter,
} from './http/middleware';
import { authRoutes } from './http/routes/auth';
import { campaignRoutes } from './http/routes/campaign';
import { followUpRoutes } from './http/routes/followups';
import { leadRoutes } from './http/routes/leads';
import { n8nRoutes } from './http/routes/n8n';
import { unsubscribeRoutes } from './http/routes/unsubscribe';
import type { ServiceDeps } from './services/deps';

export interface AppConfig {
  deps: ServiceDeps;
  bcryptCost: number;
  corsOrigins: string[];
  /** Shared secret for the /n8n routes. null = those routes answer 503. */
  n8nSecret: string | null;
  /** 1 when behind a reverse proxy so rate limits see the real client IP. */
  trustProxy: number;
  /** false switches rate limiting off (used by most tests). */
  rateLimits: false | { global: number; auth: number; ai: number };
  runInBackground: (work: Promise<unknown>) => void;
}

const MINUTE = 60_000;

// App factory: no listen() here so tests can import it directly.
export function createApp(config: AppConfig) {
  const app = express();
  const { deps, rateLimits } = config;

  app.set('trust proxy', config.trustProxy);
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigins }));

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok', service: 'leadflow-api' });
  });

  if (rateLimits) app.use(ipLimiter(rateLimits.global, 15 * MINUTE));
  app.use(express.json({ limit: '1mb' }));

  const passThrough: express.RequestHandler = (_req, _res, next) => next();
  const ctx: RouteContext = {
    deps,
    bcryptCost: config.bcryptCost,
    requireAuth: requireUser(deps.tokens, deps.repo),
    requireN8n: requireN8nSecret(config.n8nSecret),
    authLimiter: rateLimits ? ipLimiter(rateLimits.auth, 15 * MINUTE) : passThrough,
    aiLimiter: rateLimits ? userLimiter(rateLimits.ai, MINUTE) : passThrough,
    runInBackground: config.runInBackground,
  };

  app.use(authRoutes(ctx));
  app.use(leadRoutes(ctx));
  app.use(followUpRoutes(ctx));
  app.use(campaignRoutes(ctx));
  app.use(n8nRoutes(ctx));
  app.use(unsubscribeRoutes(ctx));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
