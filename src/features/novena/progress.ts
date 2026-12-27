export interface NovenaProgress {
  /** The next day to pray. */
  day: number
  /** Local date (YYYY-MM-DD) when the previous day was prayed. */
  lastPrayed: string | null
}

const key = (id: string) => `novena-progress-${id}`

export function localDate(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function readNovena(id: string, totalDays: number): NovenaProgress {
  const start: NovenaProgress = { day: 1, lastPrayed: null }
  try {
    const raw = localStorage.getItem(key(id))
    if (!raw) return start
    const data = JSON.parse(raw) as unknown
    // Earlier versions stored only the day number.
    const saved = (typeof data === 'number' ? { day: data } : data) as {
      day?: unknown
      lastPrayed?: unknown
    } | null
    const day = saved?.day
    if (typeof day !== 'number' || !Number.isInteger(day) || day < 1 || day > totalDays) return start
    return { day, lastPrayed: typeof saved?.lastPrayed === 'string' ? saved.lastPrayed : null }
  } catch {
    return start
  }
}

export function saveNovena(id: string, progress: NovenaProgress) {
  try {
    localStorage.setItem(key(id), JSON.stringify(progress))
  } catch {
    // Storage is not available.
  }
}

export function clearNovena(id: string) {
  try {
    localStorage.removeItem(key(id))
  } catch {
    // Storage is not available.
  }
}

/** Progress after praying the current day, or null when the novena is complete. */
export function finishDay(
  progress: NovenaProgress,
  totalDays: number,
  today = localDate(),
): NovenaProgress | null {
  if (progress.day >= totalDays) return null
  return { day: progress.day + 1, lastPrayed: today }
}

export function isRestingToday(progress: NovenaProgress, today = localDate()): boolean {
  return progress.lastPrayed === today
}
