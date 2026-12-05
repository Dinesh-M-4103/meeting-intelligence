import { useCallback, useEffect, useState } from 'react'
import { getErrorMessage, getMeeting, type MeetingDetail } from '@/api'
import type { LoadStatus } from '@/lib/loadStatus'

type Result = { id: string; meeting: MeetingDetail | null; error: string | null }

export type MeetingResource = {
  status: LoadStatus
  error: string | null
  meeting: MeetingDetail | null
  retry: () => void
}

/** Loads one meeting (transcript + insights) and reloads when `id` changes. */
export function useMeeting(id: string): MeetingResource {
  const [result, setResult] = useState<Result | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    getMeeting(id)
      .then((meeting) => !cancelled && setResult({ id, meeting, error: null }))
      .catch((e: unknown) => !cancelled && setResult({ id, meeting: null, error: getErrorMessage(e) }))
    return () => {
      cancelled = true
    }
  }, [id, attempt])

  const retry = useCallback(() => {
    setResult(null)
    setAttempt((count) => count + 1)
  }, [])

  const current = result?.id === id ? result : null
  const status: LoadStatus = !current ? 'loading' : current.error ? 'error' : 'ready'
  return { status, error: current?.error ?? null, meeting: current?.meeting ?? null, retry }
}
