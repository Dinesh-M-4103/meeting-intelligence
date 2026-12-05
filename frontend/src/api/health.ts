import { request } from '@/api/client'
import type { Health } from '@/api/types'

/** GET /api/health – resolves when the backend is ready (model loaded, database reachable). */
export function checkHealth(): Promise<Health> {
  return request<Health>('/api/health')
}
