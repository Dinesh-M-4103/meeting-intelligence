"""Builds the numbered sources the LLM answers from, and the citations that point at them.

Everything inside a source is untrusted text (a transcript or text derived from one), so it
is cleaned so that it cannot open or close a <source> tag.
"""

import re
from collections.abc import Sequence
from dataclasses import dataclass

from app.db.repository import Repository
from app.ingest.parser import Utterance, format_timestamp, parse_timestamp
from app.rag.vector_store import SearchHit
from app.schemas import Citation, Insights

_SOURCE_TAG = re.compile(r"<(\s*/?\s*source)", re.IGNORECASE)
_NOTES_TAG = re.compile(r"<(\s*/?\s*notes)", re.IGNORECASE)
INSIGHT_SCORE = 1.0  # an insight points at one exact line, so there is no similarity to report


@dataclass(frozen=True)
class Source:
    citation: Citation
    block: str  # the text shown to the LLM


@dataclass(frozen=True)
class InsightsContext:
    sources: list[Source]
    text: str  # the notes shown to the LLM
    has_content: bool


def rag_sources(hits: Sequence[SearchHit], titles: dict[str, str]) -> list[Source]:
    """One source per retrieved chunk, most similar first. Unknown meetings are skipped."""
    sources: list[Source] = []
    for hit in hits:
        title = titles.get(hit.meeting_id)
        if title is None:
            continue
        ref = f"S{len(sources) + 1}"
        citation = Citation(
            ref=ref,
            meeting_id=hit.meeting_id,
            meeting_title=title,
            start_s=hit.start_s,
            end_s=hit.end_s,
            speakers=hit.speakers,
            text=hit.text,
            score=round(hit.similarity, 4),
            utterance_start=hit.utterance_start,
            utterance_end=hit.utterance_end,
            focus_utterance_idx=hit.utterance_start,
        )
        time = _time_range(hit.start_s, hit.end_s)
        opening = f'<source id="{ref}" meeting="{_attr(title)}" time="{time}">'
        block = f"{opening}\n{_body(hit.text)}\n</source>"
        sources.append(Source(citation, block))
    return sources


def insights_context(repo: Repository, meeting_ids: list[str] | None) -> InsightsContext:
    """Summaries plus every decision, action item and risk of the chosen meetings.

    Items whose timestamp points at a real line become numbered sources; the others are listed
    without a source id.
    """
    sources: list[Source] = []
    sections: list[str] = []
    for record in repo.list_meetings():
        if meeting_ids is not None and record.id not in meeting_ids:
            continue
        stored = repo.get_insights(record.id)
        found = repo.get_meeting(record.id)
        if stored is None or found is None:
            continue
        insights = Insights.model_validate(stored)
        lines = {u.start_s: u for u in reversed(found.utterances)}
        section = _MeetingNotes(record.id, record.title, lines, sources)
        section.add_all(insights)
        if section.has_content():
            sections.append(section.render())
    return InsightsContext(sources, "\n\n".join(sections), bool(sections))


class _MeetingNotes:
    def __init__(
        self, meeting_id: str, title: str, lines: dict[int, Utterance], sources: list[Source]
    ):
        self._meeting_id = meeting_id
        self._title = title
        self._lines = lines
        self._sources = sources  # shared by all meetings, so ids run S1, S2, ... across them
        self._summary = ""
        self._cited: list[str] = []
        self._uncited: list[str] = []

    def add_all(self, insights: Insights) -> None:
        self._summary = insights.summary
        for d in insights.decisions:
            who = f" (said by {d.speaker})" if d.speaker else ""
            self._add("decision", f"{d.text}{who}", d.timestamp)
        for a in insights.action_items:
            self._add("action item", _action_text(a.task, a.owner, a.due), a.timestamp)
        for r in insights.risks:
            who = f" (raised by {r.speaker})" if r.speaker else ""
            self._add("risk or open question", f"{r.text}{who}", r.timestamp)

    def has_content(self) -> bool:
        return bool(self._summary or self._cited or self._uncited)

    def render(self) -> str:
        parts = [f"## Meeting: {_body(self._title)}"]
        if self._summary:
            parts.append(f"Summary: {_body(self._summary)}")
        parts.extend(self._cited)
        if self._uncited:
            parts.append("No transcript moment:")
            parts.extend(self._uncited)
        return "\n".join(parts)

    def _add(self, kind: str, text: str, timestamp: str | None) -> None:
        line = self._line_at(timestamp)
        if line is None:
            self._uncited.append(f"- {kind}: {_body(text)}")
            return
        ref = f"S{len(self._sources) + 1}"
        moment = format_timestamp(line.start_s)
        quoted = f"[{moment}] {line.speaker}: {line.text}"
        citation = Citation(
            ref=ref,
            meeting_id=self._meeting_id,
            meeting_title=self._title,
            start_s=line.start_s,
            end_s=line.start_s,
            speakers=[line.speaker],
            text=quoted,
            score=INSIGHT_SCORE,
            utterance_start=line.idx,
            utterance_end=line.idx,
            focus_utterance_idx=line.idx,
        )
        block = (
            f'<source id="{ref}" kind="{kind}" meeting="{_attr(self._title)}" time="{moment}">\n'
            f"{kind.capitalize()}: {_body(text)}\n"
            f"Transcript line: {_body(quoted)}\n</source>"
        )
        self._sources.append(Source(citation, block))
        self._cited.append(block)

    def _line_at(self, timestamp: str | None) -> Utterance | None:
        if not timestamp:
            return None
        try:
            return self._lines.get(parse_timestamp(timestamp))
        except ValueError:
            return None


def _action_text(task: str, owner: str | None, due: str | None) -> str:
    details = [f"owner: {owner}" if owner else "no owner", f"due: {due}" if due else "no due date"]
    return f"{task} ({'; '.join(details)})"


def _time_range(start_s: int, end_s: int) -> str:
    start, end = format_timestamp(start_s), format_timestamp(end_s)
    return start if start == end else f"{start}\u2013{end}"


def _attr(value: str) -> str:
    return _body(value).replace('"', "'").replace("\n", " ")


def _body(text: str) -> str:
    cleaned = _SOURCE_TAG.sub(_defang, text)
    return _NOTES_TAG.sub(_defang, cleaned)


def _defang(match: re.Match[str]) -> str:
    """Replace the "<" of a source or notes tag with a look-alike so it is no longer a tag."""
    return "\u2039" + match.group(1)
