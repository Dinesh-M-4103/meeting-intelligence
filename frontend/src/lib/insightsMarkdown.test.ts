import type { Insights } from '@/api'
import { insightsToMarkdown } from '@/lib/insightsMarkdown'

const insights: Insights = {
  summary: 'Sprint 48 was planned at 36 points.',
  decisions: [
    { text: 'Plan 36 points.', timestamp: '01:47', speaker: 'Priya' },
    { text: 'Use a signed link.', timestamp: null, speaker: null },
  ],
  actionItems: [
    { task: 'Merge SSO.', owner: 'Marcus', due: '2026-12-04', timestamp: '2:10' },
    { task: 'Fix the flaky test.', owner: null, due: 'next sprint', timestamp: null },
    { task: 'Write the test plan.', owner: 'Tom', due: null, timestamp: '07:20' },
  ],
  risks: [{ text: 'Postgres 16 upgrade is not approved.', speaker: 'Elena', timestamp: '00:11:03' }],
  topics: ['SSO'],
}

describe('insightsToMarkdown', () => {
  it('writes every section with timestamps, owners and due dates', () => {
    expect(insightsToMarkdown(insights, 'Sprint planning')).toBe(
      [
        '# Sprint planning',
        '',
        '## Summary',
        '',
        'Sprint 48 was planned at 36 points.',
        '',
        '## Decisions',
        '',
        '- [01:47] Plan 36 points. — Priya',
        '- Use a signed link.',
        '',
        '## Action items',
        '',
        '- [02:10] Merge SSO. — Owner: Marcus · Due: Dec 4, 2026',
        '- Fix the flaky test. — Owner: none · Due: next sprint',
        '- [07:20] Write the test plan. — Owner: Tom · Due: none',
        '',
        '## Risks & open questions',
        '',
        '- [11:03] Postgres 16 upgrade is not approved. — Elena',
        '',
      ].join('\n'),
    )
  })

  it('omits the heading without a title and says "None" for empty sections', () => {
    const markdown = insightsToMarkdown({ ...insights, decisions: [], actionItems: [], risks: [] })

    expect(markdown.startsWith('## Summary')).toBe(true)
    expect(markdown.match(/- None/g)).toHaveLength(3)
  })

  it('keeps a timestamp it cannot parse as written', () => {
    const markdown = insightsToMarkdown({ ...insights, decisions: [{ text: 'X.', timestamp: 'soon', speaker: null }] })

    expect(markdown).toContain('- [soon] X.')
  })
})
