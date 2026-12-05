export type SpeakerColor = { name: string; text: string; bg: string; fill: string }

// Class names are written out in full so Tailwind can detect them.
const PALETTE: SpeakerColor[] = [
  { name: 'sky', text: 'text-sky-700 dark:text-sky-300', bg: 'bg-sky-100 dark:bg-sky-950', fill: 'fill-sky-500 dark:fill-sky-400' },
  { name: 'violet', text: 'text-violet-700 dark:text-violet-300', bg: 'bg-violet-100 dark:bg-violet-950', fill: 'fill-violet-500 dark:fill-violet-400' },
  { name: 'emerald', text: 'text-emerald-700 dark:text-emerald-300', bg: 'bg-emerald-100 dark:bg-emerald-950', fill: 'fill-emerald-500 dark:fill-emerald-400' },
  { name: 'amber', text: 'text-amber-700 dark:text-amber-300', bg: 'bg-amber-100 dark:bg-amber-950', fill: 'fill-amber-500 dark:fill-amber-400' },
  { name: 'rose', text: 'text-rose-700 dark:text-rose-300', bg: 'bg-rose-100 dark:bg-rose-950', fill: 'fill-rose-500 dark:fill-rose-400' },
  { name: 'teal', text: 'text-teal-700 dark:text-teal-300', bg: 'bg-teal-100 dark:bg-teal-950', fill: 'fill-teal-500 dark:fill-teal-400' },
  { name: 'fuchsia', text: 'text-fuchsia-700 dark:text-fuchsia-300', bg: 'bg-fuchsia-100 dark:bg-fuchsia-950', fill: 'fill-fuchsia-500 dark:fill-fuchsia-400' },
  { name: 'orange', text: 'text-orange-700 dark:text-orange-300', bg: 'bg-orange-100 dark:bg-orange-950', fill: 'fill-orange-500 dark:fill-orange-400' },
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
