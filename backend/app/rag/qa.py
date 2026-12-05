"""Question answering: guardrails -> rewrite -> route -> retrieve -> answer -> validate."""

import logging
import time
from dataclasses import dataclass, replace

from app.errors import AppError
from app.rag import prompts
from app.rag.guardrails import (
    best_utterance,
    cited_refs,
    is_not_found,
    sentence_for_ref,
    strip_invalid_refs,
    validate_question,
)
from app.rag.llm import LLMResult
from app.rag.pipeline import RagDeps
from app.rag.prompts import NOT_FOUND_MESSAGE
from app.rag.router import RouteDecision, route
from app.rag.sources import Source, insights_context, rag_sources
from app.schemas import ChatResponse, ChatTurn, Citation, Trace

logger = logging.getLogger(__name__)

SMALLTALK_REPLY = (
    "Hi! Ask me about your meetings: what was decided, who owns what, "
    "or what someone said about a topic."
)
HISTORY_TURNS = 4
HISTORY_TURN_CHARS = 500


@dataclass
class _Usage:
    """Totals over every LLM call made for one question."""

    llm_ms: int = 0
    prompt_tokens: int = 0
    output_tokens: int = 0

    def add(self, result: LLMResult) -> None:
        self.llm_ms += result.latency_ms
        self.prompt_tokens += result.prompt_tokens
        self.output_tokens += result.output_tokens


@dataclass(frozen=True)
class _Context:
    """What the LLM will answer from."""

    sources: list[Source]
    prompt_body: str
    retrieval_ms: int
    considered: int
    top_similarity: float | None


@dataclass(frozen=True)
class _Outcome:
    answer: str
    citations: list[Citation]
    grounded: bool
    not_found: bool


def answer_question(
    question: str, meeting_ids: list[str] | None, history: list[ChatTurn], deps: RagDeps
) -> ChatResponse:
    started = time.perf_counter()
    cleaned = validate_question(question, deps.settings.max_question_chars)
    usage = _Usage()

    greeting = route(cleaned)
    if greeting.route == "smalltalk":
        outcome = _Outcome(SMALLTALK_REPLY, [], True, False)
        return _respond(outcome, cleaned, greeting, _no_context(), usage, started)

    standalone = _standalone_question(cleaned, history, deps, usage)
    decision = route(standalone)
    if decision.route == "insights":
        notes = _insights_context(deps, meeting_ids)
        if notes is not None:
            text = _generate(deps, decision, notes, standalone, usage)
            outcome = _validate(text, notes.sources, deps)
            if not outcome.not_found:
                # The notes (summary, decisions, ...) were extracted from the transcript, and the
                # summary has no transcript line to cite, so a missing citation is not a warning.
                outcome = replace(outcome, grounded=True)
                return _respond(outcome, standalone, decision, notes, usage, started)
            reason = f"{decision.reason}; insights had no answer, used rag"
        else:
            reason = f"{decision.reason}; no insights stored, used rag"
        decision = RouteDecision("rag", reason)
    return _answer_from_chunks(deps, standalone, meeting_ids, decision, usage, started)


def _answer_from_chunks(
    deps: RagDeps,
    question: str,
    meeting_ids: list[str] | None,
    decision: RouteDecision,
    usage: _Usage,
    started: float,
) -> ChatResponse:
    context = _chunk_context(deps, question, meeting_ids)
    if not context.sources:
        outcome = _Outcome(NOT_FOUND_MESSAGE, [], True, True)
        return _respond(outcome, question, decision, context, usage, started)
    text = _generate(deps, decision, context, question, usage)
    return _respond(
        _validate(text, context.sources, deps), question, decision, context, usage, started
    )


def _standalone_question(
    question: str, history: list[ChatTurn], deps: RagDeps, usage: _Usage
) -> str:
    """Rewrite a follow-up into a self-contained question; any failure keeps the original."""
    if not history:
        return question
    turns = "\n".join(
        f"{'User' if turn.role == 'user' else 'Assistant'}: "
        f"{' '.join(turn.content.split())[:HISTORY_TURN_CHARS]}"
        for turn in history[-HISTORY_TURNS:]
    )
    prompt = prompts.build_rewrite_prompt(turns, question)
    try:
        result = deps.llm.generate_text(prompts.REWRITE_SYSTEM, prompt, task="rewrite_question")
    except AppError as error:
        logger.warning("question rewrite failed", extra={"code": error.code})
        return question
    usage.add(result)
    lines = result.text.strip().strip("\"'").splitlines()
    rewritten = " ".join(lines[0].split()) if lines else ""
    if not rewritten or len(rewritten) > deps.settings.max_question_chars:
        return question
    return rewritten


