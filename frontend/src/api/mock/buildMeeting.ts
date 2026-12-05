import { insightCounts } from '@/api/mock/insightCounts'
import { SAMPLE_TRANSCRIPTS } from '@/api/samples'
import type { Insights, MeetingDetail, Utterance } from '@/api/types'
import { SAMPLE_META } from '@/api/mock/sampleInsights'

const WORDS_PER_SECOND = 2.5

function titleFromFileName(fileName: string): string {
  const words = fileName.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

function estimateDuration(utterances: Utterance[]): number {
  const last = utterances[utterances.length - 1]
  const spokenSeconds = Math.ceil(last.text.split(/\s+/).length / WORDS_PER_SECOND)
  return last.startS + Math.max(5, spokenSeconds)
}

function placeholderInsights(title: string, speakers: string[]): Insights {
  return {
    summary: `${title}: a transcript with ${speakers.join(', ')}. Mock mode only generates insights for the three sample meetings.`,
    decisions: [],
    actionItems: [],
    risks: [],
    topics: [],
  }
}

/** Builds the meeting the backend would return. The three sample files get their curated insights. */
export function buildMeeting(fileName: string, text: string, utterances: Utterance[]): MeetingDetail {
  const sample = SAMPLE_TRANSCRIPTS.find((s) => s.text.trim() === text.trim())
  const meta = sample ? SAMPLE_META[sample.fileName] : undefined
  const title = meta?.title ?? titleFromFileName(fileName)
  const speakers = [...new Set(utterances.map((u) => u.speaker))]
  const insights = meta?.insights ?? placeholderInsights(title, speakers)
  return {
    id: `m-${crypto.randomUUID().slice(0, 8)}`,
    title,
    createdAt: new Date().toISOString(),
    durationS: estimateDuration(utterances),
    speakers,
    utteranceCount: utterances.length,
    ...insightCounts(insights),
    utterances,
    insights,
  }
}
