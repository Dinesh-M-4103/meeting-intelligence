"""Retrieval-only evaluation: index the sample meetings and search them. No LLM is called."""

import time
from pathlib import Path

from app.config import Settings
from app.ingest.chunker import chunk_utterances
from app.ingest.parser import format_timestamp, parse_transcript
from app.rag.embeddings import Embedder
from app.rag.router import route
from app.rag.vector_store import SearchHit, VectorStore
from evals.dataset import Question
from evals.metrics import RetrievalOutcome, is_hit


def index_samples(
    samples_dir: Path, settings: Settings, embedder: Embedder, store: VectorStore
) -> int:
    """Chunk, embed and store every sample. A meeting's id is its file name without ".txt".

    Returns the number of chunks indexed.
    """
    total = 0
    for path in sorted(samples_dir.glob("*.txt")):
        parsed = parse_transcript(path.read_text(encoding="utf-8"), path.name)
        chunks = chunk_utterances(
            path.stem,
            parsed.title,
            parsed.utterances,
            settings.chunk_max_chars,
            settings.chunk_overlap_turns,
        )
        store.add_chunks(chunks, embedder.embed_documents([c.embed_text for c in chunks]))
        total += len(chunks)
    return total


def evaluate_retrieval(
    questions: list[Question], embedder: Embedder, store: VectorStore, settings: Settings
) -> list[RetrievalOutcome]:
    """Search every question that is not an aggregate one, the way the RAG path does."""
    embedder.embed_query("warm up")  # the first call is slower; do not time it
    return [_evaluate(q, embedder, store, settings) for q in questions]


def _evaluate(
    question: Question, embedder: Embedder, store: VectorStore, settings: Settings
) -> RetrievalOutcome:
    predicted_route = route(question.question).route
    if question.type == "aggregate":
        return RetrievalOutcome(question, predicted_route, None, None, None, None, "-")
    started = time.perf_counter()
    hits = store.search(embedder.embed_query(question.question), settings.top_k, None)
    latency_ms = (time.perf_counter() - started) * 1000
    ranks = [
        i for i, h in enumerate(hits, start=1) if is_hit(h.meeting_id, h.start_s, h.end_s, question)
    ]
    top = hits[0] if hits else None
    return RetrievalOutcome(
        question=question,
        predicted_route=predicted_route,
        rank=ranks[0] if ranks else None,
        top_similarity=top.similarity if top else None,
        # Same gate as the answer pipeline: no chunk at or above MIN_RELEVANCE = "not found".
        predicted_not_found=not any(h.similarity >= settings.min_relevance for h in hits),
        latency_ms=latency_ms,
        top_chunk=_describe(top),
    )


def _describe(hit: SearchHit | None) -> str:
    if hit is None:
        return "-"
    span = f"{format_timestamp(hit.start_s)}-{format_timestamp(hit.end_s)}"
    return f"{hit.meeting_id} {span} ({hit.similarity:.2f})"
