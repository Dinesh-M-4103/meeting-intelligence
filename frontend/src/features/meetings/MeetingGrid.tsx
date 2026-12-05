import type { Meeting } from '@/api'
import { MeetingCard } from '@/features/meetings/MeetingCard'

type MeetingGridProps = { meetings: Meeting[] }

export function MeetingGrid({ meetings }: MeetingGridProps) {
  return (
    <ul aria-label="Meetings" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {meetings.map((meeting) => (
        <MeetingCard key={meeting.id} meeting={meeting} />
      ))}
    </ul>
  )
}
