/** Makes the sessions of a schedule, and keeps the next two weeks of repeating ones filled. */
import type { Env } from './env.ts'
import { dateOf, clock, occurrences, type Recurrence } from './time.ts'

const DAY_MS = 24 * 60 * 60 * 1000
const AHEAD_MS = 14 * DAY_MS
/** The free plan gives each run little computing time. Each schedule needs this once a day. */
const SCHEDULES_EACH_RUN = 1

export interface ScheduleRow {
  id: string
  group_id: string
  title: string
  start_at: string
  duration_minutes: number
  timezone: string
  recurrence: Recurrence
  created_by: string
}

interface NewSession {
  startsAt: number
  localDate: string
}

export function firstSessions(schedule: ScheduleRow, now: number) {
  const start = Date.parse(schedule.start_at)
  if (schedule.recurrence === 'none') {
    const localDate = dateOf(clock(schedule.timezone).wall(start))
    return { sessions: [{ startsAt: start, localDate }], filledUntil: null }
  }
  // Include one that is going on now, and the first one however far ahead it is.
  const from = now - schedule.duration_minutes * 60_000
  const until = Math.max(now + AHEAD_MS, start + 1)
  return {
    sessions: occurrences(start, schedule.recurrence, schedule.timezone, from, until),
    filledUntil: new Date(until).toISOString(),
  }
}

/** Safe to repeat: a day that already has its session is left alone, also when it was cancelled. */
export function saveSessions(db: D1Database, schedule: ScheduleRow, sessions: NewSession[]) {
  const rows = sessions.map(({ startsAt, localDate }) => [
    crypto.randomUUID(),
    localDate,
    new Date(startsAt).toISOString(),
    new Date(startsAt + schedule.duration_minutes * 60_000).toISOString(),
  ])
  return db
    .prepare(
      `insert or ignore into sessions (id, local_date, starts_at, ends_at, group_id, schedule_id, title, leader_id)
       select value ->> 0, value ->> 1, value ->> 2, value ->> 3, ?, ?, ?, ? from json_each(?)`,
    )
    .bind(schedule.group_id, schedule.id, schedule.title, schedule.created_by, JSON.stringify(rows))
}

export async function fillSchedules(env: Env, now: number): Promise<number> {
  const { results } = await env.DB.prepare(
    'select * from schedules where filled_until < ? order by filled_until limit ?',
  )
    .bind(new Date(now + AHEAD_MS - DAY_MS).toISOString(), SCHEDULES_EACH_RUN)
    .all<ScheduleRow & { filled_until: string }>()
  const until = now + AHEAD_MS
  const changes = results.flatMap((schedule) => {
    if (schedule.recurrence === 'none') return []
    // After a long pause, do not make sessions that are already over.
    const from = Math.max(Date.parse(schedule.filled_until), now)
    const sessions = occurrences(Date.parse(schedule.start_at), schedule.recurrence, schedule.timezone, from, until)
    return [
      saveSessions(env.DB, schedule, sessions),
      env.DB.prepare('update schedules set filled_until = ? where id = ?').bind(
        new Date(until).toISOString(),
        schedule.id,
      ),
    ]
  })
  if (changes.length > 0) await env.DB.batch(changes)
  return results.length
}