def _chunk_context(deps: RagDeps, question: str, meeting_ids: list[str] | None) -> _Context:
    """Vector search plus the relevance gate: weak matches are not sent to the LLM."""
    started = time.perf_counter()
    hits = deps.store.search(deps.embedder.embed_query(question), deps.settings.top_k, meeting_ids)
    titles = {m.id: m.title for m in deps.repo.list_meetings()}
    relevant = [h for h in hits if h.similarity >= deps.settings.min_relevance]
    sources = rag_sources(relevant, titles)
    return _Context(
        sources=sources,
        prompt_body="\n".join(s.block for s in sources),
        retrieval_ms=_ms_since(started),
        considered=len(hits),
        top_similarity=round(hits[0].similarity, 4) if hits else None,
    )


def _insights_context(deps: RagDeps, meeting_ids: list[str] | None) -> _Context | None:
    """The stored insights of the chosen meetings, or None when there are none."""
    started = time.perf_counter()
    notes = insights_context(deps.repo, meeting_ids)
    if not notes.has_content:
        return None
    return _Context(
        sources=notes.sources,
        prompt_body=notes.text,
        retrieval_ms=_ms_since(started),
        considered=len(notes.sources),
        top_similarity=None,
    )


def _generate(
    deps: RagDeps, decision: RouteDecision, context: _Context, question: str, usage: _Usage
) -> str:
    if decision.route == "insights":
        system = prompts.INSIGHTS_ANSWER_SYSTEM
        prompt = prompts.build_insights_answer_prompt(context.prompt_body, question)
        task = "answer_insights"
    else:
        system = prompts.ANSWER_SYSTEM
        prompt = prompts.build_answer_prompt(context.prompt_body, question)
        task = "answer"
    result = deps.llm.generate_text(system, prompt, task=task)
    usage.add(result)
    return result.text


def _validate(text: str, sources: list[Source], deps: RagDeps) -> _Outcome:
    """Keep only citations to sources we provided; the not-found sentence cancels citations."""
    if is_not_found(text):
        return _Outcome(NOT_FOUND_MESSAGE, [], True, True)
    by_ref = {s.citation.ref: s.citation for s in sources}
    answer = strip_invalid_refs(text, set(by_ref))
    citations = [_with_focus(by_ref[ref], answer, deps) for ref in cited_refs(answer)]
    return _Outcome(answer, citations, bool(citations), False)


def _with_focus(citation: Citation, answer: str, deps: RagDeps) -> Citation:
    """Point the citation at the line of its chunk that best matches the sentence citing it."""
    if citation.utterance_start == citation.utterance_end:
        return citation
    meeting = deps.repo.get_meeting(citation.meeting_id)
    if meeting is None:
        return citation
    in_range = [
        u for u in meeting.utterances if citation.utterance_start <= u.idx <= citation.utterance_end
    ]
    focus = best_utterance(sentence_for_ref(answer, citation.ref), in_range)
    return citation if focus is None else citation.model_copy(update={"focus_utterance_idx": focus})


def _no_context() -> _Context:
    return _Context([], "", 0, 0, None)


def _respond(
    outcome: _Outcome,
    standalone: str,
    decision: RouteDecision,
    context: _Context,
    usage: _Usage,
    started: float,
) -> ChatResponse:
    trace = Trace(
        route=decision.route,
        route_reason=decision.reason,
        retrieval_ms=context.retrieval_ms,
        llm_ms=usage.llm_ms,
        total_ms=_ms_since(started),
        chunks_considered=context.considered,
        top_similarity=context.top_similarity,
        prompt_version=prompts.PROMPT_VERSION,
        prompt_tokens=usage.prompt_tokens,
        output_tokens=usage.output_tokens,
    )
    logger.info(
        "chat answered",
        extra={
            **trace.model_dump(),
            "standalone_question": standalone[:200],
            "grounded": outcome.grounded,
            "not_found": outcome.not_found,
            "citations": len(outcome.citations),
        },
    )
    return ChatResponse(
        answer=outcome.answer,
        citations=outcome.citations,
        grounded=outcome.grounded,
        not_found=outcome.not_found,
        standalone_question=standalone,
        trace=trace,
    )


def _ms_since(started: float) -> int:
    return round((time.perf_counter() - started) * 1000)
