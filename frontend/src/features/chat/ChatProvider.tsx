import type { ReactNode } from 'react'
import { ChatContext } from '@/features/chat/useChat'
import { useChatState } from '@/features/chat/useChatState'

type ChatProviderProps = { children: ReactNode }

/** Keeps one conversation per scope ("all" and each meeting) alive while navigating between pages. */
export function ChatProvider({ children }: ChatProviderProps) {
  const state = useChatState()
  return <ChatContext.Provider value={state}>{children}</ChatContext.Provider>
}
