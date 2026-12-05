import json
import logging

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.config import Settings
from app.logging import configure_logging
from app.main import create_app
from app.rag.pipeline import RagDeps


def log_lines(capsys: pytest.CaptureFixture[str]) -> list[dict[str, object]]:
    out = capsys.readouterr().out
    return [json.loads(line) for line in out.splitlines() if line.strip()]


def test_each_request_logs_one_json_line(
    capsys: pytest.CaptureFixture[str], settings: Settings, deps: RagDeps
) -> None:
    client = TestClient(create_app(settings, deps))

    response = client.get("/api/health")

    entry = next(line for line in log_lines(capsys) if line["msg"] == "request")
    assert entry["method"] == "GET"
    assert entry["path"] == "/api/health"
    assert entry["status"] == 200
    assert isinstance(entry["duration_ms"], float)
    assert entry["level"] == "INFO"
    assert entry["ts"]
    assert entry["request_id"] == response.headers["X-Request-ID"]


def test_unexpected_error_logs_the_stack_trace_but_not_to_the_client(
    capsys: pytest.CaptureFixture[str], settings: Settings
) -> None:
    app: FastAPI = create_app(settings)

    def crash() -> None:
        raise RuntimeError("kaboom")

    app.add_api_route("/crash", crash)
    response = TestClient(app, raise_server_exceptions=False).get("/crash")

    lines = log_lines(capsys)
    error_line = next(line for line in lines if line["msg"] == "unhandled exception")
    assert "RuntimeError: kaboom" in str(error_line["exc"])
    assert error_line["request_id"] == response.headers["X-Request-ID"]
    assert "kaboom" not in response.text
    request_line = next(line for line in lines if line["msg"] == "request")
    assert request_line["status"] == 500


def test_sdk_request_chatter_is_silenced_but_app_logs_stay() -> None:
    configure_logging("INFO")

    for name in ("google_genai", "httpx", "httpx2"):
        assert logging.getLogger(name).getEffectiveLevel() == logging.WARNING
    assert logging.getLogger("app.rag.llm").getEffectiveLevel() == logging.INFO
