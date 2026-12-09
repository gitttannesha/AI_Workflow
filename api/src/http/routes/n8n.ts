import { Router } from 'express';
import { createFollowUpDraft, findLeadByEmail, handleReply, leadForN8n, markSent } from '../../services/n8n';
import type { RouteContext } from '../context';
import { byEmailQuery, followUpDraftBody, parse, replyBody } from '../schemas';

/** Endpoints for n8n. Protected by the shared X-N8N-Secret header, not by a user login. */
export function n8nRoutes({ deps, requireN8n }: RouteContext) {
  const router = Router();
  router.use('/n8n', requireN8n);

    router.get('/n8n/leads/by-email', async (req, res) => {
    const { email } = parse(byEmailQuery, req.query);
    res.json(await findLeadByEmail(deps, email));
  });

  router.get('/n8n/leads/:id', async (req, res) => {
    res.json(await leadForN8n(deps, req.params.id));
  });

  router.post('/n8n/leads/:id/followup-draft', async (req, res) => {
    const { sequenceNumber } = parse(followUpDraftBody, req.body);
    res.json(await createFollowUpDraft(deps, req.params.id, sequenceNumber));
  });

  router.post('/n8n/followups/:id/sent', async (req, res) => {
    res.json(await markSent(deps, req.params.id));
  });

  router.post('/n8n/leads/:id/reply', async (req, res) => {
    const { replyText } = parse(replyBody, req.body);
    res.json(await handleReply(deps, req.params.id, replyText));
  });

  return router;
}
