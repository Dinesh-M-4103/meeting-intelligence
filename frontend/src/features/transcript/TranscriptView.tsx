import { AlertCircle, FileText } from 'lucide-react'
import { useEffect } from 'react'
import type { Utterance } from '@/api'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { TranscriptLine } from '@/features/transcript/TranscriptLine'
import { TranscriptSearch } from '@/features/transcript/TranscriptSearch'
import { TranscriptSkeleton } from '@/features/transcript/TranscriptSkeleton'
import { useTranscriptSearch } from '@/features/transcript/useTranscriptSearch'
import type { LoadStatus } from '@/lib/loadStatus'
import type { TranscriptJump } from '@/lib/transcriptLink'

type TranscriptViewProps = {
  status: LoadStatus
  error: string | null
  utterances: Utterance[] | null
  /** When set, scrolls to the line and highlights it for 2 seconds. */
  jump: TranscriptJump | null
  onRetry: () => void
}

const NO_UTTERANCES: Utterance[] = []

export function TranscriptView({ status, error, utterances, jump, onRetry }: TranscriptViewProps) {
  const lines = utterances ?? NO_UTTERANCES
  const { query, setQuery, matchCount } = useTranscriptSearch(lines)
  const jumpKey = jump?.key
  const jumpIdx = jump?.idx

  useEffect(() => {
    if (status === 'ready' && jumpIdx !== undefined) {
      document.getElementById(`line-${jumpIdx}`)?.scrollIntoView({ block: 'center' })
    }
  }, [status, jumpKey, jumpIdx])

  if (status === 'loading') return <TranscriptSkeleton />
  if (status === 'error') {
    return (
      <EmptyState
        icon={AlertCircle}
        title="Could not load the transcript"
        text={error ?? undefined}
        action={
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Retry
          </Button>
        }
      />
    )
  }
  if (lines.length === 0) {
    return <EmptyState icon={FileText} title="This transcript is empty" text="Upload a transcript with spoken lines to see them here." />
  }
  return (
    <>
      <TranscriptSearch value={query} onChange={setQuery} matchCount={matchCount} />
      <ol className="flex flex-col p-2">
        {lines.map((utterance) => {
          const highlighted = utterance.idx === jumpIdx
          return (
            <TranscriptLine
              key={highlighted ? `${utterance.idx}-${jumpKey}` : utterance.idx}
              utterance={utterance}
              query={query}
              highlighted={highlighted}
            />
          )
        })}
      </ol>
    </>
  )
}
