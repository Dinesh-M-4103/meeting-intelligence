import json
from dataclasses import replace
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.config import Settings
from app.db.repository import Repository
from app.main import create_app
from app.rag.embeddings import FakeEmbedder
from app.rag.ingestion import ingest_meeting
from app.rag.llm import FakeLLM
from app.rag.pipeline import RagDeps
from app.rag.vector_store import ChromaVectorStore
from app.schemas import MeetingDetail


@pytest.fixture
def settings() -> Settings:
    # _env_file=None: tests must not depend on a developer's local .env.
    return Settings(_env_file=None)


@pytest.fixture
def app(settings: Settings, deps: RagDeps) -> FastAPI:
    return create_app(settings, deps)


@pytest.fixture
def client(app: FastAPI) -> TestClient:
    # raise_server_exceptions=False: return the 500 response instead of re-raising in the test.
    return TestClient(app, raise_server_exceptions=False)


SAMPLES_DIR = Path(__file__).resolve().parents[2] / "samples"


@pytest.fixture
def sprint_text() -> str:
    return (SAMPLES_DIR / "sprint-planning.txt").read_text(encoding="utf-8")


@pytest.fixture
def incident_text() -> str:
    return (SAMPLES_DIR / "incident-postmortem.txt").read_text(encoding="utf-8")


@pytest.fixture
def insights_json() -> str:
    """What a fake Gemini returns for the sprint-planning sample (timestamps are real lines)."""
    return json.dumps(
        {
            "summary": "Sprint 48 was planned at 36 points.",
            "decisions": [{"text": "Plan 36 points.", "timestamp": "01:47", "speaker": "Priya"}],
            "action_items": [
                {
                    "task": "Merge SSO.",
                    "owner": "Marcus",
                    "due": "next sprint",
                    "timestamp": "02:10",
                },
                {"task": "Fix the flaky test.", "owner": None, "due": None, "timestamp": None},
            ],
            "risks": [{"text": "Elena is nervous.", "timestamp": "11:03", "speaker": "Elena"}],
            "topics": ["Capacity"],
        }
    )


@pytest.fixture
def deps(tmp_path: Path, settings: Settings) -> RagDeps:
    """Real SQLite and Chroma in a temp folder; fake embeddings and a fake LLM with no answers."""
    # The fake embedder is only a bag of words, so its similarities are lower than MiniLM's.
    loose = settings.model_copy(update={"min_relevance": 0.1})
    return RagDeps(
        repo=Repository(tmp_path / "meetings.db"),
        store=ChromaVectorStore(tmp_path / "chroma", FakeEmbedder.model_name),
        embedder=FakeEmbedder(),
        llm=FakeLLM([]),
        settings=loose,
    )


@pytest.fixture
def ingested(deps: RagDeps, sprint_text: str, insights_json: str) -> tuple[RagDeps, MeetingDetail]:
    """The sprint-planning sample ingested; the returned deps hold a fresh, empty FakeLLM."""
    detail = ingest_meeting(
        sprint_text, "sprint-planning.txt", replace(deps, llm=FakeLLM([insights_json]))
    )
    return replace(deps, llm=FakeLLM([])), detail
