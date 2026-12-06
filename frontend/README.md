# LeadFlow frontend

Next.js (App Router) + TypeScript + Tailwind CSS 4, built as a **static export** for S3 + CloudFront.

## Run it

```bash
cd frontend
npm install
cp .env.example .env.local     # Windows: copy .env.example .env.local
npm run dev                    # http://localhost:3000
```

Sign in with any email and a password of 6+ characters (demo mode).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Static export into `out/` (this is what gets uploaded to S3) |
| `npm test` | Vitest + Testing Library |
| `npm run lint` | ESLint |
| `npm run format` | Prettier |

## Mock mode vs the real API

`NEXT_PUBLIC_USE_MOCK=true` (default) runs against a fake backend stored in the browser's
localStorage, seeded with 10 demo leads. Nothing needs to be running.

To connect the real Node API later:

1. Set `NEXT_PUBLIC_USE_MOCK=false` and `NEXT_PUBLIC_API_URL=http://localhost:4000` in `.env.local`.
2. Make the Node API (Phase 3) implement the endpoints listed in `src/lib/http-api.ts`.

The screens only talk to the `Api` interface in `src/lib/types.ts`, so nothing else changes.

To reset the demo data, clear the site's localStorage in your browser's dev tools.

## Why query strings for the lead page?

Static export cannot serve routes like `/leads/123` for ids that do not exist at build time,
so the lead page is `/lead/?id=123`.

## Structure

```
src/app/            pages (login, register, and the signed-in area under (app)/)
src/components/     AppShell, DraftSheet, Timeline, PipelineBar, StatusBadge, ...
src/lib/            types, mock-api, http-api, csv parser, auth, helpers
```
