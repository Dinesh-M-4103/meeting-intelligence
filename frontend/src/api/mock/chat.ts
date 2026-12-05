import { ApiError } from '@/api/client'
import type { ChatRequest, ChatResponse, Citation, MeetingDetail } from '@/api/types'
import { formatTime } from '@/lib/formatTime'
import { delay } from '@/api/mock/delay'
import { retrieve, type Hit } from '@/api/mock/search'
import { readMeetings } from '@/api/mock/store'

const MAX_QUOTE_CHARS = 180
const UNGROUNDED_ANSWER =
  'The team most likely followed their usual process here, but I cannot point to a moment in the transcripts that says so.'
const NOT_FOUND_ANSWER = "I couldn't find anything about that in the selected meetings. Try different words or another meeting."

function toCitation({ meeting, utterance, matches }: Hit, position: number): Citation {
  const next = meeting.utterances.at(utterance.idx + 1)
  return {
    ref: `S${position}`,
    meetingId: meeting.id,
    meetingTitle: meeting.title,
    startS: utterance.startS,
    endS: next ? next.startS : meeting.durationS,
    speakers: [utterance.speaker],
    text: `[${formatTime(utterance.startS)}] ${utterance.speaker}: ${utterance.text}`,
    score: Math.min(0.95, Math.round((0.5 + matches * 0.12) * 100) / 100),
    utteranceStart: utterance.idx,
    utteranceEnd: utterance.idx,
    focusUtteranceIdx: utterance.idx,
  }
}

function shorten(text: string): string {
  return text.length > MAX_QUOTE_CHARS ? `${text.slice(0, MAX_QUOTE_CHARS).trimEnd()}…` : text
}

function buildAnswer(hits: Hit[], showTitles: boolean): string {
  const bullets = hits.map(({ meeting, utterance }, i) => {
    const where = showTitles ? ` (${meeting.title})` : ''
    return `- **${utterance.speaker}**${where}: ${shorten(utterance.text)} [S${i + 1}]`
  })
  return `Here is what the transcript says:\n\n${bullets.join('\n')}`
}

function pickMeetings(meetingIds: string[] | null): MeetingDetail[] {
  const all = readMeetings()
  if (meetingIds === null) return all
  const selected = all.filter((m) => meetingIds.includes(m.id))
  if (selected.length === 0) {
    throw new ApiError('meeting_not_found', 'The selected meeting does not exist. It may have been deleted.', 404)
  }
  return selected
}

function standaloneQuestion({ question, history }: ChatRequest): string {
  const lastQuestion = history.findLast((turn) => turn.role === 'user')
  return lastQuestion ? `${lastQuestion.content} – ${question}` : question
}

const MOCK_TRACE = {
  route: 'rag' as const,
  routeReason: 'default',
  topSimilarity: null,
  promptVersion: 'mock',
  promptTokens: 0,
  outputTokens: 0,
}

/**
 * Mock of POST /api/chat. Answers from keyword matches with 1–3 citations, or notFound when nothing matches.
 * Test triggers: "simulate error" fails with a 502; "simulate ungrounded" returns an answer with
 * grounded=false and no citations.
 */
export async function askQuestion(request: ChatRequest): Promise<ChatResponse> {
  await delay()
  if (request.question.toLowerCase().includes('simulate error')) {
    throw new ApiError('llm_unavailable', 'The assistant is temporarily unavailable. Try again in a moment.', 502)
  }
  const meetings = pickMeetings(request.meetingIds)
  const ungrounded = request.question.toLowerCase().includes('simulate ungrounded')
  const hits = ungrounded ? [] : retrieve(request.question, meetings)
  const retrievalMs = 20 + (request.question.length % 40)
  const chunksConsidered = Math.min(8, meetings.reduce((n, m) => n + m.utteranceCount, 0))
  const base = { grounded: true, standaloneQuestion: standaloneQuestion(request) }

  if (hits.length === 0 && !ungrounded) {
    const trace = { ...MOCK_TRACE, retrievalMs, llmMs: 0, totalMs: retrievalMs, chunksConsidered }
    return { ...base, answer: NOT_FOUND_ANSWER, citations: [], notFound: true, trace }
  }
  const llmMs = 350 + ((request.question.length * 7) % 400)
  const trace = { ...MOCK_TRACE, retrievalMs, llmMs, totalMs: retrievalMs + llmMs, chunksConsidered }
  if (ungrounded) {
    return { ...base, answer: UNGROUNDED_ANSWER, citations: [], grounded: false, notFound: false, trace }
  }
  return {
    ...base,
    answer: buildAnswer(hits, meetings.length > 1),
    citations: hits.map((hit, i) => toCitation(hit, i + 1)),
    notFound: false,
    trace,
  }
}
