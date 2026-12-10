import hmac
from functools import lru_cache
from typing import Annotated

from fastapi import Depends, Header, HTTPException, status

from app.config import Settings, get_settings
from app.generation_log import GenerationLog, build_generation_log
from app.llm import LLMClient, build_llm


@lru_cache
def get_llm() -> LLMClient:
    return build_llm(get_settings())


@lru_cache
def get_generation_log() -> GenerationLog:
    s = get_settings()
    return build_generation_log(s.mongodb_uri, s.mongodb_db)


def require_service_key(
    settings: Annotated[Settings, Depends(get_settings)],
    x_service_key: Annotated[str | None, Header()] = None,
) -> None:
    """If SERVICE_API_KEY is set, callers (Node API, n8n) must send it in X-Service-Key."""
    if not settings.service_api_key:
        return
    if x_service_key is None or not hmac.compare_digest(x_service_key, settings.service_api_key):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Missing or invalid X-Service-Key.")


LLMDep = Annotated[LLMClient, Depends(get_llm)]
LogDep = Annotated[GenerationLog, Depends(get_generation_log)]
