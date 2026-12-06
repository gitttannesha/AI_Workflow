# LeadFlow

Automated lead follow-up tool: n8n orchestrates, a FastAPI service uses an LLM to score leads,
draft follow-ups and classify replies, and a Node.js API + Next.js dashboard manage the data.

## Structure

| Folder | Purpose |
|---|---|
| `api/` | Node.js + Express + TypeScript + Prisma (PostgreSQL via Supabase) |
| `ai-service/` | FastAPI AI service (MongoDB for logs, mock LLM until a key is set) |
| `frontend/` | Next.js dashboard (Phase 5) |
| `n8n/` | Exported n8n workflows (Phase 4) |
| `infra/` | Docker compose, deploy scripts (Phases 6 and 8) |
| `.github/workflows/` | CI/CD (Phases 7 and 8) |
| `docs/` | Architecture and API docs (Phase 9) |

## Phases

- [x] Phase 1: scaffolding and data models
- [ ] Phase 2: AI service
- [ ] Phase 3: Node API
- [ ] Phase 4: n8n workflows
- [ ] Phase 5: frontend
- [ ] Phase 6: Docker
- [ ] Phase 7: CI
- [ ] Phase 8: CD + AWS
- [ ] Phase 9: polish

## Run Phase 1 locally

### API
```bash
cd api
cp .env.example .env        # then fill in DATABASE_URL and DIRECT_URL
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run prisma:seed
npm test
npm run dev                 # http://localhost:4000/health
```

### AI service
```bash
cd ai-service
python -m venv .venv
.venv\Scripts\activate      # Windows (use: source .venv/bin/activate on Mac/Linux)
pip install -r requirements-dev.txt
cp .env.example .env
pytest
uvicorn app.main:app --reload --port 8000   # http://localhost:8000/health
```
