import jwt from 'jsonwebtoken';

export interface TokenConfig {
  secret: string;
  expiresIn: string;
}

export function signSession(cfg: TokenConfig, userId: string): string {
  return jwt.sign({ purpose: 'session' }, cfg.secret, {
    subject: userId,
    expiresIn: cfg.expiresIn as jwt.SignOptions['expiresIn'],
    algorithm: 'HS256',
  });
}

/** Returns the user id, or null if the token is invalid, expired or not a session token. */
export function verifySession(cfg: TokenConfig, token: string): string | null {
  try {
    const payload = jwt.verify(token, cfg.secret, { algorithms: ['HS256'] });
    if (typeof payload === 'string' || payload.purpose !== 'session' || !payload.sub) return null;
    return payload.sub;
  } catch {
    return null;
  }
}

/** Unsubscribe links have no expiry: people click old emails. They can only unsubscribe one lead. */
export function signUnsubscribe(cfg: TokenConfig, leadId: string): string {
  return jwt.sign({ purpose: 'unsubscribe' }, cfg.secret, { subject: leadId, algorithm: 'HS256' });
}

export function verifyUnsubscribe(cfg: TokenConfig, token: string): string | null {
  try {
    const payload = jwt.verify(token, cfg.secret, { algorithms: ['HS256'] });
    if (typeof payload === 'string' || payload.purpose !== 'unsubscribe' || !payload.sub)
      return null;
    return payload.sub;
  } catch {
    return null;
  }
}
