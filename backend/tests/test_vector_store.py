from pathlib import Path

import pytest

from app.ingest.chunker import Chunk
from app.rag.embeddings import FakeEmbedder
from app.rag.vector_store import ChromaVectorStore, VectorStoreError

MODEL = FakeEmbedder.model_name


def _chunk(meeting_id: str, seq: int, text: str, speakers: list[str] | None = None) -> Chunk:
    return Chunk(
        id=f"{meeting_id}-{seq:04d}",
        meeting_id=meeting_id,
        seq=seq,
        utterance_start=seq * 2,
        utterance_end=seq * 2 + 1,
        start_s=seq * 60,
        end_s=seq * 60 + 30,
        speakers=speakers or ["Ana", "Ben"],
        text=text,
        embed_text=text,
    )


@pytest.fixture
def store(tmp_path: Path) -> ChromaVectorStore:
    return ChromaVectorStore(tmp_path / "chroma", MODEL)


def _fill(store: ChromaVectorStore) -> FakeEmbedder:
    embedder = FakeEmbedder()
    chunks = [
        _chunk("m1", 0, "the database migration is planned for May"),
        _chunk("m1", 1, "lunch order for the offsite"),
        _chunk("m2", 0, "database migration risks and rollback plan"),
    ]
    store.add_chunks(chunks, embedder.embed_documents([c.text for c in chunks]))
    return embedder


def test_search_returns_most_similar_first_with_all_fields(store: ChromaVectorStore) -> None:
    embedder = _fill(store)

    hits = store.search(embedder.embed_query("database migration"), top_k=3, meeting_ids=None)

    assert [h.id for h in hits][-1] == "m1-0001"
    assert [h.similarity for h in hits] == sorted((h.similarity for h in hits), reverse=True)
    top = hits[0]
    assert top.text.startswith(("the database", "database migration"))
    assert top.speakers == ["Ana", "Ben"]
    assert 0.0 < top.similarity <= 1.0
    assert top.end_s == top.start_s + 30


def test_search_filters_by_meeting(store: ChromaVectorStore) -> None:
    embedder = _fill(store)
    query = embedder.embed_query("database migration")

    only_m2 = store.search(query, top_k=5, meeting_ids=["m2"])
    both = store.search(query, top_k=5, meeting_ids=["m1", "m2"])

    assert {h.meeting_id for h in only_m2} == {"m2"}
    assert len(both) == 3
    assert store.search(query, top_k=5, meeting_ids=[]) == []
    assert store.search(query, top_k=5, meeting_ids=["missing"]) == []


def test_search_on_an_empty_store_returns_nothing(store: ChromaVectorStore) -> None:
    assert store.search(FakeEmbedder().embed_query("anything"), 5, None) == []


def test_delete_meeting_removes_only_its_chunks(store: ChromaVectorStore) -> None:
    embedder = _fill(store)

    store.delete_meeting("m1")

    assert store.count() == 1
    hits = store.search(embedder.embed_query("database"), top_k=5, meeting_ids=None)
    assert [h.meeting_id for h in hits] == ["m2"]


def test_adding_the_same_chunk_twice_does_not_duplicate(store: ChromaVectorStore) -> None:
    embedder = FakeEmbedder()
    chunk = _chunk("m1", 0, "hello there")

    store.add_chunks([chunk], embedder.embed_documents([chunk.text]))
    store.add_chunks([chunk], embedder.embed_documents([chunk.text]))

    assert store.count() == 1


def test_add_chunks_rejects_mismatched_lengths(store: ChromaVectorStore) -> None:
    with pytest.raises(ValueError, match="same length"):
        store.add_chunks([_chunk("m1", 0, "x")], [])


def test_data_persists_and_a_different_model_name_raises(tmp_path: Path) -> None:
    path = tmp_path / "chroma"
    first = ChromaVectorStore(path, MODEL)
    _fill(first)

    assert ChromaVectorStore(path, MODEL).count() == 3
    with pytest.raises(VectorStoreError, match="built with embedding model"):
        ChromaVectorStore(path, "another-model")
