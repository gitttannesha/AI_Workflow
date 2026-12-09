import { Router } from 'express';
import { notFound } from '../../lib/errors';
import { computeStats } from '../../services/stats';
import type { RouteContext } from '../context';
import { userIdOf } from '../middleware';
import { campaignBody, parse } from '../schemas';

export function campaignRoutes({ deps, requireAuth }: RouteContext) {
  const router = Router();
  const { repo } = deps;

  router.get('/campaign', requireAuth, async (_req, res) => {
    const campaign = await repo.getCampaignForUser(userIdOf(res));
    if (!campaign) throw notFound('No campaign found for this account.');
    res.json(campaign);
  });

  router.put('/campaign', requireAuth, async (req, res) => {
    const patch = parse(campaignBody, req.body);
    const campaign = await repo.updateCampaign(userIdOf(res), patch);
    if (!campaign) throw notFound('No campaign found for this account.');
    res.json(campaign);
  });

  router.get('/stats', requireAuth, async (_req, res) => {
    res.json(await computeStats(repo, userIdOf(res)));
  });

  return router;
}
