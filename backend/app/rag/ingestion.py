"""Ingestion: turns an uploaded transcript into a stored, searchable meeting with insights."""

import logging
import time
import uuid
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, datetime

from app.db.repository import MeetingRecord
from app.errors import AppError
from app.ingest.chunker import chunk_utterances
from app.ingest.parser import ParseError, Utterance, parse_transcript
from app.rag.insights import extract_insights
from app.rag.pipeline import RagDeps
from app.schemas import Insights, MeetingDetail
from app.schemas import Utterance as UtteranceOut

logger = logging.getLogger(__name__)


def ingest_meeting(raw_text: str, filename: str | None, deps: RagDeps) -> MeetingDetail:
    """parse -> save -> chunk -> embed -> index -> extract insights -> save insights.

    If saving, embedding or indexing fails, nothing is kept (SQLite and Chroma are cleaned) and
    AppError("ingestion_failed") is raised. If only the insights fail, the meeting is kept with
    empty insights. A transcript that is too long for insights is rejected (and removed).
    """
    timings: dict[str, int] = {}
    started = time.perf_counter()
    with _timed(timings, "parse"):
        parsed = _parse(raw_text, filename)
    meeting_id = uuid.uuid4().hex[:12]
    settings = deps.settings
    try:
        with _timed(timings, "store"):
            deps.repo.create_meeting(
                meeting_id,
                parsed.title,
                datetime.now(UTC).isoformat(timespec="seconds").replace("+00:00", "Z"),
                max(u.start_s for u in parsed.utterances),
                list(dict.fromkeys(u.speaker for u in parsed.utterances)),
                parsed.utterances,
            )
        with _timed(timings, "chunk"):
            chunks = chunk_utterances(
                meeting_id,
                parsed.title,
                parsed.utterances,
                settings.chunk_max_chars,
                settings.chunk_overlap_turns,
            )
        with _timed(timings, "embed"):
            vectors = deps.embedder.embed_documents([c.embed_text for c in chunks])
        with _timed(timings, "index"):
            deps.store.add_chunks(chunks, vectors)
    except Exception as error:
        _fail(deps, meeting_id, error)
        raise _ingestion_failed() from error

    try:
        with _timed(timings, "insights"):
            result = extract_insights(
                deps.llm,
                parsed.title,
                parsed.utterances,
                max_chars=settings.max_transcript_chars,
                meeting_date=datetime.now(UTC).date(),
            )
        deps.repo.save_insights(meeting_id, result.insights.model_dump(by_alias=True))
    except AppError:
        _remove(deps, meeting_id)  # transcript_too_long: do not keep a meeting we cannot analyse
        raise
    except Exception as error:
        _fail(deps, meeting_id, error)
        raise _ingestion_failed() from error

    timings["total"] = round((time.perf_counter() - started) * 1000)
    logger.info(
        "meeting ingested",
        extra={
            "meeting_id": meeting_id,
            "utterances": len(parsed.utterances),
            "chunks": len(chunks),
            "parse_warnings": len(parsed.warnings),
            "insights_warning": result.warning,
            **{f"{stage}_ms": ms for stage, ms in timings.items()},
        },
    )
    detail = load_meeting_detail(deps, meeting_id)
    assert detail is not None  # saved a moment ago
    return detail


def load_meeting_detail(deps: RagDeps, meeting_id: str) -> MeetingDetail | None:
    found = deps.repo.get_meeting(meeting_id)
    if found is None:
        return None
    stored = deps.repo.get_insights(meeting_id)
    insights = Insights.model_validate(stored) if stored else _empty_insights()
    return to_meeting_detail(found.meeting, found.utterances, insights)


def to_meeting_detail(
    record: MeetingRecord, utterances: list[Utterance], insights: Insights
) -> MeetingDetail:
    return MeetingDetail(
        id=record.id,
        title=record.title,
        created_at=record.created_at,
        duration_s=record.duration_s,
        speakers=record.speakers,
        utterance_count=record.utterance_count,
        decision_count=len(insights.decisions),
        action_item_count=len(insights.action_items),
        risk_count=len(insights.risks),
        utterances=[UtteranceOut(**vars(u)) for u in utterances],
        insights=insights,
    )


def _empty_insights() -> Insights:
    return Insights(summary="", decisions=[], action_items=[], risks=[], topics=[])


def _parse(raw_text: str, filename: str | None):
    try:
        return parse_transcript(raw_text, filename)
    except ParseError as error:
        raise AppError(error.code, error.message, 422) from error


def _ingestion_failed() -> AppError:
    return AppError(
        "ingestion_failed",
        "The meeting could not be processed and was not saved. Try uploading it again.",
        500,
    )


def _fail(deps: RagDeps, meeting_id: str, error: Exception) -> None:
    logger.error("ingestion failed", exc_info=error, extra={"meeting_id": meeting_id})
    _remove(deps, meeting_id)


def _remove(deps: RagDeps, meeting_id: str) -> None:
    """Delete a half-ingested meeting everywhere. Every step runs even if another one fails."""
    for store_name, delete in (
        ("sqlite", deps.repo.delete_meeting),
        ("chroma", deps.store.delete_meeting),
    ):
        try:
            delete(meeting_id)
        except Exception:
            logger.error(
                "rollback step failed",
                exc_info=True,
                extra={"meeting_id": meeting_id, "store": store_name},
            )


@contextmanager
def _timed(timings: dict[str, int], stage: str) -> Iterator[None]:
    started = time.perf_counter()
    try:
        yield
    finally:
        timings[stage] = round((time.perf_counter() - started) * 1000)
