import { fireEvent, render, screen } from '@testing-library/react'
import { ChatInput } from '@/features/chat/ChatInput'

function setup(disabled = false) {
  const onSend = vi.fn()
  render(<ChatInput onSend={onSend} disabled={disabled} />)
  return { onSend, textarea: screen.getByLabelText('Ask a question') }
}

describe('ChatInput', () => {
  it('sends the trimmed text on Enter and clears the field', () => {
    const { onSend, textarea } = setup()

    fireEvent.change(textarea, { target: { value: '  What was decided?  ' } })
    fireEvent.keyDown(textarea, { key: 'Enter' })

    expect(onSend).toHaveBeenCalledExactlyOnceWith('What was decided?')
    expect(textarea).toHaveProperty('value', '')
  })

  it('does not send on Shift+Enter, so the line break stays in the field', () => {
    const { onSend, textarea } = setup()

    fireEvent.change(textarea, { target: { value: 'first line' } })
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: true })

    expect(onSend).not.toHaveBeenCalled()
    expect(textarea).toHaveProperty('value', 'first line')
  })

  it('does not send an empty message', () => {
    const { onSend, textarea } = setup()

    fireEvent.keyDown(textarea, { key: 'Enter' })

    expect(onSend).not.toHaveBeenCalled()
  })

  it('is disabled while an answer is loading', () => {
    const { textarea } = setup(true)

    expect(textarea).toHaveProperty('disabled', true)
  })
})
