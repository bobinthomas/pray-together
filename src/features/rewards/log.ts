/** Rules for the prayer garden, and the prayers waiting on this phone to be sent. */

export interface PrayerEntry {
  kind: 'rosary' | 'novena_day'
  mystery_set: string | null
  novena_id: string | null
  novena_day: number | null
  /** Local date (YYYY-MM-DD) when the prayer was finished. */
  prayed_on: string
  /** The same prayer never counts twice. */
  dedupe_key: string
}

export type MilestoneId =
  | 'firstRosary'
  | 'fourSets'
  | 'firstNovena'
  | 'rosary10'
  | 'rosary50'
  | 'rosary150'

export interface Milestone {
  id: MilestoneId
  reachedOn: string | null
}

const MIN_ROSARY_MS = 5 * 60 * 1000
const MYSTERY_SETS = 4
const LAST_NOVENA_DAY = 9

export function rosaryEntry(
  source: { runId: string } | { room: string },
  mysterySet: string,
  day: string,
): PrayerEntry {
  return {
    kind: 'rosary',
    mystery_set: mysterySet,
    novena_id: null,
    novena_day: null,
    prayed_on: day,
    dedupe_key: 'runId' in source ? `solo:${source.runId}` : `live:${source.room}:${mysterySet}`,
  }
}

export function novenaEntry(novenaId: string, novenaDay: number, day: string): PrayerEntry {
  return {
    kind: 'novena_day',
    mystery_set: null,
    novena_id: novenaId,
    novena_day: novenaDay,
    prayed_on: day,
    dedupe_key: `novena:${novenaId}:${novenaDay}:${day}`,
  }
}

/** Null means the Rosary was started before the app kept the time. It counts. */
export function prayedLongEnough(startedAt: number | null, now = Date.now()): boolean {
  return startedAt === null || now - startedAt >= MIN_ROSARY_MS
}

/** In a live room everyone who followed for long enough shares the finished Rosary. */
export function liveRosaryDone(
  index: number,
  lastIndex: number,
  since: number | null,
  now = Date.now(),
): boolean {
  return index >= lastIndex && since !== null && prayedLongEnough(since, now)
}

function dateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/** The days of this week with a prayer, Sunday first. */
export function weekDays(entries: PrayerEntry[], today: string): boolean[] {
  const [year, month, day] = today.split('-').map(Number)
  const weekday = new Date(year, month - 1, day).getDay()
  const prayed = new Set(entries.map((e) => e.prayed_on))
  return Array.from({ length: 7 }, (_, i) =>
    prayed.has(dateKey(new Date(year, month - 1, day - weekday + i))),
  )
}

/** Roses and candles for each month with a prayer, newest first. */
export function byMonth(
  entries: PrayerEntry[],
): { month: string; roses: number; candles: number }[] {
  const months = new Map<string, { month: string; roses: number; candles: number }>()
  for (const entry of entries) {
    const month = entry.prayed_on.slice(0, 7)
    const counts = months.get(month) ?? { month, roses: 0, candles: 0 }
    if (entry.kind === 'rosary') counts.roses += 1
    else counts.candles += 1
    months.set(month, counts)
  }
  return [...months.values()].sort((a, b) => b.month.localeCompare(a.month))
}

export function milestones(entries: PrayerEntry[]): Milestone[] {
  const sorted = [...entries].sort((a, b) => a.prayed_on.localeCompare(b.prayed_on))
  const rosaries = sorted.filter((e) => e.kind === 'rosary')
  const nth = (n: number) => rosaries[n - 1]?.prayed_on ?? null

  const sets = new Set<string | null>()
  const allSets = rosaries.find((e) => sets.add(e.mystery_set).size === MYSTERY_SETS)
  const novena = sorted.find((e) => e.kind === 'novena_day' && e.novena_day === LAST_NOVENA_DAY)

  return [
    { id: 'firstRosary', reachedOn: nth(1) },
    { id: 'fourSets', reachedOn: allSets?.prayed_on ?? null },
    { id: 'firstNovena', reachedOn: novena?.prayed_on ?? null },
    { id: 'rosary10', reachedOn: nth(10) },
    { id: 'rosary50', reachedOn: nth(50) },
    { id: 'rosary150', reachedOn: nth(150) },
  ]
}

