import { act, renderHook, waitFor } from '@testing-library/react'
import type { ChatRequest, ChatResponse } from '@/api'
import { EMPTY_CONVERSATION, useChatState } from '@/features/chat/useChatState'

const askQuestion = vi.hoisted(() => vi.fn<(request: ChatRequest) => Promise<ChatResponse>>())
vi.mock('@/api', () => ({ askQuestion, getErrorMessage: (e: unknown) => String(e) }))

function response(answer: string): ChatResponse {
  return {
    answer,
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

const texts = (state: ReturnType<typeof useChatState>, scope: string) =>
  (state.conversations[scope] ?? EMPTY_CONVERSATION).messages.map((m) => m.content)

describe('useChatState: one conversation per scope', () => {
  beforeEach(() => {
    askQuestion.mockReset()
  })

  it('keeps the conversations of different scopes apart', async () => {
    askQuestion.mockImplementation((request) => Promise.resolve(response(`A to ${request.question}`)))
    const { result } = renderHook(() => useChatState())

    act(() => result.current.ask('m-1', 'Q1'))
    await waitFor(() => expect(texts(result.current, 'm-1')).toHaveLength(2))
    act(() => result.current.ask('all', 'Q2'))
    await waitFor(() => expect(texts(result.current, 'all')).toHaveLength(2))

    expect(texts(result.current, 'm-1')).toEqual(['Q1', 'A to Q1'])
    expect(texts(result.current, 'all')).toEqual(['Q2', 'A to Q2'])
    expect(texts(result.current, 'm-2')).toEqual([])
  })

  it('scopes the request: one meeting id, or null for all meetings', async () => {
    askQuestion.mockResolvedValue(response('A'))
    const { result } = renderHook(() => useChatState())

    act(() => result.current.ask('m-1', 'Q1'))
    await waitFor(() => expect(texts(result.current, 'm-1')).toHaveLength(2))
    act(() => result.current.ask('all', 'Q2'))
    await waitFor(() => expect(askQuestion).toHaveBeenCalledTimes(2))

    expect(askQuestion.mock.calls[0][0].meetingIds).toEqual(['m-1'])
    expect(askQuestion.mock.calls[1][0].meetingIds).toBeNull()
  })

  it('sends history only from the current scope, never from another one', async () => {
    askQuestion.mockResolvedValue(response('A'))
    const { result } = renderHook(() => useChatState())
    act(() => result.current.ask('m-1', 'About meeting one'))
    await waitFor(() => expect(texts(result.current, 'm-1')).toHaveLength(2))

    act(() => result.current.ask('m-2', 'About meeting two'))
    await waitFor(() => expect(texts(result.current, 'm-2')).toHaveLength(2))
    act(() => result.current.ask('m-2', 'Follow-up'))
    await waitFor(() => expect(askQuestion).toHaveBeenCalledTimes(3))

    expect(askQuestion.mock.calls[1][0].history).toEqual([])
    expect(askQuestion.mock.calls[2][0].history).toEqual([
      { role: 'user', content: 'About meeting two' },
      { role: 'assistant', content: 'A' },
    ])
  })

  it('sends at most the last 4 turns of the scope', async () => {
    askQuestion.mockResolvedValue(response('A'))
    const { result } = renderHook(() => useChatState())
    for (const question of ['Q1', 'Q2', 'Q3']) {
      act(() => result.current.ask('m-1', question))
      await waitFor(() => expect(result.current.conversations['m-1'].loading).toBe(false))
    }

    act(() => result.current.ask('m-1', 'Q4'))
    await waitFor(() => expect(askQuestion).toHaveBeenCalledTimes(4))

    expect(askQuestion.mock.calls[3][0].history.map((turn) => turn.content)).toEqual(['Q2', 'A', 'Q3', 'A'])
  })

  it('lets two scopes wait for an answer at the same time, but not one scope twice', () => {
    askQuestion.mockReturnValue(new Promise(() => undefined))
    const { result } = renderHook(() => useChatState())

    act(() => result.current.ask('m-1', 'Q1'))
    act(() => result.current.ask('m-1', 'ignored'))
    act(() => result.current.ask('m-2', 'Q2'))

    expect(askQuestion).toHaveBeenCalledTimes(2)
    expect(texts(result.current, 'm-1')).toEqual(['Q1'])
    expect(result.current.conversations['m-1'].loading).toBe(true)
    expect(result.current.conversations['m-2'].loading).toBe(true)
  })

  it('keeps an error and retries in its own scope only', async () => {
    askQuestion.mockRejectedValueOnce(new Error('down'))
    const { result } = renderHook(() => useChatState())
    act(() => result.current.ask('m-1', 'Q1'))
    await waitFor(() => expect(result.current.conversations['m-1'].error).not.toBeNull())

    expect(result.current.conversations['m-2']).toBeUndefined()
    askQuestion.mockResolvedValueOnce(response('Recovered'))
    act(() => result.current.retry('m-2'))
    expect(askQuestion).toHaveBeenCalledTimes(1)
    act(() => result.current.retry('m-1'))
    await waitFor(() => expect(texts(result.current, 'm-1')).toEqual(['Q1', 'Recovered']))
    expect(result.current.conversations['m-1'].error).toBeNull()
  })
})

describe('useChatState.reset', () => {
  beforeEach(() => {
    askQuestion.mockReset()
  })

  it('clears only the given scope', async () => {
    askQuestion.mockResolvedValue(response('A'))
    const { result } = renderHook(() => useChatState())
    act(() => result.current.ask('m-1', 'Q1'))
    await waitFor(() => expect(texts(result.current, 'm-1')).toHaveLength(2))
    act(() => result.current.ask('all', 'Q2'))
    await waitFor(() => expect(texts(result.current, 'all')).toHaveLength(2))

    act(() => result.current.reset('m-1'))

    expect(result.current.conversations['m-1']).toBeUndefined()
    expect(texts(result.current, 'all')).toEqual(['Q2', 'A'])
  })

  it('drops an answer that arrives after the reset and allows a new question', async () => {
    let resolveLate: (value: ChatResponse) => void = () => undefined
    askQuestion.mockReturnValueOnce(new Promise<ChatResponse>((resolve) => (resolveLate = resolve)))
    const { result } = renderHook(() => useChatState())
    act(() => result.current.ask('m-1', 'Old question'))
    expect(result.current.conversations['m-1'].loading).toBe(true)

    act(() => result.current.reset('m-1'))
    askQuestion.mockResolvedValueOnce(response('Fresh answer'))
    act(() => result.current.ask('m-1', 'New question'))
    await waitFor(() => expect(texts(result.current, 'm-1')).toHaveLength(2))
    await act(() => {
      resolveLate(response('Late answer'))
      return Promise.resolve()
    })

    expect(texts(result.current, 'm-1')).toEqual(['New question', 'Fresh answer'])
    expect(result.current.conversations['m-1'].loading).toBe(false)
  })

  it('does not touch an answer that is loading in another scope', async () => {
    let resolveOther: (value: ChatResponse) => void = () => undefined
    askQuestion.mockReturnValueOnce(new Promise<ChatResponse>((resolve) => (resolveOther = resolve)))
    const { result } = renderHook(() => useChatState())
    act(() => result.current.ask('m-2', 'Waiting'))

    act(() => result.current.reset('m-1'))
    await act(() => {
      resolveOther(response('Arrived'))
      return Promise.resolve()
    })

    expect(texts(result.current, 'm-2')).toEqual(['Waiting', 'Arrived'])
  })

  it('sends no history from before the reset', async () => {
    askQuestion.mockResolvedValue(response('A'))
    const { result } = renderHook(() => useChatState())
    act(() => result.current.ask('m-1', 'Q1'))
    await waitFor(() => expect(texts(result.current, 'm-1')).toHaveLength(2))
    act(() => result.current.reset('m-1'))

    act(() => result.current.ask('m-1', 'Q2'))
    await waitFor(() => expect(askQuestion).toHaveBeenCalledTimes(2))

    expect(askQuestion.mock.calls[1][0].history).toEqual([])
  })
})
