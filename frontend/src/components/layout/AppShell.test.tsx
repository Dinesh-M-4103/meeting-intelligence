import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'

vi.mock('@/api', () => ({ checkHealth: () => Promise.resolve({ status: 'ok' }) }))

// jsdom has no `inert` property; React sets the attribute.
const isInert = (element: HTMLElement) => element.hasAttribute('inert')

function setup(defaultCollapsed: boolean) {
  render(
    <MemoryRouter>
      <AppShell sidebar={<aside aria-label="Meetings">list</aside>} sidebarDefaultCollapsed={defaultCollapsed}>
        <p>content</p>
      </AppShell>
    </MemoryRouter>,
  )
  return {
    toggle: screen.getByRole('button', { name: 'Toggle meetings list' }),
    wrapper: () => screen.getByText('list').closest('div')!,
  }
}

describe('AppShell sidebar', () => {
  beforeEach(() => localStorage.clear())

  it('is open by default on pages that do not collapse it', () => {
    const { toggle, wrapper } = setup(false)

    expect(isInert(wrapper())).toBe(false)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
  })

  it('starts collapsed when the page asks for it, and hides it from keyboard and screen readers', () => {
    const { toggle, wrapper } = setup(true)

    expect(isInert(wrapper())).toBe(true)
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
  })

  it('animates the width change in 200ms, from no width (collapsed) to 280px (open)', () => {
    const { toggle, wrapper } = setup(true)
    const classes = () => wrapper().className.split(' ')

    expect(classes()).toEqual(expect.arrayContaining(['transition-[width,max-height]', 'duration-200', 'lg:w-0']))
    expect(classes()).not.toContain('lg:w-70')

    fireEvent.click(toggle)

    expect(classes()).toEqual(expect.arrayContaining(['transition-[width,max-height]', 'duration-200', 'lg:w-70']))
    expect(classes()).not.toContain('lg:w-0')
  })

  it('toggles and remembers the choice over the page default', () => {
    const { toggle, wrapper } = setup(true)

    fireEvent.click(toggle)
    expect(isInert(wrapper())).toBe(false)
    expect(localStorage.getItem('sidebar-collapsed')).toBe('false')

    // A page that would collapse it by default now follows the saved choice.
    cleanup()
    const second = setup(true)
    expect(isInert(second.wrapper())).toBe(false)
  })

  it('works when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const { toggle, wrapper } = setup(true)
    expect(isInert(wrapper())).toBe(true)

    fireEvent.click(toggle)

    expect(isInert(wrapper())).toBe(false)
    vi.restoreAllMocks()
  })

  it('has no toggle without a sidebar', () => {
    render(
      <MemoryRouter>
        <AppShell>
          <p>content</p>
        </AppShell>
      </MemoryRouter>,
    )

    expect(screen.queryByRole('button', { name: 'Toggle meetings list' })).toBeNull()
  })
})
