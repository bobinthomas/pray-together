import {
  flushIfEnabled,
  readWaiting,
  type PrayerEntry,
  type SendResult,
} from '@/features/rewards/log'
import { api, ApiError } from '@/lib/api'
import type { NotificationPrefs } from '@/types/database'

const CAN_NEVER_BE_SAVED = 422

async function sendEntry(entry: PrayerEntry): Promise<SendResult> {
  try {
    await api('POST', 'prayers', entry)
    return 'sent'
  } catch (error) {
    return error instanceof ApiError && error.status === CAN_NEVER_BE_SAVED ? 'rejected' : 'failed'
  }
}

/** Sending, deleting and switching take turns, so none of them can undo another. */
let turn: Promise<unknown> = Promise.resolve()

function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const result = turn.then(work)
  turn = result.catch(() => {})
  return result
}

function flush(userId: string): Promise<boolean | null> {
  return flushIfEnabled(
    userId,
    () => fetchEnabled(userId),
    sendEntry,
  )
}

/**
 * Never throws. Prayers that could not be sent stay on the phone.
 * Returns the account's garden setting, or null when it could not be read.
 */
export function sendWaiting(userId: string): Promise<boolean | null> {
  return inTurn(() => flush(userId))
}

export async function fetchEntries(): Promise<PrayerEntry[]> {
  const entries: PrayerEntry[] = []
  // They come in parts of at most 1,000.
  for (let after: number | null = 0; after !== null; ) {
    const part: { entries: PrayerEntry[]; next: number | null } = await api('GET', `prayers?after=${after}`)
    entries.push(...part.entries)
    after = part.next
  }
  return entries
}

export function deleteEntries(): Promise<void> {
  return inTurn(() => api('DELETE', 'prayers'))
}

async function fetchEnabled(userId: string): Promise<boolean> {
  const prefs = await api<NotificationPrefs>('GET', 'prefs')
  // Someone else signed in on this phone. Prayers must never go to another account.
  if (prefs.user_id !== userId) throw new Error('Another account')
  return prefs.garden_enabled
}

export function saveEnabledRemote(userId: string, on: boolean): Promise<void> {
  return inTurn(async () => {
    // Prayers finished before the switch still belong in the garden.
    if (!on && readWaiting(userId).length > 0) await flush(userId)
    await api('PATCH', 'prefs', { garden_enabled: on })
  })
}
