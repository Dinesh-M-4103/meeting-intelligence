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
  afterEach(() => vi.restoreAllMocks())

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

  it('shows no tooltip until the chip is hovered or focused', () => {
    render(<CitationChip citation={citation} onSelect={vi.fn()} />)

    expect(screen.queryByRole('tooltip')).toBeNull()
    expect(screen.getByRole('button').getAttribute('aria-describedby')).toBeNull()
  })

  it('shows the quoted text in a tooltip on hover and hides it when the pointer leaves', () => {
    render(<CitationChip citation={citation} onSelect={vi.fn()} />)
    const button = screen.getByRole('button')

    fireEvent.mouseEnter(button)

    const tooltip = screen.getByRole('tooltip')
    expect(tooltip.textContent).toContain('Okay, 36 points it is.')
    expect(tooltip.textContent).toContain('Sprint 48 planning')
    expect(button.getAttribute('aria-describedby')).toBe(tooltip.id)

    fireEvent.mouseLeave(button)

    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('renders the tooltip in a fixed portal on <body>, above every panel', () => {
    const { container } = render(<CitationChip citation={citation} onSelect={vi.fn()} />)

    fireEvent.focus(screen.getByRole('button'))

    const tooltip = screen.getByRole('tooltip')
    expect(container.contains(tooltip)).toBe(false)
    expect(tooltip.parentElement).toBe(document.body)
    expect(tooltip.className).toContain('fixed')
    expect(tooltip.className).toContain('z-50')
  })

  it('opens on keyboard focus, closes on blur', () => {
    render(<CitationChip citation={citation} onSelect={vi.fn()} />)
    const button = screen.getByRole('button')

    fireEvent.focus(button)
    expect(screen.getByRole('tooltip')).toBeTruthy()

    fireEvent.blur(button)
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('closes on Escape while focused, and opens again on the next focus', () => {
    render(<CitationChip citation={citation} onSelect={vi.fn()} />)
    const button = screen.getByRole('button')
    fireEvent.focus(button)

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('tooltip')).toBeNull()

    fireEvent.blur(button)
    fireEvent.focus(button)
    expect(screen.getByRole('tooltip')).toBeTruthy()
  })

  it('places the tooltip from the chip position and updates it on scroll', () => {
    const viewport = vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1000)
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(288)
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(80)
    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(800)
    render(<CitationChip citation={citation} onSelect={vi.fn()} />)
    const button = screen.getByRole('button')
    let left = 120
    vi.spyOn(button, 'getBoundingClientRect').mockImplementation(
      () => ({ left, top: 400, right: left + 80, bottom: 424, width: 80, height: 24, x: left, y: 400, toJSON: () => ({}) }),
    )

    fireEvent.focus(button)
    const tooltip = screen.getByRole('tooltip')
    expect(tooltip.style.left).toBe('120px')

    left = 150
    fireEvent.scroll(window)
    expect(tooltip.style.left).toBe('150px')

    left = 990 // the chip is at the right edge: the tooltip shifts left to stay inside
    fireEvent.resize(window)
    expect(tooltip.style.left).toBe(`${1000 - 288 - 8}px`)
    viewport.mockRestore()
  })

  it('closes after a click once the pointer leaves, although the button keeps focus', () => {
    render(<CitationChip citation={citation} onSelect={vi.fn()} />)
    const button = screen.getByRole('button')
    fireEvent.mouseEnter(button)
    fireEvent.focus(button)

    fireEvent.click(button)
    fireEvent.mouseLeave(button)

    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('calls onSelect with the citation when clicked', () => {
    const onSelect = vi.fn()
    render(<CitationChip citation={citation} onSelect={onSelect} />)

    fireEvent.click(screen.getByRole('button'))

    expect(onSelect).toHaveBeenCalledExactlyOnceWith(citation)
  })
})
