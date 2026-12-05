import re

import pytest

from app.errors import AppError
from app.ingest.parser import Utterance
from app.rag.guardrails import (
    best_utterance,
    cited_refs,
    is_not_found,
    sentence_for_ref,
    strip_invalid_refs,
    validate_question,
)
from app.rag.prompts import NOT_FOUND_MESSAGE


@pytest.mark.parametrize(
    ("answer", "refs"),
    [
        ("Priya agreed [S1].", ["S1"]),
        ("Both [S2][S3] say so.", ["S2", "S3"]),
        ("Both say so [S1, S2].", ["S1", "S2"]),
        ("Both say so [S1; S2] and [ S3 ].", ["S1", "S2", "S3"]),
        ("Lower case [s4].", ["S4"]),
        ("Repeated [S1] and again [S1][S2].", ["S1", "S2"]),
        ("No citation here.", []),
        ("Not a citation [1] or [Source 1] or (S1) or [S].", []),
    ],
)
def test_cited_refs(answer: str, refs: list[str]) -> None:
    assert cited_refs(answer) == refs


def test_strip_invalid_refs_removes_only_unknown_sources() -> None:
    valid = {"S1", "S2"}

    assert strip_invalid_refs("Fact [S1][S9].", valid) == "Fact [S1]."
    assert strip_invalid_refs("Fact [S9].", valid) == "Fact."
    assert strip_invalid_refs("Fact [S1, S9, S2].", valid) == "Fact [S1][S2]."
    assert strip_invalid_refs("Fact [S1; S2] and [s2].", valid) == "Fact [S1][S2] and [S2]."
    assert strip_invalid_refs("Fact one [S7]. Fact two [S2].", valid) == "Fact one. Fact two [S2]."


def test_strip_invalid_refs_keeps_line_breaks() -> None:
    assert strip_invalid_refs("- one [S1]\n- two [S9]", {"S1"}) == "- one [S1]\n- two"


@pytest.mark.parametrize(
    "answer",
    [
        NOT_FOUND_MESSAGE,
        "I couldn\u2019t find that in the meeting transcripts.",
        "  i couldn't find that in the meeting transcripts  ",
        "I couldn't find that in the meeting transcripts. [S1][S2]",
    ],
)
def test_the_not_found_sentence_is_recognised(answer: str) -> None:
    assert is_not_found(answer)


def test_other_answers_are_not_not_found() -> None:
    assert not is_not_found("Priya owns it [S1].")
    partial = "Priya will ship the API [S1]. I couldn't find that in the meeting transcripts."
    assert not is_not_found(partial)
    assert not is_not_found("Sorry. I couldn't find that in the meeting transcripts.")
    assert not is_not_found("I couldn't find the budget, but Tom owns the rollout [S2].")


def test_validate_question_trims_and_collapses_whitespace() -> None:
    assert validate_question("  who   owns\nPLAT-412? ", 100) == "who owns PLAT-412?"


@pytest.mark.parametrize("question", ["", "   ", "\n\t"])
def test_empty_questions_are_invalid(question: str) -> None:
    with pytest.raises(AppError) as error:
        validate_question(question, 100)

    assert (error.value.code, error.value.status) == ("invalid_question", 422)


def test_too_long_questions_are_invalid_and_the_limit_is_inclusive() -> None:
    assert validate_question("x" * 100, 100) == "x" * 100
    with pytest.raises(AppError) as error:
        validate_question("x" * 101, 100)

    assert (error.value.code, error.value.status) == ("invalid_question", 422)
    assert "100" in error.value.message


# --- focus line ---------------------------------------------------------------------


def _words(text: str) -> str:
    return " ".join(re.findall(r"\w+", text))


def test_sentence_for_ref_returns_the_citing_sentence_without_markers() -> None:
    answer = "Priya set 36 points [S1]. Marcus owns the write-up [S2][S3].\n- Tom tests it [S4]"

    assert _words(sentence_for_ref(answer, "S1")) == "Priya set 36 points"
    assert _words(sentence_for_ref(answer, "S3")) == "Marcus owns the write up"
    assert _words(sentence_for_ref(answer, "s4")) == "Tom tests it"
    assert sentence_for_ref(answer, "S9") == ""


def test_a_citation_after_the_full_stop_belongs_to_the_previous_sentence() -> None:
    assert _words(sentence_for_ref("Marcus owns it. [S1]", "S1")) == "Marcus owns it"


LINES = [
    Utterance(4, "Priya", 10, "Okay, let's get started on planning."),
    Utterance(5, "Elena", 20, "I'm nervous about the Postgres upgrade."),
    Utterance(6, "Marcus", 30, "I'll write up the rollback plan by Friday."),
]


def test_best_utterance_picks_the_line_with_the_most_shared_words() -> None:
    assert best_utterance("Marcus will write the rollback plan", LINES) == 6
    assert best_utterance("Elena is nervous about the upgrade", LINES) == 5


def test_best_utterance_ignores_stopwords() -> None:
    # Only "the", "is", "of" and "to" overlap with line 4 and 5; none of them count.
    assert best_utterance("what is the plan of the thing to do", [LINES[1], LINES[0]]) == 5
    assert best_utterance("the is of to", LINES) == 4


def test_best_utterance_breaks_ties_with_the_earliest_line() -> None:
    twins = [Utterance(7, "Tom", 1, "Ship it."), Utterance(8, "Tom", 2, "Ship it.")]

    assert best_utterance("ship it", twins) == 7
    assert best_utterance("nothing in common", LINES) == 4


def test_best_utterance_without_candidates_is_none() -> None:
    assert best_utterance("anything", []) is None
