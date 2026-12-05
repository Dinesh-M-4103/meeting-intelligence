import { render, screen, waitFor } from '@testing-library/react'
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
}

function renderCard() {
  render(
    <MemoryRouter>
      <ul>
        <MeetingCard meeting={meeting} />
      </ul>
    </MemoryRouter>,
  )
  return screen.getByRole('link', { name: /Incident review/ })
}

describe('MeetingCard', () => {
  it('formats the duration as hours and minutes', () => {
    getMeeting.mockReturnValue(new Promise(() => undefined))

    expect(renderCard().textContent).toContain('1 h 5 min')
  })

  it('uses singular words for a count of one', async () => {
    getMeeting.mockResolvedValue({
      ...meeting,
      utterances: [],
      insights: {
        summary: '',
        decisions: [{ text: 'a', timestamp: null, speaker: null }],
        actionItems: [{ task: 'b', owner: null, due: null, timestamp: null }],
        risks: [{ text: 'c', speaker: null, timestamp: null }],
        topics: [],
      },
    })
    const card = renderCard()

    await waitFor(() => expect(card.textContent).toContain('1 decision · 1 action item · 1 risk'))
  })

  it('still links to the meeting, without counts, when its insights cannot be loaded', async () => {
    getMeeting.mockRejectedValue(new Error('boom'))
    const card = renderCard()

    await waitFor(() => expect(getMeeting).toHaveBeenCalled())
    expect(card.getAttribute('href')).toBe('/meetings/m-1')
    expect(card.textContent).not.toContain('decision')
  })
})
