import { useCallback, useState } from 'react'
import { SAMPLE_TRANSCRIPTS, getErrorMessage, uploadMeeting } from '@/api'
import { useToast } from '@/components/ui/useToast'
import { useMeetings } from '@/features/meetings/useMeetings'

/** Uploads the three bundled sample transcripts one after another, then refreshes the meeting list. */
export function useSampleMeetings() {
  const { refresh } = useMeetings()
  const { showToast } = useToast()
  const [loading, setLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      for (const sample of SAMPLE_TRANSCRIPTS) {
        await uploadMeeting(new File([sample.text], sample.fileName, { type: 'text/plain' }))
      }
      showToast(`Loaded ${SAMPLE_TRANSCRIPTS.length} sample meetings`, 'success')
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      await refresh()
      setLoading(false)
    }
  }, [refresh, showToast])

  return { loading, load }
}
