import { Inbox, MousePointerClick } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { RightPanel } from '@/components/layout/RightPanel'
import { Sidebar } from '@/components/layout/Sidebar'
import { EmptyState } from '@/components/ui/EmptyState'
import { ChatPanel } from '@/features/chat/ChatPanel'
import { MeetingList } from '@/features/meetings/MeetingList'
import { MeetingsGate } from '@/features/meetings/MeetingsGate'
import { useMeetings } from '@/features/meetings/useMeetings'
import { useOpenTranscriptLine } from '@/features/transcript/useOpenTranscriptLine'
import { UploadButton } from '@/features/upload/UploadButton'

/** "/ask" – chat across all meetings. */
export function AskPage() {
  const { meetings } = useMeetings()
  const openLine = useOpenTranscriptLine()

  if (meetings.length === 0) {
    return (
      <AppShell>
        <MeetingsGate>
          <EmptyState
            icon={Inbox}
            title="No meetings yet"
            text="Upload a transcript, then ask questions across all your meetings."
            className="m-auto"
            action={<UploadButton />}
          />
        </MeetingsGate>
      </AppShell>
    )
  }

  return (
    <AppShell
      sidebar={
        <Sidebar title="Meetings" action={<UploadButton variant="secondary" size="sm" />}>
          <MeetingList emptyAction={<UploadButton />} />
        </Sidebar>
      }
      right={
        <RightPanel>
          <EmptyState
            icon={MousePointerClick}
            title="No meeting selected"
            text="Select a meeting to see its insights and transcript."
            className="py-8"
          />
        </RightPanel>
      }
    >
      <ChatPanel onOpenCitation={(citation) => openLine(citation.meetingId, citation.focusUtteranceIdx)} />
    </AppShell>
  )
}
