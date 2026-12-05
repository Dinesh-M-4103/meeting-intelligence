import type { ReactNode } from 'react'
import { ChatContext } from '@/features/chat/useChat'
import { useChatState } from '@/features/chat/useChatState'

type ChatProviderProps = { children: ReactNode }

/** Keeps the conversation alive when navigating between the home and meeting pages. */
export function ChatProvider({ children }: ChatProviderProps) {
  const state = useChatState()
  return <ChatContext.Provider value={state}>{children}</ChatContext.Provider>
}
