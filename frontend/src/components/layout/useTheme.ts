import { useCallback, useState } from 'react'

type Theme = 'light' | 'dark'

/** Light/dark mode via the "dark" class on <html>. The choice is saved in localStorage. */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.classList.contains('dark') ? 'dark' : 'light',
  )

  const toggle = useCallback(() => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    document.documentElement.classList.toggle('dark', next === 'dark')
    localStorage.setItem('theme', next)
    setTheme(next)
  }, [theme])

  return { theme, toggle }
}
