import { FileText, Lightbulb } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { RightPanel } from '@/components/layout/RightPanel'
import { Sidebar } from '@/components/layout/Sidebar'
import type { TabItem } from '@/components/ui/Tabs'
import { ChatPanel } from '@/features/chat/ChatPanel'
import { InsightsPanel } from '@/features/insights/InsightsPanel'
import { MeetingList } from '@/features/meetings/MeetingList'
import { useMeeting } from '@/features/meetings/useMeeting'
import { findUtteranceIndex } from '@/features/transcript/findUtteranceIndex'
import { TranscriptView } from '@/features/transcript/TranscriptView'
import { useOpenTranscriptLine } from '@/features/transcript/useOpenTranscriptLine'
import { useTranscriptJump } from '@/features/transcript/useTranscriptJump'
import { UploadButton } from '@/features/upload/UploadButton'

const TABS: TabItem[] = [
  { id: 'insights', label: 'Insights', icon: Lightbulb },
  { id: 'transcript', label: 'Transcript', icon: FileText },
]

export function MeetingPage() {
  const { id = '' } = useParams()
  const { status, error, meeting, retry } = useMeeting(id)
  const { tab, selectTab, jump } = useTranscriptJump()
  const openLine = useOpenTranscriptLine()
  const navigate = useNavigate()

  return (
    <AppShell
      sidebarDefaultCollapsed
      sidebar={
        <Sidebar title="Meetings" action={<UploadButton variant="secondary" size="sm" />}>
          <MeetingList emptyAction={<UploadButton />} />
        </Sidebar>
      }
      right={
        <RightPanel tabs={{ items: TABS, value: tab, onChange: selectTab }}>
          {tab === 'insights' ? (
            <InsightsPanel
              status={status}
              error={error}
              insights={meeting?.insights ?? null}
              meetingTitle={meeting?.title}
              utterances={meeting?.utterances ?? null}
              onRetry={retry}
              onOpenTimestamp={(seconds) =>
                meeting && openLine(meeting.id, findUtteranceIndex(meeting.utterances, seconds))
              }
            />
          ) : (
            <TranscriptView
              status={status}
              error={error}
              utterances={meeting?.utterances ?? null}
              jump={jump}
              onRetry={retry}
            />
          )}
        </RightPanel>
      }
    >
      <ChatPanel
        meetingId={id}
        meetingTitle={meeting?.title}
        onAskAll={() => void navigate('/ask')}
        onOpenCitation={(citation) => openLine(citation.meetingId, citation.focusUtteranceIdx)}
      />
    </AppShell>
  )
}
