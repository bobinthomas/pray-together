/** Finds the reminders that are due and sends them. Runs every minute. */
import type { Env } from './env.ts'
import { pusher, readSubscription, type Delivery } from './push.ts'
import { nextDaily } from './time.ts'

const MINUTE_MS = 60_000
/** A reminder can be this late, in case a check was missed or there were too many. */
const LATE_MS = 5 * MINUTE_MS
/**
 * The free plan allows 10 ms of computing time each run, and encrypting takes about 0.3 ms.
 * A run that is stopped halfway loses its reminders, so stay well below. It also allows
 * no more than 50 outside requests.
 */
export const BATCH = 20
/** A Worker can have 6 connections open at once. */
const AT_ONCE = 6
const KEEP_MS = 3 * 24 * 60 * MINUTE_MS

interface Reminder {
  user_id: string
  key: string
  kind: 'before30' | 'before10' | 'daily'
  title: string | null
  url: string
  push_subscription: string
}

const iso = (at: number) => new Date(at).toISOString()

/** Due reminders, already marked as sent, so a second run cannot send them too. */
async function claim(env: Env, now: number): Promise<Reminder[]> {
  const window = (ahead: number) => [iso(now + ahead - LATE_MS), iso(now + ahead)]
  const { results } = await env.DB.prepare(
    `with due as (
       select m.user_id, r.kind || ':' || s.id || ':' || s.starts_at as key, r.kind, s.title,
         '/sessions/' || s.id as url, p.push_subscription, s.starts_at as due_at
       from (select 'before30' as kind, ?1 as low, ?2 as high
             union all select 'before10', ?3, ?4) r
       join sessions s on s.starts_at > r.low and s.starts_at <= r.high and s.status = 'scheduled'
       join group_members m on m.group_id = s.group_id
       join prefs p on p.user_id = m.user_id and p.push_subscription is not null
         and case r.kind when 'before30' then p.reminder_30 else p.reminder_10 end
       union all
       select user_id, 'daily:' || next_daily_at, 'daily', null, '/pray', push_subscription, next_daily_at
       from prefs where next_daily_at > ?5 and next_daily_at <= ?6 and push_subscription is not null
     )
     select d.user_id, d.key, d.kind, d.title, d.url, d.push_subscription from due d
     where not exists (select 1 from sent_reminders t where t.user_id = d.user_id and t.key = d.key)
     order by d.due_at limit ?7`,
  )
    .bind(...window(30 * MINUTE_MS), ...window(10 * MINUTE_MS), ...window(0), BATCH)
    .all<Reminder>()
  if (results.length === 0) return []
  const marked = await env.DB.prepare(
    `insert or ignore into sent_reminders (user_id, key, created_at)
     select value ->> 0, value ->> 1, ? from json_each(?) returning user_id, key`,
  )
    .bind(iso(now), JSON.stringify(results.map((r) => [r.user_id, r.key])))
    .all<{ user_id: string; key: string }>()
  const mine = new Set(marked.results.map((r) => `${r.user_id} ${r.key}`))
  return results.filter((r) => mine.has(`${r.user_id} ${r.key}`))
}

/** Move the daily reminder on: after it was sent, or when its time was missed. */
async function planNextDaily(env: Env, now: number, sentTo: string[]) {
  const { results } = await env.DB.prepare(
    `select p.user_id, p.daily_prompt_time, u.timezone from prefs p join users u on u.id = p.user_id
     where p.next_daily_at <= ?1 and (p.next_daily_at <= ?2 or p.user_id in (select value from json_each(?3)))
     limit 100`,
  )
    .bind(iso(now), iso(now - LATE_MS), JSON.stringify(sentTo))
    .all<{ user_id: string; daily_prompt_time: string; timezone: string }>()
  if (results.length === 0) return
  const next = results.map((r) => [r.user_id, iso(nextDaily(r.daily_prompt_time, r.timezone, now))])
  await env.DB.prepare(
    `update prefs set next_daily_at = j.value ->> 1 from json_each(?) j where prefs.user_id = j.value ->> 0`,
  )
    .bind(JSON.stringify(next))
    .run()
}

export async function sendReminders(env: Env, now: number): Promise<Record<Delivery, number>> {
  const counts = { sent: 0, gone: 0, failed: 0 }
  const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey, VAPID_SUBJECT: subject } = env
  if (!publicKey || !privateKey || !subject) return counts

  const due = await claim(env, now)
  const push = pusher({ publicKey, privateKey, subject })
  const outcomes = new Map<Reminder, Delivery>()
  const waiting = [...due]

  async function sendSome() {
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      const { kind, title, url, key } = next
      const subscription = readSubscription(JSON.parse(next.push_subscription))
      let outcome: Delivery = 'gone'
      if (subscription) {
        // The phone adds the words, in the language chosen in the app.
        const message = JSON.stringify({ kind, title, url, tag: key })
        outcome = await push(subscription, message).catch(() => 'failed' as const)
      }
      outcomes.set(next, outcome)
      counts[outcome]++
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, sendSome))

  const which = (outcome: Delivery) => due.filter((r) => outcomes.get(r) === outcome)
  const [gone, failed] = [which('gone'), which('failed')]
  const changes: D1PreparedStatement[] = []
  if (gone.length > 0) {
    // Only this address: the person may just have turned reminders on again.
    changes.push(
      env.DB.prepare(
        `update prefs set push_subscription = null, next_daily_at = null
         where (user_id, push_subscription) in (select value ->> 0, value ->> 1 from json_each(?))`,
      ).bind(JSON.stringify(gone.map((r) => [r.user_id, r.push_subscription]))),
    )
  }
  if (failed.length > 0) {
    changes.push(
      env.DB.prepare(
        `delete from sent_reminders where (user_id, key) in (select value ->> 0, value ->> 1 from json_each(?))`,
      ).bind(JSON.stringify(failed.map((r) => [r.user_id, r.key]))),
    )
  }
  if (changes.length > 0) await env.DB.batch(changes)
  await planNextDaily(env, now, which('sent').filter((r) => r.kind === 'daily').map((r) => r.user_id))
  return counts
}

export async function forgetOldReminders(env: Env, now: number) {
  await env.DB.prepare('delete from sent_reminders where created_at < ?').bind(iso(now - KEEP_MS)).run()
}
