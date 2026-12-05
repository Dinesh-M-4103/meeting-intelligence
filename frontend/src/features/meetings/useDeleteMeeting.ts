import { useCallback, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getErrorMessage, type Meeting } from '@/api'
import { useToast } from '@/components/ui/useToast'
import { useMeetings } from '@/features/meetings/useMeetings'

/** State for the delete-with-confirm flow of one meeting. Leaves the page if the open meeting is deleted. */
export function useDeleteMeeting(meeting: Meeting) {
  const { remove } = useMeetings()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const { id: openId } = useParams()
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const cancel = useCallback(() => setConfirming(false), [])

  const confirm = useCallback(async () => {
    setDeleting(true)
    try {
      await remove(meeting.id)
      showToast(`"${meeting.title}" deleted`, 'success')
      setConfirming(false)
      if (openId === meeting.id) void navigate('/')
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setDeleting(false)
    }
  }, [meeting, remove, showToast, navigate, openId])

  return { confirming, deleting, ask: () => setConfirming(true), cancel, confirm }
}
