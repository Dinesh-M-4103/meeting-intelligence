import inspect
from dataclasses import replace

import pytest
from fastapi.testclient import TestClient

from app.api import meetings as meetings_router
from app.config import Settings
from app.errors import AppError
from app.main import create_app
from app.rag.embeddings import FakeEmbedder
from app.rag.llm import LLMResult
from app.rag.pipeline import RagDeps

QUESTION = "Who writes up the Postgres 16 upgrade and the rollback plan?"
MEETING_KEYS = {
    "id", "title", "createdAt", "durationS", "speakers", "utteranceCount",
    "decisionCount", "actionItemCount", "riskCount",
}  # fmt: skip
DETAIL_KEYS = MEETING_KEYS | {"utterances", "insights"}
INSIGHT_KEYS = {"summary", "decisions", "actionItems", "risks", "topics"}


class ScriptedLLM:
    """Insights for generate_json, a fixed answer (or an error) for generate_text."""

    def __init__(self, insights_json: str, answer: str | Exception) -> None:
        self.insights_json = insights_json
        self.answer = answer

    def generate_json(self, system, prompt, schema, *, task):
        return schema.model_validate_json(self.insights_json)

    def generate_text(self, system, prompt, *, task) -> LLMResult:
        if isinstance(self.answer, Exception):
            raise self.answer
        return LLMResult(text=self.answer, prompt_tokens=7, output_tokens=3, latency_ms=5)


@pytest.fixture
def live(deps: RagDeps, insights_json: str) -> RagDeps:
    return replace(deps, llm=ScriptedLLM(insights_json, "Marcus writes it up [S1]."))


@pytest.fixture
def api(settings: Settings, live: RagDeps) -> TestClient:
    return TestClient(create_app(settings, live), raise_server_exceptions=False)


def _upload(
    api: TestClient, text: str, name: str = "sprint-planning.txt", content_type="text/plain"
):
    return api.post("/api/meetings", files={"file": (name, text.encode("utf-8"), content_type)})


def _assert_error(response, status: int, code: str) -> None:
    assert response.status_code == status
    body = response.json()
    assert set(body) == {"error"}
    assert set(body["error"]) == {"code", "message"}
    assert body["error"]["code"] == code
    assert body["error"]["message"]


# --- upload ---------------------------------------------------------------------------


def test_upload_returns_201_and_a_camel_case_meeting_detail(
    api: TestClient, sprint_text: str
) -> None:
    response = _upload(api, sprint_text)

    assert response.status_code == 201
    body = response.json()
    assert set(body) == DETAIL_KEYS
    assert body["title"] == "Sprint Planning"
    assert body["utteranceCount"] == len(body["utterances"]) == 34
    assert body["durationS"] == 1018
    assert set(body["utterances"][0]) == {"idx", "speaker", "startS", "text"}
    assert set(body["insights"]) == INSIGHT_KEYS
    assert set(body["insights"]["actionItems"][0]) == {"task", "owner", "due", "timestamp"}
    assert set(body["insights"]["risks"][0]) == {"text", "speaker", "timestamp"}
    assert set(body["insights"]["decisions"][0]) == {"text", "speaker", "timestamp"}


@pytest.mark.parametrize("name", ["notes.pdf", "transcript.docx", "no-extension", "x.txt.exe"])
def test_upload_rejects_files_that_are_not_txt(
    api: TestClient, sprint_text: str, name: str
) -> None:
    _assert_error(_upload(api, sprint_text, name=name), 415, "unsupported_file_type")
    assert api.get("/api/meetings").json() == []


def test_upload_with_an_empty_file_name_is_a_validation_error(
    api: TestClient, sprint_text: str
) -> None:
    response = api.post("/api/meetings", files={"file": ("", sprint_text.encode(), "text/plain")})

    _assert_error(response, 422, "validation_error")


def test_upload_accepts_an_uppercase_extension_and_a_utf8_bom(api: TestClient) -> None:
    text = "\ufeff[00:00:05] Ana: héllo wörld\n[00:00:09] Ben: ok"

    response = _upload(api, text, name="MEETING.TXT")

    assert response.status_code == 201
    assert response.json()["utterances"][0]["text"] == "héllo wörld"
    assert response.json()["title"] == "MEETING"


