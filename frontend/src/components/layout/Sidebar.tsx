import type { ReactNode } from 'react'

type SidebarProps = {
  title: string
  action?: ReactNode
  children: ReactNode
}

export function Sidebar({ title, action, children }: SidebarProps) {
  return (
    <aside
      aria-label={title}
      className="flex max-h-72 min-h-0 shrink-0 flex-col border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 lg:max-h-none lg:w-70 lg:border-r lg:border-b-0"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 p-4">
        <h2 className="text-sm font-medium">{title}</h2>
        {action}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">{children}</div>
    </aside>
  )
}
