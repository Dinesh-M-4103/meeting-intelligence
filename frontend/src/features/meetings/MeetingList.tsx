import { AlertCircle, Inbox } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Skeleton'
import { MeetingItem } from '@/features/meetings/MeetingItem'
import { useMeetings } from '@/features/meetings/useMeetings'

type MeetingListProps = { emptyAction?: ReactNode }

export function MeetingList({ emptyAction }: MeetingListProps) {
  const { meetings, status, error, retry } = useMeetings()

  if (status === 'loading') {
    return (
      <div className="flex flex-col gap-2" role="status" aria-label="Loading meetings">
        {[0, 1, 2].map((n) => (
          <div key={n} className="flex flex-col gap-2 p-3">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        ))}
      </div>
    )
  }
  if (status === 'error') {
    return (
      <EmptyState
        icon={AlertCircle}
        title="Could not load meetings"
        text={error ?? undefined}
        action={
          <Button variant="secondary" size="sm" onClick={retry}>
            Retry
          </Button>
        }
      />
    )
  }
  if (meetings.length === 0) {
    return <EmptyState icon={Inbox} title="No meetings yet" text="Upload a transcript to get started" action={emptyAction} />
  }
  return (
    <ul className="flex flex-col gap-1">
      {meetings.map((meeting) => (
        <MeetingItem key={meeting.id} meeting={meeting} />
      ))}
    </ul>
  )
}
