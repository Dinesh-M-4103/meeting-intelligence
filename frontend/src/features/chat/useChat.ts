import { createContext, useCallback, useContext } from 'react'
import type { ChatState } from '@/features/chat/useChatState'

export const ChatContext = createContext<ChatState | null>(null)

/** Scope of a question: "all" for every meeting, otherwise a meeting id. */
export type ChatScope = string

/** The shared conversation, with `ask(question)` bound to the given scope. */
export function useChat(scope: ChatScope) {
  const chat = useContext(ChatContext)
  if (!chat) throw new Error('useChat must be used inside <ChatProvider>')
  const { ask: askIn, messages, loading, error, retry, reset } = chat

  const ask = useCallback(
    (question: string) => askIn(question, scope === 'all' ? null : [scope]),
    [askIn, scope],
  )
  return { messages, loading, error, retry, reset, ask }
}
