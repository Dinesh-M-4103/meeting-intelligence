import { useId, useRef } from 'react'
import type { Citation } from '@/api'
import { CitationTooltip } from '@/features/chat/CitationTooltip'
import { useCitationTooltip } from '@/features/chat/useCitationTooltip'
import { focusLine } from '@/lib/focusLine'
import { formatTime } from '@/lib/formatTime'

type CitationChipProps = {
  citation: Citation
  onSelect: (citation: Citation) => void
}

/**
 * "S1 · Arjun · 00:21": the speaker and time of the line that supports the sentence. Hover or focus
 * shows the quoted text (Esc hides it); click opens that line in the transcript.
 */
export function CitationChip({ citation, onSelect }: CitationChipProps) {
  const tooltipId = useId()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const { open, handlers } = useCitationTooltip()
  const line = focusLine(citation)

  return (
    <span className="inline-block" {...handlers}>
      <button
        ref={buttonRef}
        type="button"
        aria-describedby={open ? tooltipId : undefined}
        onClick={() => onSelect(citation)}
        className="inline-flex items-center rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs text-zinc-700 transition-colors duration-150 ease-out hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
      >
        {citation.ref} · {line.speaker} · <span className="font-mono tabular-nums">{formatTime(line.startS)}</span>
      </button>
      {open && <CitationTooltip id={tooltipId} citation={citation} anchorRef={buttonRef} />}
    </span>
  )
}
