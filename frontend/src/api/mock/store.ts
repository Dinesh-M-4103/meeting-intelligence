import type { MeetingDetail } from '@/api/types'

const STORAGE_KEY = 'meeting-intelligence:mock-meetings'

/** Reads the mock meetings kept in localStorage, so they survive a page refresh. */
export function readMeetings(): MeetingDetail[] {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as MeetingDetail[]) : []
  } catch {
    // Corrupted mock data is not worth keeping; start again from an empty list.
    localStorage.removeItem(STORAGE_KEY)
    return []
  }
}

export function writeMeetings(meetings: MeetingDetail[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(meetings))
}
