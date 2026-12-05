import math

import pytest

from app.rag.embeddings import FAKE_DIMENSIONS, FakeEmbedder, MiniLMEmbedder


def _norm(vector: list[float]) -> float:
    return math.sqrt(sum(x * x for x in vector))


def test_fake_embedder_is_deterministic_and_normalised() -> None:
    embedder = FakeEmbedder()

    first = embedder.embed_query("Priya will ship the billing fix on Friday")
    second = embedder.embed_query("Priya will ship the billing fix on Friday")

    assert first == second
    assert len(first) == FAKE_DIMENSIONS
    assert _norm(first) == pytest.approx(1.0)


def test_fake_embedder_documents_match_query_and_handle_empty_text() -> None:
    embedder = FakeEmbedder()

    vectors = embedder.embed_documents(["hello world", ""])

    assert vectors[0] == embedder.embed_query("hello world")
    assert _norm(vectors[1]) == pytest.approx(1.0)
    assert embedder.embed_documents([]) == []


def test_fake_embedder_shared_words_are_more_similar() -> None:
    embedder = FakeEmbedder()
    query, related, other = (
        embedder.embed_query("database migration plan"),
        embedder.embed_query("the database migration is planned for May"),
        embedder.embed_query("lunch order for the offsite"),
    )

    def dot(a: list[float], b: list[float]) -> float:
        return sum(x * y for x, y in zip(a, b, strict=True))

    assert dot(query, related) > dot(query, other)


@pytest.mark.model
def test_minilm_returns_normalised_384_dim_vectors() -> None:
    embedder = MiniLMEmbedder("all-MiniLM-L6-v2")

    vector = embedder.embed_query("Who owns the rollout?")

    assert len(vector) == 384
    assert _norm(vector) == pytest.approx(1.0, abs=1e-4)
