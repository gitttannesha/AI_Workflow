import { Router } from 'express';
import { approveDraft, editDraft, regenerateDraft } from '../../services/approval';
import type { RouteContext } from '../context';
import { userIdOf } from '../middleware';
import { draftBody, parse } from '../schemas';

export function followUpRoutes({ deps, requireAuth, aiLimiter }: RouteContext) {
  const router = Router();
  router.use('/followups', requireAuth);

  router.patch('/followups/:id', async (req, res) => {
    const data = parse(draftBody, req.body);
    res.json(await editDraft(deps, userIdOf(res), String(req.params.id), data));
  });

  router.post('/followups/:id/approve', async (req, res) => {
    res.json(await approveDraft(deps, userIdOf(res), req.params.id));
  });

  router.post('/followups/:id/regenerate', aiLimiter, async (req, res) => {
    res.json(await regenerateDraft(deps, userIdOf(res), String(req.params.id)));
  });

  return router;
}
