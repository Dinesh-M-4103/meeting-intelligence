import { Moon, Sun } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTheme } from '@/components/layout/useTheme'
import { Button } from '@/components/ui/Button'

export function Header() {
  const { theme, toggle } = useTheme()
  const next = theme === 'dark' ? 'light' : 'dark'
  const Icon = theme === 'dark' ? Sun : Moon

  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-zinc-200 bg-white px-4 dark:border-zinc-800 dark:bg-zinc-950">
      <Link to="/" className="rounded-md text-base font-semibold">
        Meeting Intelligence
      </Link>
      <Button variant="ghost" size="sm" aria-label={`Switch to ${next} mode`} onClick={toggle} className="px-2">
        <Icon size={16} aria-hidden="true" />
      </Button>
    </header>
  )
}
