import { createContext, useCallback, useContext } from 'react'
import { EMPTY_CONVERSATION, type ChatScope, type ChatState } from '@/features/chat/useChatState'

export const ChatContext = createContext<ChatState | null>(null)

function useChatContext(): ChatState {
  const chat = useContext(ChatContext)
  if (!chat) throw new Error('useChat must be used inside <ChatProvider>')
  return chat
}

/** The conversation of one scope, with `ask`, `retry` and `reset` bound to it. */
export function useChat(scope: ChatScope) {
  const { conversations, ask: askIn, retry: retryIn, reset: resetIn } = useChatContext()
  const { messages, loading, error } = conversations[scope] ?? EMPTY_CONVERSATION

  const ask = useCallback((question: string) => askIn(scope, question), [askIn, scope])
  const retry = useCallback(() => retryIn(scope), [retryIn, scope])
  const reset = useCallback(() => resetIn(scope), [resetIn, scope])
  return { messages, loading, error, retry, reset, ask }
}

/** Removes the conversation of any scope, for example of a meeting that was just deleted. */
export function useResetConversation(): (scope: ChatScope) => void {
  return useChatContext().reset
}
