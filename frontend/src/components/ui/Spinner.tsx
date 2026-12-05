import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/cn'

type SpinnerProps = {
  size?: number
  label?: string
  /** Hide from screen readers when a parent already announces the busy state (e.g. a loading button). */
  decorative?: boolean
  className?: string
}

export function Spinner({ size = 16, label = 'Loading', decorative = false, className }: SpinnerProps) {
  const a11y = decorative ? { 'aria-hidden': true } : { role: 'status', 'aria-label': label }
  return <Loader2 size={size} className={cn('animate-spin text-zinc-500 dark:text-zinc-400', className)} {...a11y} />
}
