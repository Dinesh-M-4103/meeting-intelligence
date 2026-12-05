"""Markdown report for docs/eval-report.md. Pure: takes results, returns text."""

from datetime import date

from app.config import Settings
from evals.answers import AnswerOutcome
from evals.metrics import CUTOFFS, RetrievalOutcome, RetrievalSummary

ANSWERS_START = "<!-- answers:start -->"
ANSWERS_END = "<!-- answers:end -->"
NOTES_MARKER = "<!-- notes: written by hand, kept when the script rewrites this file -->"
_NO_ANSWERS = "_Not run. Use `python -m evals.run --answers` (needs `GEMINI_API_KEY`)._"
_NO_NOTES = "_None yet._"
_METRICS_NOTE = (
    "hit@k: a chunk from the expected meeting whose time span overlaps the expected range is "
    "among the top k (specific questions only). Not-found: the relevance gate says "
    '"not found" exactly for the unanswerable questions.'
)


def render_report(
    outcomes: list[RetrievalOutcome],
    summary: RetrievalSummary,
    settings: Settings,
    chunk_count: int,
    meeting_count: int,
    answers: list[AnswerOutcome] | None,
    existing: str = "",
    today: date | None = None,
) -> str:
    """The whole report. Without new `answers`, the answers section and the hand-written notes of
    the `existing` report are kept, so a retrieval-only run does not erase them."""
    answers_text = _answers(answers) if answers is not None else _kept_answers(existing)
    notes = existing.split(NOTES_MARKER, 1)[1].strip() if NOTES_MARKER in existing else _NO_NOTES
    day = (today or date.today()).isoformat()
    parts = [
        "# Evaluation report",
        f"Written by `python -m evals.run` on {day}. Every number is measured, none is estimated.",
        "## Setup",
        _setup(outcomes, settings, chunk_count, meeting_count),
        "## Retrieval and routing (no LLM)",
        _metrics(summary),
        "## Per question",
        _per_question(outcomes),
        "## Where it fails",
        _failures(outcomes),
        "## Answers (with the LLM)",
        f"{ANSWERS_START}\n{answers_text}\n{ANSWERS_END}",
        "## Notes",
        f"{NOTES_MARKER}\n\n{notes}",
    ]
    return "\n\n".join(parts) + "\n"


def _setup(outcomes: list[RetrievalOutcome], settings: Settings, chunks: int, meetings: int) -> str:
    count = {t: sum(1 for o in outcomes if o.question.type == t) for t in _TYPES}
    questions = ", ".join(f"{count[t]} {t}" for t in _TYPES)
    rows = [
        ["Embedding model", f"`{settings.embedding_model}`"],
        [
            "Chunking",
            f"{settings.chunk_max_chars} characters, "
            f"{settings.chunk_overlap_turns} turn(s) of overlap",
        ],
        [
            "Search",
            f"top {settings.top_k} of {chunks} chunks from {meetings} meetings, searched together",
        ],
        ["MIN_RELEVANCE", str(settings.min_relevance)],
        ["Questions", f"{len(outcomes)}: {questions}"],
    ]
    return _table(["Setting", "Value"], rows)


_TYPES = ("specific", "aggregate", "unanswerable")


def _metrics(s: RetrievalSummary) -> str:
    hits = [
        [f"hit@{k}", f"{s.hit_at[k]:.2f} ({round(s.hit_at[k] * s.specific)}/{s.specific})"]
        for k in CUTOFFS
    ]
    rows = [
        *hits,
        ["MRR", f"{s.mrr:.3f}"],
        ["Not-found accuracy", _ratio(s.not_found_correct, s.not_found_total)],
        ["Router accuracy", _ratio(s.router_correct, s.router_total)],
        ["Retrieval latency, average", f"{s.avg_latency_ms:.1f} ms (embed the question + search)"],
        ["Retrieval latency, slowest", f"{s.max_latency_ms:.1f} ms"],
    ]
    return f"{_table(['Metric', 'Value'], rows)}\n\n{_METRICS_NOTE}"


