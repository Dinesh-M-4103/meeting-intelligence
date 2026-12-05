export type SpeakerColor = { name: string; text: string; bg: string }

// Class names are written out in full so Tailwind can detect them.
const PALETTE: SpeakerColor[] = [
  { name: 'sky', text: 'text-sky-700 dark:text-sky-300', bg: 'bg-sky-100 dark:bg-sky-950' },
  { name: 'violet', text: 'text-violet-700 dark:text-violet-300', bg: 'bg-violet-100 dark:bg-violet-950' },
  { name: 'emerald', text: 'text-emerald-700 dark:text-emerald-300', bg: 'bg-emerald-100 dark:bg-emerald-950' },
  { name: 'amber', text: 'text-amber-700 dark:text-amber-300', bg: 'bg-amber-100 dark:bg-amber-950' },
  { name: 'rose', text: 'text-rose-700 dark:text-rose-300', bg: 'bg-rose-100 dark:bg-rose-950' },
  { name: 'teal', text: 'text-teal-700 dark:text-teal-300', bg: 'bg-teal-100 dark:bg-teal-950' },
  { name: 'fuchsia', text: 'text-fuchsia-700 dark:text-fuchsia-300', bg: 'bg-fuchsia-100 dark:bg-fuchsia-950' },
  { name: 'orange', text: 'text-orange-700 dark:text-orange-300', bg: 'bg-orange-100 dark:bg-orange-950' },
]

function hash(value: string): number {
  let h = 0
  for (const char of value) h = (h * 31 + char.charCodeAt(0)) >>> 0
  return h
}

/** Returns the same palette color for the same speaker name every time. */
export function speakerColor(name: string): SpeakerColor {
  return PALETTE[hash(name.trim().toLowerCase()) % PALETTE.length]
}
