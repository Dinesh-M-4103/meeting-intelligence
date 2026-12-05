import { useCallback, useEffect, useState } from 'react'
import { deleteMeeting, getErrorMessage, listMeetings, type Meeting } from '@/api'
import type { LoadStatus } from '@/lib/loadStatus'

export type MeetingsState = {
  meetings: Meeting[]
  status: LoadStatus
  error: string | null
  /** Reloads the list without showing the loading state. */
  refresh: () => Promise<void>
  /** Reloads the list and shows the loading state (for the Retry button). */
  retry: () => void
  remove: (id: string) => Promise<void>
}

/** Loads the meeting list once and keeps it in sync after uploads and deletes. */
export function useMeetingsState(): MeetingsState {
  const [meetings, setMeetings] = useState<Meeting[]>([])
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(
    () =>
      listMeetings().then(
        (list) => {
          setMeetings(list)
          setError(null)
          setStatus('ready')
        },
        (e: unknown) => {
          setError(getErrorMessage(e))
          setStatus('error')
        },
      ),
    [],
  )

  useEffect(() => {
    void refresh()
  }, [refresh])

  const retry = useCallback(() => {
    setStatus('loading')
    void refresh()
  }, [refresh])

  const remove = useCallback(async (id: string) => {
    await deleteMeeting(id)
    setMeetings((current) => current.filter((meeting) => meeting.id !== id))
  }, [])

  return { meetings, status, error, refresh, retry, remove }
}
