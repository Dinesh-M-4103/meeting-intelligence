import { MessagesSquare } from 'lucide-react'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Button } from '@/components/ui/Button'

type AskAllButtonProps = { disabled: boolean }

/** Goes to the chat across all meetings. Disabled (and not a link) while there are no meetings. */
export function AskAllButton({ disabled }: AskAllButtonProps) {
  if (disabled) {
    return (
      <Button variant="secondary" disabled>
        <MessagesSquare size={16} aria-hidden="true" />
        Ask across all meetings
      </Button>
    )
  }
  return (
    <ButtonLink to="/ask" variant="secondary">
      <MessagesSquare size={16} aria-hidden="true" />
      Ask across all meetings
    </ButtonLink>
  )
}
