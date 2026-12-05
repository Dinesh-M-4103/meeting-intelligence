import { SendHorizontal } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { useSlashFocus } from '@/features/chat/useSlashFocus'

type ChatInputProps = {
  onSend: (text: string) => void
  disabled?: boolean
}

const MAX_ROWS = 6

/** Enter sends, Shift+Enter adds a new line. Grows up to 6 lines. */
export function ChatInput({ onSend, disabled = false }: ChatInputProps) {
  const [value, setValue] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const wasDisabled = useRef(false)
  useSlashFocus(textareaRef)

  // Put the cursor back after an answer arrives.
  useEffect(() => {
    if (wasDisabled.current && !disabled) textareaRef.current?.focus()
    wasDisabled.current = disabled
  }, [disabled])

  function submit() {
    const text = value.trim()
    if (!text || disabled) return
    onSend(text)
    setValue('')
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      submit()
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    submit()
  }

  const rows = Math.min(MAX_ROWS, Math.max(1, value.split('\n').length))

  return (
    <form onSubmit={handleSubmit} className="shrink-0 border-t border-zinc-200 dark:border-zinc-800">
      <div className="mx-auto flex w-full max-w-180 flex-col gap-2 p-4">
        <div className="flex items-end gap-2">
          <textarea
            ref={textareaRef}
            aria-label="Ask a question"
            placeholder="Ask about your meetings"
            rows={rows}
            value={value}
            disabled={disabled}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={handleKeyDown}
            className="field-sizing-content max-h-40 min-h-9 flex-1 resize-none rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm placeholder:text-zinc-400 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-900"
          />
          <Button type="submit" aria-label="Send message" disabled={disabled || !value.trim()} className="px-2">
            <SendHorizontal size={16} aria-hidden="true" />
          </Button>
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">Enter to send · Shift+Enter for a new line · / to focus</p>
      </div>
    </form>
  )
}
