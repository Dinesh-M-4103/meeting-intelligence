import sqlite3
from pathlib import Path

import pytest

from app.db.repository import Repository
from app.ingest.parser import Utterance

UTTERANCES = [Utterance(0, "Ana", 5, "Hello team"), Utterance(1, "Ben", 12, "Hi Ana, ready")]


@pytest.fixture
def repo(tmp_path: Path) -> Repository:
    return Repository(tmp_path / "nested" / "meetings.db")


def _create(repo: Repository, meeting_id: str = "m1", created_at: str = "2026-01-01T10:00:00Z"):
    repo.create_meeting(meeting_id, "Sprint Planning", created_at, 12, ["Ana", "Ben"], UTTERANCES)


def test_meeting_round_trip(repo: Repository) -> None:
    _create(repo)

    found = repo.get_meeting("m1")

    assert found is not None
    assert found.meeting.title == "Sprint Planning"
    assert found.meeting.speakers == ["Ana", "Ben"]
    assert found.meeting.duration_s == 12
    assert found.meeting.utterance_count == 2
    assert found.utterances == UTTERANCES


def test_get_unknown_meeting_returns_none(repo: Repository) -> None:
    assert repo.get_meeting("nope") is None
    assert repo.get_insights("nope") is None


def test_list_meetings_newest_first(repo: Repository) -> None:
    _create(repo, "old", "2026-01-01T10:00:00Z")
    _create(repo, "new", "2026-02-01T10:00:00Z")

    assert [m.id for m in repo.list_meetings()] == ["new", "old"]


def test_insights_save_load_and_overwrite(repo: Repository) -> None:
    _create(repo)
    assert repo.get_insights("m1") is None

    repo.save_insights("m1", {"summary": "First", "topics": ["a"]})
    repo.save_insights("m1", {"summary": "Second", "topics": ["é"]})

    assert repo.get_insights("m1") == {"summary": "Second", "topics": ["é"]}


def test_delete_cascades_to_utterances_and_insights(repo: Repository, tmp_path: Path) -> None:
    _create(repo)
    repo.save_insights("m1", {"summary": "x"})

    assert repo.delete_meeting("m1") is True
    assert repo.delete_meeting("m1") is False

    assert repo.get_meeting("m1") is None
    assert repo.get_insights("m1") is None
    raw = sqlite3.connect(tmp_path / "nested" / "meetings.db")
    assert raw.execute("SELECT COUNT(*) FROM utterances").fetchone() == (0,)
    assert raw.execute("SELECT COUNT(*) FROM insights").fetchone() == (0,)


def test_duplicate_meeting_id_rolls_back(repo: Repository) -> None:
    _create(repo)

    with pytest.raises(sqlite3.IntegrityError):
        _create(repo)

    found = repo.get_meeting("m1")
    assert found is not None
    assert len(found.utterances) == 2


def test_insights_for_unknown_meeting_violate_the_foreign_key(repo: Repository) -> None:
    with pytest.raises(sqlite3.IntegrityError):
        repo.save_insights("ghost", {"summary": "x"})


# --- insight counts on the list ---------------------------------------------------------


def _counts(repo: Repository, meeting_id: str) -> tuple[int, int, int]:
    record = next(m for m in repo.list_meetings() if m.id == meeting_id)
    return record.decision_count, record.action_item_count, record.risk_count


def test_counts_are_zero_without_insights(repo: Repository) -> None:
    _create(repo)

    assert _counts(repo, "m1") == (0, 0, 0)


def test_counts_come_from_the_stored_insights(repo: Repository) -> None:
    _create(repo)
    repo.save_insights(
        "m1",
        {
            "summary": "s",
            "decisions": [{"text": "a"}, {"text": "b"}],
            "actionItems": [{"task": "c"}, {"task": "d"}, {"task": "e"}],
            "risks": [{"text": "f"}],
            "topics": [],
        },
    )

    assert _counts(repo, "m1") == (2, 3, 1)
    found = repo.get_meeting("m1")
    assert found is not None
    assert (found.meeting.decision_count, found.meeting.action_item_count) == (2, 3)


def test_counts_are_zero_for_missing_or_empty_lists(repo: Repository) -> None:
    _create(repo)
    repo.save_insights("m1", {"summary": "only a summary", "decisions": []})

    assert _counts(repo, "m1") == (0, 0, 0)


def test_counts_follow_a_changed_insights_row(repo: Repository) -> None:
    _create(repo)
    repo.save_insights("m1", {"decisions": [{"text": "a"}]})
    repo.save_insights(
        "m1", {"decisions": [{"text": "a"}, {"text": "b"}], "risks": [{"text": "r"}]}
    )

    assert _counts(repo, "m1") == (2, 0, 1)


def test_each_meeting_gets_its_own_counts(repo: Repository) -> None:
    _create(repo, "a", "2026-01-01T10:00:00Z")
    _create(repo, "b", "2026-02-01T10:00:00Z")
    _create(repo, "c", "2026-03-01T10:00:00Z")
    repo.save_insights("a", {"decisions": [{"text": "x"}], "risks": [{"text": "y"}]})
    repo.save_insights("b", {"actionItems": [{"task": "t"}, {"task": "u"}]})

    assert _counts(repo, "a") == (1, 0, 1)
    assert _counts(repo, "b") == (0, 2, 0)
    assert _counts(repo, "c") == (0, 0, 0)


def test_listing_runs_one_query_however_many_meetings_there_are(repo: Repository) -> None:
    for n in range(5):
        _create(repo, f"m{n}", f"2026-01-0{n + 1}T10:00:00Z")
        repo.save_insights(f"m{n}", {"decisions": [{"text": "x"}]})
    statements: list[str] = []
    repo._conn.set_trace_callback(statements.append)

    listed = repo.list_meetings()
    repo._conn.set_trace_callback(None)

    assert len(listed) == 5
    assert len(statements) == 1
    assert all(m.decision_count == 1 for m in listed)
