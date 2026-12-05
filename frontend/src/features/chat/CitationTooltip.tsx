import { useLayoutEffect, useRef, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import type { Citation } from '@/api'
import { tooltipPosition } from '@/lib/tooltipPosition'

type CitationTooltipProps = {
  id: string
  citation: Citation
  /** The chip the tooltip belongs to; the tooltip is placed next to it. */
  anchorRef: RefObject<HTMLElement | null>
}

/**
 * The quoted text of a citation, in a portal on <body> with `position: fixed`, so no panel can
 * clip it. Its position follows the chip's bounding box and is recalculated on scroll and resize.
 */
export function CitationTooltip({ id, citation, anchorRef }: CitationTooltipProps) {
  const ref = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    function place() {
      const anchor = anchorRef.current
      const tooltip = ref.current
      if (!anchor || !tooltip) return
      const { left, top } = tooltipPosition(
        anchor.getBoundingClientRect(),
        { width: tooltip.offsetWidth, height: tooltip.offsetHeight },
        { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight },
      )
      tooltip.style.left = `${left}px`
      tooltip.style.top = `${top}px`
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true) // capture: also fires for scrolling panels
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [anchorRef])

  return createPortal(
    <span
      id={id}
      ref={ref}
      role="tooltip"
      className="pointer-events-none fixed top-0 left-0 z-50 flex w-72 max-w-[calc(100vw-1rem)] flex-col gap-1 rounded-md border border-zinc-200 bg-white p-3 text-left text-xs wrap-anywhere text-zinc-700 shadow-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
    >
      <span className="font-medium text-zinc-900 dark:text-zinc-100">{citation.meetingTitle}</span>
      <span className="line-clamp-4">“{citation.text}”</span>
      <span className="text-zinc-500 dark:text-zinc-400">Click to open in the transcript</span>
    </span>,
    document.body,
  )
}
