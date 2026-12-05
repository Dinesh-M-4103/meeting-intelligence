"""Vector store: Chroma behind a small protocol, so tests and the pipeline never see Chroma."""

from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Protocol

import chromadb

from app.ingest.chunker import Chunk

COLLECTION_NAME = "chunks"
EMBEDDING_MODEL_KEY = "embedding_model"
_SPEAKER_SEPARATOR = ","


class VectorStoreError(Exception):
    """The stored index cannot be used, for example it was built with another embedding model."""


@dataclass(frozen=True)
class SearchHit:
    id: str
    meeting_id: str
    seq: int
    utterance_start: int
    utterance_end: int
    start_s: int
    end_s: int
    speakers: list[str]
    text: str
    similarity: float  # 1 - cosine distance: 1.0 identical, 0.0 unrelated


class VectorStore(Protocol):
    def add_chunks(self, chunks: Sequence[Chunk], vectors: Sequence[Sequence[float]]) -> None: ...

    def search(
        self, query_vector: Sequence[float], top_k: int, meeting_ids: list[str] | None
    ) -> list[SearchHit]: ...

    def delete_meeting(self, meeting_id: str) -> None: ...

    def count(self) -> int: ...


class ChromaVectorStore:
    def __init__(self, path: Path, embedding_model: str) -> None:
        client = chromadb.PersistentClient(path=str(path))
        self._collection = client.get_or_create_collection(
            COLLECTION_NAME,
            metadata={"hnsw:space": "cosine", EMBEDDING_MODEL_KEY: embedding_model},
        )
        stored = (self._collection.metadata or {}).get(EMBEDDING_MODEL_KEY)
        if stored != embedding_model:
            raise VectorStoreError(
                f"The index at {path} was built with embedding model {stored!r}, but the app is "
                f"configured for {embedding_model!r}. Delete that folder and re-upload the "
                "meetings, or set EMBEDDING_MODEL back."
            )

    def add_chunks(self, chunks: Sequence[Chunk], vectors: Sequence[Sequence[float]]) -> None:
        if len(chunks) != len(vectors):
            raise ValueError("chunks and vectors must have the same length")
        if not chunks:
            return
        self._collection.upsert(
            ids=[c.id for c in chunks],
            embeddings=[list(v) for v in vectors],
            documents=[c.text for c in chunks],
            metadatas=[_to_metadata(c) for c in chunks],
        )

    def search(
        self, query_vector: Sequence[float], top_k: int, meeting_ids: list[str] | None
    ) -> list[SearchHit]:
        if top_k <= 0 or self._collection.count() == 0:
            return []
        if meeting_ids is not None and not meeting_ids:
            return []
        where = {"meeting_id": {"$in": meeting_ids}} if meeting_ids is not None else None
        result = self._collection.query(
            query_embeddings=[list(query_vector)],
            n_results=top_k,
            where=where,
            include=["documents", "metadatas", "distances"],
        )
        return [
            _to_hit(chunk_id, document, metadata, distance)
            for chunk_id, document, metadata, distance in zip(
                result["ids"][0],
                result["documents"][0],
                result["metadatas"][0],
                result["distances"][0],
                strict=True,
            )
        ]

    def delete_meeting(self, meeting_id: str) -> None:
        self._collection.delete(where={"meeting_id": meeting_id})

    def count(self) -> int:
        return self._collection.count()


def _to_metadata(chunk: Chunk) -> dict[str, str | int]:
    return {
        "meeting_id": chunk.meeting_id,
        "seq": chunk.seq,
        "utterance_start": chunk.utterance_start,
        "utterance_end": chunk.utterance_end,
        "start_s": chunk.start_s,
        "end_s": chunk.end_s,
        "speakers": _SPEAKER_SEPARATOR.join(chunk.speakers),
    }


def _to_hit(chunk_id: str, document: str, metadata: dict, distance: float) -> SearchHit:
    return SearchHit(
        id=chunk_id,
        meeting_id=str(metadata["meeting_id"]),
        seq=int(metadata["seq"]),
        utterance_start=int(metadata["utterance_start"]),
        utterance_end=int(metadata["utterance_end"]),
        start_s=int(metadata["start_s"]),
        end_s=int(metadata["end_s"]),
        speakers=str(metadata["speakers"]).split(_SPEAKER_SEPARATOR),
        text=document,
        similarity=1.0 - float(distance),
    )
