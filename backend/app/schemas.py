from typing import Literal

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel


class CamelModel(BaseModel):
    """Base for API models: snake_case in Python, camelCase in JSON."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class HealthResponse(CamelModel):
    status: Literal["ok"]


class Decision(CamelModel):
    text: str
    timestamp: str | None
    speaker: str | None


class ActionItem(CamelModel):
    task: str
    owner: str | None
    due: str | None  # ISO date (YYYY-MM-DD)
    timestamp: str | None


class Risk(CamelModel):
    """A risk, blocker, concern or open question raised in the meeting."""

    text: str
    timestamp: str | None
    speaker: str | None


class Insights(CamelModel):
    summary: str
    decisions: list[Decision]
    action_items: list[ActionItem]
    risks: list[Risk]
    topics: list[str]
