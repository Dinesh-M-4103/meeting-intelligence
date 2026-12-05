import type { ReactNode } from 'react'
import { ApiBanner } from '@/components/layout/ApiBanner'
import { Header } from '@/components/layout/Header'
import { useApiHealth } from '@/components/layout/useApiHealth'

type AppShellProps = {
  sidebar?: ReactNode
  right?: ReactNode
  children: ReactNode
}

/** Header, optional API banner, and three columns (sidebar 280px, flexible center, right panel 400px). Stacks below 1024px. */
export function AppShell({ sidebar, right, children }: AppShellProps) {
  const { reachable, recheck } = useApiHealth()

  return (
    <div className="flex h-dvh flex-col">
      <Header />
      {!reachable && <ApiBanner onRetry={() => void recheck()} />}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
        {sidebar}
        <main className="flex min-h-120 min-w-0 flex-1 flex-col lg:min-h-0">{children}</main>
        {right}
      </div>
    </div>
  )
}
