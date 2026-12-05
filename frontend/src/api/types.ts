// Mirrors the API contract in the root CLAUDE.md. Change both together.

/** GET /api/health. A 503 with status "degraded" means the model or database is not ready. */
export type Health = { status: 'ok' | 'degraded'; modelLoaded: boolean; dbReachable: boolean }

export type Meeting = {
  id: string
  title: string
  createdAt: string
  durationS: number
  speakers: string[]
  utteranceCount: number
  /** Counted by the backend in the list query; 0 when the meeting has no insights. */
  decisionCount: number
  actionItemCount: number
  riskCount: number
}

export type Utterance = { idx: number; speaker: string; startS: number; text: string }

export type Decision = { text: string; timestamp: string | null; speaker: string | null }

export type ActionItem = {
  task: string
  owner: string | null
  due: string | null
  timestamp: string | null
}

/** Risks, blockers, concerns and open questions raised in the meeting. */
export type Risk = { text: string; speaker: string | null; timestamp: string | null }

export type Insights = {
  summary: string
  decisions: Decision[]
  actionItems: ActionItem[]
  risks: Risk[]
  topics: string[]
}

export type MeetingDetail = Meeting & { utterances: Utterance[]; insights: Insights }

export type ChatTurn = { role: 'user' | 'assistant'; content: string }

export type ChatRequest = {
  question: string
  meetingIds: string[] | null
  history: ChatTurn[]
}

export type Citation = {
  ref: string
  meetingId: string
  meetingTitle: string
  startS: number
  endS: number
  speakers: string[]
  text: string
  score: number
  utteranceStart: number
  utteranceEnd: number
  /** The line inside [utteranceStart, utteranceEnd] that best supports the cited sentence. */
  focusUtteranceIdx: number
}

export type Route = 'insights' | 'rag' | 'smalltalk'

export type Trace = {
  route: Route
  routeReason: string
  retrievalMs: number
  llmMs: number
  totalMs: number
  chunksConsidered: number
  topSimilarity: number | null
  promptVersion: string
  promptTokens: number
  outputTokens: number
}

export type ChatResponse = {
  answer: string
  citations: Citation[]
  grounded: boolean
  notFound: boolean
  standaloneQuestion: string
  trace: Trace
}
