import type { Insights, Meeting } from '@/api/types'

type InsightCounts = Pick<Meeting, 'decisionCount' | 'actionItemCount' | 'riskCount'>

/** The three counts the backend computes in the list query. */
export function insightCounts(insights: Insights): InsightCounts {
  return {
    decisionCount: insights.decisions.length,
    actionItemCount: insights.actionItems.length,
    riskCount: insights.risks.length,
  }
}
