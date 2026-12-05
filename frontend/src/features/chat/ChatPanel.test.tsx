import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ChatRequest, ChatResponse } from '@/api'
import { ToastProvider } from '@/components/ui/ToastProvider'
import { ChatPanel } from '@/features/chat/ChatPanel'
import { ChatProvider } from '@/features/chat/ChatProvider'

const askQuestion = vi.hoisted(() => vi.fn<(request: ChatRequest) => Promise<ChatResponse>>())
vi.mock('@/api', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/api')>()), askQuestion }))

function answer(text: string): ChatResponse {
  return {
    answer: text,
    citations: [],
    grounded: true,
    notFound: false,
    standaloneQuestion: 'q',
    trace: {
      route: 'rag',
      routeReason: 'default',
      retrievalMs: 1,
      llmMs: 1,
      totalMs: 2,
      chunksConsidered: 1,
      topSimilarity: 0.5,
      promptVersion: '4',
      promptTokens: 1,
      outputTokens: 1,
    },
  }
}

function panel(meetingId?: string, title?: string) {
  return (
    <ToastProvider>
      <ChatProvider>
        <ChatPanel meetingId={meetingId} meetingTitle={title} onAskAll={vi.fn()} onOpenCitation={vi.fn()} />
      </ChatProvider>
    </ToastProvider>
  )
}

/** Renders the same provider again with another scope, like navigating between pages does. */
function setup() {
  const view = render(panel('m-1', 'Meeting one'))
  const goTo = (meetingId?: string, title?: string) => view.rerender(panel(meetingId, title))
  return { goTo }
}

async function ask(question: string, expectedAnswer: string) {
  fireEvent.change(screen.getByLabelText('Ask a question'), { target: { value: question } })
  fireEvent.keyDown(screen.getByLabelText('Ask a question'), { key: 'Enter' })
  await waitFor(() => expect(screen.getByText(expectedAnswer)).toBeTruthy())
}

describe('ChatPanel conversations per scope', () => {
  beforeAll(() => {
    // jsdom does not implement scrolling.
    Element.prototype.scrollIntoView = vi.fn()
  })

  beforeEach(() => {
    askQuestion.mockReset()
    askQuestion.mockImplementation((request) => Promise.resolve(answer(`Answer to ${request.question}`)))
  })

  it('shows the conversation of the meeting that is open', async () => {
    const { goTo } = setup()
    await ask('Question one', 'Answer to Question one')

    goTo('m-2', 'Meeting two')
    expect(screen.queryByText('Question one')).toBeNull()
    expect(screen.getByText('Ask a question, or start with one of these.')).toBeTruthy()
    await ask('Question two', 'Answer to Question two')
    expect(screen.queryByText('Question one')).toBeNull()

    goTo('m-1', 'Meeting one')
    expect(screen.getByText('Question one')).toBeTruthy()
    expect(screen.queryByText('Question two')).toBeNull()
  })

  it('keeps the all-meetings conversation apart from every meeting', async () => {
    const { goTo } = setup()
    await ask('Question one', 'Answer to Question one')

    goTo(undefined)
    expect(screen.getByRole('heading', { name: 'All meetings', level: 2 })).toBeTruthy()
    expect(screen.queryByText('Question one')).toBeNull()
    await ask('Across everything', 'Answer to Across everything')

    goTo('m-1', 'Meeting one')
    expect(screen.getByText('Question one')).toBeTruthy()
    expect(screen.queryByText('Across everything')).toBeNull()
  })

  it('sends history only from the open scope', async () => {
    const { goTo } = setup()
    await ask('Question one', 'Answer to Question one')
    goTo('m-2', 'Meeting two')

    await ask('Question two', 'Answer to Question two')

    expect(askQuestion.mock.calls[1][0]).toMatchObject({ meetingIds: ['m-2'], history: [] })
  })

  it('"New chat" clears only the open scope', async () => {
    const { goTo } = setup()
    await ask('Question one', 'Answer to Question one')
    goTo('m-2', 'Meeting two')
    await ask('Question two', 'Answer to Question two')

    fireEvent.click(screen.getByRole('button', { name: 'New chat' }))
    expect(screen.queryByText('Question two')).toBeNull()

    goTo('m-1', 'Meeting one')
    expect(screen.getByText('Question one')).toBeTruthy()
  })
})
