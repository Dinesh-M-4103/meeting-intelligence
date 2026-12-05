export type TranscriptJump = { idx: number; key: string }

/** Router state that asks the meeting page to open the transcript at one utterance. */
export function transcriptLinkState(idx: number): { jumpToIdx: number } {
  return { jumpToIdx: idx }
}

/** Reads the jump request from router state. `key` is the location key, so repeat clicks re-trigger. */
export function readTranscriptJump(state: unknown, key: string): TranscriptJump | null {
  if (typeof state !== 'object' || state === null || !('jumpToIdx' in state)) return null
  const { jumpToIdx } = state
  return typeof jumpToIdx === 'number' ? { idx: jumpToIdx, key } : null
}
