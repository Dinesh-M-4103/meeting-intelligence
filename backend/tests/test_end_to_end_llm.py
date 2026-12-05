"""Real MiniLM and real Gemini on sprint-planning.txt. Run with: python -m pytest -m llm -s"""

from pathlib import Path

import pytest

from app.config import Settings
from app.db.repository import Repository
from app.rag.embeddings import MiniLMEmbedder
from app.rag.ingestion import ingest_meeting
from app.rag.llm import GeminiLLM
from app.rag.pipeline import RagDeps
from app.rag.qa import answer_question
from app.rag.vector_store import ChromaVectorStore

SAMPLES_DIR = Path(__file__).resolve().parents[2] / "samples"


def _print_response(question: str, response) -> None:
    trace = response.trace
    print(f"\n=== {question}")
    print(f"route={trace.route} ({trace.route_reason}) top_similarity={trace.top_similarity}")
    print(f"grounded={response.grounded} notFound={response.not_found}")
    print(f"ms: retrieval={trace.retrieval_ms} llm={trace.llm_ms} total={trace.total_ms}")
    print(f"tokens: prompt={trace.prompt_tokens} output={trace.output_tokens}")
    print(response.answer)
    for c in response.citations:
        print(f"  [{c.ref}] {c.speakers} {c.start_s}-{c.end_s}s score={c.score}: {c.text[:90]!r}")


@pytest.mark.llm
def test_ingest_and_ask_with_the_real_models(tmp_path: Path) -> None:
    settings = Settings()
    key = settings.gemini_api_key.get_secret_value()
    if not key:
        pytest.skip("GEMINI_API_KEY is not set")
    deps = RagDeps(
        repo=Repository(tmp_path / "meetings.db"),
        store=ChromaVectorStore(tmp_path / "chroma", settings.embedding_model),
        embedder=MiniLMEmbedder(settings.embedding_model),
        llm=GeminiLLM(key, settings.gemini_model),
        settings=settings,
    )
    text = (SAMPLES_DIR / "sprint-planning.txt").read_text(encoding="utf-8")

    detail = ingest_meeting(text, "sprint-planning.txt", deps)
    print(
        f"\ningested {detail.title}: {detail.utterance_count} utterances, "
        f"{len(detail.insights.decisions)} decisions, {deps.store.count()} chunks"
    )

    decided = answer_question("What was decided?", None, [], deps)
    owner = answer_question("Who owns PLAT-412?", None, [], deps)
    weather = answer_question("What is the weather in Paris?", None, [], deps)
    for question, response in [
        ("What was decided?", decided),
        ("Who owns PLAT-412?", owner),
        ("What is the weather in Paris?", weather),
    ]:
        _print_response(question, response)

    assert decided.trace.route == "insights" and decided.citations
    assert owner.trace.route == "rag"  # the wording of the answer varies, so it is only printed
    assert weather.not_found and weather.citations == []
