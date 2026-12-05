import json
from datetime import date
from pathlib import Path

import pytest

from app.config import Settings
from app.ingest.parser import Utterance, parse_transcript
from app.rag.embeddings import FakeEmbedder
from app.rag.vector_store import ChromaVectorStore
from app.schemas import ChatResponse, Citation, Trace
from evals.answers import Corpus, focus_in_range, judge
from evals.dataset import Question, load_questions, parse_clock
from evals.metrics import RetrievalOutcome, is_hit, summarize
from evals.report import NOTES_MARKER, render_report
from evals.retrieval import evaluate_retrieval, index_samples

ROOT = Path(__file__).resolve().parents[2]
QUESTIONS = ROOT / "backend" / "evals" / "questions.jsonl"
SAMPLES = ROOT / "samples"


def _question(**fields) -> Question:
    base = {"id": "S", "type": "specific", "question": "q?", "route": "rag", "meeting": "m"}
    return Question(**{"from_s": 10, "to_s": 20, **base, **fields})


# --- the question file ---------------------------------------------------------------------


def test_the_shipped_questions_load_and_cover_every_kind() -> None:
    questions = load_questions(QUESTIONS)

    kinds = {q.type for q in questions}
    assert kinds == {"specific", "aggregate", "unanswerable"}
    assert any(q.question == "Who is out on December 10th?" for q in questions)
    assert all(q.route == "insights" for q in questions if q.type == "aggregate")
    assert all(q.route == "rag" for q in questions if q.type != "aggregate")


def test_every_expected_range_matches_real_lines_of_its_sample() -> None:
    samples = {
        p.stem: parse_transcript(p.read_text("utf-8"), p.name) for p in SAMPLES.glob("*.txt")
    }
    assert "mobile-app-roadmap-review" in samples

    for q in (q for q in load_questions(QUESTIONS) if q.type == "specific"):
        times = {u.start_s for u in samples[q.meeting or ""].utterances}
        assert q.from_s in times and q.to_s in times, f"{q.id}: range does not match a line"


@pytest.mark.parametrize(
    ("text", "seconds"), [("00:01:22", 82), ("01:22", 82), ("1:00:05", 3605), ("00:00:00", 0)]
)
def test_parse_clock(text: str, seconds: int) -> None:
    assert parse_clock(text) == seconds


def test_a_bad_line_reports_its_number(tmp_path: Path) -> None:
    path = tmp_path / "q.jsonl"
    good = {"id": "A", "type": "aggregate", "route": "insights", "question": "q"}
    bad = {"id": "B", "type": "specific", "route": "rag", "question": "q", "meeting": "m"}
    path.write_text(json.dumps(good) + "\n" + json.dumps(bad) + "\n", encoding="utf-8")

    with pytest.raises(ValueError, match="line 2"):
        load_questions(path)


def test_duplicate_ids_and_reversed_ranges_are_rejected(tmp_path: Path) -> None:
    row = {"id": "A", "type": "aggregate", "route": "insights", "question": "q"}
    path = tmp_path / "q.jsonl"
    path.write_text(json.dumps(row) + "\n" + json.dumps(row) + "\n", encoding="utf-8")
    with pytest.raises(ValueError, match="unique"):
        load_questions(path)

    reversed_range = {
        **row,
        "type": "specific",
        "meeting": "m",
        "from": "00:02:00",
        "to": "00:01:00",
    }
    path.write_text(json.dumps(reversed_range) + "\n", encoding="utf-8")
    with pytest.raises(ValueError, match="line 1"):
        load_questions(path)


# --- metrics -------------------------------------------------------------------------------


def test_is_hit_needs_the_meeting_and_an_overlapping_time_span() -> None:
    q = _question()

    assert is_hit("m", 0, 10, q)  # touches the start of the range
    assert is_hit("m", 20, 30, q)  # touches the end
    assert is_hit("m", 12, 15, q)
    assert not is_hit("m", 0, 9, q)
    assert not is_hit("m", 21, 30, q)
    assert not is_hit("other", 12, 15, q)
    assert not is_hit("m", 12, 15, _question(type="unanswerable", from_s=None, to_s=None))


def _outcome(
    question: Question, rank: int | None, not_found: bool | None, route: str, ms: float | None
):
    sim = None if not_found is None else 0.5
    return RetrievalOutcome(question, route, rank, sim, not_found, ms, "-")


def test_summary_counts_hits_mrr_gate_router_and_latency() -> None:
    outcomes = [
        _outcome(_question(id="S1"), 1, False, "rag", 10.0),
        _outcome(_question(id="S2"), 3, False, "rag", 20.0),
        _outcome(_question(id="S3"), None, False, "insights", 30.0),
        _outcome(_question(id="S4"), 5, True, "rag", 40.0),  # answerable but rejected
        _outcome(
            _question(id="U1", type="unanswerable", from_s=None, to_s=None), None, True, "rag", 50.0
        ),
        _outcome(
            _question(id="U2", type="unanswerable", from_s=None, to_s=None),
            None,
            False,
            "rag",
            60.0,
        ),
        _outcome(
            _question(id="A1", type="aggregate", route="insights"), None, None, "insights", None
        ),
    ]

    s = summarize(outcomes)

    assert s.specific == 4
    assert s.hit_at == {1: 0.25, 3: 0.5, 5: 0.75}
    assert s.mrr == pytest.approx((1 + 1 / 3 + 0 + 1 / 5) / 4)
    # Right: S1-S3 (answered), U1 (rejected). Wrong: S4 (rejected) and U2 (let through).
    assert (s.not_found_correct, s.not_found_total) == (4, 6)
    assert (s.router_correct, s.router_total) == (6, 7)
    assert s.avg_latency_ms == pytest.approx(35.0)
    assert s.max_latency_ms == 60.0


