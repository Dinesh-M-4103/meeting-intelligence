import { MousePointerClick } from 'lucide-react'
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
import { SampleMeetingsButton } from '@/features/welcome/SampleMeetingsButton'
import { WelcomeHero } from '@/features/welcome/WelcomeHero'

export function HomePage() {
  const { meetings, status } = useMeetings()
  const openLine = useOpenTranscriptLine()

  if (status !== 'ready' || meetings.length === 0) {
    return (
      <AppShell>
        <MeetingsGate>
          <WelcomeHero>
            <UploadButton />
            <SampleMeetingsButton />
          </WelcomeHero>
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
