import { Link } from 'react-router-dom'
import type { Meeting } from '@/api'
import { Skeleton } from '@/components/ui/Skeleton'
import { AvatarStack } from '@/features/meetings/AvatarStack'
import { useMeeting } from '@/features/meetings/useMeeting'
import { formatDuration } from '@/lib/formatDuration'
import { relativeDate } from '@/lib/relativeDate'

type MeetingCardProps = { meeting: Meeting }

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`
}

/** One meeting on the home page. The insight counts are read from the meeting's own insights. */
export function MeetingCard({ meeting }: MeetingCardProps) {
  const { status, meeting: detail } = useMeeting(meeting.id)
  const insights = detail?.insights

  return (
    <li>
      <Link
        to={`/meetings/${meeting.id}`}
        className="flex h-full flex-col gap-3 rounded-lg border border-zinc-200 bg-white p-4 transition-colors duration-150 ease-out hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800/60"
      >
        <span className="line-clamp-2 text-sm font-medium">{meeting.title}</span>
        <span className="text-xs text-zinc-500 dark:text-zinc-400">
          {relativeDate(meeting.createdAt)} · {formatDuration(meeting.durationS)}
        </span>
        <AvatarStack names={meeting.speakers} />
        {status === 'loading' && <Skeleton className="h-3 w-3/4" />}
        {insights && (
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            {plural(insights.decisions.length, 'decision', 'decisions')} ·{' '}
            {plural(insights.actionItems.length, 'action item', 'action items')} ·{' '}
            {plural(insights.risks.length, 'risk', 'risks')}
          </span>
        )}
      </Link>
    </li>
  )
}
