import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { Insights, Utterance } from '@/api'
import { ToastProvider } from '@/components/ui/ToastProvider'
import { InsightsPanel } from '@/features/insights/InsightsPanel'

const insights: Insights = {
  summary: 'Sprint 48 was planned.',
  decisions: [{ text: 'Plan 36 points.', timestamp: '01:47', speaker: 'Priya' }],
  actionItems: [],
  risks: [],
  topics: [],
}

const utterances: Utterance[] = [
  { idx: 0, speaker: 'Priya', startS: 0, text: 'one two three four five six' },
  { idx: 1, speaker: 'Marcus', startS: 10, text: 'one two' },
  { idx: 2, speaker: 'Elena', startS: 20, text: 'one two three' },
]

function renderPanel(items: Utterance[] | null = utterances) {
  render(
    <ToastProvider>
      <InsightsPanel
        status="ready"
        error={null}
        insights={insights}
        meetingTitle="Sprint planning"
        utterances={items}
        onRetry={vi.fn()}
        onOpenTimestamp={vi.fn()}
      />
    </ToastProvider>,
  )
}

describe('InsightsPanel extras', () => {
  const writeText = vi.fn()
  beforeEach(() => {
    writeText.mockReset().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  })

  it('copies the insights as Markdown and shows a "Copied" toast', async () => {
    renderPanel()

    fireEvent.click(screen.getByRole('button', { name: 'Copy as Markdown' }))

    await waitFor(() => expect(screen.getByText('Copied')).toBeTruthy())
    const markdown = writeText.mock.calls[0][0] as string
    expect(markdown).toContain('# Sprint planning')
    expect(markdown).toContain('- [01:47] Plan 36 points. — Priya')
  })

  it('shows an error toast when the clipboard is not available', async () => {
    writeText.mockRejectedValue(new Error('denied'))
    renderPanel()

    fireEvent.click(screen.getByRole('button', { name: 'Copy as Markdown' }))

    await waitFor(() => expect(screen.getByText(/Could not copy/)).toBeTruthy())
  })

  it('lists speakers by share of words, highest first', () => {
    renderPanel()

    const section = screen.getByRole('heading', { name: 'Speakers' }).parentElement!
    const rows = Array.from(section.querySelectorAll('li')).map((li) => li.textContent)
    expect(rows).toEqual(['Priya55%', 'Elena27%', 'Marcus18%'])
  })

  it('has no Speakers section without a transcript', () => {
    renderPanel(null)

    expect(screen.queryByRole('heading', { name: 'Speakers' })).toBeNull()
  })
})
