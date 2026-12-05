import type { ReactNode } from 'react'
import { ApiBanner } from '@/components/layout/ApiBanner'
import { Header } from '@/components/layout/Header'
import { useApiHealth } from '@/components/layout/useApiHealth'
import { useSidebarCollapsed } from '@/components/layout/useSidebarCollapsed'
import { cn } from '@/lib/cn'

type AppShellProps = {
  sidebar?: ReactNode
  right?: ReactNode
  /** Whether the sidebar starts collapsed when the user has not chosen yet. */
  sidebarDefaultCollapsed?: boolean
  children: ReactNode
}

/**
 * Header, optional API banner, and three columns (collapsible sidebar 280px, flexible center,
 * right panel 400px). Stacks below 1024px, where the sidebar collapses in height instead of width.
 */
export function AppShell({ sidebar, right, sidebarDefaultCollapsed = false, children }: AppShellProps) {
  const { reachable, recheck } = useApiHealth()
  const { collapsed, toggle } = useSidebarCollapsed(sidebarDefaultCollapsed)

  return (
    <div className="flex h-dvh flex-col">
      <Header sidebar={sidebar ? { collapsed, onToggle: toggle } : undefined} />
      {!reachable && <ApiBanner onRetry={() => void recheck()} />}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
        {sidebar && (
          <div
            inert={collapsed}
            className={cn(
              'flex shrink-0 overflow-hidden transition-[width,max-height] duration-200 ease-out lg:max-h-none',
              collapsed ? 'max-h-0 lg:w-0' : 'max-h-72 lg:w-70',
            )}
          >
            {sidebar}
          </div>
        )}
        <main className="flex min-h-120 min-w-0 flex-1 flex-col lg:min-h-0">{children}</main>
        {right}
      </div>
    </div>
  )
}
