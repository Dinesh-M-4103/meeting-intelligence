import type { Citation } from '@/api'
import { parseTimestamp } from '@/lib/parseTimestamp'

export type FocusLine = { speaker: string; startS: number }

// One quoted line: "[mm:ss] Speaker: text" (the format the backend puts in Citation.text).
const QUOTED_LINE = /^\[([\d:]+)\] (.+?): /

/**
 * Speaker and time of the transcript line a citation points at (`focusUtteranceIdx`).
 * The quoted text has one line per utterance starting at `utteranceStart`; the parts of a very
 * long utterance repeat its speaker and time, so consecutive repeats count as one utterance.
 * Falls back to the chunk's first speaker and start time when the text cannot be read.
 */
export function focusLine(citation: Citation): FocusLine {
  const fallback = { speaker: citation.speakers[0] ?? 'Unknown', startS: citation.startS }
  const lines = quotedLines(citation.text)
  return lines[citation.focusUtteranceIdx - citation.utteranceStart] ?? fallback
}

function quotedLines(text: string): FocusLine[] {
  const lines: FocusLine[] = []
  for (const raw of text.split('\n')) {
    const match = QUOTED_LINE.exec(raw)
    const startS = match ? parseTimestamp(match[1]) : null
    if (!match || startS === null) continue
    const line = { speaker: match[2], startS }
    const last = lines.at(-1)
    if (!last || last.speaker !== line.speaker || last.startS !== line.startS) lines.push(line)
  }
  return lines
}
