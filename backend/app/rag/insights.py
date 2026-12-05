"""Insights extraction: one LLM call over the whole transcript, then a grounding check."""

import logging
import re
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date

from pydantic import BaseModel

from app.errors import AppError
from app.ingest.parser import Utterance, format_timestamp, parse_timestamp
from app.rag import prompts
from app.rag.llm import LLM
from app.schemas import ActionItem, Decision, Insights, Risk

logger = logging.getLogger(__name__)

MAX_SNAP_SECONDS = 30
MAX_TOPICS = 6
_ISO_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_NON_WORD = re.compile(r"[\W_]+")


class _Decision(BaseModel):
    text: str
    timestamp: str | None
    speaker: str | None


class _ActionItem(BaseModel):
    task: str
    owner: str | None
    due: str | None
    timestamp: str | None


class _Risk(BaseModel):
    text: str
    timestamp: str | None
    speaker: str | None


class _Extraction(BaseModel):
    """What the LLM returns. Same shape as Insights, in snake_case, validated by Gemini."""

    summary: str
    decisions: list[_Decision]
    action_items: list[_ActionItem]
    risks: list[_Risk]
    topics: list[str]


@dataclass(frozen=True)
class InsightsResult:
    insights: Insights
    warning: str | None = None  # set when extraction failed and `insights` is empty


def extract_insights(
    llm: LLM,
    title: str,
    utterances: Sequence[Utterance],
    *,
    max_chars: int = 60000,
    meeting_date: date | None = None,
) -> InsightsResult:
    """Extract summary, decisions, action items, risks and topics from a transcript.

    Raises AppError("transcript_too_long") for transcripts above `max_chars`. Any LLM failure
    gives empty insights plus a warning instead, so an upload can still succeed.
    """
    transcript = "\n".join(
        f"[{format_timestamp(u.start_s)}] {u.speaker}: {u.text}" for u in utterances
    )
    if len(transcript) > max_chars:
        raise AppError(
            "transcript_too_long",
            f"This transcript is too long to analyse ({len(transcript):,} characters; the limit "
            f"is {max_chars:,}). Split it into shorter meetings and upload them separately.",
            413,
        )
    prompt = prompts.build_extract_insights_prompt(
        title, (meeting_date or date.today()).isoformat(), transcript
    )
    try:
        extraction = llm.generate_json(
            prompts.EXTRACT_INSIGHTS_SYSTEM, prompt, _Extraction, task="extract_insights"
        )
    except AppError as error:
        logger.error(
            "insights extraction failed",
            extra={"code": error.code, "prompt_version": prompts.PROMPT_VERSION},
        )
        return InsightsResult(_empty(), "Insights could not be generated for this meeting.")
    return InsightsResult(_ground(extraction, utterances))


def _empty() -> Insights:
    return Insights(summary="", decisions=[], action_items=[], risks=[], topics=[])


def _ground(extraction: _Extraction, utterances: Sequence[Utterance]) -> Insights:
    grounder = _Grounder(utterances)
    decisions = _dedupe(
        (
            Decision(
                text=_clean(d.text),
                timestamp=grounder.timestamp(d.timestamp),
                speaker=grounder.speaker(d.speaker),
            )
            for d in extraction.decisions
        ),
        lambda d: d.text,
    )
    risks = _dedupe(
        (
            Risk(
                text=_clean(r.text),
                timestamp=grounder.timestamp(r.timestamp),
                speaker=grounder.speaker(r.speaker),
            )
            for r in extraction.risks
        ),
        lambda r: r.text,
    )
    action_items = _dedupe(
        (
            ActionItem(
                task=_clean(a.task),
                owner=_clean(a.owner or "") or None,
                due=_valid_due(a.due),
                timestamp=grounder.timestamp(a.timestamp),
            )
            for a in extraction.action_items
            if a.task.strip()
        ),
        lambda a: f"{a.task} {a.owner or ''}",
    )
    return Insights(
        summary=_clean(extraction.summary),
        decisions=decisions,
        action_items=action_items,
        risks=risks,
        topics=_topics(extraction.topics),
    )


class _Grounder:
    """Checks what the LLM claims against the real transcript."""

    def __init__(self, utterances: Sequence[Utterance]) -> None:
        self._times = sorted({u.start_s for u in utterances})
        self._speakers = {u.speaker.casefold(): u.speaker for u in utterances}

    def timestamp(self, value: str | None) -> str | None:
        """The timestamp of a real line: exact, else the nearest within 30 s, else None."""
        if not value or not value.strip() or not self._times:
            return None
        try:
            seconds = parse_timestamp(value.strip().strip("[]"))
        except ValueError:
            logger.warning("insight timestamp is not a time", extra={"timestamp": value[:20]})
            return None
        nearest = min(self._times, key=lambda t: (abs(t - seconds), t))
        if abs(nearest - seconds) > MAX_SNAP_SECONDS:
            logger.warning("insight timestamp matches no line", extra={"timestamp": value[:20]})
            return None
        if nearest != seconds:
            logger.warning(
                "insight timestamp snapped to the nearest line",
                extra={"timestamp": value[:20], "snapped_to": format_timestamp(nearest)},
            )
        return format_timestamp(nearest)

    def speaker(self, value: str | None) -> str | None:
        """The speaker as spelled in the transcript, or None if nobody spoke under that name."""
        return self._speakers.get(value.strip().casefold()) if value else None


def _clean(value: str) -> str:
    return " ".join(value.split())


def _key(text: str) -> str:
    return _NON_WORD.sub(" ", text.casefold()).strip()


def _dedupe[T](items, text_of) -> list[T]:
    seen: set[str] = set()
    kept: list[T] = []
    for item in items:
        key = _key(text_of(item))
        if key and key not in seen:
            seen.add(key)
            kept.append(item)
    return kept


def _valid_due(value: str | None) -> str | None:
    """Only a real ISO date is kept: the UI formats it as a date."""
    if not value or not _ISO_DATE.match(value.strip()):
        return None
    try:
        date.fromisoformat(value.strip())
    except ValueError:
        return None
    return value.strip()


def _topics(topics: list[str]) -> list[str]:
    return _dedupe((_clean(t) for t in topics), lambda t: t)[:MAX_TOPICS]
