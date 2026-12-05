import { request, requestVoid } from '@/api/client'
import type { Meeting, MeetingDetail } from '@/api/types'

/** GET /api/meetings – all meetings, without utterances or insights. */
export function listMeetings(): Promise<Meeting[]> {
  return request<Meeting[]>('/api/meetings')
}

/** GET /api/meetings/:id – one meeting with transcript and insights. */
export function getMeeting(id: string): Promise<MeetingDetail> {
  return request<MeetingDetail>(`/api/meetings/${encodeURIComponent(id)}`)
}

/** POST /api/meetings – uploads a .txt/.vtt transcript (multipart) and returns the processed meeting. */
export function uploadMeeting(file: File): Promise<MeetingDetail> {
  const form = new FormData()
  form.append('file', file)
  return request<MeetingDetail>('/api/meetings', { method: 'POST', body: form })
}

/** DELETE /api/meetings/:id – removes a meeting and its indexed chunks. */
export function deleteMeeting(id: string): Promise<void> {
  return requestVoid(`/api/meetings/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
