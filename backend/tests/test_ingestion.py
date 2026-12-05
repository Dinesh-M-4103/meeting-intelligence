import sqlite3
from dataclasses import replace

import pytest

from app.errors import AppError
from app.rag.embeddings import FakeEmbedder
from app.rag.ingestion import ingest_meeting, load_meeting_detail
from app.rag.llm import FakeLLM
from app.rag.pipeline import RagDeps
from app.rag.vector_store import ChromaVectorStore


class FailingStore:
    """Indexes the chunks, then fails: the rollback must remove what was already added."""

    def __init__(self, inner: ChromaVectorStore) -> None:
        self.inner = inner

    def add_chunks(self, chunks, vectors) -> None:
        self.inner.add_chunks(chunks, vectors)
        raise RuntimeError("chroma is down")

    def delete_meeting(self, meeting_id: str) -> None:
        self.inner.delete_meeting(meeting_id)


class FailingEmbedder(FakeEmbedder):
    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        raise RuntimeError("embedding model crashed")


def _nothing_stored(deps: RagDeps, store: ChromaVectorStore) -> bool:
    return deps.repo.list_meetings() == [] and store.count() == 0


def test_happy_path_stores_meeting_utterances_chunks_and_insights(
    deps: RagDeps, sprint_text: str, insights_json: str
) -> None:
    llm = FakeLLM([insights_json])

    detail = ingest_meeting(sprint_text, "sprint-planning.txt", replace(deps, llm=llm))

    assert detail.title == "Sprint Planning"
    assert detail.utterance_count == len(detail.utterances) == 34
    assert detail.duration_s == 1018
    assert len(detail.speakers) == 4
    assert detail.created_at.endswith("Z")
    assert detail.insights.summary == "Sprint 48 was planned at 36 points."
    assert [d.timestamp for d in detail.insights.decisions] == ["01:47"]
    assert deps.store.count() > 0
    stored = deps.repo.get_meeting(detail.id)
    assert stored is not None and len(stored.utterances) == 34
    assert deps.repo.get_insights(detail.id) is not None
    assert [c.task for c in llm.calls] == [llm.calls[0].task] and llm.calls[
        0
    ].task == "extract_insights"


def test_stored_insights_use_the_camel_case_contract(
    ingested: tuple[RagDeps, object],
) -> None:
    deps, detail = ingested

    stored = deps.repo.get_insights(detail.id)

    assert stored is not None
    assert set(stored) == {"summary", "decisions", "actionItems", "risks", "topics"}


def test_load_meeting_detail_round_trips_and_returns_none_for_unknown(
    ingested: tuple[RagDeps, object],
) -> None:
    deps, detail = ingested

    assert load_meeting_detail(deps, detail.id) == detail
    assert load_meeting_detail(deps, "nope") is None


def test_each_upload_gets_its_own_meeting(
    deps: RagDeps, sprint_text: str, insights_json: str
) -> None:
    deps = replace(deps, llm=FakeLLM([insights_json]))

    first = ingest_meeting(sprint_text, "a.txt", deps)
    second = ingest_meeting(sprint_text, "a.txt", deps)

    assert first.id != second.id
    assert len(deps.repo.list_meetings()) == 2


def test_chroma_failure_rolls_back_sqlite_and_chroma(
    deps: RagDeps, sprint_text: str, insights_json: str
) -> None:
    broken = replace(deps, store=FailingStore(deps.store), llm=FakeLLM([insights_json]))

    with pytest.raises(AppError) as error:
        ingest_meeting(sprint_text, "sprint-planning.txt", broken)

    assert (error.value.code, error.value.status) == ("ingestion_failed", 500)
    assert _nothing_stored(deps, deps.store)
    assert broken.llm.calls == []  # insights are not even requested


def test_embedding_failure_rolls_back_sqlite(deps: RagDeps, sprint_text: str) -> None:
    broken = replace(deps, embedder=FailingEmbedder())

    with pytest.raises(AppError) as error:
        ingest_meeting(sprint_text, "sprint-planning.txt", broken)

    assert error.value.code == "ingestion_failed"
    assert _nothing_stored(deps, deps.store)


