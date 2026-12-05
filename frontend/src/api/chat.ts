import { postJson } from '@/api/client'
import type { ChatRequest, ChatResponse } from '@/api/types'

/** POST /api/chat – answers a question with citations. `meetingIds: null` searches all meetings. */
export function askQuestion(request: ChatRequest): Promise<ChatResponse> {
  return postJson<ChatResponse>('/api/chat', request)
}
