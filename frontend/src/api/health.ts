import { request } from '@/api/client'

/** GET /api/health – resolves when the backend is up, rejects with ApiError otherwise. */
export function checkHealth(): Promise<{ status: 'ok' }> {
  return request<{ status: 'ok' }>('/api/health')
}
