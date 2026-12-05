import { SquarePen } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'

type NewChatButtonProps = {
  messageCount: number
  disabled?: boolean
  onReset: () => void
}

/** Max messages that can be cleared without asking (one question and its answer). */
const CONFIRM_ABOVE = 2

/** Clears the conversation; asks first when it has more than 2 messages. */
export function NewChatButton({ messageCount, disabled = false, onReset }: NewChatButtonProps) {
  const [confirming, setConfirming] = useState(false)

  function handleClick() {
    if (messageCount > CONFIRM_ABOVE) setConfirming(true)
    else onReset()
  }

  return (
    <>
      <Button variant="secondary" size="sm" disabled={disabled} onClick={handleClick}>
        <SquarePen size={16} aria-hidden="true" />
        New chat
      </Button>
      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Start a new chat?"
        description="The current conversation will be cleared."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                setConfirming(false)
                onReset()
              }}
            >
              New chat
            </Button>
          </>
        }
      />
    </>
  )
}
