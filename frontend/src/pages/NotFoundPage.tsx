import { FileQuestion } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { EmptyState } from '@/components/ui/EmptyState'

export function NotFoundPage() {
  return (
    <AppShell>
      <EmptyState
        icon={FileQuestion}
        title="Page not found"
        text="This address does not exist. Go back to the home page."
        className="m-auto"
        action={<ButtonLink to="/">Back to home</ButtonLink>}
      />
    </AppShell>
  )
}
