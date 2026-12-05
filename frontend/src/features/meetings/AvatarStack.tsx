import { Avatar } from '@/components/ui/Avatar'

type AvatarStackProps = { names: string[]; max?: number }

export function AvatarStack({ names, max = 4 }: AvatarStackProps) {
  const shown = names.slice(0, max)
  const extra = names.length - shown.length
  return (
    <div className="flex items-center" aria-label={`Speakers: ${names.join(', ')}`}>
      <div className="flex -space-x-1">
        {shown.map((name) => (
          <Avatar key={name} name={name} size={20} className="ring-2 ring-zinc-50 dark:ring-zinc-900" />
        ))}
      </div>
      {extra > 0 && <span className="ml-1 text-xs text-zinc-500 dark:text-zinc-400">+{extra}</span>}
    </div>
  )
}
