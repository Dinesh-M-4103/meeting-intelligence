/** Mock of GET /api/health: the mock backend is always up. */
export function checkHealth(): Promise<{ status: 'ok' }> {
  return Promise.resolve({ status: 'ok' })
}
