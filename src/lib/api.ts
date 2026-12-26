/** Calls to our own server. The sign-in cookie goes along by itself. */

const TIMEOUT_MS = 15_000

export class ApiError extends Error {
  /** 0 means that no answer came: no connection, or the server is down. */
  readonly status: number

  constructor(status: number, code: string) {
    super(code)
    this.status = status
  }
}

let onSignedOut = () => {}

/** Runs when the server says that this person is no longer signed in. */
export function whenSignedOut(listener: () => void) {
  onSignedOut = listener
  return () => {
    if (onSignedOut === listener) onSignedOut = () => {}
  }
}

export async function api<T = void>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api/${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch {
    throw new ApiError(0, 'no_connection')
  }
  if (response.status === 204) return undefined as T
  const data = (await response.json().catch(() => null)) as (T & { error?: string }) | null
  if (!response.ok) {
    const code = data?.error ?? 'failed'
    // Only our own answer counts. A public Wi-Fi page could also send 401.
    if (response.status === 401 && code === 'signed_out') onSignedOut()
    throw new ApiError(response.status, code)
  }
  // Without JSON the answer did not come from our server.
  if (data === null) throw new ApiError(0, 'no_connection')
  return data
}
