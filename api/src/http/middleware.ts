import { createHash, timingSafeEqual } from 'node:crypto';
import type { ErrorRequestHandler, Request, RequestHandler, Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { ZodError } from 'zod';
import { HttpError, unauthorized } from '../lib/errors';
import { verifySession, type TokenConfig } from '../lib/tokens';
import type { Repository } from '../repo/repository';

export const userIdOf = (res: Response): string => res.locals.userId as string;

/** Requires `Authorization: Bearer <token>` and checks the user still exists. */
export function requireUser(tokens: TokenConfig, repo: Repository): RequestHandler {
  return async (req, res, next) => {
    const header = req.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    const userId = token ? verifySession(tokens, token) : null;
    if (!userId || !(await repo.findUserById(userId))) throw unauthorized();
    res.locals.userId = userId;
    next();
  };
}

const digest = (s: string) => createHash('sha256').update(s).digest();

/** For n8n: `X-N8N-Secret` must match. Compared in constant time. */
export function requireN8nSecret(secret: string | null): RequestHandler {
  return (req, _res, next) => {
    if (!secret) throw new HttpError(503, 'The n8n integration is not configured on this server.');
    const sent = req.get('x-n8n-secret') ?? '';
    if (!timingSafeEqual(digest(sent), digest(secret))) throw unauthorized('Invalid n8n secret.');
    next();
  };
}

const tooMany = { error: 'Too many requests. Please wait a bit and try again.' };

export function ipLimiter(limit: number, windowMs: number): RequestHandler {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: tooMany,
  });
}

/** Limits by signed-in user instead of IP. Used on routes that call the (slow, costly) AI service. */
export function userLimiter(limit: number, windowMs: number): RequestHandler {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: tooMany,
    keyGenerator: (_req: Request, res: Response) => (res.locals.userId as string) ?? 'anonymous',
    validate: { keyGeneratorIpFallback: false },
  });
}

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ error: 'Not found' });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, ...err.extra });
    return;
  }
  if (err instanceof ZodError) {
    const first = err.issues[0];
    const where = first.path.length ? `${first.path.join('.')}: ` : '';
    res.status(400).json({
      error: `${where}${first.message}`,
      issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
    return;
  }
  // body-parser problems (bad JSON, body too large)
  const status = (err as { status?: number }).status;
  if (status === 400 || status === 413) {
    res.status(status).json({
      error: status === 413 ? 'Request is too large.' : 'The request body is not valid JSON.',
    });
    return;
  }
  console.error('Unhandled error:', err instanceof Error ? err.stack : err);
  res.status(500).json({ error: 'Something went wrong on our side.' });
};
