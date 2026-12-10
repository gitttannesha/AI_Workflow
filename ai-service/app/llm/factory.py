from app.config import Settings
from app.llm.anthropic import AnthropicClient
from app.llm.base import LLMClient
from app.llm.gemini import GeminiClient
from app.llm.mock import MockLLM


def build_llm(settings: Settings) -> LLMClient:
    if settings.llm_provider == "anthropic":
        return AnthropicClient(settings.llm_api_key, settings.llm_model, settings.llm_timeout_seconds)
    if settings.llm_provider == "gemini":
        return GeminiClient(settings.llm_api_key, settings.llm_model, settings.llm_timeout_seconds)
    return MockLLM()
