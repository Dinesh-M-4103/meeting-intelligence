import { useId } from 'react'
import type { Citation } from '@/api'
import { focusLine } from '@/lib/focusLine'
import { formatTime } from '@/lib/formatTime'

type CitationChipProps = {
  citation: Citation
  onSelect: (citation: Citation) => void
}

/** "S1 · Arjun · 00:21": the speaker and time of the line that supports the sentence. Hover or focus shows the quoted text; click opens that moment in the transcript. */
export function CitationChip({ citation, onSelect }: CitationChipProps) {
  const tooltipId = useId()
  const line = focusLine(citation)

  return (
    <span className="group relative inline-block">
      <button
        type="button"
        aria-describedby={tooltipId}
        onClick={() => onSelect(citation)}
        className="inline-flex items-center rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs text-zinc-700 transition-colors duration-150 ease-out hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
      >
        {citation.ref} · {line.speaker} · <span className="font-mono tabular-nums">{formatTime(line.startS)}</span>
      </button>
      <span
        id={tooltipId}
        role="tooltip"
        className="pointer-events-none invisible absolute bottom-full left-0 z-10 mb-1 flex w-72 max-w-[80vw] flex-col gap-1 rounded-md border border-zinc-200 bg-white p-3 text-left text-xs text-zinc-700 opacity-0 shadow-sm transition-opacity duration-150 ease-out group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
      >
        <span className="font-medium text-zinc-900 dark:text-zinc-100">{citation.meetingTitle}</span>
        <span className="line-clamp-4">“{citation.text}”</span>
        <span className="text-zinc-500 dark:text-zinc-400">Click to open in the transcript</span>
      </span>
    </span>
  )
}
