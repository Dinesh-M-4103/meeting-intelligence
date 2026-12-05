import { createContext, useContext } from 'react'
import type { MeetingsState } from '@/features/meetings/useMeetingsState'

export const MeetingsContext = createContext<MeetingsState | null>(null)

/** The shared meeting list: `{ meetings, status, error, refresh, retry, remove }`. */
export function useMeetings(): MeetingsState {
  const context = useContext(MeetingsContext)
  if (!context) throw new Error('useMeetings must be used inside <MeetingsProvider>')
  return context
}
