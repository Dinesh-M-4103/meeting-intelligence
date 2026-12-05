import { Trash2 } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import type { Meeting } from '@/api'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { AvatarStack } from '@/features/meetings/AvatarStack'
import { useDeleteMeeting } from '@/features/meetings/useDeleteMeeting'
import { cn } from '@/lib/cn'
import { formatTime } from '@/lib/formatTime'
import { relativeDate } from '@/lib/relativeDate'

type MeetingItemProps = { meeting: Meeting }

export function MeetingItem({ meeting }: MeetingItemProps) {
  const { confirming, deleting, ask, cancel, confirm } = useDeleteMeeting(meeting)

  return (
    <li className="group relative">
      <NavLink
        to={`/meetings/${meeting.id}`}
        className={({ isActive }) =>
          cn(
            'flex flex-col gap-2 rounded-md border-l-2 p-3 pr-8 transition-colors duration-150 ease-out',
            isActive
              ? 'border-indigo-600 bg-white dark:border-indigo-400 dark:bg-zinc-800'
              : 'border-transparent hover:bg-zinc-100 dark:hover:bg-zinc-800/60',
          )
        }
      >
        <span className="truncate text-sm font-medium">{meeting.title}</span>
        <span className="flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
          <span>
            {relativeDate(meeting.createdAt)} ·{' '}
            <span className="font-mono tabular-nums">{formatTime(meeting.durationS)}</span>
          </span>
          <AvatarStack names={meeting.speakers} />
        </span>
      </NavLink>
      <Button
        variant="ghost"
        size="sm"
        aria-label={`Delete ${meeting.title}`}
        onClick={ask}
        className="absolute top-2 right-1 px-2 focus-visible:opacity-100 lg:opacity-0 lg:group-hover:opacity-100"
      >
        <Trash2 size={16} aria-hidden="true" />
      </Button>
      <Dialog
        open={confirming}
        onClose={cancel}
        title="Delete this meeting?"
        description={`"${meeting.title}" and its insights will be removed. This cannot be undone.`}
        footer={
          <>
            <Button variant="secondary" onClick={cancel}>
              Cancel
            </Button>
            <Button loading={deleting} onClick={() => void confirm()}>
              Delete
            </Button>
          </>
        }
      />
    </li>
  )
}
