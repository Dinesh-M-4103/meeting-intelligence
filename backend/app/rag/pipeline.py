"""The services the RAG code needs, bundled so they are passed around as one argument."""

import logging
import time
from dataclasses import dataclass

from app.config import Settings
from app.db.repository import Repository
from app.rag.embeddings import Embedder, MiniLMEmbedder
from app.rag.llm import LLM, GeminiLLM
from app.rag.vector_store import ChromaVectorStore, VectorStore

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class RagDeps:
    repo: Repository
    store: VectorStore
    embedder: Embedder
    llm: LLM
    settings: Settings


def build_deps(settings: Settings) -> RagDeps:
    """The real services. Loads the embedding model now, so the first request is fast."""
    started = time.perf_counter()
    embedder = MiniLMEmbedder(settings.embedding_model)
    embedder.warm_up()
    deps = RagDeps(
        repo=Repository(settings.data_dir / "meetings.db"),
        store=ChromaVectorStore(settings.data_dir / "chroma", settings.embedding_model),
        embedder=embedder,
        llm=GeminiLLM(settings.gemini_api_key.get_secret_value(), settings.gemini_model),
        settings=settings,
    )
    logger.info(
        "services ready", extra={"startup_ms": round((time.perf_counter() - started) * 1000)}
    )
    return deps
