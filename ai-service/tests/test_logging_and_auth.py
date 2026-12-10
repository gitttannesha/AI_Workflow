import mongomock
import pytest
from fastapi.testclient import TestClient

from app.config import Settings, get_settings
from app.deps import get_generation_log, get_llm
from app.generation_log import COLLECTION, MongoGenerationLog, NullGenerationLog, build_generation_log
from app.llm.mock import MockLLM
from app.main import app
from app.services.ai import CallMeta

META = CallMeta(provider="mock", model="m", attempts=1, input_tokens=3, output_tokens=4, latency_ms=12)


class TestMongoLog:
    def test_writes_a_complete_document(self):
        collection = mongomock.MongoClient()["leadflow"][COLLECTION]
        MongoGenerationLog(collection).record("score_lead", {"lead": {"name": "Ana"}}, {"score": 50}, META)

        doc = collection.find_one()
        assert doc["kind"] == "score_lead"
        assert doc["request"] == {"lead": {"name": "Ana"}}
        assert doc["response"] == {"score": 50}
        assert (doc["provider"], doc["attempts"], doc["latency_ms"]) == ("mock", 1, 12)
        assert doc["error"] is None and doc["created_at"]

    def test_records_failures_with_no_meta(self):
        collection = mongomock.MongoClient()["leadflow"][COLLECTION]
        MongoGenerationLog(collection).record("score_lead", {}, None, None, error="boom")
        assert collection.find_one()["error"] == "boom"

    def test_logging_failure_never_raises(self):
        class Broken:
            def insert_one(self, doc):
                raise RuntimeError("mongo is down")

        MongoGenerationLog(Broken()).record("score_lead", {}, {}, META)  # must not raise

    def test_no_uri_means_no_logging(self):
        assert isinstance(build_generation_log("", "leadflow"), NullGenerationLog)

    def test_request_succeeds_when_mongo_is_down(self):
        class Broken:
            def insert_one(self, doc):
                raise RuntimeError("mongo is down")

        app.dependency_overrides[get_llm] = lambda: MockLLM()
        app.dependency_overrides[get_generation_log] = lambda: MongoGenerationLog(Broken())
        try:
            res = TestClient(app).post("/score-lead", json={"lead": {"name": "Ana"}})
        finally:
            app.dependency_overrides.clear()
        assert res.status_code == 200


class TestServiceKey:
    @pytest.fixture
    def secured(self):
        app.dependency_overrides[get_settings] = lambda: Settings(_env_file=None, service_api_key="s3cret")
        app.dependency_overrides[get_llm] = lambda: MockLLM()
        app.dependency_overrides[get_generation_log] = lambda: NullGenerationLog()
        yield TestClient(app)
        app.dependency_overrides.clear()

    BODY = {"reply_text": "yes please"}

    def test_missing_key_is_rejected(self, secured):
        assert secured.post("/classify-reply", json=self.BODY).status_code == 401

    def test_wrong_key_is_rejected(self, secured):
        assert secured.post("/classify-reply", json=self.BODY, headers={"X-Service-Key": "nope"}).status_code == 401

    def test_right_key_is_accepted(self, secured):
        assert secured.post("/classify-reply", json=self.BODY, headers={"X-Service-Key": "s3cret"}).status_code == 200

    def test_health_stays_open(self, secured):
        assert secured.get("/health").status_code == 200

    def test_no_key_configured_means_open_in_development(self, client):
        assert client.post("/classify-reply", json=self.BODY).status_code == 200
