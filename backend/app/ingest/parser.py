"""Transcript parser: raw text in, utterances out. Pure functions, no I/O.

Expected line format: "[HH:MM:SS] Speaker: text" (or "[MM:SS] Speaker: text").
"""

import re
from dataclasses import dataclass, field

EXPECTED_FORMAT_HELP = (
    'Each line should look like "[00:01:23] Speaker: text" (or "[01:23] Speaker: text"), '
    'for example "[00:00:08] Priya: Okay, let\'s get started."'
)
DEFAULT_TITLE = "Untitled meeting"

# Warnings of one kind beyond this are only counted, so a bad 2 MB file cannot flood the logs.
MAX_LISTED_WARNINGS = 10
MAX_SPEAKER_CHARS = 60

_TIMESTAMP = r"\d{1,2}:\d{2}(?::\d{2})?"
# "[timestamp] Speaker: text" – the speaker is everything up to the first colon.
_UTTERANCE_LINE = re.compile(rf"^\[({_TIMESTAMP})\]\s*([^:\[\]]+?)\s*:\s*(.*)$")
# Anything that starts like a timestamp ("[12:3", "[75:10]") but did not match the format above.
_TIMESTAMP_LIKE = re.compile(r"^\[\s*\d{1,3}:\d")
_TITLE_LINE = re.compile(r"^title\s*:\s*(.*)$", re.IGNORECASE)
_SPACES = re.compile(r"\s+")
# Characters with no visible width that \s does not match: the BOM (also when it appears in the
# middle of a file or after leading spaces), zero-width space and word joiner. Copy-pasted
# Teams/Zoom text can contain them, and they would split one speaker into two.
_INVISIBLE = re.compile("[﻿​⁠]")


