"""Evaluation metrics over per-question outcomes. Pure functions."""

from dataclasses import dataclass

from evals.dataset import Question

CUTOFFS = (1, 3, 5)


@dataclass(frozen=True)
class RetrievalOutcome:
    question: Question
    predicted_route: str
    rank: int | None  # 1-based rank of the first chunk in the expected range; None = not found
    top_similarity: float | None  # None when no search was run (aggregate questions)
    predicted_not_found: bool | None  # the relevance gate's verdict; None when no search was run
    latency_ms: float | None
    top_chunk: str  # "meeting 00:01:22-00:01:34 (0.51)" for the report


@dataclass(frozen=True)
class RetrievalSummary:
    specific: int
    hit_at: dict[int, float]  # cutoff -> share of specific questions with a hit in the top k
    mrr: float
    not_found_correct: int
    not_found_total: int
    router_correct: int
    router_total: int
    avg_latency_ms: float
    max_latency_ms: float


def is_hit(chunk_meeting: str, chunk_start_s: int, chunk_end_s: int, question: Question) -> bool:
    """A chunk is a hit when it is from the expected meeting and overlaps the expected range."""
    if question.from_s is None or question.to_s is None:
        return False
    return (
        chunk_meeting == question.meeting
        and chunk_start_s <= question.to_s
        and chunk_end_s >= question.from_s
    )


def summarize(
    outcomes: list[RetrievalOutcome], cutoffs: tuple[int, ...] = CUTOFFS
) -> RetrievalSummary:
    specific = [o for o in outcomes if o.question.type == "specific"]
    searched = [o for o in outcomes if o.predicted_not_found is not None]
    latencies = [o.latency_ms for o in outcomes if o.latency_ms is not None]
    return RetrievalSummary(
        specific=len(specific),
        hit_at={
            k: _share(sum(1 for o in specific if o.rank and o.rank <= k), len(specific))
            for k in cutoffs
        },
        mrr=_share(sum(1 / o.rank for o in specific if o.rank), len(specific)),
        not_found_correct=sum(
            1 for o in searched if o.predicted_not_found == (o.question.type == "unanswerable")
        ),
        not_found_total=len(searched),
        router_correct=sum(1 for o in outcomes if o.predicted_route == o.question.route),
        router_total=len(outcomes),
        avg_latency_ms=_share(sum(latencies), len(latencies)),
        max_latency_ms=max(latencies, default=0.0),
    )


def _share(part: float, whole: int) -> float:
    return part / whole if whole else 0.0