def _per_question(outcomes: list[RetrievalOutcome]) -> str:
    rows = []
    for o in outcomes:
        q = o.question
        rank = "-" if q.type != "specific" else (str(o.rank) if o.rank else "miss")
        similarity = "-" if o.top_similarity is None else f"{o.top_similarity:.2f}"
        if o.predicted_not_found is None:
            gate = "-"
        else:
            gate = "not found" if o.predicted_not_found else "answer"
        route = f"{o.predicted_route} (want {q.route})"
        rows.append([q.id, q.type, q.question, rank, similarity, gate, route, o.top_chunk])
    return _table(
        ["id", "type", "question", "rank", "top sim.", "gate", "route", "top chunk"], rows
    )


def _failures(outcomes: list[RetrievalOutcome]) -> str:
    lines: list[str] = []
    for o in outcomes:
        q = o.question
        label = f'**{q.id}** "{q.question}"'
        if q.type == "specific" and o.rank != 1:
            where = f"{q.meeting} {_clock(q.from_s)}-{_clock(q.to_s)}"
            found = "not in the top results" if o.rank is None else f"found at rank {o.rank}"
            lines.append(f"- {label}: expected {where}, {found}; top chunk was {o.top_chunk}.")
        if o.predicted_not_found is not None and o.predicted_not_found != (
            q.type == "unanswerable"
        ):
            what = "rejected an answerable question"
            if not o.predicted_not_found:
                what = "let an unanswerable question through"
            lines.append(f"- {label}: the relevance gate {what} (top similarity {_sim(o)}).")
        if o.predicted_route != q.route:
            lines.append(f"- {label}: routed to `{o.predicted_route}`, expected `{q.route}`.")
    return "\n".join(lines) if lines else "Nothing failed in this run."


def _answers(answers: list[AnswerOutcome]) -> str:
    done = [a for a in answers if not a.error]
    focus = [a for a in done if a.focus_in_range is not None]
    summary = (
        f"Passed {sum(1 for a in done if a.passed)}/{len(answers)} "
        f"({len(answers) - len(done)} failed with an error). Focus line inside the expected "
        f"range: {sum(1 for a in focus if a.focus_in_range)}/{len(focus)} specific questions."
    )
    header = ["id", "type", "route", "not found", "citations", "focus in range", "total", "result"]
    return f"{summary}\n\n{_table(header, [_answer_row(a) for a in answers])}"


def _answer_row(a: AnswerOutcome) -> list[str]:
    focus = "-" if a.focus_in_range is None else ("yes" if a.focus_in_range else "no")
    result = f"error: {a.error}" if a.error else ("pass" if a.passed else "FAIL")
    not_found = "-" if a.not_found is None else str(a.not_found).lower()
    total = "-" if a.total_ms is None else f"{a.total_ms} ms"
    q = a.question
    return [q.id, q.type, a.route or "-", not_found, str(a.citations), focus, total, result]


def _kept_answers(existing: str) -> str:
    if ANSWERS_START not in existing or ANSWERS_END not in existing:
        return _NO_ANSWERS
    kept = existing.split(ANSWERS_START, 1)[1].split(ANSWERS_END, 1)[0].strip()
    return kept or _NO_ANSWERS


def _table(header: list[str], rows: list[list[str]]) -> str:
    def cell(value: str) -> str:
        return value.replace("|", "\\|").replace("\n", " ")

    lines = ["| " + " | ".join(header) + " |", "|" + "|".join("---" for _ in header) + "|"]
    lines += ["| " + " | ".join(cell(v) for v in row) + " |" for row in rows]
    return "\n".join(lines)


def _ratio(part: int, whole: int) -> str:
    percent = f"{part / whole * 100:.0f}%" if whole else "n/a"
    return f"{part}/{whole} ({percent})"


def _sim(outcome: RetrievalOutcome) -> str:
    return "n/a" if outcome.top_similarity is None else f"{outcome.top_similarity:.2f}"


def _clock(seconds: int | None) -> str:
    total = seconds or 0
    return f"{total // 3600:02d}:{total % 3600 // 60:02d}:{total % 60:02d}"
