"""SQLite repository (stdlib sqlite3, no ORM): meetings, utterances and insights."""

import functools
import json
import logging
import sqlite3
import threading
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

from app.ingest.parser import Utterance

logger = logging.getLogger(__name__)

_SCHEMA = """
CREATE TABLE IF NOT EXISTS meetings (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    created_at TEXT NOT NULL,
    duration_s INTEGER NOT NULL,
    speakers TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS utterances (
    meeting_id TEXT NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
    idx INTEGER NOT NULL,
    speaker TEXT NOT NULL,
    start_s INTEGER NOT NULL,
    text TEXT NOT NULL,
    PRIMARY KEY (meeting_id, idx)
);
CREATE TABLE IF NOT EXISTS insights (
    meeting_id TEXT PRIMARY KEY REFERENCES meetings(id) ON DELETE CASCADE,
    json TEXT NOT NULL
);
"""


@dataclass(frozen=True)
class MeetingRecord:
    id: str
    title: str
    created_at: str  # ISO 8601
    duration_s: int
    speakers: list[str]
    utterance_count: int
    decision_count: int
    action_item_count: int
    risk_count: int


@dataclass(frozen=True)
class MeetingWithUtterances:
    meeting: MeetingRecord
    utterances: list[Utterance]


def _locked[**P, R](method: Callable[P, R]) -> Callable[P, R]:
    """Run a repository method while holding the lock: FastAPI calls us from many threads."""

    @functools.wraps(method)
    def wrapper(*args: P.args, **kwargs: P.kwargs) -> R:
        self = args[0]
        with self._lock:  # type: ignore[attr-defined]
            return method(*args, **kwargs)

    return wrapper


class Repository:
    def __init__(self, path: Path | str) -> None:
        if str(path) != ":memory:":
            Path(path).parent.mkdir(parents=True, exist_ok=True)
        # check_same_thread=False: FastAPI runs sync routes in a thread pool.
        self._lock = threading.RLock()
        self._conn = sqlite3.connect(path, check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        self._conn.execute("PRAGMA foreign_keys = ON")
        self._conn.executescript(_SCHEMA)

    @_locked
    def close(self) -> None:
        self._conn.close()

    @_locked
    def ping(self) -> bool:
        """True when the database answers a trivial query."""
        try:
            self._conn.execute("SELECT 1").fetchone()
        except sqlite3.Error:
            logger.error("database ping failed", exc_info=True)
            return False
        return True

    @_locked
    def create_meeting(
        self,
        meeting_id: str,
        title: str,
        created_at: str,
        duration_s: int,
        speakers: list[str],
        utterances: list[Utterance],
    ) -> None:
        with self._conn:
            self._conn.execute(
                "INSERT INTO meetings (id, title, created_at, duration_s, speakers)"
                " VALUES (?, ?, ?, ?, ?)",
                (meeting_id, title, created_at, duration_s, json.dumps(speakers)),
            )
            self._conn.executemany(
                "INSERT INTO utterances (meeting_id, idx, speaker, start_s, text)"
                " VALUES (?, ?, ?, ?, ?)",
                [(meeting_id, u.idx, u.speaker, u.start_s, u.text) for u in utterances],
            )

    @_locked
    def list_meetings(self) -> list[MeetingRecord]:
        rows = self._conn.execute(
            _MEETING_SELECT + " ORDER BY m.created_at DESC, m.rowid DESC"
        ).fetchall()
        return [_to_record(row) for row in rows]

    @_locked
    def get_meeting(self, meeting_id: str) -> MeetingWithUtterances | None:
        row = self._conn.execute(_MEETING_SELECT + " WHERE m.id = ?", (meeting_id,)).fetchone()
        if row is None:
            return None
        rows = self._conn.execute(
            "SELECT idx, speaker, start_s, text FROM utterances WHERE meeting_id = ? ORDER BY idx",
            (meeting_id,),
        ).fetchall()
        utterances = [Utterance(r["idx"], r["speaker"], r["start_s"], r["text"]) for r in rows]
        return MeetingWithUtterances(_to_record(row), utterances)

    @_locked
    def save_insights(self, meeting_id: str, insights: dict) -> None:
        with self._conn:
            self._conn.execute(
                "INSERT INTO insights (meeting_id, json) VALUES (?, ?)"
                " ON CONFLICT(meeting_id) DO UPDATE SET json = excluded.json",
                (meeting_id, json.dumps(insights)),
            )

    @_locked
    def get_insights(self, meeting_id: str) -> dict | None:
        row = self._conn.execute(
            "SELECT json FROM insights WHERE meeting_id = ?", (meeting_id,)
        ).fetchone()
        return json.loads(row["json"]) if row else None

    @_locked
    def delete_meeting(self, meeting_id: str) -> bool:
        with self._conn:
            cursor = self._conn.execute("DELETE FROM meetings WHERE id = ?", (meeting_id,))
        return cursor.rowcount > 0


# One query for everything a meeting card needs: the insight counts are read from the stored
# insights JSON (camelCase keys), so listing N meetings is one query, not N + 1.
# A meeting without insights, or without that list, counts 0.
_MEETING_SELECT = (
    "SELECT m.id, m.title, m.created_at, m.duration_s, m.speakers,"
    " (SELECT COUNT(*) FROM utterances u WHERE u.meeting_id = m.id) AS utterance_count,"
    " COALESCE(json_array_length(i.json, '$.decisions'), 0) AS decision_count,"
    " COALESCE(json_array_length(i.json, '$.actionItems'), 0) AS action_item_count,"
    " COALESCE(json_array_length(i.json, '$.risks'), 0) AS risk_count"
    " FROM meetings m LEFT JOIN insights i ON i.meeting_id = m.id"
)


def _to_record(row: sqlite3.Row) -> MeetingRecord:
    return MeetingRecord(
        id=row["id"],
        title=row["title"],
        created_at=row["created_at"],
        duration_s=row["duration_s"],
        speakers=json.loads(row["speakers"]),
        utterance_count=row["utterance_count"],
        decision_count=row["decision_count"],
        action_item_count=row["action_item_count"],
        risk_count=row["risk_count"],
    )
