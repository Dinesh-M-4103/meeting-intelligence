import { AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/Button'

type ApiBannerProps = { onRetry: () => void }

export function ApiBanner({ onRetry }: ApiBannerProps) {
  return (
    <div
      role="alert"
      className="flex shrink-0 items-center gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200"
    >
      <AlertTriangle size={16} aria-hidden="true" className="shrink-0" />
      <p className="flex-1">Cannot reach the server. Check that the backend is running; some features will not work until it is back.</p>
      <Button variant="secondary" size="sm" onClick={onRetry}>
        Retry
      </Button>
    </div>
  )
}
