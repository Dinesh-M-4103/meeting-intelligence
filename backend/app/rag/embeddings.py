"""Embeddings: the only module that touches the embedding model.

Everything else depends on the `Embedder` protocol, so tests use `FakeEmbedder`.
"""

import hashlib
import logging
import re
import time
from typing import Protocol

import numpy as np

logger = logging.getLogger(__name__)

BATCH_SIZE = 32
FAKE_DIMENSIONS = 384
FAKE_MODEL_NAME = "fake-hashed-bow"

_WORD = re.compile(r"\w+")


class Embedder(Protocol):
    model_name: str

    @property
    def loaded(self) -> bool: ...

    def warm_up(self) -> None: ...

    def embed_documents(self, texts: list[str]) -> list[list[float]]: ...

    def embed_query(self, text: str) -> list[float]: ...


class MiniLMEmbedder:
    """Sentence-transformers model, run locally. The model loads on first use and is cached."""

    def __init__(self, model_name: str) -> None:
        self.model_name = model_name
        self._model = None

    @property
    def loaded(self) -> bool:
        return self._model is not None

    def warm_up(self) -> None:
        """Load the model now, so the first request does not pay for it."""
        self._load()

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        vectors = self._load().encode(
            texts, batch_size=BATCH_SIZE, normalize_embeddings=True, show_progress_bar=False
        )
        return vectors.tolist()

    def embed_query(self, text: str) -> list[float]:
        return self.embed_documents([text])[0]

    def _load(self):  # noqa: ANN202 - SentenceTransformer is imported lazily (slow import)
        if self._model is None:
            from sentence_transformers import SentenceTransformer

            started = time.perf_counter()
            self._model = SentenceTransformer(self.model_name, device="cpu")
            logger.info(
                "embedding model loaded",
                extra={
                    "model": self.model_name,
                    "load_ms": round((time.perf_counter() - started) * 1000),
                },
            )
        return self._model


class FakeEmbedder:
    """Deterministic hashed bag-of-words vectors: texts that share words are similar."""

    model_name = FAKE_MODEL_NAME
    loaded = True

    def warm_up(self) -> None:
        """Nothing to load."""

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return [self.embed_query(text) for text in texts]

    def embed_query(self, text: str) -> list[float]:
        vector = np.zeros(FAKE_DIMENSIONS)
        for word in _WORD.findall(text.lower()):
            digest = hashlib.sha256(word.encode()).digest()
            vector[int.from_bytes(digest[:4], "big") % FAKE_DIMENSIONS] += 1.0
        norm = np.linalg.norm(vector)
        if norm == 0:
            vector[0] = 1.0
            return vector.tolist()
        return (vector / norm).tolist()
