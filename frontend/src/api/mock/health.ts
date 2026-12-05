import type { Health } from '@/api/types'

/** Mock of GET /api/health: the mock backend is always ready. */
export function checkHealth(): Promise<Health> {
  return Promise.resolve({ status: 'ok', modelLoaded: true, dbReachable: true })
}
