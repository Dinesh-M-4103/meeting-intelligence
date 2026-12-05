from functools import lru_cache
from pathlib import Path
from typing import Annotated

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    """All configuration, read from environment variables or backend/.env."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    gemini_api_key: SecretStr = SecretStr("")
    gemini_model: str = "gemini-3.5-flash-lite"
    embedding_model: str = "all-MiniLM-L6-v2"
    data_dir: Path = Path("./data")

    chunk_max_chars: int = Field(default=800, gt=0)
    chunk_overlap_turns: int = Field(default=1, ge=0)
    top_k: int = Field(default=5, gt=0)
    min_relevance: float = Field(default=0.22, ge=0, le=1)

    max_upload_mb: int = Field(default=2, gt=0)
    max_question_chars: int = Field(default=1000, gt=0)
    max_transcript_chars: int = Field(default=60000, gt=0)

    # NoDecode: read "a,b" from the environment as plain text, then split it below.
    cors_origins: Annotated[list[str], NoDecode] = ["http://localhost:5173"]
    log_level: str = "INFO"

    @field_validator("cors_origins", mode="before")
    @classmethod
    def split_origins(cls, value: object) -> object:
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value

    @field_validator("log_level")
    @classmethod
    def normalize_log_level(cls, value: str) -> str:
        level = value.upper()
        if level not in {"DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"}:
            raise ValueError("log_level must be DEBUG, INFO, WARNING, ERROR or CRITICAL")
        return level

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024


@lru_cache
def get_settings() -> Settings:
    """The settings, read once per process."""
    return Settings()
