import { Skeleton } from '@/components/ui/Skeleton'

export function TranscriptSkeleton() {
  return (
    <div className="flex flex-col gap-4 p-4" role="status" aria-label="Loading transcript">
      {[0, 1, 2, 3, 4].map((n) => (
        <div key={n} className="flex gap-3">
          <Skeleton className="size-7 shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-4 w-full" />
          </div>
        </div>
      ))}
    </div>
  )
}
