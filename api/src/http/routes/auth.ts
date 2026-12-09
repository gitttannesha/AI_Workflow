import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { DuplicateError, HttpError, unauthorized } from '../../lib/errors';
import { signSession } from '../../lib/tokens';
import { loginBody, parse, registerBody } from '../schemas';
import { userIdOf } from '../middleware';
import type { RouteContext } from '../context';

export function authRoutes({ deps, bcryptCost, requireAuth, authLimiter }: RouteContext) {
  const router = Router();
  const { repo, tokens } = deps;

  // Compared against when the email is unknown, so "no such user" takes as long as "wrong password".
  const dummyHash = bcrypt.hashSync('not-a-real-password', bcryptCost);

  router.post('/auth/register', authLimiter, async (req, res) => {
    const { name, email, password } = parse(registerBody, req.body);
    const passwordHash = await bcrypt.hash(password, bcryptCost);
    try {
      const { user } = await repo.createUserWithCampaign({ name, email, passwordHash });
      res.status(201).json({ token: signSession(tokens, user.id), user });
    } catch (e) {
      if (e instanceof DuplicateError)
        throw new HttpError(409, 'An account with this email already exists.');
      throw e;
    }
  });

  router.post('/auth/login', authLimiter, async (req, res) => {
    const { email, password } = parse(loginBody, req.body);
    const found = await repo.findUserByEmail(email);
    const ok = await bcrypt.compare(password, found?.passwordHash ?? dummyHash);
    if (!found || !ok) throw unauthorized('Invalid email or password.');
    const user = { id: found.id, name: found.name, email: found.email };
    res.json({ token: signSession(tokens, user.id), user });
  });

  router.get('/auth/me', requireAuth, async (_req, res) => {
    const user = await repo.findUserById(userIdOf(res));
    res.json({ user });
  });

  return router;
}
