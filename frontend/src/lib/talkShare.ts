import type { Utterance } from '@/api'

export type SpeakerShare = { speaker: string; words: number; percent: number }

/** Share of spoken words per speaker, highest first (ties keep the order of first appearance). */
export function talkShare(utterances: Utterance[]): SpeakerShare[] {
  const words = new Map<string, number>()
  for (const { speaker, text } of utterances) {
    const count = text.split(/\s+/).filter(Boolean).length
    words.set(speaker, (words.get(speaker) ?? 0) + count)
  }
  const total = [...words.values()].reduce((sum, count) => sum + count, 0)
  if (total === 0) return []
  return [...words]
    .map(([speaker, count]) => ({ speaker, words: count, percent: Math.round((count / total) * 100) }))
    .sort((a, b) => b.words - a.words)
}
