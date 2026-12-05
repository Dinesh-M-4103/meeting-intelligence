const DAY_MS = 24 * 60 * 60 * 1000
const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

/** Formats an ISO date as "today", "yesterday", "3 days ago"; older than a week as "Mar 4, 2026". */
export function relativeDate(iso: string, now: Date = new Date()): string {
  const date = new Date(iso)
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((startOfDay(date) - startOfDay(now)) / DAY_MS)
  if (days <= 0 && days > -7) return rtf.format(days, 'day')
  return date.toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })
}
