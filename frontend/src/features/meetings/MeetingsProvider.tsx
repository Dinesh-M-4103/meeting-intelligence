import type { ReactNode } from 'react'
import { MeetingsContext } from '@/features/meetings/useMeetings'
import { useMeetingsState } from '@/features/meetings/useMeetingsState'

type MeetingsProviderProps = { children: ReactNode }

export function MeetingsProvider({ children }: MeetingsProviderProps) {
  const state = useMeetingsState()
  return <MeetingsContext.Provider value={state}>{children}</MeetingsContext.Provider>
}
