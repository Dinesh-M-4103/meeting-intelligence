"""Answer evaluation (`--answers`): the full pipeline with the real LLM, one question at a time."""

from dataclasses import dataclass
from pathlib import Path

from app.config import Settings
from app.errors import AppError
from app.ingest.parser import Utterance
from app.rag.ingestion import ingest_meeting
from app.rag.pipeline import RagDeps, build_deps
from app.rag.qa import answer_question
from app.schemas import ChatResponse
from evals.dataset import Question


@dataclass(frozen=True)
class Corpus:
    """The ingested samples. Meeting ids are random, so they are mapped to the sample name."""

    name_by_id: dict[str, str]
    lines_by_name: dict[str, list[Utterance]]


@dataclass(frozen=True)
class AnswerOutcome:
    question: Question
    route: str | None
    not_found: bool | None
    grounded: bool | None
    citations: int
    focus_in_range: (
        bool | None
    )  # specific questions: a cited focus line is inside the expected range
    passed: bool
    total_ms: int | None
    error: str | None = None


def focus_in_range(response: ChatResponse, question: Question, corpus: Corpus) -> bool:
    """True when a citation to the expected meeting has its focus line inside the expected range."""
    if question.from_s is None or question.to_s is None:
        return False
    for citation in response.citations:
        name = corpus.name_by_id.get(citation.meeting_id)
        lines = corpus.lines_by_name.get(name or "", [])
        in_lines = 0 <= citation.focus_utterance_idx < len(lines)
        if name == question.meeting and in_lines:
            start_s = lines[citation.focus_utterance_idx].start_s
            if question.from_s <= start_s <= question.to_s:
                return True
    return False


def judge(question: Question, response: ChatResponse, in_range: bool | None) -> bool:
    """specific: answered and the focus line is in range; aggregate: the insights route answered;
    unanswerable: the answer is "not found"."""
    if question.type == "unanswerable":
        return response.not_found
    if response.not_found:
        return False
    if question.type == "aggregate":
        return response.trace.route == "insights"
    return bool(in_range)


def run_answers(
    questions: list[Question], samples_dir: Path, settings: Settings, data_dir: Path
) -> list[AnswerOutcome]:
    """Ingest the samples into a scratch folder with the real services, then ask every question.

    Needs GEMINI_API_KEY. A question that fails (rate limit, outage) is reported, not fatal.
    """
    deps = build_deps(settings.model_copy(update={"data_dir": data_dir}))
    try:
        corpus = _ingest(samples_dir, deps)
        return [_ask(q, deps, corpus) for q in questions]
    finally:
        deps.repo.close()


def _ingest(samples_dir: Path, deps: RagDeps) -> Corpus:
    names: dict[str, str] = {}
    lines: dict[str, list[Utterance]] = {}
    for path in sorted(samples_dir.glob("*.txt")):
        detail = ingest_meeting(path.read_text(encoding="utf-8"), path.name, deps)
        stored = deps.repo.get_meeting(detail.id)
        assert stored is not None  # ingested a moment ago
        names[detail.id] = path.stem
        lines[path.stem] = stored.utterances
    return Corpus(names, lines)


def _ask(question: Question, deps: RagDeps, corpus: Corpus) -> AnswerOutcome:
    try:
        response = answer_question(question.question, None, [], deps)
    except AppError as error:
        return AnswerOutcome(question, None, None, None, 0, None, False, None, error.code)
    in_range = focus_in_range(response, question, corpus) if question.type == "specific" else None
    return AnswerOutcome(
        question=question,
        route=response.trace.route,
        not_found=response.not_found,
        grounded=response.grounded,
        citations=len(response.citations),
        focus_in_range=in_range,
        passed=judge(question, response, in_range),
        total_ms=response.trace.total_ms,
    )
