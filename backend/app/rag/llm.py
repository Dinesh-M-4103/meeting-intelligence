"""LLM access: the only module that talks to Gemini. Everything else uses the `LLM` protocol."""

import logging
import random
import time
from collections import deque
from collections.abc import Callable
from dataclasses import dataclass
from typing import Protocol, TypeVar

import httpx
from google import genai
from google.genai import errors, types
from pydantic import BaseModel, ValidationError

from app.errors import AppError

logger = logging.getLogger(__name__)

# google-genai 3.x sends requests with the "httpx2" package, whose errors are not httpx errors.
try:
    import httpx2

    _TRANSPORT_ERRORS: tuple[type[Exception], ...] = (httpx.TransportError, httpx2.TransportError)
except ImportError:
    _TRANSPORT_ERRORS = (httpx.TransportError,)

T = TypeVar("T", bound=BaseModel)

TEMPERATURE = 0.1
DEFAULT_TIMEOUT_S = 60
MAX_ATTEMPTS = 3
BACKOFF_BASE_S = 1.0  # waits about 1-2 s, then 2-3 s (exponential plus jitter)
_RATE_LIMITED = 429


@dataclass(frozen=True)
class LLMResult:
    text: str
    prompt_tokens: int
    output_tokens: int
    latency_ms: int


class LLM(Protocol):
    def generate_text(self, system: str, prompt: str, *, task: str) -> LLMResult: ...

    def generate_json(self, system: str, prompt: str, schema: type[T], *, task: str) -> T: ...


class _TryAgain(Exception):
    """An attempt failed in a way that is worth repeating (429, 5xx, unusable output)."""

    def __init__(self, reason: str, rate_limited: bool = False) -> None:
        super().__init__(reason)
        self.reason = reason
        self.rate_limited = rate_limited


class GeminiLLM:
    def __init__(
        self,
        api_key: str,
        model: str,
        *,
        timeout_s: int = DEFAULT_TIMEOUT_S,
        max_attempts: int = MAX_ATTEMPTS,
        client: genai.Client | None = None,
        sleep: Callable[[float], None] = time.sleep,
    ) -> None:
        if client is None:
            if not api_key:
                raise AppError(
                    "llm_not_configured", "GEMINI_API_KEY is not set. Add it to .env.", 503
                )
            # The SDK takes the timeout in milliseconds.
            options = types.HttpOptions(timeout=timeout_s * 1000)
            client = genai.Client(api_key=api_key, http_options=options)
        self._client = client
        self._model = model
        self._max_attempts = max_attempts
        self._sleep = sleep

    def generate_text(self, system: str, prompt: str, *, task: str) -> LLMResult:
        return self._call(system, prompt, None, task)[0]

    def generate_json(self, system: str, prompt: str, schema: type[T], *, task: str) -> T:
        return self._call(system, prompt, schema, task)[1]

    def _call(self, system: str, prompt: str, schema: type[T] | None, task: str):
        config = build_config(system, schema)
        for attempt in range(1, self._max_attempts + 1):
            started = time.perf_counter()
            try:
                result, parsed = self._attempt(prompt, config, schema, started)
            except _TryAgain as failure:
                self._log_failure(task, attempt, failure.reason)
                if attempt == self._max_attempts:
                    raise _to_app_error(failure) from None
                self._sleep(_backoff(attempt))
                continue
            except errors.APIError as error:
                self._log_failure(task, attempt, f"api error {error.code}")
                raise _to_app_error(_TryAgain(f"api error {error.code}")) from None
            logger.info(
                "llm call",
                extra={
                    "task": task,
                    "model": self._model,
                    "prompt_tokens": result.prompt_tokens,
                    "output_tokens": result.output_tokens,
                    "latency_ms": result.latency_ms,
                    "attempts": attempt,
                },
            )
            return result, parsed
        raise AssertionError("max_attempts must be at least 1")

    def _attempt(
        self,
        prompt: str,
        config: types.GenerateContentConfig,
        schema: type[T] | None,
        started: float,
    ) -> tuple[LLMResult, T | None]:
        try:
            response = self._client.models.generate_content(
                model=self._model, contents=prompt, config=config
            )
        except errors.APIError as error:
            if error.code == _RATE_LIMITED:
                raise _TryAgain("rate limited", rate_limited=True) from error
            if error.code >= 500:
                raise _TryAgain(f"server error {error.code}") from error
            raise
        except _TRANSPORT_ERRORS as error:
            # Timeouts and connection failures reach us as raw httpx errors, not APIError.
            raise _TryAgain(f"network error {type(error).__name__}") from error
        text = response.text
        if not text:
            raise _TryAgain("empty response")
        usage = response.usage_metadata
        result = LLMResult(
            text=text,
            prompt_tokens=(usage.prompt_token_count or 0) if usage else 0,
            output_tokens=_output_tokens(usage),
            latency_ms=round((time.perf_counter() - started) * 1000),
        )
        if schema is None:
            return result, None
        try:
            return result, schema.model_validate_json(text)
        except ValidationError as error:
            raise _TryAgain("invalid json") from error

    def _log_failure(self, task: str, attempt: int, reason: str) -> None:
        logger.warning(
            "llm call failed",
            extra={"task": task, "model": self._model, "attempt": attempt, "reason": reason},
        )


