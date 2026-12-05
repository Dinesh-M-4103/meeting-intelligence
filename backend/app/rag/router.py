"""Question router: deterministic keyword rules, no LLM. Pure functions."""

import re
from dataclasses import dataclass
from typing import Literal

Route = Literal["insights", "rag", "smalltalk"]

# Matched on the lower-cased question with punctuation turned into spaces ("to-do" -> "to do").
_INSIGHT_RULES: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("decisions", re.compile(r"\b(decid\w*|decisions?|agreed)\b")),
    (
        "action items",
        re.compile(r"\b(action items?|todos?|to dos?|tasks|next steps|follow ups?)\b"),
    ),
    ("risks", re.compile(r"\b(risks?|concerns?|blockers?|open questions?)\b")),
    ("summary", re.compile(r"\b(summary|summari[sz]e|overview|recap)\b")),
    ("topics", re.compile(r"\btopics\b")),
)
_SMALLTALK_WORDS = frozenset(
    [
        "hi",
        "hello",
        "hey",
        "there",
        "thanks",
        "thank",
        "you",
        "thx",
        "ty",
        "cheers",
        "bye",
        "goodbye",
        "good",
        "morning",
        "afternoon",
        "evening",
        "ok",
        "okay",
        "much",
        "so",
        "very",
    ]
)
# A message is small talk only if it also contains one of these, so "good" or "you" alone is not.
_SMALLTALK_ANCHORS = frozenset(
    [
        "hi",
        "hello",
        "hey",
        "thanks",
        "thank",
        "thx",
        "ty",
        "cheers",
        "bye",
        "goodbye",
        "morning",
        "afternoon",
        "evening",
    ]
)


@dataclass(frozen=True)
class RouteDecision:
    route: Route
    reason: str  # shown in the trace, for example "keyword: decisions"


def route(question: str) -> RouteDecision:
    text = normalise(question)
    words = text.split()
    if (
        words
        and all(w in _SMALLTALK_WORDS for w in words)
        and any(w in _SMALLTALK_ANCHORS for w in words)
    ):
        return RouteDecision("smalltalk", "whole message is a greeting or thanks")
    for name, pattern in _INSIGHT_RULES:
        if pattern.search(text):
            return RouteDecision("insights", f"keyword: {name}")
    return RouteDecision("rag", "default: no insights keyword")


def normalise(question: str) -> str:
    return " ".join(re.sub(r"[^\w\s]|_", " ", question.casefold().replace("'", "")).split())
