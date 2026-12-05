import type { Citation } from '@/api'
import { Spinner } from '@/components/ui/Spinner'
import { ChatError } from '@/features/chat/ChatError'
import { Message } from '@/features/chat/Message'
import type { ChatMessage } from '@/features/chat/useChatState'
import { useAutoScroll } from '@/features/chat/useAutoScroll'

type MessageListProps = {
  messages: ChatMessage[]
  loading: boolean
  error: string | null
  onRetry: () => void
  onOpenCitation: (citation: Citation) => void
}

export function MessageList({ messages, loading, error, onRetry, onOpenCitation }: MessageListProps) {
  const endRef = useAutoScroll(messages.length + (loading ? 1 : 0) + (error ? 1 : 0))

  return (
    <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
      <div role="log" aria-live="polite" className="mx-auto flex w-full max-w-180 min-w-0 flex-col gap-6 p-4 wrap-anywhere">
        {messages.map((message) => (
          <Message key={message.id} message={message} onOpenCitation={onOpenCitation} />
        ))}
        {loading && (
          <p className="flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
            <Spinner label="Waiting for the answer" /> Searching the transcripts…
          </p>
        )}
        {error && <ChatError message={error} onRetry={onRetry} />}
        <div ref={endRef} />
      </div>
    </div>
  )
}