def test_a_failing_rollback_step_does_not_hide_the_original_error(
    deps: RagDeps, sprint_text: str, caplog: pytest.LogCaptureFixture
) -> None:
    class BrokenDelete(FailingStore):
        def delete_meeting(self, meeting_id: str) -> None:
            raise RuntimeError("cannot delete")

    broken = replace(deps, store=BrokenDelete(deps.store))

    with caplog.at_level("ERROR"), pytest.raises(AppError) as error:
        ingest_meeting(sprint_text, "sprint-planning.txt", broken)

    assert error.value.code == "ingestion_failed"
    assert deps.repo.list_meetings() == []  # the SQLite step still ran
    assert any(r.getMessage() == "rollback step failed" for r in caplog.records)


def test_insights_failure_keeps_the_meeting_with_empty_insights(
    deps: RagDeps, sprint_text: str, caplog: pytest.LogCaptureFixture
) -> None:
    llm = FakeLLM([AppError("llm_unavailable", "down", 502)])

    with caplog.at_level("ERROR"):
        detail = ingest_meeting(sprint_text, "sprint-planning.txt", replace(deps, llm=llm))

    assert detail.insights.summary == ""
    assert detail.insights.decisions == detail.insights.action_items == []
    assert deps.repo.get_meeting(detail.id) is not None
    assert deps.store.count() > 0
    assert any("insights extraction failed" in r.getMessage() for r in caplog.records)


def test_a_transcript_too_long_for_insights_is_rejected_and_removed(
    deps: RagDeps, sprint_text: str
) -> None:
    short = replace(deps, settings=deps.settings.model_copy(update={"max_transcript_chars": 100}))

    with pytest.raises(AppError) as error:
        ingest_meeting(sprint_text, "sprint-planning.txt", short)

    assert error.value.code == "transcript_too_long"
    assert _nothing_stored(deps, deps.store)


@pytest.mark.parametrize(
    ("text", "code"),
    [("", "empty_transcript"), ("just some words", "invalid_format")],
)
def test_unusable_transcripts_raise_app_errors_and_store_nothing(
    deps: RagDeps, text: str, code: str
) -> None:
    with pytest.raises(AppError) as error:
        ingest_meeting(text, "x.txt", deps)

    assert (error.value.code, error.value.status) == (code, 422)
    assert _nothing_stored(deps, deps.store)


def test_a_failure_while_saving_insights_rolls_back(
    deps: RagDeps, sprint_text: str, insights_json: str
) -> None:
    class BrokenRepo:
        def __init__(self, inner) -> None:
            self.inner = inner

        def __getattr__(self, name: str):
            return getattr(self.inner, name)

        def save_insights(self, meeting_id: str, insights: dict) -> None:
            raise sqlite3.OperationalError("disk full")

    broken = replace(deps, repo=BrokenRepo(deps.repo), llm=FakeLLM([insights_json]))

    with pytest.raises(AppError) as error:
        ingest_meeting(sprint_text, "sprint-planning.txt", broken)

    assert error.value.code == "ingestion_failed"
    assert _nothing_stored(deps, deps.store)


def test_ingestion_logs_a_summary_with_stage_timings(
    deps: RagDeps, sprint_text: str, insights_json: str, caplog: pytest.LogCaptureFixture
) -> None:
    with caplog.at_level("INFO", logger="app.rag.ingestion"):
        ingest_meeting(sprint_text, "s.txt", replace(deps, llm=FakeLLM([insights_json])))

    record = next(r for r in caplog.records if r.getMessage() == "meeting ingested")
    assert record.utterances == 34  # type: ignore[attr-defined]
    assert record.chunks > 0  # type: ignore[attr-defined]
    for stage in ("parse", "store", "chunk", "embed", "index", "insights", "total"):
        assert hasattr(record, f"{stage}_ms")
