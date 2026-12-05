import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

type EmptyStateProps = {
  icon: LucideIcon
  title: string
  text?: string
  action?: ReactNode
  className?: string
}

export function EmptyState({ icon: Icon, title, text, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center gap-3 px-4 py-8 text-center', className)}>
      <Icon size={20} aria-hidden="true" className="text-zinc-400 dark:text-zinc-500" />
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{title}</p>
        {text && <p className="max-w-xs text-sm text-zinc-500 dark:text-zinc-400">{text}</p>}
      </div>
      {action}
    </div>
  )
}
