import json

import httpx
import pytest

from app.config import Settings
from app.llm.anthropic import AnthropicClient
from app.llm.base import LLMError
from app.llm.factory import build_llm
from app.llm.gemini import GeminiClient
from app.llm.mock import MockLLM


def transport(handler):
    return httpx.MockTransport(handler)


class TestAnthropic:
    def test_request_shape_and_response_parsing(self):
        seen = {}

        def handler(req: httpx.Request) -> httpx.Response:
            seen["url"] = str(req.url)
            seen["headers"] = req.headers
            seen["body"] = json.loads(req.content)
            return httpx.Response(
                200,
                json={
                    "content": [{"type": "text", "text": '{"a": '}, {"type": "text", "text": "1}"}],
                    "usage": {"input_tokens": 12, "output_tokens": 7},
                },
            )

        client = AnthropicClient("sk-test", "some-model", transport=transport(handler))
        result = client.complete("sys", "hello")

        assert seen["url"] == "https://api.anthropic.com/v1/messages"
        assert seen["headers"]["x-api-key"] == "sk-test"
        assert seen["headers"]["anthropic-version"] == "2023-06-01"
        assert seen["body"]["model"] == "some-model"
        assert seen["body"]["system"] == "sys"
        assert seen["body"]["messages"] == [{"role": "user", "content": "hello"}]
        assert (result.text, result.input_tokens, result.output_tokens) == ('{"a": 1}', 12, 7)

    def test_http_error_becomes_llm_error(self):
        client = AnthropicClient("k", "m", transport=transport(lambda r: httpx.Response(429, text="slow down")))
        with pytest.raises(LLMError, match="429"):
            client.complete("s", "p")

    def test_network_failure_becomes_llm_error(self):
        def boom(req):
            raise httpx.ConnectError("no route")

        with pytest.raises(LLMError, match="Could not reach"):
            AnthropicClient("k", "m", transport=transport(boom)).complete("s", "p")


class TestGemini:
    def test_request_shape_and_response_parsing(self):
        seen = {}

        def handler(req: httpx.Request) -> httpx.Response:
            seen["url"] = str(req.url)
            seen["key"] = req.headers["x-goog-api-key"]
            seen["body"] = json.loads(req.content)
            return httpx.Response(
                200,
                json={
                    "candidates": [{"content": {"parts": [{"text": '{"ok": true}'}]}}],
                    "usageMetadata": {"promptTokenCount": 9, "candidatesTokenCount": 3},
                },
            )

        result = GeminiClient("g-key", "gem-model", transport=transport(handler)).complete("sys", "hello")

        assert seen["url"].endswith("/models/gem-model:generateContent")
        assert "g-key" not in seen["url"]  # key travels in a header, never in the URL
        assert seen["key"] == "g-key"
        assert seen["body"]["systemInstruction"]["parts"][0]["text"] == "sys"
        assert seen["body"]["contents"][0]["parts"][0]["text"] == "hello"
        assert (result.text, result.input_tokens, result.output_tokens) == ('{"ok": true}', 9, 3)

    def test_blocked_answer_becomes_llm_error(self):
        client = GeminiClient("k", "m", transport=transport(lambda r: httpx.Response(200, json={"candidates": []})))
        with pytest.raises(LLMError, match="no answer"):
            client.complete("s", "p")

    def test_http_error_becomes_llm_error(self):
        client = GeminiClient("k", "m", transport=transport(lambda r: httpx.Response(500, text="oops")))
        with pytest.raises(LLMError, match="500"):
            client.complete("s", "p")


class TestSettingsAndFactory:
    def base(self, **kw):
        return Settings(_env_file=None, **kw)

    def test_default_is_mock_and_needs_no_key(self):
        assert isinstance(build_llm(self.base()), MockLLM)

    def test_real_provider_needs_key_and_model(self):
        with pytest.raises(ValueError, match="LLM_API_KEY and LLM_MODEL"):
            self.base(llm_provider="anthropic")
        with pytest.raises(ValueError, match="LLM_API_KEY and LLM_MODEL"):
            self.base(llm_provider="gemini", llm_api_key="k")

    def test_factory_builds_each_provider(self):
        a = build_llm(self.base(llm_provider="anthropic", llm_api_key="k", llm_model="m"))
        g = build_llm(self.base(llm_provider="gemini", llm_api_key="k", llm_model="m"))
        assert (a.provider, g.provider) == ("anthropic", "gemini")

    def test_production_requires_service_key(self):
        with pytest.raises(ValueError, match="SERVICE_API_KEY"):
            self.base(app_env="production")
        assert self.base(app_env="production", service_api_key="s").app_env == "production"
