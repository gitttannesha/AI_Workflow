import { Router } from 'express';
import { conflict, notFound } from '../../lib/errors';
import { closeLead } from '../../services/closing';
import { processLeads, processNewLead } from '../../services/drafts';
import type { RouteContext } from '../context';
import { userIdOf } from '../middleware';
import { createLeadBody, importBody, leadsQuery, parse, updateLeadBody } from '../schemas';

export function leadRoutes({ deps, requireAuth, aiLimiter, runInBackground }: RouteContext) {
  const router = Router();
  const { repo } = deps;
  router.use('/leads', requireAuth);

  const campaignOrThrow = async (userId: string) => {
    const campaign = await repo.getCampaignForUser(userId);
    if (!campaign) throw notFound('No campaign found for this account.');
    return campaign;
  };

  router.get('/leads', async (req, res) => {
    const { status, q } = parse(leadsQuery, req.query);
    res.json(
      await repo.listLeads(userIdOf(res), { status: status === 'all' ? undefined : status, q }),
    );
  });

  // Must be registered before /leads/:id so "import" is not read as an id.
  router.post('/leads/import', aiLimiter, async (req, res) => {
    const { rows } = parse(importBody, req.body);
    const userId = userIdOf(res);
    const campaign = await campaignOrThrow(userId);

    const { created, skipped } = await repo.createLeads(userId, campaign.id, rows, 'csv');
    runInBackground(processLeads(deps, created));
    res.json({ added: created.length, skipped });
  });

  router.post('/leads', aiLimiter, async (req, res) => {
    const body = parse(createLeadBody, req.body);
    const userId = userIdOf(res);
    const campaign = await campaignOrThrow(userId);

    const { created } = await repo.createLeads(
      userId,
      campaign.id,
      [{ ...body, company: body.company ?? '' }],
      'form',
    );
    if (created.length === 0) throw conflict('This email is already in your campaign.');
    runInBackground(processNewLead(deps, created[0].id));
    res.status(201).json(created[0]);
  });

  router.get('/leads/:id', async (req, res) => {
    const detail = await repo.getLeadDetail(userIdOf(res), req.params.id);
    if (!detail) throw notFound('Lead not found.');
    res.json(detail);
  });

  router.patch('/leads/:id', async (req, res) => {
    const patch = parse(updateLeadBody, req.body);
    const lead = await repo.updateLead(userIdOf(res), req.params.id, {
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.company !== undefined ? { company: patch.company || null } : {}),
    });
    if (!lead) throw notFound('Lead not found.');
    res.json(lead);
  });

  router.delete('/leads/:id', async (req, res) => {
    if (!(await repo.deleteLead(userIdOf(res), req.params.id))) throw notFound('Lead not found.');
    res.status(204).end();
  });

  /** Retry scoring and drafting for a lead the AI could not handle the first time. */
  router.post('/leads/:id/process', aiLimiter, async (req, res) => {
    const userId = userIdOf(res);
    const detail = await repo.getLeadDetail(userId, String(req.params.id));
    if (!detail) throw notFound('Lead not found.');
    if (detail.status !== 'new') throw conflict('This lead already has a draft.');

    await processNewLead(deps, detail.id);
    const after = await repo.getLeadDetail(userId, detail.id);
    if (!after || after.status === 'new') {
      res.status(502).json({
        error: 'The AI service is not available right now. Please try again in a moment.',
      });
      return;
    }
    res.json(after);
  });

    router.post('/leads/:id/close', async (req, res) => {
    res.json(await closeLead(deps, userIdOf(res), String(req.params.id)));
  });

  return router;
}
