import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import type { ChatRequest, ChatResponse, Meeting } from '@/api'
import { ToastProvider } from '@/components/ui/ToastProvider'
import { ChatProvider } from '@/features/chat/ChatProvider'
import { useChat } from '@/features/chat/useChat'
import { useDeleteMeeting } from '@/features/meetings/useDeleteMeeting'
import { MeetingsContext } from '@/features/meetings/useMeetings'
import type { MeetingsState } from '@/features/meetings/useMeetingsState'

const askQuestion = vi.hoisted(() => vi.fn<(request: ChatRequest) => Promise<ChatResponse>>())
vi.mock('@/api', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/api')>()), askQuestion }))

const meeting = (id: string): Meeting => ({
  id,
  title: `Meeting ${id}`,
  createdAt: new Date().toISOString(),
  durationS: 60,
  speakers: [],
  utteranceCount: 1,
  decisionCount: 0,
  actionItemCount: 0,
  riskCount: 0,
})

function setup(remove: MeetingsState['remove']) {
  const state: MeetingsState = {
    meetings: [meeting('m-1'), meeting('m-2')],
    status: 'ready',
    error: null,
    refresh: () => Promise.resolve(),
    retry: vi.fn(),
    remove,
  }
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter>
      <ToastProvider>
        <MeetingsContext.Provider value={state}>
          <ChatProvider>{children}</ChatProvider>
        </MeetingsContext.Provider>
      </ToastProvider>
    </MemoryRouter>
  )
  return renderHook(
    () => ({
      deleteFirst: useDeleteMeeting(meeting('m-1')),
      first: useChat('m-1'),
      second: useChat('m-2'),
    }),
    { wrapper },
  )
}

describe('useDeleteMeeting and conversations', () => {
  beforeEach(() => {
    askQuestion.mockReset()
    askQuestion.mockResolvedValue({ answer: 'A' } as ChatResponse)
  })

  it('removes the conversation of the deleted meeting and keeps the others', async () => {
    const { result } = setup(() => Promise.resolve())
    act(() => result.current.first.ask('About one'))
    act(() => result.current.second.ask('About two'))
    await waitFor(() => expect(result.current.first.messages).toHaveLength(2))
    await waitFor(() => expect(result.current.second.messages).toHaveLength(2))

    await act(() => result.current.deleteFirst.confirm())

    expect(result.current.first.messages).toEqual([])
    expect(result.current.second.messages).toHaveLength(2)
  })

  it('keeps the conversation when the delete fails', async () => {
    const { result } = setup(() => Promise.reject(new Error('server error')))
    act(() => result.current.first.ask('About one'))
    await waitFor(() => expect(result.current.first.messages).toHaveLength(2))

    await act(() => result.current.deleteFirst.confirm())

    expect(result.current.first.messages).toHaveLength(2)
  })
})
