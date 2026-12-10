"""Records every AI call (input, output, timing, tokens) so you can audit and debug prompts.

Logging is best-effort: if MongoDB is down or not configured, requests still succeed.
Note: logs contain lead details (names, emails, messages). Treat the collection as personal data.
"""

import logging
from datetime import UTC, datetime
from typing import Any, Protocol

from app.services.ai import CallMeta

logger = logging.getLogger("leadflow.generation_log")
COLLECTION = "ai_generations"


class GenerationLog(Protocol):
    def record(
        self,
        kind: str,
        request: dict[str, Any],
        response: dict[str, Any] | None,
        meta: CallMeta | None,
        error: str | None = None,
    ) -> None: ...


class NullGenerationLog:
    def record(self, kind, request, response, meta, error=None) -> None:  # noqa: ANN001
        return None


class MongoGenerationLog:
    def __init__(self, collection: Any) -> None:
        self._collection = collection

    @classmethod
    def from_uri(cls, uri: str, db_name: str) -> "MongoGenerationLog":
        from pymongo import MongoClient

        client = MongoClient(uri, serverSelectionTimeoutMS=2000)
        return cls(client[db_name][COLLECTION])

    def record(self, kind, request, response, meta, error=None) -> None:  # noqa: ANN001
        doc: dict[str, Any] = {
            "kind": kind,
            "request": request,
            "response": response,
            "error": error,
            "created_at": datetime.now(UTC),
        }
        if meta is not None:
            doc.update(
                provider=meta.provider,
                model=meta.model,
                attempts=meta.attempts,
                input_tokens=meta.input_tokens,
                output_tokens=meta.output_tokens,
                latency_ms=meta.latency_ms,
            )
        try:
            self._collection.insert_one(doc)
        except Exception:  # never let logging break a request
            logger.warning("Could not write AI call log to MongoDB", exc_info=True)


def build_generation_log(mongodb_uri: str, db_name: str) -> GenerationLog:
    if not mongodb_uri:
        return NullGenerationLog()
    return MongoGenerationLog.from_uri(mongodb_uri, db_name)
