import { Search } from 'lucide-react'

type TranscriptSearchProps = {
  value: string
  onChange: (value: string) => void
  matchCount: number
}

export function TranscriptSearch({ value, onChange, matchCount }: TranscriptSearchProps) {
  return (
    <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <Search size={16} aria-hidden="true" className="shrink-0 text-zinc-400" />
      <input
        type="search"
        aria-label="Search transcript"
        placeholder="Search transcript"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-w-0 flex-1 bg-transparent text-sm placeholder:text-zinc-400"
      />
      <span aria-live="polite" className="shrink-0 text-xs text-zinc-500 dark:text-zinc-400">
        {value.trim() ? `${matchCount} ${matchCount === 1 ? 'match' : 'matches'}` : ''}
      </span>
    </div>
  )
}
