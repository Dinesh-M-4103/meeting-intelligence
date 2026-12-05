const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/** "2027-01-05" becomes "Jan 5, 2027"; free text such as "next sprint" is shown as it is. */
export function formatDue(due: string): string {
  if (!ISO_DATE.test(due)) return due
  const date = new Date(`${due}T00:00:00`)
  if (Number.isNaN(date.getTime())) return due
  return date.toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })
}
