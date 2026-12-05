import type { Utterance } from '@/api'
import { Avatar } from '@/components/ui/Avatar'
import { HighlightedText } from '@/features/transcript/HighlightedText'
import { cn } from '@/lib/cn'
import { formatTime } from '@/lib/formatTime'
import { speakerColor } from '@/lib/speakerColor'

type TranscriptLineProps = {
  utterance: Utterance
  query: string
  /** Plays the 2-second highlight. Remount the line (change its key) to replay it. */
  highlighted: boolean
}

export function TranscriptLine({ utterance, query, highlighted }: TranscriptLineProps) {
  return (
    <li id={`line-${utterance.idx}`} className={cn('flex scroll-mt-20 gap-3 rounded-md p-2', highlighted && 'line-highlight')}>
      <Avatar name={utterance.speaker} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="flex items-baseline gap-2">
          <span className={cn('text-sm font-medium', speakerColor(utterance.speaker).text)}>{utterance.speaker}</span>
          <span className="font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">{formatTime(utterance.startS)}</span>
        </p>
        <p className="text-sm">
          <HighlightedText text={utterance.text} query={query} />
        </p>
      </div>
    </li>
  )
}