class ParseError(Exception):
    """The transcript cannot be used. `code` is stable; `message` is safe to show to the user."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass(frozen=True)
class Utterance:
    idx: int
    speaker: str
    start_s: int
    text: str


@dataclass(frozen=True)
class ParsedTranscript:
    title: str
    utterances: list[Utterance]
    warnings: list[str] = field(default_factory=list)


def parse_timestamp(value: str) -> int:
    """Seconds for "MM:SS" or "H:MM:SS"/"HH:MM:SS". Minutes and seconds must be below 60."""
    parts = value.strip().split(":")
    if len(parts) not in (2, 3) or not all(p.isascii() and p.isdigit() for p in parts):
        raise ValueError(f"Not a timestamp: {value!r}. Use MM:SS or HH:MM:SS.")
    *hours, minutes, seconds = (int(p) for p in parts)
    if minutes >= 60 or seconds >= 60:
        raise ValueError(f"Not a timestamp: {value!r}. Minutes and seconds must be below 60.")
    return (hours[0] if hours else 0) * 3600 + minutes * 60 + seconds


def format_timestamp(seconds: float) -> str:
    """ "mm:ss", or "h:mm:ss" from one hour up. Same output as the frontend formatTime."""
    total = max(0, int(seconds))
    hours, rest = divmod(total, 3600)
    minutes, secs = divmod(rest, 60)
    if hours:
        return f"{hours}:{minutes:02d}:{secs:02d}"
    return f"{minutes:02d}:{secs:02d}"


def parse_transcript(text: str, filename: str | None = None) -> ParsedTranscript:
    """Parse a transcript into utterances (one per line) plus a title and warnings.

    Raises ParseError("empty_transcript") for no content and ParseError("invalid_format")
    when no "[time] Speaker: text" line is found.
    """
    lines = _clean(text)
    if not any(lines):
        raise ParseError(
            "empty_transcript",
            "The transcript is empty. Upload a .txt file that contains the meeting text.",
        )

    title_from_text, utterances, warnings = _parse_lines(lines)
    if not utterances:
        raise ParseError(
            "invalid_format", f"No lines in the expected format were found. {EXPECTED_FORMAT_HELP}"
        )
    title = title_from_text or title_from_filename(filename) or DEFAULT_TITLE
    return ParsedTranscript(title=title, utterances=utterances, warnings=warnings)


def title_from_filename(filename: str | None) -> str | None:
    """ "sprint-planning.txt" -> "Sprint Planning". None when nothing usable is left."""
    if not filename:
        return None
    name = re.split(r"[\\/]", filename)[-1]
    stem = name.rsplit(".", 1)[0] if "." in name else name
    words = _SPACES.sub(" ", re.sub(r"[-_]+", " ", stem)).strip().split(" ")
    # Capitalise only the first letter so "INC-2291" keeps its casing.
    return " ".join(word[:1].upper() + word[1:] for word in words if word) or None


def _clean(text: str) -> list[str]:
    """Remove invisible characters, split into lines, trim each and collapse repeated whitespace.

    str.splitlines() treats \\r\\n, \\r, \\n, \\v, \\f and the Unicode separators (U+0085,
    U+2028, U+2029) as line breaks, so no combination of them can hide a timestamp mid-line.
    """
    return [_SPACES.sub(" ", line).strip() for line in _INVISIBLE.sub("", text).splitlines()]


def _parse_lines(lines: list[str]) -> tuple[str | None, list[Utterance], list[str]]:
    title: str | None = None
    seen_content = False
    drafts: list[_Draft] = []
    warnings = _Warnings()
    skipped_before_first: list[int] = []
    last_start: int | None = None
    # True right after a skipped line: the plain lines that follow belong to that skipped line,
    # so they must not be glued onto the previous speaker's utterance.
    after_skipped = False

    for number, line in enumerate(lines, start=1):
        if not line:
            continue
        is_first_content = not seen_content
        seen_content = True

        title_match = _TITLE_LINE.match(line)
        if is_first_content and title_match:
            title = title_match.group(1).strip() or None
            continue

        match = _UTTERANCE_LINE.match(line)
        if match:
            timestamp, speaker, body = match.groups()
            if len(speaker) > MAX_SPEAKER_CHARS:
                warnings.add("malformed", f"Line {number} skipped: the speaker name is too long.")
                after_skipped = True
                continue
            try:
                start_s = parse_timestamp(timestamp)
            except ValueError:
                warnings.add(
                    "malformed", f"Line {number} skipped: [{timestamp}] is not a valid time."
                )
                after_skipped = True
                continue
            if last_start is not None and start_s < last_start:
                warnings.add(
                    "backwards",
                    f"Line {number}: time {format_timestamp(start_s)} is earlier than the "
                    f"previous line ({format_timestamp(last_start)}).",
                )
            # An empty body is allowed here: the speaker's words may follow on the next line.
            drafts.append(_Draft(number, speaker, start_s, [body] if body else []))
            last_start = start_s
            after_skipped = False
        elif _TIMESTAMP_LIKE.match(line):
            warnings.add(
                "malformed", f"Line {number} skipped: it does not match [HH:MM:SS] Speaker: text."
            )
            after_skipped = True
        elif after_skipped:
            warnings.add("orphan", f"Line {number} skipped: it continues a skipped line.")
        elif drafts:
            drafts[-1].parts.append(line)
        else:
            skipped_before_first.append(number)

    utterances: list[Utterance] = []
    for draft in drafts:
        if not draft.parts:
            warnings.add("malformed", f"Line {draft.line} skipped: it has no text.")
            continue
        utterances.append(
            Utterance(
                idx=len(utterances),
                speaker=draft.speaker,
                start_s=draft.start_s,
                text=" ".join(draft.parts),
            )
        )
    found = warnings.finish()
    if skipped_before_first and utterances:
        found.insert(
            0,
            f"Skipped {len(skipped_before_first)} line(s) before the first utterance "
            f"(first one: line {skipped_before_first[0]}).",
        )
    return title, utterances, found


@dataclass
class _Draft:
    """An utterance being built: continuation lines are added to `parts`."""

    line: int
    speaker: str
    start_s: int
    parts: list[str]


class _Warnings:
    """Collects warnings; after MAX_LISTED_WARNINGS of one kind only counts the rest."""

    def __init__(self) -> None:
        self._listed: list[str] = []
        self._extra: dict[str, int] = {}
        self._counts: dict[str, int] = {}

    def add(self, kind: str, message: str) -> None:
        count = self._counts.get(kind, 0) + 1
        self._counts[kind] = count
        if count <= MAX_LISTED_WARNINGS:
            self._listed.append(message)
        else:
            self._extra[kind] = self._extra.get(kind, 0) + 1

    def finish(self) -> list[str]:
        summary = [f"... and {n} more {kind} warning(s)." for kind, n in self._extra.items()]
        return [*self._listed, *summary]
