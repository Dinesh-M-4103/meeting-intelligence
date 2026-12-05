import { useState } from 'react'
import type { Citation } from '@/api'
import { ChatInput } from '@/features/chat/ChatInput'
import { MessageList } from '@/features/chat/MessageList'
import { ScopeToggle } from '@/features/chat/ScopeToggle'
import { SuggestedQuestions } from '@/features/chat/SuggestedQuestions'
import { useChat } from '@/features/chat/useChat'

type ChatPanelProps = {
  /** The open meeting. Omit on the home page to search all meetings. */
  meetingId?: string
  meetingTitle?: string
  onOpenCitation: (citation: Citation) => void
}

export function ChatPanel({ meetingId, meetingTitle, onOpenCitation }: ChatPanelProps) {
  const [thisMeeting, setThisMeeting] = useState(true)
  const scope = meetingId && thisMeeting ? meetingId : 'all'
  const { messages, loading, error, ask, retry } = useChat(scope)

  return (
    <section aria-label="Chat" className="flex min-h-0 flex-1 flex-col">
      <header className="flex shrink-0 items-center justify-between gap-4 border-b border-zinc-200 p-4 dark:border-zinc-800">
        <h2 className="truncate text-sm font-medium">{scope === 'all' ? 'All meetings' : (meetingTitle ?? 'This meeting')}</h2>
        {meetingId && <ScopeToggle thisMeeting={thisMeeting} onChange={setThisMeeting} />}
      </header>
      {messages.length === 0 && !loading ? (
        <SuggestedQuestions onPick={ask} />
      ) : (
        <MessageList messages={messages} loading={loading} error={error} onRetry={retry} onOpenCitation={onOpenCitation} />
      )}
      <ChatInput onSend={ask} disabled={loading} />
    </section>
  )
}
