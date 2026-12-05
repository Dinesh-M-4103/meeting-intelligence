import { AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/Button'

type ChatErrorProps = { message: string; onRetry: () => void }

export function ChatError({ message, onRetry }: ChatErrorProps) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-200"
    >
      <AlertCircle size={16} aria-hidden="true" className="mt-1 shrink-0" />
      <div className="flex flex-1 flex-col items-start gap-2">
        <p>{message}</p>
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Retry
        </Button>
      </div>
    </div>
  )
}
