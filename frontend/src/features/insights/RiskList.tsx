import type { Risk } from '@/api'
import { TimestampButton } from '@/features/insights/TimestampButton'

type RiskListProps = {
  risks: Risk[]
  onOpenTimestamp: (seconds: number) => void
}

export function RiskList({ risks, onOpenTimestamp }: RiskListProps) {
  if (risks.length === 0) {
    return <p className="text-sm text-zinc-500 dark:text-zinc-400">No risks or open questions were raised in this meeting.</p>
  }
  return (
    <ul className="flex flex-col gap-3">
      {risks.map((risk, i) => (
        <li key={i} className="flex flex-col gap-1 text-sm">
          <p>{risk.text}</p>
          <p className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            {risk.speaker && <span>{risk.speaker}</span>}
            <TimestampButton timestamp={risk.timestamp} onOpen={onOpenTimestamp} />
          </p>
        </li>
      ))}
    </ul>
  )
}
