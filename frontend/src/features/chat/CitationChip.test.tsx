import { fireEvent, render, screen } from '@testing-library/react'
import type { Citation } from '@/api'
import { CitationChip } from '@/features/chat/CitationChip'

const citation: Citation = {
  ref: 'S1',
  meetingId: 'm-1',
  meetingTitle: 'Sprint 48 planning',
  startS: 252,
  endS: 270,
  speakers: ['Priya'],
  text: 'Okay, 36 points it is.',
  score: 0.86,
  utteranceStart: 6,
  utteranceEnd: 6,
  focusUtteranceIdx: 6,
}

describe('CitationChip', () => {
  it('shows the reference, speaker and time', () => {
    render(<CitationChip citation={citation} onSelect={vi.fn()} />)

    expect(screen.getByRole('button').textContent).toBe('S1 · Priya · 04:12')
  })

  it('shows the speaker and time of the focus line, not of the chunk start', () => {
    const chunk: Citation = {
      ...citation,
      speakers: ['Priya', 'Arjun'],
      startS: 8,
      text: '[00:08] Priya: Okay, let us start.\n[00:21] Arjun: I can take the SSO work.',
      utteranceStart: 10,
      utteranceEnd: 11,
      focusUtteranceIdx: 11,
    }
    render(<CitationChip citation={chunk} onSelect={vi.fn()} />)

    expect(screen.getByRole('button').textContent).toBe('S1 · Arjun · 00:21')
  })

  it('puts the quoted text in a tooltip linked to the button', () => {
    render(<CitationChip citation={citation} onSelect={vi.fn()} />)

    const tooltip = screen.getByRole('tooltip')
    expect(tooltip.textContent).toContain('Okay, 36 points it is.')
    expect(screen.getByRole('button').getAttribute('aria-describedby')).toBe(tooltip.id)
  })

  it('calls onSelect with the citation when clicked', () => {
    const onSelect = vi.fn()
    render(<CitationChip citation={citation} onSelect={onSelect} />)

    fireEvent.click(screen.getByRole('button'))

    expect(onSelect).toHaveBeenCalledExactlyOnceWith(citation)
  })
})
