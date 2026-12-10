import pytest
from fastapi.testclient import TestClient

from app.deps import get_generation_log, get_llm
from app.llm.mock import MockLLM
from app.main import app


class RecordingLog:
    """Test double: remembers every call that would have gone to MongoDB."""

    def __init__(self) -> None:
        self.records: list[dict] = []

    def record(self, kind, request, response, meta, error=None) -> None:
        self.records.append({"kind": kind, "request": request, "response": response, "meta": meta, "error": error})


@pytest.fixture
def log() -> RecordingLog:
    return RecordingLog()


@pytest.fixture
def client(log: RecordingLog):
    app.dependency_overrides[get_llm] = lambda: MockLLM()
    app.dependency_overrides[get_generation_log] = lambda: log
    yield TestClient(app)
    app.dependency_overrides.clear()
