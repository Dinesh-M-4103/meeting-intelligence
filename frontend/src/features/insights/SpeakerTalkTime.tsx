import type { Utterance } from '@/api'
import { talkShare } from '@/lib/talkShare'
import { speakerColor } from '@/lib/speakerColor'

type SpeakerTalkTimeProps = { utterances: Utterance[] }

/** Share of words per speaker as a horizontal bar list, highest first. */
export function SpeakerTalkTime({ utterances }: SpeakerTalkTimeProps) {
  const shares = talkShare(utterances)
  if (shares.length === 0) return <p className="text-sm text-zinc-500 dark:text-zinc-400">No spoken words to measure.</p>

  return (
    <ul className="flex flex-col gap-3">
      {shares.map(({ speaker, percent }) => (
        <li key={speaker} className="flex flex-col gap-1 text-sm">
          <span className="flex items-baseline justify-between gap-2">
            <span className="min-w-0 truncate">{speaker}</span>
            <span className="font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">{percent}%</span>
          </span>
          <svg aria-hidden="true" className="h-2 w-full rounded-full bg-zinc-200 dark:bg-zinc-800">
            <rect width={`${percent}%`} height="100%" rx="4" className={speakerColor(speaker).fill} />
          </svg>
        </li>
      ))}
    </ul>
  )
}
