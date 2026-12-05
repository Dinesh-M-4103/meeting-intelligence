from typing import Literal

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel


class CamelModel(BaseModel):
    """Base for API models: snake_case in Python, camelCase in JSON."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class HealthResponse(CamelModel):
    status: Literal["ok", "degraded"]
    model_loaded: bool
    db_reachable: bool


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


class Meeting(CamelModel):
    id: str
    title: str
    created_at: str
    duration_s: int
    speakers: list[str]
    utterance_count: int
    decision_count: int
    action_item_count: int
    risk_count: int


class Utterance(CamelModel):
    idx: int
    speaker: str
    start_s: int
    text: str


class MeetingDetail(Meeting):
    utterances: list[Utterance]
    insights: Insights


class ChatTurn(CamelModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(CamelModel):
    question: str
    meeting_ids: list[str] | None
    history: list[ChatTurn]


class Citation(CamelModel):
    ref: str
    meeting_id: str
    meeting_title: str
    start_s: int
    end_s: int
    speakers: list[str]
    text: str
    score: float
    utterance_start: int
    utterance_end: int
    focus_utterance_idx: int  # the line in the range that best supports the cited sentence


class Trace(CamelModel):
    route: Literal["insights", "rag", "smalltalk"]
    route_reason: str
    retrieval_ms: int
    llm_ms: int
    total_ms: int
    chunks_considered: int
    top_similarity: float | None
    prompt_version: str
    prompt_tokens: int
    output_tokens: int


class ChatResponse(CamelModel):
    answer: str
    citations: list[Citation]
    grounded: bool
    not_found: bool
    standalone_question: str
    trace: Trace
