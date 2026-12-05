/** Parses "h:mm:ss" or "mm:ss" into seconds. Returns null when the text is not a timestamp. */
export function parseTimestamp(value: string): number | null {
  const parts = value.trim().split(':')
  if (parts.length < 2 || parts.length > 3 || parts.some((part) => !/^\d+$/.test(part))) return null
  return parts.reduce((total, part) => total * 60 + Number(part), 0)
}
