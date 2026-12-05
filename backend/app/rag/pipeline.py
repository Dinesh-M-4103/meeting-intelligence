"""The services the RAG code needs, bundled so they are passed around as one argument."""

from dataclasses import dataclass

from app.config import Settings
from app.db.repository import Repository
from app.rag.embeddings import Embedder
from app.rag.llm import LLM
from app.rag.vector_store import VectorStore


@dataclass(frozen=True)
class RagDeps:
    repo: Repository
    store: VectorStore
    embedder: Embedder
    llm: LLM
    settings: Settings
