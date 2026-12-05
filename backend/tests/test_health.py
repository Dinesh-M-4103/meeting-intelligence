from dataclasses import replace

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.rag.embeddings import FakeEmbedder
from app.rag.pipeline import RagDeps


def test_health_returns_ok(client: TestClient) -> None:
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "modelLoaded": True, "dbReachable": True}


def test_health_is_degraded_with_503_when_the_services_are_not_ready(settings: Settings) -> None:
    client = TestClient(create_app(settings))  # no services: the lifespan did not run

    response = client.get("/api/health")

    assert response.status_code == 503
    assert response.json() == {"status": "degraded", "modelLoaded": False, "dbReachable": False}


def test_health_reports_an_unloaded_model_and_an_unreachable_database(
    settings: Settings, deps: RagDeps
) -> None:
    class ColdEmbedder(FakeEmbedder):
        loaded = False

    deps.repo.close()
    client = TestClient(create_app(settings, replace(deps, embedder=ColdEmbedder())))

    response = client.get("/api/health")

    assert response.status_code == 503
    assert response.json() == {"status": "degraded", "modelLoaded": False, "dbReachable": False}


def test_response_has_a_request_id(client: TestClient) -> None:
    response = client.get("/api/health")

    assert len(response.headers["X-Request-ID"]) >= 8


def test_request_ids_are_unique_per_request(client: TestClient) -> None:
    first = client.get("/api/health").headers["X-Request-ID"]
    second = client.get("/api/health").headers["X-Request-ID"]

    assert first != second


def test_a_safe_client_request_id_is_kept(client: TestClient) -> None:
    response = client.get("/api/health", headers={"X-Request-ID": "trace-123"})

    assert response.headers["X-Request-ID"] == "trace-123"


def test_an_unsafe_client_request_id_is_replaced(client: TestClient) -> None:
    response = client.get("/api/health", headers={"X-Request-ID": "bad id\twith spaces"})

    assert response.headers["X-Request-ID"] != "bad id\twith spaces"
    assert response.status_code == 200
