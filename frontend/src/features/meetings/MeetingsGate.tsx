import { AlertCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Skeleton'
import { useMeetings } from '@/features/meetings/useMeetings'

type MeetingsGateProps = { children: ReactNode }

/** Shows a skeleton while the first load runs, an error with Retry if it fails, otherwise its children. */
export function MeetingsGate({ children }: MeetingsGateProps) {
  const { status, error, retry } = useMeetings()

  if (status === 'loading') {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 p-8" role="status" aria-label="Loading meetings">
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-9 w-40" />
      </div>
    )
  }
  if (status === 'error') {
    return (
      <EmptyState
        icon={AlertCircle}
        title="Could not load meetings"
        text={error ?? undefined}
        className="m-auto"
        action={<Button onClick={retry}>Retry</Button>}
      />
    )
  }
  return children
}
