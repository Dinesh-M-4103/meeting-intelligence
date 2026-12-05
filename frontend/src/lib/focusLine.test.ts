import type { Citation } from '@/api'
import { focusLine } from '@/lib/focusLine'

const citation: Citation = {
  ref: 'S1',
  meetingId: 'm-1',
  meetingTitle: 'Sprint planning',
  startS: 8,
  endS: 41,
  speakers: ['Priya', 'Marcus'],
  text: "[00:08] Priya: Okay, let's get started.\n[00:21] Arjun: I can take the SSO work.\n[00:41] Marcus: Fine.",
  score: 0.7,
  utteranceStart: 10,
  utteranceEnd: 12,
  focusUtteranceIdx: 11,
}

describe('focusLine', () => {
  it('returns the speaker and time of the focus line, not of the first line', () => {
    expect(focusLine(citation)).toEqual({ speaker: 'Arjun', startS: 21 })
  })

  it('counts the parts of a long utterance as one line', () => {
    const split = { ...citation, text: `[00:08] Priya: part one\n[00:08] Priya: part two\n${citation.text.split('\n')[1]}`, focusUtteranceIdx: 11 }

    expect(focusLine(split)).toEqual({ speaker: 'Arjun', startS: 21 })
  })

  it('falls back to the first speaker and start time when the text is not quoted lines', () => {
    expect(focusLine({ ...citation, text: 'Okay, 36 points it is.' })).toEqual({ speaker: 'Priya', startS: 8 })
  })
})
