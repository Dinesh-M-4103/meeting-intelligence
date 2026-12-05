const BASE_URL = import.meta.env.VITE_API_URL ?? ''

/** Error raised for every failed API call. `network_error` (status 0) means the server is unreachable. */
export class ApiError extends Error {
  readonly code: string
  readonly status: number

  constructor(code: string, message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

/** User-facing text for any error thrown by an API call. */
export function getErrorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Something went wrong. Try again.'
}

function isErrorEnvelope(body: unknown): body is { error: { code: string; message: string } } {
  if (typeof body !== 'object' || body === null || !('error' in body)) return false
  const { error } = body
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string' &&
    'message' in error &&
    typeof error.message === 'string'
  )
}

async function toApiError(response: Response): Promise<ApiError> {
  try {
    const body: unknown = await response.json()
    if (isErrorEnvelope(body)) {
      return new ApiError(body.error.code, body.error.message, response.status)
    }
  } catch {
    // The body is not JSON (for example an HTML error page); use the generic error below.
  }
  return new ApiError(
    'http_error',
    `The server returned an error (${response.status}). Try again in a moment.`,
    response.status,
  )
}

async function send(path: string, init?: RequestInit): Promise<Response> {
  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, init)
  } catch {
    throw new ApiError(
      'network_error',
      'Cannot reach the server. Check that the backend is running, then try again.',
      0,
    )
  }
  if (!response.ok) throw await toApiError(response)
  return response
}

/** Sends a request and parses the JSON body. Throws ApiError on any failure. */
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await send(path, init)
  try {
    return (await response.json()) as T
  } catch {
    throw new ApiError('invalid_response', 'The server sent an unreadable response. Try again.', response.status)
  }
}

/** Sends a request that returns no body (204). Throws ApiError on any failure. */
export async function requestVoid(path: string, init?: RequestInit): Promise<void> {
  await send(path, init)
}

/** POSTs a JSON body and parses the JSON response. */
export function postJson<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}
