import type { RequestHandler } from 'express';
import type { ServiceDeps } from '../services/deps';

/** What every route file receives. */
export interface RouteContext {
  deps: ServiceDeps;
  bcryptCost: number;
  requireAuth: RequestHandler;
  requireN8n: RequestHandler;
  authLimiter: RequestHandler;
  aiLimiter: RequestHandler;
  /** Runs work after the response is sent (scoring and drafting). Never throws into the request. */
  runInBackground: (work: Promise<unknown>) => void;
}
