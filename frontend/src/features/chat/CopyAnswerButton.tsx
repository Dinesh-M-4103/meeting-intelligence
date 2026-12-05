import { Copy } from 'lucide-react'
import type { Citation } from '@/api'
import { Button } from '@/components/ui/Button'
import { useCopyToClipboard } from '@/components/ui/useCopyToClipboard'
import { answerPlainText } from '@/lib/answerPlainText'

type CopyAnswerButtonProps = { content: string; citations: Citation[] }

/** Copies the answer as plain text, with each [S1] written as "(S1 · Speaker · time)". */
export function CopyAnswerButton({ content, citations }: CopyAnswerButtonProps) {
  const copy = useCopyToClipboard()
  return (
    <Button
      variant="ghost"
      size="sm"
      aria-label="Copy answer"
      onClick={() => void copy(answerPlainText(content, citations))}
      className="w-fit px-2"
    >
      <Copy size={16} aria-hidden="true" />
    </Button>
  )
}
