import type { Decision } from '@/api'
import { TimestampButton } from '@/features/insights/TimestampButton'

type DecisionListProps = {
  decisions: Decision[]
  onOpenTimestamp: (seconds: number) => void
}

export function DecisionList({ decisions, onOpenTimestamp }: DecisionListProps) {
  if (decisions.length === 0) {
    return <p className="text-sm text-zinc-500 dark:text-zinc-400">No decisions were recorded in this meeting.</p>
  }
  return (
    <ul className="flex flex-col gap-3">
      {decisions.map((decision, i) => (
        <li key={i} className="flex flex-col gap-1 text-sm">
          <p>{decision.text}</p>
          <p className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            {decision.speaker && <span>{decision.speaker}</span>}
            <TimestampButton timestamp={decision.timestamp} onOpen={onOpenTimestamp} />
          </p>
        </li>
      ))}
    </ul>
  )
}
