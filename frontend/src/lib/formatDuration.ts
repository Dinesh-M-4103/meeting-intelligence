/** Formats seconds as "9 min" or "1 h 5 min", rounded to the nearest minute ("< 1 min" below 30 s). */
export function formatDuration(totalSeconds: number): string {
  const minutes = Math.max(0, Math.round(totalSeconds / 60))
  if (minutes < 1) return '< 1 min'
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest} min`
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
}