def build_config(system: str, schema: type[BaseModel] | None) -> types.GenerateContentConfig:
    """Request settings. With a schema, Gemini is forced to return JSON of that shape."""
    if schema is None:
        return types.GenerateContentConfig(system_instruction=system, temperature=TEMPERATURE)
    return types.GenerateContentConfig(
        system_instruction=system,
        temperature=TEMPERATURE,
        response_mime_type="application/json",
        response_schema=schema,
    )


def _output_tokens(usage: types.GenerateContentResponseUsageMetadata | None) -> int:
    if usage is None:
        return 0
    # Thinking tokens are billed as output but reported separately.
    return (usage.candidates_token_count or 0) + (usage.thoughts_token_count or 0)


def _backoff(attempt: int) -> float:
    return BACKOFF_BASE_S * 2 ** (attempt - 1) + random.uniform(0, BACKOFF_BASE_S)


def _to_app_error(failure: _TryAgain) -> AppError:
    if failure.rate_limited:
        return AppError(
            "llm_rate_limited",
            "The AI service is receiving too many requests. Wait a minute and try again.",
            429,
        )
    return AppError(
        "llm_unavailable", "The AI service could not complete the request. Try again later.", 502
    )


@dataclass(frozen=True)
class LLMCall:
    kind: str  # "text" or "json"
    system: str
    prompt: str
    task: str


class FakeLLM:
    """Test double. `responses` are used in order: a JSON string, a model, or an exception.

    An exception is raised; a string or model is returned (strings are parsed for generate_json
    and returned as the text for generate_text). The last response repeats once the queue is
    down to one entry, so a single response serves every call.
    """

    def __init__(self, responses: list[str | BaseModel | Exception] | None = None) -> None:
        self._responses = deque(responses or [])
        self.calls: list[LLMCall] = []

    def generate_text(self, system: str, prompt: str, *, task: str) -> LLMResult:
        self.calls.append(LLMCall("text", system, prompt, task))
        response = self._next()
        text = response if isinstance(response, str) else response.model_dump_json()
        return LLMResult(text=text, prompt_tokens=0, output_tokens=0, latency_ms=0)

    def generate_json(self, system: str, prompt: str, schema: type[T], *, task: str) -> T:
        self.calls.append(LLMCall("json", system, prompt, task))
        response = self._next()
        if isinstance(response, str):
            try:
                return schema.model_validate_json(response)
            except ValidationError as error:
                raise AppError(
                    "llm_unavailable", "The AI returned unusable output.", 502
                ) from error
        if not isinstance(response, schema):
            raise TypeError(f"FakeLLM response is not a {schema.__name__}")
        return response

    def _next(self) -> str | BaseModel:
        if not self._responses:
            raise AssertionError("FakeLLM has no response left")
        response = self._responses[0] if len(self._responses) == 1 else self._responses.popleft()
        if isinstance(response, Exception):
            raise response
        return response
