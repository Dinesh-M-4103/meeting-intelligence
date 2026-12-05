import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { transcriptLinkState } from '@/lib/transcriptLink'

/** Returns `open(meetingId, utteranceIdx)`: goes to the meeting page and asks it to show that transcript line. */
export function useOpenTranscriptLine() {
  const navigate = useNavigate()
  return useCallback(
    (meetingId: string, utteranceIdx: number) => {
      void navigate(`/meetings/${encodeURIComponent(meetingId)}`, { state: transcriptLinkState(utteranceIdx) })
    },
    [navigate],
  )
}
