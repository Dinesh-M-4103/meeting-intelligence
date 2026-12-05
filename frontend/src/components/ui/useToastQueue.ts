import { useCallback, useRef, useState } from 'react'
import type { ToastMessage, ToastVariant } from '@/components/ui/useToast'

const AUTO_DISMISS_MS = 5000

/** Holds the visible toasts and removes each one after 5 seconds. */
export function useToastQueue() {
  const [toasts, setToasts] = useState<ToastMessage[]>([])
  const nextId = useRef(0)

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const showToast = useCallback(
    (message: string, variant: ToastVariant = 'info') => {
      const id = nextId.current++
      setToasts((current) => [...current, { id, message, variant }])
      window.setTimeout(() => dismiss(id), AUTO_DISMISS_MS)
    },
    [dismiss],
  )

  return { toasts, showToast, dismiss }
}
