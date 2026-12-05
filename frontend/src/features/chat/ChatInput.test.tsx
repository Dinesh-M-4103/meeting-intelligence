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

  describe('"/" shortcut', () => {
    it('focuses the field when "/" is pressed anywhere on the page', () => {
      const { textarea } = setup()

      fireEvent.keyDown(document.body, { key: '/' })

      expect(document.activeElement).toBe(textarea)
    })

    it('does not steal "/" while the user types in another field', () => {
      const { textarea } = setup()
      const other = document.createElement('input')
      document.body.append(other)
      other.focus()

      fireEvent.keyDown(other, { key: '/' })

      expect(document.activeElement).toBe(other)
      expect(textarea).not.toBe(document.activeElement)
      other.remove()
    })

    it('does not steal "/" while a dialog is open', () => {
      const { textarea } = setup()
      const dialog = document.createElement('dialog')
      dialog.setAttribute('open', '')
      document.body.append(dialog)

      fireEvent.keyDown(document.body, { key: '/' })

      expect(document.activeElement).not.toBe(textarea)
      dialog.remove()
    })

    it('ignores "/" with a modifier key', () => {
      const { textarea } = setup()

      fireEvent.keyDown(document.body, { key: '/', ctrlKey: true })

      expect(document.activeElement).not.toBe(textarea)
    })
  })
})
