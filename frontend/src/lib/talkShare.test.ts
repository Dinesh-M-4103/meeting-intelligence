import type { Utterance } from '@/api'
import { talkShare } from '@/lib/talkShare'

const line = (idx: number, speaker: string, text: string): Utterance => ({ idx, speaker, startS: idx * 10, text })

describe('talkShare', () => {
  it('counts words per speaker and sorts from high to low', () => {
    const shares = talkShare([
      line(0, 'Priya', 'one two'),
      line(1, 'Marcus', 'one two three four five six'),
      line(2, 'Priya', 'three four'),
      line(3, 'Elena', 'one two'),
    ])

    expect(shares).toEqual([
      { speaker: 'Marcus', words: 6, percent: 50 },
      { speaker: 'Priya', words: 4, percent: 33 },
      { speaker: 'Elena', words: 2, percent: 17 },
    ])
  })

  it('keeps the order of first appearance for equal word counts', () => {
    const shares = talkShare([line(0, 'Tom', 'a b'), line(1, 'Ana', 'c d')])

    expect(shares.map((s) => s.speaker)).toEqual(['Tom', 'Ana'])
  })

  it('ignores extra whitespace and returns nothing without words', () => {
    expect(talkShare([line(0, 'Tom', '   ')])).toEqual([])
    expect(talkShare([])).toEqual([])
    expect(talkShare([line(0, 'Tom', '  a   b \n c ')])[0].words).toBe(3)
  })
})
