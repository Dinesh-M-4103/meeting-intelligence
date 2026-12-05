import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { Citation } from '@/api'
import { ToastProvider } from '@/components/ui/ToastProvider'
import { CopyAnswerButton } from '@/features/chat/CopyAnswerButton'

const citation: Citation = {
  ref: 'S1',
  meetingId: 'm-1',
  meetingTitle: 'Sprint planning',
  startS: 8,
  endS: 41,
  speakers: ['Priya', 'Arjun'],
  text: '[00:08] Priya: Hi.\n[01:52] Arjun: I will do it.',
  score: 0.7,
  utteranceStart: 3,
  utteranceEnd: 4,
  focusUtteranceIdx: 4,
}

describe('CopyAnswerButton', () => {
  it('copies plain text with the speaker and time instead of [S1], then toasts "Copied"', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    render(
      <ToastProvider>
        <CopyAnswerButton content="**Arjun** owns it [S1]." citations={[citation]} />
      </ToastProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Copy answer' }))

    await waitFor(() => expect(screen.getByText('Copied')).toBeTruthy())
    expect(writeText).toHaveBeenCalledExactlyOnceWith('Arjun owns it (S1 · Arjun · 01:52).')
  })
})
