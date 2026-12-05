import logging
from types import SimpleNamespace

import httpx
import pytest
from google.genai import errors
from pydantic import BaseModel

from app.errors import AppError
from app.rag.llm import FakeLLM, GeminiLLM, build_config

SECRET_PROMPT = "super secret meeting words"


class Answer(BaseModel):
    value: str


def _response(text: str | None) -> SimpleNamespace:
    usage = SimpleNamespace(
        prompt_token_count=100, candidates_token_count=20, thoughts_token_count=5
    )
    return SimpleNamespace(text=text, usage_metadata=usage)


class _Models:
    def __init__(self, outcomes: list) -> None:
        self.outcomes = list(outcomes)
        self.calls = 0

    def generate_content(self, *, model: str, contents: str, config: object) -> SimpleNamespace:
        self.calls += 1
        outcome = self.outcomes.pop(0)
        if isinstance(outcome, Exception):
            raise outcome
        return outcome


def _llm(outcomes: list) -> tuple[GeminiLLM, _Models, list[float]]:
    models = _Models(outcomes)
    sleeps: list[float] = []
    llm = GeminiLLM(
        "key",
        "test-model",
        client=SimpleNamespace(models=models),  # type: ignore[arg-type]
        sleep=sleeps.append,
    )
    return llm, models, sleeps


def _error(code: int) -> errors.APIError:
    cls = errors.ServerError if code >= 500 else errors.ClientError
    return cls(code, {"error": {"message": "boom", "status": "X"}})


def test_text_call_returns_text_tokens_and_latency() -> None:
    llm, models, sleeps = _llm([_response("hello")])

    result = llm.generate_text("sys", SECRET_PROMPT, task="t")

    assert (result.text, result.prompt_tokens, result.output_tokens) == ("hello", 100, 25)
    assert result.latency_ms >= 0
    assert (models.calls, sleeps) == (1, [])


def test_json_call_returns_a_validated_model() -> None:
    llm, _, _ = _llm([_response('{"value": "ok"}')])

    assert llm.generate_json("sys", "p", Answer, task="t") == Answer(value="ok")


def test_rate_limit_twice_then_success_takes_three_attempts_with_growing_backoff() -> None:
    llm, models, sleeps = _llm([_error(429), _error(429), _response("fine")])

    assert llm.generate_text("s", "p", task="t").text == "fine"

    assert models.calls == 3
    assert len(sleeps) == 2
    assert 1.0 <= sleeps[0] <= 2.0
    assert 2.0 <= sleeps[1] <= 3.0


def test_rate_limit_on_every_attempt_maps_to_llm_rate_limited() -> None:
    llm, models, _ = _llm([_error(429)] * 3)

    with pytest.raises(AppError) as error:
        llm.generate_text("s", "p", task="t")

    assert (error.value.code, error.value.status) == ("llm_rate_limited", 429)
    assert models.calls == 3


@pytest.mark.parametrize("code", [500, 503])
def test_server_errors_are_retried_then_map_to_llm_unavailable(code: int) -> None:
    llm, models, _ = _llm([_error(code), _error(code), _error(code)])

    with pytest.raises(AppError) as error:
        llm.generate_text("s", "p", task="t")

    assert (error.value.code, error.value.status) == ("llm_unavailable", 502)
    assert models.calls == 3


@pytest.mark.parametrize("code", [400, 401, 403, 404])
def test_other_client_errors_are_not_retried(code: int) -> None:
    llm, models, sleeps = _llm([_error(code), _response("never reached")])

    with pytest.raises(AppError) as error:
        llm.generate_text("s", "p", task="t")

    assert (error.value.code, error.value.status) == ("llm_unavailable", 502)
    assert (models.calls, sleeps) == (1, [])


def test_invalid_json_is_retried_once_more() -> None:
    llm, models, _ = _llm([_response("not json"), _response('{"value": "ok"}')])

    assert llm.generate_json("s", "p", Answer, task="t") == Answer(value="ok")
    assert models.calls == 2


def test_empty_response_every_time_maps_to_llm_unavailable() -> None:
    llm, models, _ = _llm([_response(None)] * 3)

    with pytest.raises(AppError) as error:
        llm.generate_text("s", "p", task="t")

    assert error.value.code == "llm_unavailable"
    assert models.calls == 3


def test_missing_api_key_is_reported_clearly() -> None:
    with pytest.raises(AppError) as error:
        GeminiLLM("", "test-model")

    assert error.value.code == "llm_not_configured"


def test_logs_have_task_model_tokens_and_attempts_but_never_the_prompt(
    caplog: pytest.LogCaptureFixture,
) -> None:
    llm, _, _ = _llm([_error(429), _response("fine")])

    with caplog.at_level(logging.INFO, logger="app.rag.llm"):
        llm.generate_text("sys", SECRET_PROMPT, task="demo")

    done = next(r for r in caplog.records if r.getMessage() == "llm call")
    assert (done.task, done.model, done.attempts) == ("demo", "test-model", 2)  # type: ignore[attr-defined]
    assert done.prompt_tokens == 100  # type: ignore[attr-defined]
    logged = " ".join(f"{r.getMessage()} {r.__dict__}" for r in caplog.records)
    assert SECRET_PROMPT not in logged
    assert "key" not in logged.replace("keyword", "")


def test_build_config_asks_for_json_only_when_a_schema_is_given() -> None:
    plain = build_config("sys", None)
    structured = build_config("sys", Answer)

    assert plain.temperature == 0.1
    assert plain.response_mime_type is None
    assert structured.response_mime_type == "application/json"
    assert structured.response_schema is Answer


def test_fake_llm_records_calls_and_replays_responses() -> None:
    fake = FakeLLM(['{"value": "a"}', AppError("llm_unavailable", "down", 502)])

    assert fake.generate_json("sys", "p1", Answer, task="x") == Answer(value="a")
    with pytest.raises(AppError):
        fake.generate_json("sys", "p2", Answer, task="y")

    assert [(c.kind, c.prompt, c.task) for c in fake.calls] == [
        ("json", "p1", "x"),
        ("json", "p2", "y"),
    ]


def test_timeouts_and_connection_errors_are_retried_then_map_to_llm_unavailable() -> None:
    llm, models, _ = _llm([httpx.ReadTimeout("slow"), httpx.ConnectError("down"), _response("ok")])

    assert llm.generate_text("s", "p", task="t").text == "ok"
    assert models.calls == 3

    llm, models, _ = _llm([httpx.ReadTimeout("slow")] * 3)
    with pytest.raises(AppError) as error:
        llm.generate_text("s", "p", task="t")
    assert (error.value.code, error.value.status) == ("llm_unavailable", 502)


def test_errors_from_the_sdks_own_http_client_are_retried_too() -> None:
    import httpx2

    llm, models, _ = _llm(
        [httpx2.ReadTimeout("slow"), httpx2.ConnectError("down"), _response("ok")]
    )

    assert llm.generate_text("s", "p", task="t").text == "ok"
    assert models.calls == 3
