import { ApiError } from '@/api/client'
import type { Meeting, MeetingDetail } from '@/api/types'
import { buildMeeting } from '@/api/mock/buildMeeting'
import { insightCounts } from '@/api/mock/insightCounts'
import { delay } from '@/api/mock/delay'
import { readMeetings, writeMeetings } from '@/api/mock/store'
import { parseTranscript } from '@/api/mock/transcriptParser'

const MAX_FILE_BYTES = 2 * 1024 * 1024

function toMeeting(detail: MeetingDetail): Meeting {
  return {
    id: detail.id,
    title: detail.title,
    createdAt: detail.createdAt,
    durationS: detail.durationS,
    speakers: detail.speakers,
    utteranceCount: detail.utteranceCount,
    ...insightCounts(detail.insights),
  }
}

function validateFile(file: File): void {
  if (!/\.txt$/i.test(file.name)) {
    throw new ApiError('unsupported_file', 'Only .txt transcripts are supported.', 415)
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new ApiError('file_too_large', 'The file is larger than 2 MB. Upload a smaller transcript.', 413)
  }
}

/** Mock of GET /api/meetings, newest first. */
export async function listMeetings(): Promise<Meeting[]> {
  await delay()
  return readMeetings()
    .map(toMeeting)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

/** Mock of GET /api/meetings/:id. */
export async function getMeeting(id: string): Promise<MeetingDetail> {
  await delay()
  const meeting = readMeetings().find((m) => m.id === id)
  if (!meeting) throw new ApiError('meeting_not_found', 'This meeting does not exist. It may have been deleted.', 404)
  return { ...meeting, ...insightCounts(meeting.insights) }
}

/** Mock of POST /api/meetings. Parses "[HH:MM:SS] Speaker: text" lines like the backend will. */
export async function uploadMeeting(file: File): Promise<MeetingDetail> {
  validateFile(file)
  await delay()
  const text = await file.text()
  const utterances = parseTranscript(text)
  if (utterances.length === 0) {
    throw new ApiError(
      'invalid_transcript',
      'No lines like "[00:01:23] Speaker: text" were found. Check the transcript format and try again.',
      422,
    )
  }
  const meeting = buildMeeting(file.name, text, utterances)
  writeMeetings([...readMeetings(), meeting])
  return meeting
}

/** Mock of DELETE /api/meetings/:id. */
export async function deleteMeeting(id: string): Promise<void> {
  await delay()
  const meetings = readMeetings()
  if (!meetings.some((m) => m.id === id)) {
    throw new ApiError('meeting_not_found', 'This meeting does not exist. It may have been deleted.', 404)
  }
  writeMeetings(meetings.filter((m) => m.id !== id))
}
