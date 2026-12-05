import type { Citation } from '@/api'
import { ChatInput } from '@/features/chat/ChatInput'
import { MessageList } from '@/features/chat/MessageList'
import { NewChatButton } from '@/features/chat/NewChatButton'
import { ScopeToggle } from '@/features/chat/ScopeToggle'
import { SuggestedQuestions } from '@/features/chat/SuggestedQuestions'
import { useChat } from '@/features/chat/useChat'

type ChatPanelProps = {
  /** The open meeting. Omit on the "/ask" page to search all meetings. */
  meetingId?: string
  meetingTitle?: string
  /** Meeting pages only: called when the user switches the scope to "All meetings". */
  onAskAll?: () => void
  onOpenCitation: (citation: Citation) => void
}

export function ChatPanel({ meetingId, meetingTitle, onAskAll, onOpenCitation }: ChatPanelProps) {
  const { messages, loading, error, ask, retry, reset } = useChat(meetingId ?? 'all')

  return (
    <section aria-label="Chat" className="flex min-h-0 flex-1 flex-col">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-zinc-200 p-4 dark:border-zinc-800">
        <h2 className="min-w-0 truncate text-sm font-medium">
          {meetingId ? (meetingTitle ?? 'This meeting') : 'All meetings'}
        </h2>
        <div className="flex items-center gap-2">
          {meetingId && <ScopeToggle thisMeeting onChange={(thisMeeting) => !thisMeeting && onAskAll?.()} />}
          <NewChatButton
            messageCount={messages.length}
            disabled={messages.length === 0 && !loading && !error}
            onReset={reset}
          />
        </div>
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
