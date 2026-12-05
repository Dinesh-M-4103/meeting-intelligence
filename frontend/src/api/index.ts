import * as realChat from '@/api/chat'
import * as realHealth from '@/api/health'
import * as realMeetings from '@/api/meetings'
import * as mockChat from '@/api/mock/chat'
import * as mockHealth from '@/api/mock/health'
import * as mockMeetings from '@/api/mock/meetings'

// The mock modules must have the same exports and signatures as the real ones (checked by `typeof`).
const useMock = import.meta.env.VITE_USE_MOCK === 'true'
const meetings: typeof realMeetings = useMock ? mockMeetings : realMeetings
const chat: typeof realChat = useMock ? mockChat : realChat
const health: typeof realHealth = useMock ? mockHealth : realHealth

export const { listMeetings, getMeeting, uploadMeeting, deleteMeeting } = meetings
export const { askQuestion } = chat
export const { checkHealth } = health

export { ApiError, getErrorMessage } from '@/api/client'
export { SAMPLE_TRANSCRIPTS } from '@/api/samples'
export type * from '@/api/types'
