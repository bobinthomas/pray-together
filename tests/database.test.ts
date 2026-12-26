/** Runs the real migrations in a local Postgres, set up like a new Supabase project. */
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { before, beforeEach, test } from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'

const ANNA = '00000000-0000-0000-0000-00000000000a'
const BEN = '00000000-0000-0000-0000-00000000000b'
const GROUP = '00000000-0000-0000-0000-0000000000f1'
const SESSION = '00000000-0000-0000-0000-0000000000e1'
const NOW = '2026-12-20T10:00:00Z'

const db = new PGlite({ extensions: { pgcrypto } })

before(async () => {
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated, service_role;
    create publication supabase_realtime;
  `)
  const dir = new URL('../supabase/migrations/', import.meta.url)
  const files = readdirSync(dir).filter((name) => /^\d+.*\.sql$/.test(name))
  for (const file of files.sort()) await db.exec(readFileSync(new URL(file, dir), 'utf8'))
})

beforeEach(async () => {
  await db.exec(`
    reset role;
    delete from auth.users;
    insert into auth.users (id, email) values ('${ANNA}', 'anna@x.test'), ('${BEN}', 'ben@x.test');
    update public.profiles set timezone = 'Asia/Kolkata';
    update public.notification_prefs set daily_prompt = false, push_subscription = '{"endpoint":"e"}';
    insert into public.groups (id, name, created_by) values ('${GROUP}', 'Family', '${ANNA}');
    insert into public.group_members (group_id, user_id, role) values ('${GROUP}', '${ANNA}', 'leader');
  `)
})

async function as<T>(userId: string, work: () => Promise<T>): Promise<T> {
  await db.exec(`set role authenticated; set request.jwt.claim.sub = '${userId}'`)
  try {
    return await work()
  } finally {
    await db.exec(`reset role; reset request.jwt.claim.sub`)
  }
}

const rows = async (sql: string) => (await db.query<Record<string, unknown>>(sql)).rows

/** A session of the group, this many minutes after NOW. */
const session = (minutes: number, status = 'scheduled') =>
  db.exec(`insert into public.sessions (id, group_id, title, starts_at, status) values
    ('${SESSION}', '${GROUP}', 'Evening Rosary', timestamptz '${NOW}' + interval '${minutes} minutes', '${status}')`)

const claim = async (at = NOW, limit = 500) => {
  await db.exec('set role service_role')
  const found = await rows(`select * from public.claim_due_reminders('${at}', ${limit})`)
  await db.exec('reset role')
  return found
}
const kinds = async (at?: string) => (await claim(at)).map((r) => r.kind)

test('a signed-in person can use the app tables in a new project', async () => {
  await as(ANNA, async () => {
    for (const table of ['profiles', 'groups', 'group_members', 'schedules', 'sessions', 'session_participants',
      'intentions', 'invites', 'notification_prefs', 'prayer_log']) await rows(`select * from public.${table}`)
    await db.exec(`update public.notification_prefs set reminder_30 = false where user_id = '${ANNA}'`)
  })
})

test('nobody can read, add or delete the prayers of someone else', async () => {
  const add = (owner: string) => db.exec(`insert into public.prayer_log
    (user_id, kind, mystery_set, prayed_on, dedupe_key) values ('${owner}', 'rosary', 'joyful', '2026-12-20', 'k')`)
  await as(ANNA, () => add(ANNA))
  await as(BEN, async () => {
    assert.equal((await rows('select * from public.prayer_log')).length, 0)
    await db.exec('delete from public.prayer_log')
    await assert.rejects(add(ANNA), /row-level security/)
  })
  await as(ANNA, async () => assert.equal((await rows('select * from public.prayer_log')).length, 1))
})

test('a member is reminded once, 30 and 10 minutes before', async () => {
  await session(30)
  const [first, ...more] = await claim()
  assert.equal(more.length, 0) // Ben is not a member.
  assert.deepEqual([first.user_id, first.kind, first.title, first.url],
    [ANNA, 'before30', 'Evening Rosary', `/sessions/${SESSION}`])
  assert.deepEqual(first.subscription, { endpoint: 'e' })
  assert.deepEqual(await kinds('2026-12-20T10:01:00Z'), [])
  assert.deepEqual(await kinds('2026-12-20T10:20:00Z'), ['before10'])
})

test('a missed check is made up for within five minutes, not later', async () => {
  await session(31)
  assert.deepEqual(await kinds(), []) // One minute too early.
  assert.deepEqual(await kinds('2026-12-20T10:06:00Z'), [])
  assert.deepEqual(await kinds('2026-12-20T10:05:00Z'), ['before30'])
})

test('no reminder when switched off, not subscribed, or cancelled', async () => {
  await session(30)
  await db.exec('update public.notification_prefs set reminder_30 = false')
  assert.deepEqual(await kinds(), [])
  await db.exec('update public.notification_prefs set reminder_30 = true, push_subscription = null')
  assert.deepEqual(await kinds(), [])
  await db.exec(`update public.notification_prefs set push_subscription = '{"endpoint":"e"}';
    update public.sessions set status = 'cancelled'`)
  assert.deepEqual(await kinds(), [])
})

test('a session that moves gets a new reminder', async () => {
  await session(30)
  assert.equal((await claim()).length, 1)
  await db.exec(`update public.sessions set starts_at = starts_at + interval '1 day'`)
  assert.deepEqual(await kinds('2026-12-21T10:00:00Z'), ['before30'])
})

test('the daily prompt comes at the local time of each person', async () => {
  await db.exec(`update public.notification_prefs set daily_prompt = true;
    update public.profiles set timezone = 'Europe/London' where id = '${BEN}'`)
  const who = async (at: string) => (await claim(at)).map((r) => [r.user_id, r.kind, r.url])
  assert.deepEqual(await who('2026-12-20T12:30:00Z'), [[ANNA, 'daily', '/pray']]) // 18:00 in India
  assert.deepEqual(await who('2026-12-20T12:31:00Z'), [])
  assert.deepEqual(await who('2026-12-20T18:00:00Z'), [[BEN, 'daily', '/pray']])
  assert.deepEqual(await who('2026-12-21T12:30:00Z'), [[ANNA, 'daily', '/pray']])
})

test('a prompt just before midnight is not sent twice', async () => {
  await db.exec(`update public.notification_prefs set daily_prompt = true, daily_prompt_time = '23:58'
    where user_id = '${ANNA}'`)
  assert.equal((await claim('2026-12-20T18:28:00Z')).length, 1)
  assert.equal((await claim('2026-12-20T18:31:00Z')).length, 0) // 00:01 the next day
})

test('a time zone that does not exist does not stop the others', async () => {
  await db.exec(`update public.notification_prefs set daily_prompt = true;
    update public.profiles set timezone = 'Moon/Base' where id = '${BEN}'`)
  assert.equal((await claim('2026-12-20T12:30:00Z')).length, 1)
  assert.equal((await claim('2026-12-20T18:00:00Z')).length, 1) // Ben counts as UTC.
})

test('a full batch leaves the rest for the next one', async () => {
  await db.exec(`insert into public.group_members (group_id, user_id) values ('${GROUP}', '${BEN}')`)
  await session(30)
  const people = [...(await claim(NOW, 1)), ...(await claim(NOW, 1))].map((r) => r.user_id)
  assert.deepEqual(people.sort(), [ANNA, BEN])
  assert.equal((await claim(NOW, 1)).length, 0)
})

test('people cannot claim reminders or see what was sent', async () => {
  await as(ANNA, async () => {
    await assert.rejects(rows('select * from public.claim_due_reminders()'), /permission denied/)
    await assert.rejects(rows('select * from public.sent_reminders'), /permission denied/)
  })
})
