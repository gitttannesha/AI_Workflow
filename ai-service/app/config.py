from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: str = "development"
    port: int = 8000

    llm_provider: str = "mock"
    llm_api_key: str = ""
    llm_model: str = ""

    mongodb_uri: str = ""
    mongodb_db: str = "leadflow"


@lru_cache
def get_settings() -> Settings:
    return Settings()
