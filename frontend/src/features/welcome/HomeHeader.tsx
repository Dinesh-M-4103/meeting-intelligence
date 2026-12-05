import type { ReactNode } from 'react'

type HomeHeaderProps = {
  /** The action buttons next to the pitch. */
  children: ReactNode
}

export function HomeHeader({ children }: HomeHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">Your meetings</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Decisions, action items and answers that cite the exact moment.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </header>
  )
}
