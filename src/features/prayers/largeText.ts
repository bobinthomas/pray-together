const LARGE_TEXT_KEY = 'rosary-large-text'

export function readLargeText(): boolean {
  try {
    return localStorage.getItem(LARGE_TEXT_KEY) === '1'
  } catch {
    return false
  }
}

export function saveLargeText(value: boolean) {
  try {
    localStorage.setItem(LARGE_TEXT_KEY, value ? '1' : '0')
  } catch {
    // Storage is not available.
  }
}
