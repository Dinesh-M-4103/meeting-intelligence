import { useCallback } from 'react'
import { useToast } from '@/components/ui/useToast'

/** Returns `copy(text)`: writes to the clipboard and shows a "Copied" toast (or an error toast). */
export function useCopyToClipboard() {
  const { showToast } = useToast()
  return useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text)
        showToast('Copied', 'success')
      } catch {
        showToast('Could not copy. Allow clipboard access and try again.', 'error')
      }
    },
    [showToast],
  )
}
