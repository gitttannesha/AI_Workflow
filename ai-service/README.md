# LeadFlow AI service

FastAPI service that scores leads, writes follow-up emails and classifies replies.
The Node API and n8n call it. It works with no API key (built-in mock), and can use
Claude or Gemini when you add a key.

## Run it

```bash
cd ai-service
python -m venv .venv
.venv\Scripts\activate            # Windows. Mac/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
copy .env.example .env            # Mac/Linux: cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Open **http://localhost:8000/docs**. It is an interactive page where you can try every
endpoint by clicking "Try it out".

## Endpoints

| Method and path | What it does |
|---|---|
| `GET /health` | Is the service up, and which LLM provider is active |
| `POST /score-lead` | Lead in, `score` (0 to 100) and `reasons` out |
| `POST /generate-followup` | Lead, tone, sender and sequence number in, `subject`, `body`, `rationale` out |
| `POST /classify-reply` | Reply text in, `label` (interested, not_now, unsubscribe, other), `confidence`, `summary` out |

`sequence_number`: 0 is the first email, 1 is the day 3 follow-up, 2 is the day 7 follow-up.

## Providers

Set in `.env`:

```
LLM_PROVIDER=mock        # default, no key
LLM_PROVIDER=anthropic   # needs LLM_API_KEY and LLM_MODEL
LLM_PROVIDER=gemini      # needs LLM_API_KEY and LLM_MODEL
```

Use a model name from the provider's current documentation. The service refuses to start
if a real provider is chosen without a key and a model.

The AI's answer is checked against a strict shape. If it is not valid JSON in that shape,
the service asks once more, and if that also fails it returns HTTP 502.

## MongoDB logging (optional)

Set `MONGODB_URI` (for example a MongoDB Atlas free cluster) and every call is saved to the
`ai_generations` collection with its input, output, model, token counts and time taken.
Leave it empty to skip logging. If MongoDB is down, requests still work.
These logs contain lead names and emails, so treat the collection as personal data.

## Security

- Set `SERVICE_API_KEY` and callers must send it in an `X-Service-Key` header.
  It is **required** when `APP_ENV=production`. `/health` stays open.
- Lead messages and replies are untrusted text. They are sent to the model as data with an
  instruction not to follow anything inside them, and the answer is validated before it is returned.
  This reduces prompt-injection risk but does not remove it, which is one reason a human approves every email.

## Tests

```bash
pytest          # 54 tests, no network or API key needed
ruff check .
ruff format --check .
```
