"""Checks around the LLM: the question going in, the citations coming out. Pure functions."""

import re
from collections.abc import Sequence

from app.errors import AppError
from app.ingest.parser import Utterance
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


_STOPWORDS = frozenset(
    re.findall(
        r"\w+",
        "a about after all also an and any are as at be because been but by can could did do does  "
        "for from had has have he her his how i if in into is it its just me more my no not of on  "
        "or our out over said say says she so some than that the their them then there these they  "
        "this to up us was we were what when where which who whom why will with would you your",
    )
)
_SENTENCE_BREAK = re.compile(r"(?<=[.!?])\s+|\n+")
_WORD = re.compile(r"\w+")


def _content_words(text: str) -> set[str]:
    return {w for w in _WORD.findall(text.casefold()) if w not in _STOPWORDS}


def sentence_for_ref(answer: str, ref: str) -> str:
    """The sentence (or bullet) of `answer` that cites `ref`, without any citation markers.

    A citation placed after the full stop ("... done. [S1]") belongs to the sentence before it.
    """
    sentences = [s for s in _SENTENCE_BREAK.split(answer) if s.strip()]
    for position, sentence in enumerate(sentences):
        if ref.upper() not in cited_refs(sentence):
            continue
        text = _CITATION_GROUP.sub(" ", sentence)
        if not _content_words(text) and position > 0:
            text = _CITATION_GROUP.sub(" ", sentences[position - 1])
        return text
    return ""


def best_utterance(sentence: str, candidates: Sequence[Utterance]) -> int | None:
    """Idx of the utterance sharing the most content words with `sentence` (speaker name counts).

    Ties, and no overlap at all, go to the earliest utterance. None when there are no candidates.
    """
    wanted = _content_words(sentence)
    best: tuple[int, int] | None = None  # (overlap, idx)
    for utterance in candidates:
        overlap = len(wanted & _content_words(f"{utterance.speaker} {utterance.text}"))
        if best is None or overlap > best[0]:
            best = (overlap, utterance.idx)
    return None if best is None else best[1]
