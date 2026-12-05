import type { Citation } from '@/api'
import { splitInline } from '@/features/chat/answerBlocks'
import { CitationChip } from '@/features/chat/CitationChip'

type InlineTextProps = {
  text: string
  citations: Citation[]
  onOpenCitation: (citation: Citation) => void
}

/** Renders bold text and replaces [S1] markers with citation chips. Unknown markers stay as plain text. */
export function InlineText({ text, citations, onOpenCitation }: InlineTextProps) {
  return (
    <>
      {splitInline(text).map((token, i) => {
        if (token.kind === 'bold') return <strong key={i}>{token.value}</strong>
        if (token.kind === 'citation') {
          const citation = citations.find((c) => c.ref === token.value)
          if (citation) return <CitationChip key={i} citation={citation} onSelect={onOpenCitation} />
          return <span key={i}>[{token.value}]</span>
        }
        return <span key={i}>{token.value}</span>
      })}
    </>
  )
}
