from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api.errors import AppError


def add_route(app: FastAPI, path: str, handler, methods: list[str] | None = None) -> None:
    app.add_api_route(path, handler, methods=methods or ["GET"])


def test_app_error_returns_the_envelope(app: FastAPI, client: TestClient) -> None:
    def fail() -> None:
        raise AppError("meeting_not_found", "This meeting does not exist.", 404)

    add_route(app, "/boom", fail)

    response = client.get("/boom")

    assert response.status_code == 404
    assert response.json() == {
        "error": {
            "code": "meeting_not_found",
            "message": "This meeting does not exist.",
        }
    }


def test_app_error_status_defaults_to_400(app: FastAPI, client: TestClient) -> None:
    def fail() -> None:
        raise AppError("bad_input", "Fix the input.")

    add_route(app, "/boom", fail)

    assert client.get("/boom").status_code == 400


def test_unknown_route_returns_the_envelope_with_404(client: TestClient) -> None:
    response = client.get("/api/nope")

    assert response.status_code == 404
    body = response.json()
    assert set(body) == {"error"}
    assert body["error"]["code"] == "not_found"
    assert body["error"]["message"]


def test_wrong_method_returns_the_envelope_with_405(client: TestClient) -> None:
    response = client.post("/api/health")

    assert response.status_code == 405
    assert response.json()["error"]["code"] == "method_not_allowed"


def test_validation_error_returns_the_envelope(app: FastAPI, client: TestClient) -> None:
    def needs_number(limit: int) -> dict[str, int]:
        return {"limit": limit}

    add_route(app, "/needs-number", needs_number)

    response = client.get("/needs-number", params={"limit": "abc"})

    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "validation_error"
    assert "limit" in error["message"]


def test_unexpected_error_returns_a_generic_envelope(app: FastAPI, client: TestClient) -> None:
    def crash() -> None:
        raise RuntimeError("secret database password is hunter2")

    add_route(app, "/crash", crash)

    response = client.get("/crash")

    assert response.status_code == 500
    assert response.json()["error"]["code"] == "internal_error"
    assert "hunter2" not in response.text
    assert response.headers["X-Request-ID"]


def test_an_unexpected_error_still_carries_cors_headers(app: FastAPI) -> None:
    def crash() -> None:
        raise RuntimeError("kaboom")

    app.add_api_route("/api/crash", crash)
    origin = "http://localhost:5173"

    response = TestClient(app, raise_server_exceptions=False).get(
        "/api/crash", headers={"Origin": origin}
    )

    assert response.status_code == 500
    assert response.json()["error"]["code"] == "internal_error"
    assert response.headers["access-control-allow-origin"] == origin
    assert "kaboom" not in response.text
    assert response.headers["X-Request-ID"]
