type HighlightedTextProps = { text: string; query: string }

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Wraps every case-insensitive match of `query` in <mark>. */
export function HighlightedText({ text, query }: HighlightedTextProps) {
  const needle = query.trim()
  if (!needle) return <>{text}</>
  const parts = text.split(new RegExp(`(${escapeRegExp(needle)})`, 'gi'))
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="rounded-md bg-amber-200 px-1 text-zinc-900 dark:bg-amber-400/40 dark:text-zinc-100">
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  )
}
