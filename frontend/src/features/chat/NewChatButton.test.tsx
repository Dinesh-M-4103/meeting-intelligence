import { fireEvent, render, screen } from '@testing-library/react'
import { NewChatButton } from '@/features/chat/NewChatButton'

// jsdom does not implement the modal methods of <dialog>.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open')
  }
})

describe('NewChatButton', () => {
  it('clears at once when the chat has 2 messages or fewer', () => {
    const onReset = vi.fn()
    render(<NewChatButton messageCount={2} onReset={onReset} />)

    fireEvent.click(screen.getByRole('button', { name: 'New chat' }))

    expect(onReset).toHaveBeenCalledOnce()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('asks first when the chat has more than 2 messages, and clears only after confirming', () => {
    const onReset = vi.fn()
    render(<NewChatButton messageCount={3} onReset={onReset} />)

    fireEvent.click(screen.getByRole('button', { name: 'New chat' }))
    expect(onReset).not.toHaveBeenCalled()
    const dialog = screen.getByRole('dialog')
    expect(dialog.textContent).toContain('Start a new chat?')

    fireEvent.click(screen.getAllByRole('button', { name: 'New chat' }).at(-1)!)

    expect(onReset).toHaveBeenCalledOnce()
  })

  it('keeps the conversation when the confirmation is cancelled', () => {
    const onReset = vi.fn()
    render(<NewChatButton messageCount={5} onReset={onReset} />)

    fireEvent.click(screen.getByRole('button', { name: 'New chat' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onReset).not.toHaveBeenCalled()
  })

  it('can be disabled', () => {
    render(<NewChatButton messageCount={0} disabled onReset={vi.fn()} />)

    expect(screen.getByRole('button', { name: 'New chat' })).toHaveProperty('disabled', true)
  })
})
