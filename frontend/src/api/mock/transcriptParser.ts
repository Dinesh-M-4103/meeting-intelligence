import type { Utterance } from '@/api/types'

// "[00:01:23] Speaker: text" – the hours part is optional ("[01:23] ...").
const LINE = /^\[(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\]\s*([^:]+?):\s*(.+)$/

/** Parses "[HH:MM:SS] Speaker: text" lines. Lines without a timestamp continue the previous utterance. */
export function parseTranscript(text: string): Utterance[] {
  const utterances: Utterance[] = []
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    const match = LINE.exec(line)
    if (match) {
      const startS = Number(match[1] ?? 0) * 3600 + Number(match[2]) * 60 + Number(match[3])
      utterances.push({ idx: utterances.length, speaker: match[4], startS, text: match[5] })
    } else if (line) {
      const last = utterances.at(-1)
      if (last) last.text += ` ${line}`
    }
  }
  return utterances
}
