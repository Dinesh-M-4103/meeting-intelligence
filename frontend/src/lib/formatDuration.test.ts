import { formatDuration } from '@/lib/formatDuration'

describe('formatDuration', () => {
  it.each([
    [0, '< 1 min'],
    [29, '< 1 min'],
    [30, '1 min'],
    [535, '9 min'],
    [3540, '59 min'],
    [3600, '1 h'],
    [3900, '1 h 5 min'],
    [3599, '1 h'],
    [7380, '2 h 3 min'],
    [-5, '< 1 min'],
  ])('formats %i seconds as %s', (seconds, expected) => {
    expect(formatDuration(seconds)).toBe(expected)
  })
})
