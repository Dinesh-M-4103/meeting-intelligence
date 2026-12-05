import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { Meeting } from '@/api'
import { MeetingCard } from '@/features/meetings/MeetingCard'

const getMeeting = vi.hoisted(() => vi.fn())
vi.mock('@/api', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/api')>()), getMeeting }))

const meeting: Meeting = {
  id: 'm-1',
  title: 'Incident review',
  createdAt: new Date().toISOString(),
  durationS: 3900,
  speakers: ['Ana'],
  utteranceCount: 3,
  decisionCount: 2,
  actionItemCount: 3,
  riskCount: 0,
}

function renderCard(overrides: Partial<Meeting> = {}) {
  render(
    <MemoryRouter>
      <ul>
        <MeetingCard meeting={{ ...meeting, ...overrides }} />
      </ul>
    </MemoryRouter>,
  )
  return screen.getByRole('link', { name: /Incident review/ })
}

describe('MeetingCard', () => {
  beforeEach(() => {
    getMeeting.mockReset()
  })

  it('shows the duration as hours and minutes and the counts that came with the meeting', () => {
    const card = renderCard()

    expect(card.getAttribute('href')).toBe('/meetings/m-1')
    expect(card.textContent).toContain('1 h 5 min')
    expect(card.textContent).toContain('2 decisions · 3 action items · 0 risks')
  })

  it('uses singular words for a count of one', () => {
    const card = renderCard({ decisionCount: 1, actionItemCount: 1, riskCount: 1 })

    expect(card.textContent).toContain('1 decision · 1 action item · 1 risk')
  })

  it('never fetches the meeting: the counts are on the list', () => {
    renderCard()

    expect(getMeeting).not.toHaveBeenCalled()
  })
})
