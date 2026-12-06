from fastapi import FastAPI

from app.config import get_settings

settings = get_settings()

app = FastAPI(title="LeadFlow AI Service", version="0.1.0")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "leadflow-ai-service", "env": settings.app_env}
