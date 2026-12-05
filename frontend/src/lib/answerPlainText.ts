import type { Citation } from '@/api'
import { focusLine } from '@/lib/focusLine'
import { formatTime } from '@/lib/formatTime'

// One or more adjacent markers: "[S1]" or "[S1][S2]".
const MARKERS = /(?:\[S\d+\])+/g
const MARKER = /\[(S\d+)\]/g

/**
 * The answer as plain text for the clipboard: bold marks are removed and each [S1] becomes
 * "(S1 · Arjun · 01:52)", the speaker and time of the cited line. Unknown markers stay as written.
 */
export function answerPlainText(content: string, citations: Citation[]): string {
  const label = (ref: string): string => {
    const citation = citations.find((c) => c.ref === ref)
    if (!citation) return `[${ref}]`
    const line = focusLine(citation)
    return `(${ref} · ${line.speaker} · ${formatTime(line.startS)})`
  }
  return content
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(MARKERS, (group) => Array.from(group.matchAll(MARKER), (m) => label(m[1])).join(' '))
}
