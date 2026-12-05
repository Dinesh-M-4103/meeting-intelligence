import type { Citation } from '@/api'
import { parseAnswer } from '@/features/chat/answerBlocks'
import { InlineText } from '@/features/chat/InlineText'

type AnswerTextProps = {
  content: string
  citations: Citation[]
  onOpenCitation: (citation: Citation) => void
}

export function AnswerText({ content, citations, onOpenCitation }: AnswerTextProps) {
  return (
    <div className="flex flex-col gap-3 text-sm">
      {parseAnswer(content).map((block, i) =>
        block.kind === 'list' ? (
          <ul key={i} className="flex list-disc flex-col gap-2 pl-6">
            {block.items.map((item, j) => (
              <li key={j}>
                <InlineText text={item} citations={citations} onOpenCitation={onOpenCitation} />
              </li>
            ))}
          </ul>
        ) : (
          <p key={i}>
            <InlineText text={block.text} citations={citations} onOpenCitation={onOpenCitation} />
          </p>
        ),
      )}
    </div>
  )
}
