import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { readTranscriptJump, type TranscriptJump } from '@/lib/transcriptLink'

export type MeetingTab = 'insights' | 'transcript'

/**
 * Selected right-panel tab plus the pending "show this transcript line" request from router state.
 * A new jump request switches to the Transcript tab.
 */
export function useTranscriptJump(): { tab: MeetingTab; selectTab: (id: string) => void; jump: TranscriptJump | null } {
  const location = useLocation()
  const jump = readTranscriptJump(location.state, location.key)
  const [tab, setTab] = useState<MeetingTab>('insights')
  const [handledKey, setHandledKey] = useState<string | null>(null)

  if (jump && jump.key !== handledKey) {
    setHandledKey(jump.key)
    setTab('transcript')
  }

  const selectTab = (id: string) => {
    if (id === 'insights' || id === 'transcript') setTab(id)
  }
  return { tab, selectTab, jump }
}
