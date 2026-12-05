import type { ActionItem } from '@/api'
import { Badge } from '@/components/ui/Badge'
import { TimestampButton } from '@/features/insights/TimestampButton'
import { formatDue } from '@/lib/formatDue'

type ActionItemListProps = {
  items: ActionItem[]
  onOpenTimestamp: (seconds: number) => void
}

export function ActionItemList({ items, onOpenTimestamp }: ActionItemListProps) {
  if (items.length === 0) {
    return <p className="text-sm text-zinc-500 dark:text-zinc-400">No action items were recorded in this meeting.</p>
  }
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item, i) => (
        <li key={i} className="flex flex-col gap-2 text-sm">
          <p>{item.task}</p>
          <p className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            {item.owner ? <Badge>{item.owner}</Badge> : <Badge variant="warning">No owner</Badge>}
            <span>{item.due ? `Due ${formatDue(item.due)}` : 'No due date'}</span>
            <TimestampButton timestamp={item.timestamp} onOpen={onOpenTimestamp} />
          </p>
        </li>
      ))}
    </ul>
  )
}
