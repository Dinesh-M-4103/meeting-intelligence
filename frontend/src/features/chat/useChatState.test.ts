import { act, renderHook, waitFor } from '@testing-library/react'
import type { ChatRequest, ChatResponse } from '@/api'
import { useChatState } from '@/features/chat/useChatState'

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

describe('useChatState.reset', () => {
  beforeEach(() => askQuestion.mockReset())

  it('clears the conversation and the error', async () => {
    askQuestion.mockResolvedValueOnce(response('A1'))
    const { result } = renderHook(() => useChatState())
    act(() => result.current.ask('Q1', null))
    await waitFor(() => expect(result.current.messages).toHaveLength(2))

    act(() => result.current.reset())

    expect(result.current.messages).toEqual([])
    expect(result.current.error).toBeNull()
    expect(result.current.loading).toBe(false)
  })

  it('drops an answer that arrives after the reset and allows a new question', async () => {
    let resolveLate: (value: ChatResponse) => void = () => undefined
    askQuestion.mockReturnValueOnce(new Promise<ChatResponse>((resolve) => (resolveLate = resolve)))
    const { result } = renderHook(() => useChatState())
    act(() => result.current.ask('Old question', null))
    expect(result.current.loading).toBe(true)

    act(() => result.current.reset())
    expect(result.current.loading).toBe(false)
    askQuestion.mockResolvedValueOnce(response('Fresh answer'))
    act(() => result.current.ask('New question', null))
    await waitFor(() => expect(result.current.messages).toHaveLength(2))
    await act(() => {
      resolveLate(response('Late answer'))
      return Promise.resolve()
    })

    expect(result.current.messages.map((m) => m.content)).toEqual(['New question', 'Fresh answer'])
    expect(result.current.loading).toBe(false)
  })

  it('sends no history from before the reset', async () => {
    askQuestion.mockResolvedValue(response('A'))
    const { result } = renderHook(() => useChatState())
    act(() => result.current.ask('Q1', null))
    await waitFor(() => expect(result.current.messages).toHaveLength(2))
    act(() => result.current.reset())

    act(() => result.current.ask('Q2', null))
    await waitFor(() => expect(askQuestion).toHaveBeenCalledTimes(2))

    expect(askQuestion.mock.calls[1][0].history).toEqual([])
  })
})
