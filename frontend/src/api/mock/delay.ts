const MIN_MS = 300
const MAX_MS = 800

/** Resolves after 300–800 ms to imitate network and processing time. */
export function delay(): Promise<void> {
  const ms = MIN_MS + Math.random() * (MAX_MS - MIN_MS)
  return new Promise((resolve) => setTimeout(resolve, ms))
}
