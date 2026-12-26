import {
  flushIfEnabled,
  readWaiting,
  type PrayerEntry,
  type SendResult,
} from '@/features/rewards/log'
import { requireSupabase } from '@/lib/supabase'

const PAGE = 1000
const CHECK_VIOLATION = '23514'

async function sendEntry(userId: string, entry: PrayerEntry): Promise<SendResult> {
  try {
    const { error } = await requireSupabase()
      .from('prayer_log')
      .upsert(
        {
          user_id: userId,
          kind: entry.kind,
          mystery_set: entry.mystery_set,
          novena_id: entry.novena_id,
          novena_day: entry.novena_day,
          prayed_on: entry.prayed_on,
          dedupe_key: entry.dedupe_key,
        },
        { onConflict: 'user_id,dedupe_key', ignoreDuplicates: true },
      )
    if (!error) return 'sent'
    return error.code === CHECK_VIOLATION ? 'rejected' : 'failed'
  } catch {
    return 'failed'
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
    (entry) => sendEntry(userId, entry),
  )
}

/**
 * Never throws. Prayers that could not be sent stay on the phone.
 * Returns the account's garden setting, or null when it could not be read.
 */
export function sendWaiting(userId: string): Promise<boolean | null> {
  return inTurn(() => flush(userId))
}

export async function fetchEntries(userId: string): Promise<PrayerEntry[]> {
  const entries: PrayerEntry[] = []
  // The database returns at most 1,000 rows for one request.
  for (;;) {
    const { data, error } = await requireSupabase()
      .from('prayer_log')
      .select('kind, mystery_set, novena_id, novena_day, prayed_on, dedupe_key')
      .eq('user_id', userId)
      .order('created_at')
      .order('id')
      .range(entries.length, entries.length + PAGE - 1)
    if (error) throw error
    entries.push(...data)
    if (data.length < PAGE) return entries
  }
}

export function deleteEntries(userId: string): Promise<void> {
  return inTurn(async () => {
    const { error } = await requireSupabase().from('prayer_log').delete().eq('user_id', userId)
    if (error) throw error
  })
}

async function fetchEnabled(userId: string): Promise<boolean> {
  const { data, error } = await requireSupabase()
    .from('notification_prefs')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error
  return data?.garden_enabled ?? true
}

export function saveEnabledRemote(userId: string, on: boolean): Promise<void> {
  return inTurn(async () => {
    // Prayers finished before the switch still belong in the garden.
    if (!on && readWaiting(userId).length > 0) await flush(userId)
    const { error } = await requireSupabase()
      .from('notification_prefs')
      .upsert(
        { user_id: userId, garden_enabled: on, updated_at: new Date().toISOString() },
        { onConflict: 'user_id' },
      )
    if (error) throw error
  })
}
