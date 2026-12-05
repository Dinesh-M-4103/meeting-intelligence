import { FileQuestion } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'

export function NotFoundPage() {
  const navigate = useNavigate()
  return (
    <AppShell>
      <EmptyState
        icon={FileQuestion}
        title="Page not found"
        text="This address does not exist. Go back to your meetings."
        className="m-auto"
        action={<Button onClick={() => void navigate('/')}>Back to meetings</Button>}
      />
    </AppShell>
  )
}
