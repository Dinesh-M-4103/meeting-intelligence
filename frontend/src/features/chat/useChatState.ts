import { useCallback, useRef, useState } from 'react'
import { askQuestion, getErrorMessage, type ChatRequest, type ChatResponse } from '@/api'

export type ChatMessage =
  | { id: number; role: 'user'; content: string }
  | { id: number; role: 'assistant'; content: string; response: ChatResponse }

/** One conversation: the messages of a scope plus its loading and error state. */
export type Conversation = {
  messages: ChatMessage[]
  loading: boolean
  error: string | null
}

/** "all" for every meeting, otherwise a meeting id. */
export type ChatScope = string

export type ChatState = {
  /** The conversation of each scope that has one; a scope that is missing has not been used yet. */
  conversations: Record<ChatScope, Conversation>
  /** Asks a question in a scope. Ignored while that scope is still waiting for an answer. */
  ask: (scope: ChatScope, question: string) => void
  /** Sends the failed question of a scope again without adding a second user message. */
  retry: (scope: ChatScope) => void
  /** Removes the conversation of a scope. An answer that is still loading for it is dropped. */
  reset: (scope: ChatScope) => void
}

const HISTORY_TURNS = 4

export const EMPTY_CONVERSATION: Conversation = { messages: [], loading: false, error: null }

/**
 * The conversations, one per scope, so each meeting (and "all meetings") keeps its own.
 * The history sent with a question comes only from the conversation of that scope.
 */
export function useChatState(): ChatState {
  const [conversations, setConversations] = useState<Record<ChatScope, Conversation>>({})
  const nextId = useRef(0)
  const busy = useRef(new Set<ChatScope>())
  const failedRequests = useRef(new Map<ChatScope, ChatRequest>())
  // Bumped by reset, so a request that was started before it can tell that it is out of date.
  const generations = useRef(new Map<ChatScope, number>())

  const generation = (scope: ChatScope) => generations.current.get(scope) ?? 0

  const update = useCallback((scope: ChatScope, change: (current: Conversation) => Conversation) => {
    setConversations((all) => ({ ...all, [scope]: change(all[scope] ?? EMPTY_CONVERSATION) }))
  }, [])

  const send = useCallback(
    async (scope: ChatScope, request: ChatRequest) => {
      const mine = generation(scope)
      busy.current.add(scope)
      update(scope, (c) => ({ ...c, loading: true, error: null }))
      try {
        const response = await askQuestion(request)
        if (mine !== generation(scope)) return
        failedRequests.current.delete(scope)
        const id = nextId.current++
        update(scope, (c) => ({
          ...c,
          messages: [...c.messages, { id, role: 'assistant', content: response.answer, response }],
        }))
      } catch (e) {
        if (mine !== generation(scope)) return
        failedRequests.current.set(scope, request)
        update(scope, (c) => ({ ...c, error: getErrorMessage(e) }))
      } finally {
        if (mine === generation(scope)) {
          busy.current.delete(scope)
          update(scope, (c) => ({ ...c, loading: false }))
        }
      }
    },
    [update],
  )

  const ask = useCallback(
    (scope: ChatScope, question: string) => {
      if (busy.current.has(scope)) return
      const messages = conversations[scope]?.messages ?? []
      const history = messages.slice(-HISTORY_TURNS).map(({ role, content }) => ({ role, content }))
      const id = nextId.current++
      update(scope, (c) => ({ ...c, messages: [...c.messages, { id, role: 'user', content: question }] }))
      void send(scope, { question, meetingIds: scope === 'all' ? null : [scope], history })
    },
    [conversations, send, update],
  )

  const retry = useCallback(
    (scope: ChatScope) => {
      const failed = failedRequests.current.get(scope)
      if (failed && !busy.current.has(scope)) void send(scope, failed)
    },
    [send],
  )

  const reset = useCallback((scope: ChatScope) => {
    generations.current.set(scope, generation(scope) + 1)
    busy.current.delete(scope)
    failedRequests.current.delete(scope)
    setConversations((all) => {
      const rest = { ...all }
      delete rest[scope]
      return rest
    })
  }, [])

  return { conversations, ask, retry, reset }
}
