import { useEffect, useState } from 'react'

/**
 * Open state of a hover/focus tooltip. It is open while the pointer is over the chip or the chip
 * has focus; Esc closes it until the pointer or focus comes back. A click drops the focus part
 * (a mouse click leaves focus on the chip), so the tooltip closes when the pointer leaves.
 */
export function useCitationTooltip() {
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const open = (hovered || focused) && !dismissed

  useEffect(() => {
    if (!open) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setDismissed(true)
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [open])

  return {
    open,
    handlers: {
      onMouseEnter: () => {
        setHovered(true)
        setDismissed(false)
      },
      onMouseLeave: () => setHovered(false),
      onFocus: () => {
        setFocused(true)
        setDismissed(false)
      },
      onBlur: () => setFocused(false),
      onClick: () => setFocused(false),
    },
  }
}
