import { useState } from 'react'
import type { Utterance } from '@/api'

/** Search text for the transcript and how many lines contain it (case-insensitive). */
export function useTranscriptSearch(utterances: Utterance[]) {
  const [query, setQuery] = useState('')
  const needle = query.trim().toLowerCase()
  const matchCount = needle ? utterances.filter((u) => u.text.toLowerCase().includes(needle)).length : 0
  return { query, setQuery, matchCount }
}
