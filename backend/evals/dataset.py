"""The evaluation questions: loading and validation. Pure, no I/O besides reading the file."""

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

QuestionType = Literal["specific", "aggregate", "unanswerable"]
_TYPES = ("specific", "aggregate", "unanswerable")
_ROUTES = ("rag", "insights")


@dataclass(frozen=True)
class Question:
    id: str
    type: QuestionType
    question: str
    route: str  # the route the router should choose
    meeting: str | None = None  # sample file name without ".txt" (specific questions)
    from_s: int | None = None  # where the answer is: first second of the expected range
    to_s: int | None = None  # last second of the expected range
    note: str = ""


def parse_clock(value: str) -> int:
    """ "00:01:22" or "01:22" as seconds."""
    parts = [int(part) for part in value.split(":")]
    if not 2 <= len(parts) <= 3:
        raise ValueError(f"not a timestamp: {value!r}")
    seconds = 0
    for part in parts:
        seconds = seconds * 60 + part
    return seconds


def _to_question(row: dict, line: int) -> Question:
    try:
        kind, route = row["type"], row["route"]
        if kind not in _TYPES or route not in _ROUTES:
            raise ValueError(f"unknown type {kind!r} or route {route!r}")
        question = Question(row["id"], kind, row["question"], route, note=row.get("note", ""))
        if kind != "specific":
            return question
        from_s, to_s = parse_clock(row["from"]), parse_clock(row["to"])
        if from_s > to_s:
            raise ValueError("'from' is after 'to'")
        return Question(
            question.id, kind, question.question, route, row["meeting"], from_s, to_s, question.note
        )
    except (KeyError, ValueError) as error:
        raise ValueError(f"questions line {line}: {error}") from error


def load_questions(path: Path) -> list[Question]:
    """Read a .jsonl file (one question per line); a bad line raises ValueError with its number."""
    questions: list[Question] = []
    for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
        if line.strip():
            questions.append(_to_question(json.loads(line), number))
    ids = [q.id for q in questions]
    if len(ids) != len(set(ids)):
        raise ValueError("question ids must be unique")
    return questions
