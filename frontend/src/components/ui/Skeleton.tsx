import { cn } from '@/lib/cn'

type SkeletonProps = { className?: string }

/** Placeholder block for loading states. Size it with className (e.g. "h-4 w-32"). */
export function Skeleton({ className }: SkeletonProps) {
  return <div aria-hidden="true" className={cn('animate-pulse rounded-md bg-zinc-200 dark:bg-zinc-800', className)} />
}