/** The milestone reached between the two lists. The later one wins if there are several. */
export function newMilestone(before: PrayerEntry[], after: PrayerEntry[]): MilestoneId | null {
  const earlier = milestones(before)
  return milestones(after).findLast((m, i) => m.reachedOn && !earlier[i].reachedOn)?.id ?? null
}

export function mergeEntries(saved: PrayerEntry[], waiting: PrayerEntry[]): PrayerEntry[] {
  return [...new Map([...saved, ...waiting].map((e) => [e.dedupe_key, e])).values()]
}

const waitingKey = (userId: string) => `prayer-waiting-${userId}`
const enabledKey = (userId: string) => `garden-enabled-${userId}`

function isEntry(value: unknown): value is PrayerEntry {
  const entry = value as Partial<PrayerEntry> | null
  return (
    (entry?.kind === 'rosary' || entry?.kind === 'novena_day') &&
    typeof entry.prayed_on === 'string' &&
    typeof entry.dedupe_key === 'string'
  )
}

/** Prayers finished on this phone that the account does not have yet. */
export function readWaiting(userId: string): PrayerEntry[] {
  try {
    const data = JSON.parse(localStorage.getItem(waitingKey(userId)) ?? '[]') as unknown
    return Array.isArray(data) ? data.filter(isEntry) : []
  } catch {
    return []
  }
}

function saveWaiting(userId: string, entries: PrayerEntry[]) {
  try {
    if (entries.length === 0) localStorage.removeItem(waitingKey(userId))
    else localStorage.setItem(waitingKey(userId), JSON.stringify(entries))
  } catch {
    // Storage is not available.
  }
}

export function addWaiting(userId: string, entry: PrayerEntry) {
  const waiting = readWaiting(userId)
  if (waiting.some((e) => e.dedupe_key === entry.dedupe_key)) return
  saveWaiting(userId, [...waiting, entry])
}

export function removeWaiting(userId: string, dedupeKey: string) {
  saveWaiting(
    userId,
    readWaiting(userId).filter((e) => e.dedupe_key !== dedupeKey),
  )
}

export function clearWaiting(userId: string) {
  saveWaiting(userId, [])
}

/** The last known garden setting, so it also holds without a connection. */
export function readEnabled(userId: string): boolean {
  try {
    return localStorage.getItem(enabledKey(userId)) !== 'off'
  } catch {
    return true
  }
}

export function saveEnabled(userId: string, on: boolean) {
  try {
    localStorage.setItem(enabledKey(userId), on ? 'on' : 'off')
  } catch {
    // Storage is not available.
  }
}

/** 'rejected' means the prayer can never be saved. 'failed' means try again later. */
export type SendResult = 'sent' | 'rejected' | 'failed'

/** Send the waiting prayers one at a time, so a bad one cannot block the rest. */
export async function flushWaiting(
  userId: string,
  send: (entry: PrayerEntry) => Promise<SendResult>,
) {
  for (const entry of readWaiting(userId)) {
    if ((await send(entry)) !== 'failed') removeWaiting(userId, entry.dedupe_key)
  }
}

/**
 * Send only after the account says the garden is on: it may have been turned off
 * on another phone, and then nothing more may be saved.
 * Returns the setting, or null when it could not be read.
 */
export async function flushIfEnabled(
  userId: string,
  readSetting: () => Promise<boolean>,
  send: (entry: PrayerEntry) => Promise<SendResult>,
): Promise<boolean | null> {
  let on: boolean
  try {
    on = await readSetting()
  } catch {
    return null
  }
  if (on) await flushWaiting(userId, send)
  else clearWaiting(userId)
  return on
}
