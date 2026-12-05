import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getErrorMessage, uploadMeeting } from '@/api'
import { useToast } from '@/components/ui/useToast'
import { useMeetings } from '@/features/meetings/useMeetings'

type UploadStatus = 'idle' | 'uploading' | 'error'

/** Uploads a transcript, refreshes the meeting list, then opens the new meeting. `onSuccess` closes the dialog. */
export function useUpload(onSuccess: () => void) {
  const navigate = useNavigate()
  const { refresh } = useMeetings()
  const { showToast } = useToast()
  const [status, setStatus] = useState<UploadStatus>('idle')
  const [error, setError] = useState<string | null>(null)

  const upload = useCallback(
    async (file: File) => {
      setStatus('uploading')
      setError(null)
      try {
        const meeting = await uploadMeeting(file)
        await refresh()
        showToast(`"${meeting.title}" uploaded`, 'success')
        setStatus('idle')
        onSuccess()
        void navigate(`/meetings/${meeting.id}`)
      } catch (e) {
        setError(getErrorMessage(e))
        setStatus('error')
      }
    },
    [refresh, showToast, onSuccess, navigate],
  )

  const reset = useCallback(() => {
    setStatus('idle')
    setError(null)
  }, [])

  return { status, error, upload, reset }
}
