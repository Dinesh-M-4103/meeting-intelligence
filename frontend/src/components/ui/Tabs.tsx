import type { LucideIcon } from 'lucide-react'
import type { KeyboardEvent } from 'react'
import { cn } from '@/lib/cn'

export type TabItem = { id: string; label: string; icon?: LucideIcon }

type TabsProps = {
  tabs: TabItem[]
  value: string
  onChange: (id: string) => void
  /** Accessible name of the tab list. */
  label: string
  /** Shared prefix that links each tab to its TabPanel. */
  idPrefix: string
  className?: string
}

function nextIndex(key: string, current: number, count: number): number | null {
  if (key === 'ArrowRight') return (current + 1) % count
  if (key === 'ArrowLeft') return (current - 1 + count) % count
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  return null
}

export function Tabs({ tabs, value, onChange, label, idPrefix, className }: TabsProps) {
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const next = nextIndex(event.key, tabs.findIndex((tab) => tab.id === value), tabs.length)
    if (next === null) return
    event.preventDefault()
    const id = tabs[next].id
    onChange(id)
    document.getElementById(`${idPrefix}-tab-${id}`)?.focus()
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={handleKeyDown}
      className={cn('flex gap-4 border-b border-zinc-200 dark:border-zinc-800', className)}
    >
      {tabs.map(({ id, label: text, icon: Icon }) => {
        const selected = id === value
        return (
          <button
            key={id}
            id={`${idPrefix}-tab-${id}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`${idPrefix}-panel-${id}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(id)}
            className={cn(
              '-mb-px inline-flex items-center gap-2 border-b-2 py-2 text-sm font-medium transition-colors duration-150 ease-out',
              selected
                ? 'border-indigo-600 text-zinc-900 dark:border-indigo-400 dark:text-zinc-100'
                : 'border-transparent text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100',
            )}
          >
            {Icon && <Icon size={16} aria-hidden="true" />}
            {text}
          </button>
        )
      })}
    </div>
  )
}
