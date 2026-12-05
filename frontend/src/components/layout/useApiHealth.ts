import { useCallback, useEffect, useState } from 'react'
import { checkHealth } from '@/api'

const POLL_MS = 30_000

/** Checks GET /api/health now and every 30 seconds. `reachable` is false while the check fails. */
export function useApiHealth() {
  const [reachable, setReachable] = useState(true)

  const recheck = useCallback(
    () =>
      checkHealth().then(
        () => setReachable(true),
        () => setReachable(false),
      ),
    [],
  )

  useEffect(() => {
    void recheck()
    const timer = window.setInterval(() => void recheck(), POLL_MS)
    return () => window.clearInterval(timer)
  }, [recheck])

  return { reachable, recheck }
}
