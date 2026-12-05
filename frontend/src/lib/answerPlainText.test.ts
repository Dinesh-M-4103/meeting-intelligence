import type { Citation } from '@/api'
import { answerPlainText } from '@/lib/answerPlainText'

const citation = (ref: string, speaker: string, startS: number): Citation => ({
  ref,
  meetingId: 'm-1',
  meetingTitle: 'Sprint planning',
  startS,
  endS: startS + 10,
  speakers: [speaker],
  text: `[00:00] ${speaker}: hello`,
  score: 0.8,
  utteranceStart: 3,
  utteranceEnd: 3,
  focusUtteranceIdx: 3,
})

describe('answerPlainText', () => {
  const citations = [citation('S1', 'Arjun', 112), citation('S2', 'Priya', 8)]

  it('replaces each marker with its speaker and time', () => {
    expect(answerPlainText('Arjun owns it [S1].', [{ ...citations[0], text: 'hello' }])).toBe(
      'Arjun owns it (S1 · Arjun · 01:52).',
    )
  })

  it('removes bold marks and separates adjacent markers', () => {
    const text = answerPlainText('**Decision:** 36 points [S1][S2].', [
      { ...citations[0], text: 'x' },
      { ...citations[1], text: 'x' },
    ])

    expect(text).toBe('Decision: 36 points (S1 · Arjun · 01:52) (S2 · Priya · 00:08).')
  })

  it('uses the time of the focus line in the quoted text', () => {
    const chunk: Citation = {
      ...citations[0],
      text: '[00:08] Priya: Hi.\n[00:21] Arjun: I will do it.',
      utteranceStart: 3,
      utteranceEnd: 4,
      focusUtteranceIdx: 4,
    }

    expect(answerPlainText('Done [S1]', [chunk])).toBe('Done (S1 · Arjun · 00:21)')
  })

  it('keeps markers that have no citation and keeps list lines', () => {
    expect(answerPlainText('- one [S9]\n- two', [])).toBe('- one [S9]\n- two')
  })
})
