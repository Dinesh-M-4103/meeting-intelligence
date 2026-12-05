import pytest
from pydantic import ValidationError

from app.config import Settings


def test_defaults() -> None:
    settings = Settings(_env_file=None)

    assert settings.embedding_model == "all-MiniLM-L6-v2"
    assert settings.cors_origins == ["http://localhost:5173"]
    assert settings.max_upload_mb == 2
    assert settings.max_upload_bytes == 2 * 1024 * 1024
    assert settings.gemini_api_key.get_secret_value() == ""


def test_values_come_from_the_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("TOP_K", "9")
    monkeypatch.setenv("GEMINI_API_KEY", "abc123")
    monkeypatch.setenv("LOG_LEVEL", "debug")

    settings = Settings(_env_file=None)

    assert settings.top_k == 9
    assert settings.gemini_api_key.get_secret_value() == "abc123"
    assert settings.log_level == "DEBUG"


def test_cors_origins_accept_a_comma_separated_list(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("CORS_ORIGINS", "http://a.example, http://b.example")

    settings = Settings(_env_file=None)

    assert settings.cors_origins == ["http://a.example", "http://b.example"]


def test_the_api_key_is_not_shown_when_printing_settings() -> None:
    settings = Settings(_env_file=None, gemini_api_key="super-secret")  # type: ignore[arg-type]

    assert "super-secret" not in repr(settings)


def test_invalid_values_are_rejected() -> None:
    with pytest.raises(ValidationError):
        Settings(_env_file=None, min_relevance=1.5)
    with pytest.raises(ValidationError):
        Settings(_env_file=None, log_level="LOUD")
