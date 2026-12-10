from fastapi import FastAPI

from app.config import get_settings
from app.routes import router

settings = get_settings()

app = FastAPI(title="LeadFlow AI Service", version="0.2.0")
app.include_router(router)


@app.get("/health")
def health() -> dict[str, str]:
    return {
        "status": "ok",
        "service": "leadflow-ai-service",
        "env": settings.app_env,
        "llm_provider": settings.llm_provider,
    }
