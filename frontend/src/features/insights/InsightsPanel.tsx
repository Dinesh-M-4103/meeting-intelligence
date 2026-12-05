import { AlertCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Insights } from '@/api'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ActionItemList } from '@/features/insights/ActionItemList'
import { DecisionList } from '@/features/insights/DecisionList'
import { InsightsSkeleton } from '@/features/insights/InsightsSkeleton'
import { RiskList } from '@/features/insights/RiskList'
import type { LoadStatus } from '@/lib/loadStatus'

type InsightsPanelProps = {
  status: LoadStatus
  error: string | null
  insights: Insights | null
  onRetry: () => void
  onOpenTimestamp: (seconds: number) => void
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-xs font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">{title}</h3>
      {children}
    </section>
  )
}

export function InsightsPanel({ status, error, insights, onRetry, onOpenTimestamp }: InsightsPanelProps) {
  if (status === 'loading') return <InsightsSkeleton />
  if (status === 'error' || !insights) {
    return (
      <EmptyState
        icon={AlertCircle}
        title="Could not load insights"
        text={error ?? undefined}
        action={
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Retry
          </Button>
        }
      />
    )
  }
  return (
    <div className="flex flex-col gap-6 p-4">
      <Section title="Summary">
        <p className="text-sm">{insights.summary}</p>
      </Section>
      <Section title="Decisions">
        <DecisionList decisions={insights.decisions} onOpenTimestamp={onOpenTimestamp} />
      </Section>
      <Section title="Action items">
        <ActionItemList items={insights.actionItems} onOpenTimestamp={onOpenTimestamp} />
      </Section>
      <Section title="Risks & open questions">
        <RiskList risks={insights.risks} onOpenTimestamp={onOpenTimestamp} />
      </Section>
      {insights.topics.length > 0 && (
        <Section title="Topics">
          <div className="flex flex-wrap gap-2">
            {insights.topics.map((topic) => (
              <Badge key={topic}>{topic}</Badge>
            ))}
          </div>
        </Section>
      )}
    </div>
  )
}
