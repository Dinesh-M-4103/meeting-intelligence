import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Header } from '@/components/layout/Header'

function renderHeader(sidebar?: { collapsed: boolean; onToggle: () => void }) {
  render(
    <MemoryRouter>
      <Header sidebar={sidebar} />
    </MemoryRouter>,
  )
}

describe('Header', () => {
  it('links the app name and the Home button to "/"', () => {
    renderHeader()

    expect(screen.getByRole('link', { name: 'Meeting Intelligence' }).getAttribute('href')).toBe('/')
    expect(screen.getByRole('link', { name: 'Home' }).getAttribute('href')).toBe('/')
  })

  it('shows the sidebar toggle only when the page has a sidebar', () => {
    renderHeader()
    expect(screen.queryByRole('button', { name: 'Toggle meetings list' })).toBeNull()
  })

  it('calls onToggle from the "Toggle meetings list" button', () => {
    const onToggle = vi.fn()
    renderHeader({ collapsed: true, onToggle })

    screen.getByRole('button', { name: 'Toggle meetings list' }).click()

    expect(onToggle).toHaveBeenCalledOnce()
  })
})
