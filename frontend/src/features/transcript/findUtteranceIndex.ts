import type { Utterance } from '@/api'

/** Index of the utterance that is playing at `seconds` (the last one that started at or before it). */
export function findUtteranceIndex(utterances: Utterance[], seconds: number): number {
  const index = utterances.findLastIndex((utterance) => utterance.startS <= seconds)
  return Math.max(index, 0)
}
