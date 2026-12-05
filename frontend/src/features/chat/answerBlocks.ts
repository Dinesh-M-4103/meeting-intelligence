export type AnswerBlock = { kind: 'paragraph'; text: string } | { kind: 'list'; items: string[] }

export type InlineToken = { kind: 'text' | 'bold' | 'citation'; value: string }

/** Splits an answer into paragraphs and "- " bullet lists (the only markdown the answers use besides bold). */
export function parseAnswer(content: string): AnswerBlock[] {
  const blocks: AnswerBlock[] = []
  for (const line of content.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue
    const bullet = /^[-*]\s+(.*)$/.exec(trimmed)
    const last = blocks.at(-1)
    if (bullet && last?.kind === 'list') last.items.push(bullet[1])
    else if (bullet) blocks.push({ kind: 'list', items: [bullet[1]] })
    else blocks.push({ kind: 'paragraph', text: trimmed })
  }
  return blocks
}

/** Splits text into plain text, **bold** and [S1]-style citation markers. */
export function splitInline(text: string): InlineToken[] {
  return text
    .split(/(\*\*[^*]+\*\*|\[S\d+\])/)
    .filter(Boolean)
    .map((part): InlineToken => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return { kind: 'bold', value: part.slice(2, -2) }
      }
      if (/^\[S\d+\]$/.test(part)) return { kind: 'citation', value: part.slice(1, -1) }
      return { kind: 'text', value: part }
    })
}
