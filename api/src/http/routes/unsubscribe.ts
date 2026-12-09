import { Router } from 'express';
import { verifyUnsubscribe } from '../../lib/tokens';
import type { RouteContext } from '../context';

const page = (title: string, body: string, form = '') =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">` +
  `<title>${title}</title><style>body{font-family:system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 1.5rem;color:#16213a}` +
  `button{font:inherit;padding:.6rem 1.2rem;border:0;border-radius:6px;background:#2c4fd8;color:#fff;cursor:pointer}</style></head>` +
  `<body><h1>${title}</h1><p>${body}</p>${form}</body></html>`;

/**
 * GET only shows a confirmation page. The change happens on POST, so email scanners and
 * link previews that open the link cannot unsubscribe someone by accident.
 * POST also works as the one-click unsubscribe that mail clients send (RFC 8058).
 */
export function unsubscribeRoutes({ deps }: RouteContext) {
  const router = Router();

  const invalid = page(
    'This link is not valid',
    'The unsubscribe link is broken or incomplete. Please use the link from the most recent email.',
  );

  router.get('/unsubscribe/:token', (req, res) => {
    if (!verifyUnsubscribe(deps.tokens, req.params.token)) {
      res.status(400).type('html').send(invalid);
      return;
    }
    res
      .type('html')
      .send(
        page(
          'Unsubscribe',
          'Do you want to stop receiving emails from us?',
          '<form method="post"><button type="submit">Yes, unsubscribe me</button></form>',
        ),
      );
  });

  router.post('/unsubscribe/:token', async (req, res) => {
    const leadId = verifyUnsubscribe(deps.tokens, req.params.token);
    const lead = leadId ? await deps.repo.getLead(leadId) : null;
    if (!lead) {
      res.status(400).type('html').send(invalid);
      return;
    }
    if (lead.status !== 'unsubscribed') {
      await deps.repo.changeStatus(lead.id, 'unsubscribed', {
        changedBy: 'system',
        note: 'Lead unsubscribed using the link in an email',
      });
    }
    res
      .type('html')
      .send(page('You are unsubscribed', 'You will not receive any more emails from us.'));
  });

  return router;
}
