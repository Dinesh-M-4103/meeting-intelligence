from fastapi.testclient import TestClient


def test_health_returns_ok(client: TestClient) -> None:
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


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
    response = client.get(
        "/api/health", headers={"X-Request-ID": "bad id\twith spaces"}
    )

    assert response.headers["X-Request-ID"] != "bad id\twith spaces"
    assert response.status_code == 200
