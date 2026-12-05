import { AlertTriangle, Info } from 'lucide-react'
import type { Citation } from '@/api'
import { AnswerText } from '@/features/chat/AnswerText'
import { CopyAnswerButton } from '@/features/chat/CopyAnswerButton'
import type { ChatMessage } from '@/features/chat/useChatState'
import { TracePanel } from '@/features/chat/TracePanel'

type MessageProps = {
  message: ChatMessage
  onOpenCitation: (citation: Citation) => void
}

export function Message({ message, onOpenCitation }: MessageProps) {
  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <p className="max-w-[85%] rounded-lg bg-indigo-600 px-4 py-2 text-sm whitespace-pre-wrap text-white dark:bg-indigo-400 dark:text-zinc-950">
          {message.content}
        </p>
      </div>
    )
  }

  const { response } = message
  return (
    <div className="flex flex-col gap-2">
      {response.notFound ? (
        <p className="flex items-start gap-2 text-sm text-zinc-500 italic dark:text-zinc-400">
          <Info size={16} aria-hidden="true" className="mt-1 shrink-0" />
          {message.content}
        </p>
      ) : (
        <AnswerText content={message.content} citations={response.citations} onOpenCitation={onOpenCitation} />
      )}
      {!response.grounded && (
        <p className="flex items-start gap-2 rounded-md bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          <AlertTriangle size={16} aria-hidden="true" className="shrink-0" />
          This answer may not be fully supported by the transcript.
        </p>
      )}
      <div className="flex flex-col items-start gap-1">
        <CopyAnswerButton content={message.content} citations={response.citations} />
        <TracePanel response={response} />
      </div>
    </div>
  )
}
