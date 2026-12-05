import { Link } from 'react-router-dom'
import type { Meeting } from '@/api'
import { AvatarStack } from '@/features/meetings/AvatarStack'
import { formatDuration } from '@/lib/formatDuration'
import { relativeDate } from '@/lib/relativeDate'

type MeetingCardProps = { meeting: Meeting }

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`
}

/** One meeting on the home page. The counts come with the meeting list. */
export function MeetingCard({ meeting }: MeetingCardProps) {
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
        <span className="text-xs text-zinc-500 dark:text-zinc-400">
          {plural(meeting.decisionCount, 'decision', 'decisions')} ·{' '}
          {plural(meeting.actionItemCount, 'action item', 'action items')} ·{' '}
          {plural(meeting.riskCount, 'risk', 'risks')}
        </span>
      </Link>
    </li>
  )
}
