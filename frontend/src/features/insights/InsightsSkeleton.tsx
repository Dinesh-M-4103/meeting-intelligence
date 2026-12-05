import { Skeleton } from '@/components/ui/Skeleton'

export function InsightsSkeleton() {
  return (
    <div className="flex flex-col gap-6 p-4" role="status" aria-label="Loading insights">
      {[3, 2, 3].map((lines, section) => (
        <div key={section} className="flex flex-col gap-3">
          <Skeleton className="h-3 w-24" />
          {Array.from({ length: lines }, (_, line) => (
            <Skeleton key={line} className={line === lines - 1 ? 'h-4 w-2/3' : 'h-4 w-full'} />
          ))}
        </div>
      ))}
    </div>
  )
}
