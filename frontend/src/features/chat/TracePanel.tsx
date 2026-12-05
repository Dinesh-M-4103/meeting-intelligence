import type { ChatResponse } from '@/api'
import { formatTime } from '@/lib/formatTime'

type TracePanelProps = { response: ChatResponse }

const MONO = 'font-mono tabular-nums'

/** Collapsible "How this answer was made": timings, the searched question and the cited chunks with scores. */
export function TracePanel({ response }: TracePanelProps) {
  const { trace, citations, standaloneQuestion } = response
  return (
    <details className="text-xs text-zinc-500 dark:text-zinc-400">
      <summary className="w-fit cursor-pointer rounded-md py-1 select-none hover:text-zinc-900 dark:hover:text-zinc-100">
        How this answer was made
      </summary>
      <div className="mt-2 flex flex-col gap-3 rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
        <p>
          Searched for: <span className="text-zinc-700 dark:text-zinc-300">{standaloneQuestion}</span>
        </p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          <dt>Route</dt>
          <dd>
            <span className="text-zinc-700 dark:text-zinc-300">{trace.route}</span> · {trace.routeReason}
          </dd>
          <dt>Top similarity</dt>
          <dd className={MONO}>{trace.topSimilarity === null ? '–' : trace.topSimilarity.toFixed(2)}</dd>
          <dt>Retrieval</dt>
          <dd className={MONO}>{trace.retrievalMs} ms</dd>
          <dt>Language model</dt>
          <dd className={MONO}>{trace.llmMs} ms</dd>
          <dt>Total</dt>
          <dd className={MONO}>{trace.totalMs} ms</dd>
          <dt>Chunks considered</dt>
          <dd className={MONO}>{trace.chunksConsidered}</dd>
        </dl>
        {citations.length === 0 ? (
          <p>No chunks were cited.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {citations.map((c) => (
              <li key={c.ref} className="flex min-w-0 justify-between gap-4">
                <span>
                  {c.ref} · {c.speakers.join(', ')} · <span className={MONO}>{formatTime(c.startS)}</span> · {c.meetingTitle}
                </span>
                <span className={`${MONO} shrink-0`}>score {c.score.toFixed(2)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  )
}
