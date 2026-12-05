import type { Insights } from '@/api'
import { formatDue } from '@/lib/formatDue'
import { formatTime } from '@/lib/formatTime'
import { parseTimestamp } from '@/lib/parseTimestamp'

function stamp(timestamp: string | null): string {
  if (!timestamp) return ''
  const seconds = parseTimestamp(timestamp)
  return `[${seconds === null ? timestamp : formatTime(seconds)}] `
}

function section(title: string, lines: string[]): string {
  return `## ${title}\n\n${lines.length > 0 ? lines.join('\n') : '- None'}`
}

/** The insights as Markdown (summary, decisions, action items, risks), each item with its transcript timestamp. */
export function insightsToMarkdown(insights: Insights, title?: string): string {
  const decisions = insights.decisions.map(
    (d) => `- ${stamp(d.timestamp)}${d.text}${d.speaker ? ` — ${d.speaker}` : ''}`,
  )
  const actions = insights.actionItems.map(
    (a) =>
      `- ${stamp(a.timestamp)}${a.task} — Owner: ${a.owner ?? 'none'} · Due: ${a.due ? formatDue(a.due) : 'none'}`,
  )
  const risks = insights.risks.map((r) => `- ${stamp(r.timestamp)}${r.text}${r.speaker ? ` — ${r.speaker}` : ''}`)
  const parts = [
    ...(title ? [`# ${title}`] : []),
    `## Summary\n\n${insights.summary}`,
    section('Decisions', decisions),
    section('Action items', actions),
    section('Risks & open questions', risks),
  ]
  return `${parts.join('\n\n')}\n`
}
