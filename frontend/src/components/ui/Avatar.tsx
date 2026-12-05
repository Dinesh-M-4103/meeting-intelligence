import { cn } from '@/lib/cn'
import { speakerColor } from '@/lib/speakerColor'

type AvatarSize = 20 | 28

type AvatarProps = { name: string; size?: AvatarSize; className?: string }

const SIZES: Record<AvatarSize, string> = { 20: 'size-5', 28: 'size-7' }

// The 20px avatar is too small for two letters at text-xs, so it shows one.
function initials(name: string, size: AvatarSize): string {
  const letters = name.split(/\s+/).filter(Boolean).map((word) => word.charAt(0).toUpperCase())
  return letters.slice(0, size === 20 ? 1 : 2).join('')
}

export function Avatar({ name, size = 28, className }: AvatarProps) {
  const color = speakerColor(name)
  return (
    <span
      role="img"
      aria-label={name}
      title={name}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full text-xs font-medium',
        SIZES[size],
        color.bg,
        color.text,
        className,
      )}
    >
      {initials(name, size)}
    </span>
  )
}
