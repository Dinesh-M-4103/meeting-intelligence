"""Checks around the LLM: the question going in, the citations coming out. Pure functions."""

import re

from app.errors import AppError
from app.rag.prompts import NOT_FOUND_MESSAGE

# "[S1]", "[S1, S2]", "[S1; S2]"; "[S1][S2]" is two matches.
_CITATION_GROUP = re.compile(r"\[\s*(S\d+(?:\s*[,;]\s*S\d+)*)\s*\]", re.IGNORECASE)
_REF = re.compile(r"S\d+", re.IGNORECASE)
_NOT_FOUND_KEY = re.sub(r"\W+", " ", NOT_FOUND_MESSAGE.casefold()).strip()


def validate_question(question: str, max_chars: int) -> str:
    """The trimmed question, or AppError("invalid_question") when it is empty or too long."""
    cleaned = " ".join(question.split())
    if not cleaned:
        raise AppError("invalid_question", "Type a question about your meetings.", 422)
    if len(cleaned) > max_chars:
        raise AppError(
            "invalid_question",
            f"The question is too long ({len(cleaned):,} characters; the limit is {max_chars:,}). "
            "Shorten it and try again.",
            422,
        )
    return cleaned


def cited_refs(answer: str) -> list[str]:
    """Source ids used in the answer, upper-case, in order of first use, without repeats."""
    refs: list[str] = []
    for group in _CITATION_GROUP.findall(answer):
        for ref in _REF.findall(group):
            if ref.upper() not in refs:
                refs.append(ref.upper())
    return refs


def strip_invalid_refs(answer: str, valid: set[str]) -> str:
    """Remove citations to sources that were not provided, so the UI never shows a dead link.

    Grouped citations such as "[S1, S2]" are rewritten as "[S1][S2]": the UI shows one chip per
    single marker.
    """

    def keep_valid(match: re.Match[str]) -> str:
        kept = [r.upper() for r in _REF.findall(match.group(1)) if r.upper() in valid]
        return "".join(f"[{ref}]" for ref in kept)

    stripped = _CITATION_GROUP.sub(keep_valid, answer)
    return re.sub(r"[ \t]+([.,;:!?])", r"\1", re.sub(r"[ \t]{2,}", " ", stripped)).strip()


def is_not_found(answer: str) -> bool:
    """True when the whole answer is the fixed not-found sentence (any quote style).

    Citations are ignored. An answer that only mentions the sentence, for example a partial
    answer that says what is missing, is a real answer and is kept.
    """
    without_refs = _CITATION_GROUP.sub(" ", answer.replace("\u2019", "'"))
    return re.sub(r"\W+", " ", without_refs.casefold()).strip() == _NOT_FOUND_KEY
