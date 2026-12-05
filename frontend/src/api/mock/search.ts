import type { MeetingDetail, Utterance } from '@/api/types'

export type Hit = { meeting: MeetingDetail; utterance: Utterance; matches: number }

const STOPWORDS = new Set([
  'the', 'and', 'for', 'was', 'were', 'what', 'which', 'who', 'when', 'where', 'how', 'why', 'are',
  'this', 'that', 'with', 'from', 'have', 'has', 'had', 'about', 'there', 'their', 'they', 'them',
  'all', 'any', 'can', 'did', 'does', 'you', 'your', 'our', 'out', 'into', 'than', 'then', 'list',
  'tell', 'give', 'show', 'meeting', 'meetings', 'transcript',
])

// Stand-ins for what the real retriever finds by meaning: related words for common question types.
const EXPANSIONS: Record<string, string[]> = {
  decid: ['decision', 'agree', 'approv', 'go with'],
  decision: ['decid', 'agree', 'approv'],
  action: ["i'll", 'i will', 'can you', 'i can'],
  risk: ['worr', 'concern', 'nervous', 'blocker', 'fail'],
  summarize: ['today', 'decision', 'recap', 'goal'],
  summary: ['today', 'decision', 'recap', 'goal'],
}

const stem = (word: string) => (word.length > 4 ? word.replace(/(ing|ed|es|s)$/, '') : word)

function extractKeywords(question: string): string[] {
  const words = question.toLowerCase().match(/[a-z0-9'-]+/g) ?? []
  const keywords = words.filter((w) => w.length > 2 && !STOPWORDS.has(w)).map(stem)
  return [...new Set(keywords.flatMap((k) => [k, ...(EXPANSIONS[k] ?? [])]))]
}

/** Keyword search over utterances: the mock stand-in for embedding search. Best matches first. */
export function retrieve(question: string, meetings: MeetingDetail[], limit = 3): Hit[] {
  const keywords = extractKeywords(question)
  const hits = meetings.flatMap((meeting) =>
    meeting.utterances.map((utterance) => {
      const text = utterance.text.toLowerCase()
      return { meeting, utterance, matches: keywords.filter((k) => text.includes(k)).length }
    }),
  )
  return hits
    .filter((hit) => hit.matches > 0)
    .sort((a, b) => b.matches - a.matches || a.utterance.idx - b.utterance.idx)
    .slice(0, limit)
}
