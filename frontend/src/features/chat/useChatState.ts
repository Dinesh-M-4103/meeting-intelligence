import { useCallback, useRef, useState } from 'react'
import { askQuestion, getErrorMessage, type ChatRequest, type ChatResponse } from '@/api'

export type ChatMessage =
  | { id: number; role: 'user'; content: string }
  | { id: number; role: 'assistant'; content: string; response: ChatResponse }

export type ChatState = {
  messages: ChatMessage[]
  loading: boolean
  error: string | null
  /** Asks a question. `meetingIds: null` searches all meetings. Ignored while an answer is loading. */
  ask: (question: string, meetingIds: string[] | null) => void
  /** Sends the failed question again without adding a second user message. */
  retry: () => void
  /** Starts a new conversation. An answer that is still loading is dropped. */
  reset: () => void
}

const HISTORY_TURNS = 4

/** The conversation: messages, loading and error state. Sends the last 4 turns as history. */
export function useChatState(): ChatState {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const nextId = useRef(0)
  const busy = useRef(false)
  const conversation = useRef(0)
  const failedRequest = useRef<ChatRequest | null>(null)

  const send = useCallback(async (request: ChatRequest) => {
    const mine = conversation.current
    busy.current = true
    setLoading(true)
    setError(null)
    try {
      const response = await askQuestion(request)
      if (mine !== conversation.current) return
      failedRequest.current = null
      const id = nextId.current++
      setMessages((current) => [...current, { id, role: 'assistant', content: response.answer, response }])
    } catch (e) {
      if (mine !== conversation.current) return
      failedRequest.current = request
      setError(getErrorMessage(e))
    } finally {
      if (mine === conversation.current) {
        busy.current = false
        setLoading(false)
      }
    }
  }, [])

  const ask = useCallback(
    (question: string, meetingIds: string[] | null) => {
      if (busy.current) return
      const history = messages.slice(-HISTORY_TURNS).map(({ role, content }) => ({ role, content }))
      const id = nextId.current++
      setMessages((current) => [...current, { id, role: 'user', content: question }])
      void send({ question, meetingIds, history })
    },
    [messages, send],
  )

  const retry = useCallback(() => {
    if (failedRequest.current && !busy.current) void send(failedRequest.current)
  }, [send])

  const reset = useCallback(() => {
    conversation.current += 1
    busy.current = false
    failedRequest.current = null
    setMessages([])
    setLoading(false)
    setError(null)
  }, [])

  return { messages, loading, error, ask, retry, reset }
}
