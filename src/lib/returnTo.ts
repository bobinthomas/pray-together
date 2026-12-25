const KEY = 'return-to'
const MAX_AGE_MS = 24 * 60 * 60 * 1000

/** Only paths inside this app. '//host' and '/\host' would leave it. */
function isAppPath(path: unknown): path is string {
  return typeof path === 'string' && /^\/(?![/\\])/.test(path)
}

/**
 * Remember where to go after login. Kept in localStorage so it survives the
 * Google redirect and an email confirmation link opened in a new tab.
 */
export function saveReturnTo(path: string, now = Date.now()) {
  if (!isAppPath(path)) return
  try {
    localStorage.setItem(KEY, JSON.stringify({ path, savedAt: now }))
  } catch {
    // Storage is not available.
  }
}

export function readReturnTo(now = Date.now()): string | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const data = JSON.parse(raw) as { path?: unknown; savedAt?: unknown } | null
    if (!data || !isAppPath(data.path) || typeof data.savedAt !== 'number') return null
    return now - data.savedAt <= MAX_AGE_MS ? data.path : null
  } catch {
    return null
  }
}

export function clearReturnTo() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Storage is not available.
  }
}
