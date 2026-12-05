import { fireEvent, render, screen } from '@testing-library/react'
import { Dropzone } from '@/features/upload/Dropzone'

const MB = 1024 * 1024

function chooseFile(file: File) {
  const input = document.querySelector('input[type="file"]')
  if (!(input instanceof HTMLInputElement)) throw new Error('file input not found')
  fireEvent.change(input, { target: { files: [file] } })
}

describe('Dropzone validation', () => {
  it('passes a .txt file under 2 MB to onSelect', () => {
    const onSelect = vi.fn()
    render(<Dropzone onSelect={onSelect} />)
    const file = new File(['[00:00:01] Ana: hello'], 'standup.txt', { type: 'text/plain' })

    chooseFile(file)

    expect(onSelect).toHaveBeenCalledWith(file)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('rejects a file that is not .txt', () => {
    const onSelect = vi.fn()
    render(<Dropzone onSelect={onSelect} />)

    chooseFile(new File(['x'], 'notes.pdf', { type: 'application/pdf' }))

    expect(onSelect).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toContain('.txt')
  })

  it('rejects a file larger than 2 MB', () => {
    const onSelect = vi.fn()
    render(<Dropzone onSelect={onSelect} />)

    chooseFile(new File([new Uint8Array(2 * MB + 1)], 'long.txt', { type: 'text/plain' }))

    expect(onSelect).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toContain('2 MB')
  })

  it('accepts a dropped file and validates it the same way', () => {
    const onSelect = vi.fn()
    render(<Dropzone onSelect={onSelect} />)
    const label = document.querySelector('label')
    if (!label) throw new Error('drop target not found')
    const file = new File(['x'], 'dropped.txt', { type: 'text/plain' })

    fireEvent.drop(label, { dataTransfer: { files: [file] } })

    expect(onSelect).toHaveBeenCalledWith(file)
  })
})