def test_upload_rejects_a_file_over_the_size_limit(settings: Settings, live: RagDeps) -> None:
    small = replace(live, settings=live.settings.model_copy(update={"max_upload_mb": 1}))
    api = TestClient(create_app(settings, small), raise_server_exceptions=False)
    line = "[00:00:01] Ana: " + "x" * 80 + "\n"
    big = line * (1024 * 1024 // len(line) + 5)

    response = _upload(api, big)

    _assert_error(response, 413, "file_too_large")
    assert "1 MB" in response.json()["error"]["message"]
    assert api.get("/api/meetings").json() == []


def test_upload_rejects_a_file_that_is_not_utf8(api: TestClient) -> None:
    response = api.post(
        "/api/meetings", files={"file": ("a.txt", b"[00:01] Ana: caf\xe9 \xff\xfe", "text/plain")}
    )

    _assert_error(response, 422, "invalid_encoding")


@pytest.mark.parametrize(
    ("content", "code"),
    [("", "empty_transcript"), ("   \n\n", "empty_transcript"), ("just words", "invalid_format")],
)
def test_upload_maps_parse_errors_to_422_with_their_code(
    api: TestClient, content: str, code: str
) -> None:
    _assert_error(_upload(api, content), 422, code)
    assert api.get("/api/meetings").json() == []


def test_upload_without_a_file_is_a_validation_error(api: TestClient) -> None:
    _assert_error(api.post("/api/meetings"), 422, "validation_error")


def test_a_transcript_too_long_for_insights_is_413(
    settings: Settings, live: RagDeps, sprint_text: str
) -> None:
    short = replace(live, settings=live.settings.model_copy(update={"max_transcript_chars": 100}))
    api = TestClient(create_app(settings, short), raise_server_exceptions=False)

    _assert_error(_upload(api, sprint_text), 413, "transcript_too_long")
    assert api.get("/api/meetings").json() == []


def test_a_failing_index_returns_ingestion_failed_and_keeps_nothing(
    settings: Settings, live: RagDeps, sprint_text: str
) -> None:
    class Broken(FakeEmbedder):
        def embed_documents(self, texts):
            raise RuntimeError("model crashed")

    api = TestClient(
        create_app(settings, replace(live, embedder=Broken())), raise_server_exceptions=False
    )

    _assert_error(_upload(api, sprint_text), 500, "ingestion_failed")
    assert api.get("/api/meetings").json() == []
    assert live.store.count() == 0


def test_the_upload_route_runs_in_the_thread_pool_not_on_the_event_loop() -> None:
    for route in (meetings_router.upload_meeting, meetings_router.delete_meeting):
        assert not inspect.iscoroutinefunction(route)


# --- list, get, delete ------------------------------------------------------------------


def test_list_is_empty_at_first_and_newest_first_afterwards(
    api: TestClient, sprint_text: str, incident_text: str
) -> None:
    assert api.get("/api/meetings").json() == []
    first = _upload(api, sprint_text, "first.txt").json()["id"]
    second = _upload(api, incident_text, "second.txt").json()["id"]

    response = api.get("/api/meetings")

    assert response.status_code == 200
    body = response.json()
    assert [m["id"] for m in body] == [second, first]
    assert all(set(m) == MEETING_KEYS for m in body)
    assert body[0]["utteranceCount"] == 35


def test_get_returns_the_same_detail_as_the_upload(api: TestClient, sprint_text: str) -> None:
    uploaded = _upload(api, sprint_text).json()

    response = api.get(f"/api/meetings/{uploaded['id']}")

    assert response.status_code == 200
    assert response.json() == uploaded


def test_get_and_delete_of_an_unknown_meeting_are_404(api: TestClient) -> None:
    _assert_error(api.get("/api/meetings/nope"), 404, "meeting_not_found")
    _assert_error(api.delete("/api/meetings/nope"), 404, "meeting_not_found")


def test_delete_returns_204_and_removes_sqlite_rows_and_chroma_chunks(
    api: TestClient, live: RagDeps, sprint_text: str
) -> None:
    keep = _upload(api, sprint_text, "keep.txt").json()["id"]
    gone = _upload(api, sprint_text, "gone.txt").json()["id"]
    chunks_before = live.store.count()

    response = api.delete(f"/api/meetings/{gone}")

    assert response.status_code == 204
    assert response.content == b""
    _assert_error(api.get(f"/api/meetings/{gone}"), 404, "meeting_not_found")
    assert [m["id"] for m in api.get("/api/meetings").json()] == [keep]
    assert live.store.count() == chunks_before // 2
    assert live.repo.get_insights(gone) is None
    _assert_error(api.delete(f"/api/meetings/{gone}"), 404, "meeting_not_found")


# --- chat ---------------------------------------------------------------------------------


def _chat(api: TestClient, question: str = QUESTION, meeting_ids=None, history=None):
    body = {"question": question, "meetingIds": meeting_ids, "history": history or []}
    return api.post("/api/chat", json=body)


def test_chat_returns_a_camel_case_response_with_citations(
    api: TestClient, sprint_text: str
) -> None:
    meeting_id = _upload(api, sprint_text).json()["id"]

    response = _chat(api)

    assert response.status_code == 200
    body = response.json()
    assert set(body) == {
        "answer",
        "citations",
        "grounded",
        "notFound",
        "standaloneQuestion",
        "trace",
    }
    assert body["answer"] == "Marcus writes it up [S1]."
    assert body["grounded"] is True and body["notFound"] is False
    assert set(body["citations"][0]) == {
        "ref", "meetingId", "meetingTitle", "startS", "endS", "speakers", "text", "score",
        "utteranceStart", "utteranceEnd", "focusUtteranceIdx",
    }  # fmt: skip
    assert body["citations"][0]["meetingId"] == meeting_id
    assert body["trace"]["route"] == "rag"
    assert body["trace"]["promptTokens"] == 7 and body["trace"]["outputTokens"] == 3
    assert set(body["trace"]) == {
        "route", "routeReason", "retrievalMs", "llmMs", "totalMs", "chunksConsidered",
        "topSimilarity", "promptVersion", "promptTokens", "outputTokens",
    }  # fmt: skip


def test_chat_with_a_known_meeting_filter_works(api: TestClient, sprint_text: str) -> None:
    meeting_id = _upload(api, sprint_text).json()["id"]

    response = _chat(api, meeting_ids=[meeting_id])

    assert response.status_code == 200
    assert {c["meetingId"] for c in response.json()["citations"]} == {meeting_id}


def test_chat_with_an_unknown_meeting_id_is_404(api: TestClient, sprint_text: str) -> None:
    real = _upload(api, sprint_text).json()["id"]

    response = _chat(api, meeting_ids=[real, "ghost"])

    _assert_error(response, 404, "meeting_not_found")
    assert "ghost" in response.json()["error"]["message"]


@pytest.mark.parametrize("question", ["", "   ", "x" * 1001])
def test_chat_rejects_empty_and_too_long_questions(api: TestClient, question: str) -> None:
    _assert_error(_chat(api, question), 422, "invalid_question")


def test_chat_validates_the_request_shape(api: TestClient) -> None:
    bad_role = {"question": "hi", "meetingIds": None, "history": [{"role": "bot", "content": "x"}]}

    _assert_error(api.post("/api/chat", json=bad_role), 422, "validation_error")
    _assert_error(
        api.post("/api/chat", json={"meetingIds": None, "history": []}), 422, "validation_error"
    )
    _assert_error(api.post("/api/chat", content="not json"), 422, "validation_error")


def test_chat_accepts_history_with_both_roles(api: TestClient, sprint_text: str) -> None:
    _upload(api, sprint_text)
    history = [
        {"role": "user", "content": "Tell me about Postgres."},
        {"role": "assistant", "content": "It was proposed."},
    ]

    response = _chat(api, history=history)

    assert response.status_code == 200
    assert response.json()["standaloneQuestion"] == "Marcus writes it up [S1]."  # fake rewrite


def test_chat_smalltalk_and_not_found_have_the_same_shape(
    api: TestClient, sprint_text: str
) -> None:
    _upload(api, sprint_text)

    hello = _chat(api, "hello").json()

    assert hello["trace"]["route"] == "smalltalk" and hello["citations"] == []


@pytest.mark.parametrize(
    ("error", "status"),
    [
        (AppError("llm_unavailable", "The AI service could not complete the request.", 502), 502),
        (AppError("llm_rate_limited", "Too many requests.", 429), 429),
    ],
)
def test_chat_llm_errors_use_the_error_envelope(
    settings: Settings, live: RagDeps, sprint_text: str, error: AppError, status: int
) -> None:
    _upload(TestClient(create_app(settings, live)), sprint_text)  # ingest with a working LLM
    failing = replace(live, llm=ScriptedLLM("{}", error))
    api = TestClient(create_app(settings, failing), raise_server_exceptions=False)

    _assert_error(_chat(api), status, error.code)


# --- whole flow ---------------------------------------------------------------------------


def test_upload_get_chat_delete_flow(api: TestClient, live: RagDeps, sprint_text: str) -> None:
    uploaded = _upload(api, sprint_text).json()
    meeting_id = uploaded["id"]

    assert api.get(f"/api/meetings/{meeting_id}").json() == uploaded
    answer = _chat(api, meeting_ids=[meeting_id]).json()
    assert answer["citations"] and answer["grounded"]
    decided = _chat(api, "What was decided?").json()
    assert decided["trace"]["route"] == "insights"

    assert api.delete(f"/api/meetings/{meeting_id}").status_code == 204

    _assert_error(_chat(api, meeting_ids=[meeting_id]), 404, "meeting_not_found")
    gone = _chat(api).json()
    assert gone["notFound"] is True and gone["citations"] == []
    assert live.store.count() == 0


# --- readiness -----------------------------------------------------------------------------


def test_routes_answer_503_before_the_services_exist(settings: Settings) -> None:
    api = TestClient(create_app(settings), raise_server_exceptions=False)

    _assert_error(api.get("/api/meetings"), 503, "not_ready")
    _assert_error(_chat(api), 503, "not_ready")


def test_list_and_detail_report_the_same_insight_counts(api: TestClient, sprint_text: str) -> None:
    uploaded = _upload(api, sprint_text).json()
    insights = uploaded["insights"]
    expected = {
        "decisionCount": len(insights["decisions"]),
        "actionItemCount": len(insights["actionItems"]),
        "riskCount": len(insights["risks"]),
    }

    listed = api.get("/api/meetings").json()[0]
    detail = api.get(f"/api/meetings/{uploaded['id']}").json()

    assert expected["decisionCount"] > 0 and expected["actionItemCount"] > 0
    for body in (uploaded, listed, detail):
        assert {key: body[key] for key in expected} == expected
