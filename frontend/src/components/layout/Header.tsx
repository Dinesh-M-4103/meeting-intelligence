import { Home, Moon, PanelLeft, Sun } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTheme } from '@/components/layout/useTheme'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'

type HeaderProps = {
  /** Shows the "Toggle meetings list" button on pages that have a sidebar. */
  sidebar?: { collapsed: boolean; onToggle: () => void }
}

export function Header({ sidebar }: HeaderProps) {
  const { theme, toggle } = useTheme()
  const next = theme === 'dark' ? 'light' : 'dark'
  const Icon = theme === 'dark' ? Sun : Moon

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-zinc-200 bg-white px-4 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex min-w-0 items-center gap-2">
        {sidebar && (
          <Button
            variant="ghost"
            size="sm"
            aria-label="Toggle meetings list"
            aria-expanded={!sidebar.collapsed}
            onClick={sidebar.onToggle}
            className="px-2"
          >
            <PanelLeft size={16} aria-hidden="true" />
          </Button>
        )}
        <Link to="/" className="truncate rounded-md text-base font-semibold">
          Meeting Intelligence
        </Link>
      </div>
      <div className="flex items-center gap-1">
        <ButtonLink to="/" variant="ghost" size="sm" aria-label="Home">
          <Home size={16} aria-hidden="true" />
          <span className="hidden sm:inline">Home</span>
        </ButtonLink>
        <Button variant="ghost" size="sm" aria-label={`Switch to ${next} mode`} onClick={toggle} className="px-2">
          <Icon size={16} aria-hidden="true" />
        </Button>
      </div>
    </header>
  )
}
