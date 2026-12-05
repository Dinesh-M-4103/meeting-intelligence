import { useCallback, useState } from 'react'
import { safeStorage } from '@/lib/safeStorage'

const STORAGE_KEY = 'sidebar-collapsed'

/**
 * Whether the meetings sidebar is collapsed. Starts from the saved choice, or from
 * `defaultCollapsed` when the user has not chosen yet; every toggle is saved.
 */
export function useSidebarCollapsed(defaultCollapsed: boolean) {
  const [collapsed, setCollapsed] = useState(() => {
    const saved = safeStorage.get(STORAGE_KEY)
    return saved === null ? defaultCollapsed : saved === 'true'
  })

  const toggle = useCallback(() => {
    setCollapsed((current) => {
      safeStorage.set(STORAGE_KEY, String(!current))
      return !current
    })
  }, [])

  return { collapsed, toggle }
}
