# LeadFlow API

Node.js + Express 5 + TypeScript + Prisma (PostgreSQL on Supabase).
It handles accounts, leads, drafts and approvals, and it calls the AI service.
The frontend talks to it, and n8n will too (Phase 4).

## Run it

```bash
cd api
copy .env.example .env        # Mac/Linux: cp .env.example .env   (skip if you already have a .env)
npm install
npx prisma generate
npm run dev                   # http://localhost:4000/health
```

Fill in `.env` (see the comments in `.env.example`). The ones that matter now:

| Variable                                 | What to put                                                                                                                                                                                  |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`, `DIRECT_URL`             | Your Supabase strings                                                                                                                                                                        |
| `JWT_SECRET`                             | A random string of 32+ characters. Generate one: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`                                                                  |
| `AI_SERVICE_URL`                         | `http://localhost:8000` (the FastAPI service must be running)                                                                                                                                |
| `N8N_WEBHOOK_URL`, `N8N_CALLBACK_SECRET` | **Leave empty until Phase 4.** While empty, approving an email marks it as sent without really sending. If you fill in the URL, approvals are handed to n8n and fail when n8n is not running |

On start the API prints whether emails are `simulated` or `sent through n8n`.

## Check that everything works

```bash
npm test            # 119 tests, no database or AI service needed
npm run lint
npm run typecheck
npm run smoke       # needs the API and AI service running; does a real round trip
```

## How it fits together

```
Frontend -> this API -> PostgreSQL (Supabase)
                     -> AI service (score, write, classify)
                     -> n8n (sends approved emails, waits, asks for follow-ups)
n8n -> this API (X-N8N-Secret): confirms sends, asks for follow-up drafts, forwards replies
```

1. A lead is added (import or `POST /leads`). The response returns straight away.
2. In the background the AI scores the lead and writes the first email. The lead goes `new`, `drafted`, `awaiting_approval`.
   If the AI is down the lead stays `new` with a note, and `POST /leads/:id/process` retries it.
3. The user edits and approves the draft. Without n8n it is marked sent. With n8n it is handed over (status `approved`) and n8n confirms with `POST /n8n/followups/:id/sent`.
4. n8n waits, checks `GET /n8n/leads/:id`, and if the lead is still `contacted` asks for the day 3 and day 7 drafts. Those also wait for the user's approval.
5. When a lead replies, n8n forwards the text. The AI labels it and the lead's status follows. Unsubscribes stop everything.

## Endpoints

All JSON. Errors look like `{ "error": "message" }`.

**Public**

|                            |                                                                                 |
| -------------------------- | ------------------------------------------------------------------------------- |
| `GET /health`              | Is the API up                                                                   |
| `POST /auth/register`      | `{ name, email, password }` (password 8 to 72 chars) returns `{ token, user }`  |
| `POST /auth/login`         | `{ email, password }` returns `{ token, user }`                                 |
| `GET /unsubscribe/:token`  | Confirmation page. Changes nothing, so email scanners cannot unsubscribe anyone |
| `POST /unsubscribe/:token` | Does the unsubscribe (also works as a one-click unsubscribe from mail apps)     |

**Signed in** (header `Authorization: Bearer <token>`)

|                                  |                                                                                 |
| -------------------------------- | ------------------------------------------------------------------------------- |
| `GET /auth/me`                   | The signed-in user                                                              |
| `GET /leads?status=&q=`          | List, filter by status, search name/email/company                               |
| `POST /leads`                    | Add one lead `{ name, email, company? }`                                        |
| `POST /leads/import`             | `{ rows: [{ name, email, company }] }` up to 1000. Returns `{ added, skipped }` |
| `GET /leads/:id`                 | Lead with its emails and status history                                         |
| `PATCH /leads/:id`               | Change `name` and/or `company`                                                  |
| `DELETE /leads/:id`              | Delete a lead with its emails and history                                       |
| `POST /leads/:id/process`        | Retry AI scoring and drafting for a lead stuck at `new`                         |
| `PATCH /followups/:id`           | Edit a draft `{ subject, body }`                                                |
| `POST /followups/:id/approve`    | Approve and send                                                                |
| `POST /followups/:id/regenerate` | Ask the AI for a new draft                                                      |
| `GET /campaign`, `PUT /campaign` | Tone, sender name, follow-up delays                                             |
| `GET /stats`                     | Counts, reply rate, emails sent in 7 days, drafts waiting for approval          |

**n8n** (header `X-N8N-Secret: <N8N_CALLBACK_SECRET>`)

|                                      |                                                                                                    |
| ------------------------------------ | -------------------------------------------------------------------------------------------------- |
| `GET /n8n/leads/:id`                 | Status, `eligibleForFollowUp`, and the campaign delays                                             |
| `POST /n8n/followups/:id/sent`       | The email really went out. Safe to repeat                                                          |
| `POST /n8n/leads/:id/followup-draft` | `{ sequenceNumber: 1 or 2 }` writes the follow-up as a draft. 409 if the lead replied or opted out |
| `POST /n8n/leads/:id/reply`          | `{ replyText }` returns `{ label, confidence, summary, status }`                                   |

What n8n receives when an email is approved (`POST` to `N8N_WEBHOOK_URL`, same secret header):
`followUpId, leadId, to, toName, subject, body, fromName, sequenceNumber, unsubscribeUrl, nextFollowUp: { sequenceNumber, delayHours } | null`.
Put `unsubscribeUrl` in the footer of every email.

## Safety rules built in

- Passwords are hashed with bcrypt. Login gives the same answer for a wrong password and an unknown email.
- Every lead, draft and campaign belongs to one user. Other users get a 404, never the data.
- An email is never approved twice, even with a double click (a single atomic database update decides the winner).
- Leads that replied, unsubscribed or were closed can no longer be emailed.
- Rate limits: 20 login/register attempts per 15 minutes per address, 20 AI-backed requests per minute per user, 600 requests per 15 minutes per address.
- Unexpected errors return a generic message. Details go to the server log only.
- Behind a proxy (Caddy, Nginx) set `TRUST_PROXY=1` so rate limits see real client addresses.
- `JWT_SECRET` must be 32+ characters, and the API refuses to start with the placeholder in production.

## Code map

```
src/app.ts            builds the Express app (takes its dependencies, so tests can swap them)
src/server.ts         wires the real database, AI client and n8n, then listens
src/http/             routes, validation (zod), auth and rate-limit middleware
src/services/         the business rules (drafting, approval, n8n flow, stats)
src/repo/             Repository interface, Prisma version (real) and in-memory version (tests)
src/ai/, src/integrations/   clients for the AI service and n8n
```
