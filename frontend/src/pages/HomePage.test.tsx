import { render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { Meeting, MeetingDetail } from '@/api'
import { ToastProvider } from '@/components/ui/ToastProvider'
import { MeetingsContext } from '@/features/meetings/useMeetings'
import type { MeetingsState } from '@/features/meetings/useMeetingsState'
import { HomePage } from '@/pages/HomePage'

const getMeeting = vi.hoisted(() => vi.fn())
vi.mock('@/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api')>()),
  checkHealth: () => Promise.resolve({ status: 'ok' }),
  getMeeting,
}))

const meeting: Meeting = {
  id: 'm-1',
  title: 'Sprint planning',
  createdAt: new Date().toISOString(),
  durationS: 535,
  speakers: ['Priya', 'Marcus'],
  utteranceCount: 12,
}

function detail(): MeetingDetail {
  return {
    ...meeting,
    utterances: [],
    insights: {
      summary: 's',
      decisions: [{ text: 'a', timestamp: null, speaker: null }],
      actionItems: [
        { task: 'b', owner: null, due: null, timestamp: null },
        { task: 'c', owner: null, due: null, timestamp: null },
      ],
      risks: [],
      topics: [],
    },
  }
}

function renderHome(meetings: Meeting[], status: MeetingsState['status'] = 'ready') {
  const state: MeetingsState = {
    meetings,
    status,
    error: null,
    refresh: () => Promise.resolve(),
    retry: vi.fn(),
    remove: () => Promise.resolve(),
  }
  render(
    <MemoryRouter>
      <ToastProvider>
        <MeetingsContext.Provider value={state}>
          <HomePage />
        </MeetingsContext.Provider>
      </ToastProvider>
    </MemoryRouter>,
  )
}

describe('HomePage', () => {
  beforeEach(() => getMeeting.mockReset())

  it('shows the welcome screen with upload and samples, and a disabled ask button, when there are no meetings', () => {
    renderHome([])

    expect(screen.getByRole('button', { name: /Upload/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Try with sample meetings' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Ask across all meetings' })).toHaveProperty('disabled', true)
    expect(screen.queryByRole('list', { name: 'Meetings' })).toBeNull()
  })

  it('shows a card per meeting with date, duration, speakers and insight counts', async () => {
    getMeeting.mockResolvedValue(detail())
    renderHome([meeting])

    const card = within(screen.getByRole('list', { name: 'Meetings' })).getByRole('link', { name: /Sprint planning/ })
    expect(card.getAttribute('href')).toBe('/meetings/m-1')
    expect(card.textContent).toContain('today · 9 min')
    expect(within(card).getByLabelText('Speakers: Priya, Marcus')).toBeTruthy()
    await waitFor(() => expect(card.textContent).toContain('1 decision · 2 action items · 0 risks'))
  })

  it('hides the sample button and links "Ask across all meetings" to /ask once there are meetings', () => {
    getMeeting.mockResolvedValue(detail())
    renderHome([meeting])

    expect(screen.queryByRole('button', { name: 'Try with sample meetings' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Ask across all meetings' }).getAttribute('href')).toBe('/ask')
  })
})
