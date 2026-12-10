from functools import lru_cache
from typing import Literal

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: str = "development"
    port: int = 8000
    service_api_key: str = ""

    llm_provider: Literal["mock", "anthropic", "gemini"] = "mock"
    llm_api_key: str = ""
    llm_model: str = ""
    llm_timeout_seconds: float = 30.0

    mongodb_uri: str = ""
    mongodb_db: str = "leadflow"

    @model_validator(mode="after")
    def _check_consistency(self) -> "Settings":
        if self.app_env == "production" and not self.service_api_key:
            raise ValueError("SERVICE_API_KEY must be set when APP_ENV=production.")
        if self.llm_provider != "mock" and not (self.llm_api_key and self.llm_model):
            raise ValueError(
                f"LLM_PROVIDER={self.llm_provider} needs both LLM_API_KEY and LLM_MODEL. "
                "Use LLM_PROVIDER=mock to run without a key."
            )
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
