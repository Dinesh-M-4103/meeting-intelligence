import { cn } from '@/lib/cn'

type ScopeToggleProps = {
  /** true = only the open meeting, false = all meetings. */
  thisMeeting: boolean
  onChange: (thisMeeting: boolean) => void
}

const OPTIONS = [
  { value: true, label: 'This meeting' },
  { value: false, label: 'All meetings' },
]

export function ScopeToggle({ thisMeeting, onChange }: ScopeToggleProps) {
  return (
    <div role="group" aria-label="Search scope" className="flex shrink-0 rounded-md border border-zinc-200 p-1 dark:border-zinc-800">
      {OPTIONS.map(({ value, label }) => (
        <button
          key={label}
          type="button"
          aria-pressed={thisMeeting === value}
          onClick={() => onChange(value)}
          className={cn(
            'rounded-md px-3 py-1 text-xs font-medium transition-colors duration-150 ease-out',
            thisMeeting === value
              ? 'bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
              : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100',
          )}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
