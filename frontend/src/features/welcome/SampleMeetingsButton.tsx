import { FlaskConical } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useSampleMeetings } from '@/features/welcome/useSampleMeetings'

export function SampleMeetingsButton() {
  const { loading, load } = useSampleMeetings()
  return (
    <Button variant="secondary" loading={loading} onClick={() => void load()}>
      <FlaskConical size={16} aria-hidden="true" />
      Try with sample meetings
    </Button>
  )
}
