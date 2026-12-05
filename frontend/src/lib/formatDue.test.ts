import { describe, expect, it } from 'vitest'
import { formatDue } from '@/lib/formatDue'

describe('formatDue', () => {
  it('formats an exact date', () => {
    expect(formatDue('2027-01-05')).toBe('Jan 5, 2027')
  })

  it('keeps free text as it is', () => {
    expect(formatDue('next sprint')).toBe('next sprint')
    expect(formatDue('end of month')).toBe('end of month')
  })

  it('keeps an impossible date as text instead of showing Invalid Date', () => {
    expect(formatDue('2026-13-40')).toBe('2026-13-40')
  })
})
