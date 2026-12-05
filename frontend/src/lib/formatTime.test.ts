import { formatTime } from '@/lib/formatTime'

describe('formatTime', () => {
  it('formats seconds under an hour as mm:ss', () => {
    expect(formatTime(0)).toBe('00:00')
    expect(formatTime(5)).toBe('00:05')
    expect(formatTime(252)).toBe('04:12')
    expect(formatTime(3599)).toBe('59:59')
  })

  it('formats an hour or more as h:mm:ss', () => {
    expect(formatTime(3600)).toBe('1:00:00')
    expect(formatTime(3725)).toBe('1:02:05')
    expect(formatTime(36000)).toBe('10:00:00')
  })

  it('rounds down fractions and clamps negative values to zero', () => {
    expect(formatTime(61.9)).toBe('01:01')
    expect(formatTime(-4)).toBe('00:00')
  })
})
