"""Chunker: groups utterances into chunks for embedding. Pure functions, no I/O.

A chunk is a run of consecutive whole utterances, one per line as "[mm:ss] Speaker: text".
`embed_text` (what the embedding model sees) is a context header plus that text.
"""

import re
from collections.abc import Sequence
from dataclasses import dataclass

from app.ingest.parser import Utterance, format_timestamp

MAX_HEADER_TITLE_CHARS = 80
# Smallest piece an oversized utterance is cut into, so a tiny max_chars still makes progress.
MIN_PART_CHARS = 20

_SENTENCE_BREAK = re.compile(r"(?<=[.!?])\s+")


@dataclass(frozen=True)
class Chunk:
    id: str
    meeting_id: str
    seq: int
    utterance_start: int  # idx of the first utterance in the chunk (inclusive)
    utterance_end: int  # idx of the last utterance in the chunk (inclusive)
    start_s: int  # time of the earliest line in the chunk
    end_s: int  # time of the latest line in the chunk (utterances have no end time)
    speakers: list[str]  # unique, in order of appearance
    text: str  # what the LLM and the UI see
    embed_text: str  # header + text: what the embedding model sees


@dataclass(frozen=True)
class _Piece:
    """One utterance, or one part of an utterance that is too long for a chunk."""

    idx: int
    speaker: str
    start_s: int
    line: str


def chunk_utterances(
    meeting_id: str,
    title: str,
    utterances: Sequence[Utterance],
    max_chars: int,
    overlap_turns: int,
) -> list[Chunk]:
    """Pack utterances into chunks whose embed_text is at most `max_chars` long.

    The next chunk repeats the last `overlap_turns` lines of the previous one, so a question
    and its answer stay together. If the repeated lines leave no room for new text, the
    oldest repeated lines are dropped, so every chunk adds at least one new line.
    """
    if max_chars <= 0:
        raise ValueError("max_chars must be positive")
    if overlap_turns < 0:
        raise ValueError("overlap_turns must not be negative")

    header_title = _header_title(title)
    pieces = [piece for u in utterances for piece in _pieces(header_title, u, max_chars)]

    def fits(candidate: list[_Piece]) -> bool:
        return len(_embed_text(header_title, candidate)) <= max_chars

    chunks: list[Chunk] = []
    position = 0
    overlap: list[_Piece] = []
    while position < len(pieces):
        current = list(overlap)
        while current and not fits([*current, pieces[position]]):
            current.pop(0)
        current.append(pieces[position])
        position += 1
        while position < len(pieces) and fits([*current, pieces[position]]):
            current.append(pieces[position])
            position += 1
        chunks.append(_build_chunk(meeting_id, header_title, len(chunks), current))
        overlap = current[-overlap_turns:] if overlap_turns else []
    return chunks


def _build_chunk(meeting_id: str, title: str, seq: int, pieces: list[_Piece]) -> Chunk:
    starts = [p.start_s for p in pieces]
    return Chunk(
        id=f"{meeting_id}-{seq:04d}",
        meeting_id=meeting_id,
        seq=seq,
        utterance_start=pieces[0].idx,
        utterance_end=pieces[-1].idx,
        start_s=min(starts),
        end_s=max(starts),
        speakers=_speakers(pieces),
        text=_text(pieces),
        embed_text=_embed_text(title, pieces),
    )


def _speakers(pieces: Sequence[_Piece]) -> list[str]:
    return list(dict.fromkeys(p.speaker for p in pieces))


def _text(pieces: Sequence[_Piece]) -> str:
    return "\n".join(p.line for p in pieces)


def _header_title(title: str) -> str:
    one_line = " ".join(title.split())
    if len(one_line) <= MAX_HEADER_TITLE_CHARS:
        return one_line
    return one_line[: MAX_HEADER_TITLE_CHARS - 1].rstrip() + "…"


def _embed_text(title: str, pieces: Sequence[_Piece]) -> str:
    starts = [p.start_s for p in pieces]
    header = (
        f"Meeting: {title} | {format_timestamp(min(starts))}–{format_timestamp(max(starts))}"
        f" | Speakers: {', '.join(_speakers(pieces))}"
    )
    return f"{header}\n{_text(pieces)}"


def _make_piece(utterance: Utterance, text: str) -> _Piece:
    line = f"[{format_timestamp(utterance.start_s)}] {utterance.speaker}: {text}"
    return _Piece(utterance.idx, utterance.speaker, utterance.start_s, line)


def _pieces(title: str, utterance: Utterance, max_chars: int) -> list[_Piece]:
    """The utterance as one piece, or as several if it cannot fit in a chunk on its own."""
    whole = _make_piece(utterance, utterance.text)
    if len(_embed_text(title, [whole])) <= max_chars:
        return [whole]
    # Characters left for text once the header and the "[mm:ss] Speaker: " prefix are paid for.
    overhead = len(_embed_text(title, [_make_piece(utterance, "")]))
    room = max(max_chars - overhead, MIN_PART_CHARS)
    return [_make_piece(utterance, part) for part in _split_text(utterance.text, room)]


def _split_text(text: str, room: int) -> list[str]:
    """Cut text into parts of at most `room` characters: on sentence ends first, then on words.

    A single word longer than `room` is kept whole (the only way a part can exceed `room`).
    """
    parts: list[str] = []
    current = ""
    for sentence in _SENTENCE_BREAK.split(text):
        fragments = [sentence] if len(sentence) <= room else _split_words(sentence, room)
        for fragment in fragments:
            candidate = f"{current} {fragment}" if current else fragment
            if len(candidate) <= room:
                current = candidate
            else:
                parts.append(current)
                current = fragment
    if current:
        parts.append(current)
    return parts


def _split_words(sentence: str, room: int) -> list[str]:
    lines: list[str] = []
    current = ""
    for word in sentence.split():
        candidate = f"{current} {word}" if current else word
        if len(candidate) <= room or not current:
            current = candidate
        else:
            lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines
