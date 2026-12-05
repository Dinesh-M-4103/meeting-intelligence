import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import type { Meeting } from '@/api'
import { ToastProvider } from '@/components/ui/ToastProvider'
import { ChatProvider } from '@/features/chat/ChatProvider'
import { MeetingsContext } from '@/features/meetings/useMeetings'
import type { MeetingsState } from '@/features/meetings/useMeetingsState'
import { AskPage } from '@/pages/AskPage'
import { MeetingPage } from '@/pages/MeetingPage'

vi.mock('@/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api')>()),
  checkHealth: () => Promise.resolve({ status: 'ok' }),
  getMeeting: () => new Promise(() => undefined),
}))

const meeting: Meeting = {
  id: 'm-1',
  title: 'Sprint planning',
  createdAt: new Date().toISOString(),
  durationS: 600,
  speakers: ['Priya'],
  utteranceCount: 3,
  decisionCount: 1,
  actionItemCount: 2,
  riskCount: 0,
}

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>
}

function renderApp(path: string, meetings: Meeting[] = [meeting]) {
  const state: MeetingsState = {
    meetings,
    status: 'ready',
    error: null,
    refresh: () => Promise.resolve(),
    retry: vi.fn(),
    remove: () => Promise.resolve(),
  }
  render(
    <MemoryRouter initialEntries={[path]}>
      <ToastProvider>
        <MeetingsContext.Provider value={state}>
          <ChatProvider>
            <Where />
            <Routes>
              <Route path="/ask" element={<AskPage />} />
              <Route path="/meetings/:id" element={<MeetingPage />} />
            </Routes>
          </ChatProvider>
        </MeetingsContext.Provider>
      </ToastProvider>
    </MemoryRouter>,
  )
}

const sidebarWrapper = () => screen.getByRole('complementary', { name: 'Meetings', hidden: true }).parentElement!

describe('page routes', () => {
  beforeEach(() => localStorage.clear())

  it('/meetings/:id starts with the sidebar collapsed', () => {
    renderApp('/meetings/m-1')

    expect(sidebarWrapper().hasAttribute('inert')).toBe(true)
  })

  it('/ask starts with the sidebar open', () => {
    renderApp('/ask')

    expect(sidebarWrapper().hasAttribute('inert')).toBe(false)
  })

  it('"All meetings" on a meeting page goes to /ask', () => {
    renderApp('/meetings/m-1')

    fireEvent.click(screen.getByRole('button', { name: 'All meetings' }))

    expect(screen.getByTestId('where').textContent).toBe('/ask')
    expect(screen.getByRole('heading', { name: 'All meetings', level: 2 })).toBeTruthy()
  })

  it('"This meeting" is offered on meeting pages only', () => {
    renderApp('/ask')

    expect(screen.queryByRole('button', { name: 'This meeting' })).toBeNull()
  })

  it('/ask without meetings asks for an upload instead of showing a chat', () => {
    renderApp('/ask', [])

    expect(screen.getByText('No meetings yet')).toBeTruthy()
    expect(screen.queryByLabelText('Ask a question')).toBeNull()
  })
})