def test_summary_of_nothing_is_zero() -> None:
    s = summarize([])

    assert (s.specific, s.mrr, s.avg_latency_ms, s.max_latency_ms) == (0, 0.0, 0.0, 0.0)
    assert s.hit_at == {1: 0.0, 3: 0.0, 5: 0.0}


# --- retrieval with the fake embedder --------------------------------------------------------


@pytest.fixture
def settings() -> Settings:
    return Settings(_env_file=None)


def test_retrieval_runs_over_the_samples_and_skips_aggregate_questions(
    tmp_path: Path, settings: Settings
) -> None:
    embedder = FakeEmbedder()
    store = ChromaVectorStore(tmp_path / "chroma", embedder.model_name)
    chunks = index_samples(SAMPLES, settings, embedder, store)
    questions = load_questions(QUESTIONS)

    outcomes = evaluate_retrieval(questions, embedder, store, settings)

    assert chunks == store.count() > 0
    assert [o.question.id for o in outcomes] == [q.id for q in questions]
    for o in outcomes:
        searched = o.question.type != "aggregate"
        assert (o.latency_ms is not None) == searched
        assert (o.predicted_not_found is not None) == searched
    s4 = next(o for o in outcomes if o.question.id == "S4")
    assert (
        s4.rank is not None
    )  # "checkout outage" shares words with its chunk even for the fake model


# --- answers -----------------------------------------------------------------------------------


def _response(route: str = "rag", not_found: bool = False, focus: int = 1) -> ChatResponse:
    citation = Citation(
        ref="S1", meeting_id="id-1", meeting_title="T", start_s=0, end_s=40, speakers=["A"],
        text="x", score=0.5, utterance_start=0, utterance_end=2, focus_utterance_idx=focus,
    )  # fmt: skip
    trace = Trace(
        route=route, route_reason="r", retrieval_ms=1, llm_ms=1, total_ms=2, chunks_considered=1,
        top_similarity=0.5, prompt_version="4", prompt_tokens=1, output_tokens=1,
    )  # fmt: skip
    return ChatResponse(
        answer="a", citations=[] if not_found else [citation], grounded=True, not_found=not_found,
        standalone_question="q", trace=trace,
    )  # fmt: skip


CORPUS = Corpus(
    {"id-1": "m"},
    {"m": [Utterance(0, "A", 0, "a"), Utterance(1, "B", 15, "b"), Utterance(2, "C", 40, "c")]},
)


def test_the_focus_line_must_be_inside_the_expected_range() -> None:
    q = _question()  # 10..20 s

    assert focus_in_range(_response(focus=1), q, CORPUS)  # line at 15 s
    assert not focus_in_range(
        _response(focus=0), q, CORPUS
    )  # line at 0 s: the chunk overlaps, the line does not
    assert not focus_in_range(_response(focus=2), q, CORPUS)
    assert not focus_in_range(_response(focus=1), _question(meeting="other"), CORPUS)
    assert not focus_in_range(_response(focus=9), q, CORPUS)


def test_judge_by_question_type() -> None:
    assert judge(_question(), _response(focus=1), True)
    assert not judge(_question(), _response(focus=1), False)
    assert not judge(_question(), _response(not_found=True), True)
    aggregate = _question(type="aggregate", route="insights", from_s=None, to_s=None)
    assert judge(aggregate, _response(route="insights"), None)
    assert not judge(aggregate, _response(route="rag"), None)
    unanswerable = _question(type="unanswerable", from_s=None, to_s=None)
    assert judge(unanswerable, _response(not_found=True), None)
    assert not judge(unanswerable, _response(), None)


# --- report --------------------------------------------------------------------------------------


def test_the_report_has_the_numbers_and_the_failures(settings: Settings) -> None:
    outcomes = [
        _outcome(_question(id="S1", question="Who is out?"), None, False, "rag", 12.5),
        _outcome(_question(id="S2"), 1, False, "rag", 7.5),
    ]

    report = render_report(
        outcomes, summarize(outcomes), settings, 32, 4, None, today=date(2026, 1, 2)
    )

    assert "on 2026-01-02" in report
    assert "| hit@1 | 0.50 (1/2) |" in report
    assert "| MRR | 0.500 |" in report
    assert "| Retrieval latency, average | 10.0 ms" in report
    assert '**S1** "Who is out?": expected m 00:00:10-00:00:20, not in the top results' in report
    assert "0.22" in report and "top 5 of 32 chunks from 4 meetings" in report


def test_a_rerun_keeps_the_notes_and_the_earlier_answers(settings: Settings) -> None:
    outcomes = [_outcome(_question(), 1, False, "rag", 5.0)]
    first = render_report(outcomes, summarize(outcomes), settings, 1, 1, None)
    edited = first.replace("_None yet._", "My own notes.").replace(
        "_Not run. Use `python -m evals.run --answers` (needs `GEMINI_API_KEY`)._",
        "Answers from an earlier run.",
    )

    again = render_report(outcomes, summarize(outcomes), settings, 1, 1, None, existing=edited)

    assert "My own notes." in again and again.count(NOTES_MARKER) == 1
    assert "Answers from an earlier run." in again
