import { formatTime } from '@/lib/formatTime'
import { parseTimestamp } from '@/lib/parseTimestamp'

type TimestampButtonProps = {
  timestamp: string | null
  onOpen: (seconds: number) => void
}

/** A clickable mono timestamp that opens the transcript at that moment. Renders nothing without a timestamp. */
export function TimestampButton({ timestamp, onOpen }: TimestampButtonProps) {
  if (!timestamp) return null
  const seconds = parseTimestamp(timestamp)
  if (seconds === null) return <span className="font-mono text-xs tabular-nums">{timestamp}</span>
  const label = formatTime(seconds)
  return (
    <button
      type="button"
      aria-label={`Open transcript at ${label}`}
      onClick={() => onOpen(seconds)}
      className="rounded-md font-mono text-xs text-indigo-600 tabular-nums hover:underline dark:text-indigo-400"
    >
      {label}
    </button>
  )
}
