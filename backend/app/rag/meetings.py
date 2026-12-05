"""Meeting queries used by the API: list, delete and check that meetings exist."""

import logging

from app.errors import AppError
from app.rag.pipeline import RagDeps
from app.schemas import Meeting

logger = logging.getLogger(__name__)


def meeting_not_found() -> AppError:
    return AppError("meeting_not_found", "This meeting does not exist.", 404)


def list_meetings(deps: RagDeps) -> list[Meeting]:
    """All meetings, newest first, without transcript or insights."""
    return [
        Meeting(
            id=m.id,
            title=m.title,
            created_at=m.created_at,
            duration_s=m.duration_s,
            speakers=m.speakers,
            utterance_count=m.utterance_count,
            decision_count=m.decision_count,
            action_item_count=m.action_item_count,
            risk_count=m.risk_count,
        )
        for m in deps.repo.list_meetings()
    ]


def require_meetings(deps: RagDeps, meeting_ids: list[str]) -> None:
    """Raise meeting_not_found (404) if any id is unknown."""
    known = {m.id for m in deps.repo.list_meetings()}
    missing = [i for i in meeting_ids if i not in known]
    if missing:
        raise AppError(
            "meeting_not_found",
            f"Meeting not found: {', '.join(missing[:3])}. Refresh the page and try again.",
            404,
        )


def delete_meeting(deps: RagDeps, meeting_id: str) -> None:
    """Remove a meeting from SQLite and its chunks from Chroma. 404 if it does not exist.

    SQLite goes first: if the vector delete then fails, the leftover chunks belong to an unknown
    meeting and are ignored when answering, while the reverse order would leave a meeting
    without a search index.
    """
    if not deps.repo.delete_meeting(meeting_id):
        raise meeting_not_found()
    deps.store.delete_meeting(meeting_id)
    logger.info("meeting deleted", extra={"meeting_id": meeting_id})
