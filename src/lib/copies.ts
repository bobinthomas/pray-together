/** The last answers of the server, kept on this phone so the app opens without a connection. */
const PREFIX = 'copy:'

export function readCopy<T>(name: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + name) ?? 'null') as T | null
  } catch {
    return null
  }
}

export function saveCopy(name: string, value: unknown) {
  try {
    localStorage.setItem(PREFIX + name, JSON.stringify(value))
  } catch {
    // Storage is not available.
  }
}

/** Nothing of one person may stay for the next. */
export function clearCopies() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(PREFIX)) localStorage.removeItem(key)
    }
  } catch {
    // Storage is not available.
  }
}

/** Runs when another tab changed or cleared this copy. */
export function whenCopyChanges(name: string, listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === PREFIX + name || event.key === null) listener()
  }
  window.addEventListener('storage', onStorage)
  return () => window.removeEventListener('storage', onStorage)
}
