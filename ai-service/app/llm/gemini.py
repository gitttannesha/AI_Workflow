import httpx

from app.llm.base import LLMError, LLMResult

API_BASE = "https://generativelanguage.googleapis.com/v1beta/models"


class GeminiClient:
    provider = "gemini"

    def __init__(
        self,
        api_key: str,
        model: str,
        timeout: float = 30.0,
        transport: httpx.BaseTransport | None = None,
    ) -> None:
        self.model = model
        self._api_key = api_key
        self._http = httpx.Client(timeout=timeout, transport=transport)

    def complete(self, system: str, prompt: str) -> LLMResult:
        try:
            res = self._http.post(
                f"{API_BASE}/{self.model}:generateContent",
                headers={"x-goog-api-key": self._api_key, "content-type": "application/json"},
                json={
                    "systemInstruction": {"parts": [{"text": system}]},
                    "contents": [{"role": "user", "parts": [{"text": prompt}]}],
                    "generationConfig": {
                        "responseMimeType": "application/json",
                        "maxOutputTokens": 1024,
                    },
                },
            )
        except httpx.HTTPError as exc:
            raise LLMError(f"Could not reach Gemini: {type(exc).__name__}") from exc

        if res.status_code >= 400:
            raise LLMError(f"Gemini returned HTTP {res.status_code}: {res.text[:200]}")

        data = res.json()
        candidates = data.get("candidates") or []
        if not candidates:
            raise LLMError("Gemini returned no answer (it may have been blocked).")
        parts = candidates[0].get("content", {}).get("parts", [])
        text = "".join(p.get("text", "") for p in parts)
        usage = data.get("usageMetadata", {})
        return LLMResult(
            text=text,
            input_tokens=int(usage.get("promptTokenCount", 0)),
            output_tokens=int(usage.get("candidatesTokenCount", 0)),
        )
