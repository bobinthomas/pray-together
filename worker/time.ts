/** Local times and repeating schedules. No imports, so it also runs in Node. */

const DAY_MS = 24 * 60 * 60 * 1000

export function isTimeZone(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 60) return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value })
    return true
  } catch {
    return false
  }
}

/** Reads the wall clock of one time zone. Kept, because making the formatter is slow. */
export function clock(timeZone: string) {
  const known = clocks.get(timeZone)
  if (known) return known
  const made = makeClock(timeZone)
  clocks.set(timeZone, made)
  return made
}

const clocks = new Map<string, ReturnType<typeof makeClock>>()

function makeClock(timeZone: string) {
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  })

  /** The local wall clock at a moment, written as if it were UTC. */
  function wall(at: number): number {
    const parts: Record<string, number> = {}
    for (const { type, value } of format.formatToParts(at)) parts[type] = Number(value)
    return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
  }

  /** The moment when the wall clock shows this. A time skipped by a clock change moves to after it. */
  function moment(local: number): number {
    const before = local - (wall(local - DAY_MS) - (local - DAY_MS))
    const after = local - (wall(local + DAY_MS) - (local + DAY_MS))
    if (wall(before) === local) return before
    if (wall(after) === local) return after
    return before
  }

  return { wall, moment }
}

export const dateOf = (local: number) => new Date(local).toISOString().slice(0, 10)

/** The next moment after `after` when it is this time of day. */
export function nextDaily(timeOfDay: string, timeZone: string, after: number): number {
  const [hours, minutes] = timeOfDay.split(':').map(Number)
  const { wall, moment } = clock(timeZone)
  const midnight = Date.parse(`${dateOf(wall(after))}T00:00:00Z`)
  for (let day = 0; ; day++) {
    const at = moment(midnight + day * DAY_MS + (hours * 60 + minutes) * 60_000)
    if (at > after) return at
  }
}

export type Recurrence = 'none' | 'daily' | 'weekly'

/** The starts of a repeating schedule from `from` up to `until`, always at the same local time. */
export function occurrences(
  startAt: number,
  recurrence: Exclude<Recurrence, 'none'>,
  timeZone: string,
  from: number,
  until: number,
): { startsAt: number; localDate: string }[] {
  const step = recurrence === 'daily' ? DAY_MS : 7 * DAY_MS
  const { wall, moment } = clock(timeZone)
  const first = wall(startAt)
  const found: { startsAt: number; localDate: string }[] = []
  // Start one step early: the wall clock and UTC can be most of a day apart.
  const skip = Math.max(0, Math.floor((from - startAt) / step) - 1)
  for (let n = skip; ; n++) {
    const local = first + n * step
    const startsAt = n === 0 ? startAt : moment(local)
    if (startsAt >= until) return found
    if (startsAt >= from) found.push({ startsAt, localDate: dateOf(local) })
  }
}
