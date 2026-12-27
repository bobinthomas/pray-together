/**
 * Every route of the API. The database has no rules of its own, so each route
 * checks here whether this person may see or change something. Outsiders get
 * "not found", so they cannot learn that a private group exists.
 */
import { requireOwnOrigin, type User } from './auth.ts'
import type { Env } from './env.ts'
import {
  bool,
  done,
  forbidden,
  HttpError,
  invalid,
  json,
  notFound,
  oneOf,
  optionalText,
  readBody,
  text,
} from './http.ts'
import { readSubscription } from './push.ts'
import { firstSessions, saveSessions } from './schedules.ts'
import { soundIsSetUp } from './sound.ts'
import { isTimeZone, nextDaily, type Recurrence } from './time.ts'

interface Call {
  request: Request
  url: URL
  env: Env
  db: D1Database
  user: User
  /** The parts of the address, such as the id of a group. */
  params: string[]
  /** One moment for everything in this call. */
  now: string
}

type Handler = (call: Call) => Promise<Response>
type Row = Record<string, unknown>

const INVITE_MS = 30 * 24 * 60 * 60 * 1000
const PRAYERS_PAGE = 1000
const MYSTERY_SETS = ['joyful', 'sorrowful', 'glorious', 'luminous'] as const

/** SQLite has no true and false. */
function withBooleans(row: Row, ...fields: string[]): Row {
  for (const field of fields) row[field] = row[field] === 1
  return row
}

// People

export const profileOf = (user: User) => ({
  id: user.id,
  display_name: user.display_name,
  parish: user.parish,
  timezone: user.timezone,
  onboarding_complete: user.onboarding_complete === 1,
})

const me: Handler = async ({ user }) =>
  json({ user: { id: user.id, email: user.email }, profile: profileOf(user) })

const saveProfile: Handler = async ({ request, db, user, now }) => {
  const body = await readBody(request)
  if (!isTimeZone(body.timezone)) throw invalid('timezone')
  await db
    .prepare('update users set display_name = ?, parish = ?, timezone = ?, onboarding_complete = 1 where id = ?')
    .bind(text(body, 'display_name', 80), optionalText(body, 'parish', 120), body.timezone, user.id)
    .run()
  await planDaily(db, user.id, now)
  return done()
}

// Groups

async function roleIn(db: D1Database, groupId: string, userId: string): Promise<string | null> {
  const row = await db
    .prepare('select role from group_members where group_id = ? and user_id = ?')
    .bind(groupId, userId)
    .first<{ role: string }>()
  return row?.role ?? null
}

async function requireMember({ db, user }: Call, groupId: string) {
  if (!(await roleIn(db, groupId, user.id))) throw notFound()
}

async function requireLeader({ db, user }: Call, groupId: string) {
  const role = await roleIn(db, groupId, user.id)
  if (!role) throw notFound()
  if (role === 'member') throw forbidden()
}

const GROUP = `g.id, g.name, g.description, g.type, g.visibility, g.location_type, g.location_details,
  g.languages, g.created_at,
  (select count(*) from group_members c where c.group_id = g.id) as member_count`

function groupOf(row: Row): Row {
  return { ...row, languages: JSON.parse(row.languages as string) }
}

const myGroups: Handler = async ({ db, user }) => {
  const { results } = await db
    .prepare(
      `select ${GROUP} from group_members m join groups g on g.id = m.group_id
       where m.user_id = ? order by g.created_at desc`,
    )
    .bind(user.id)
    .all<Row>()
  return json(results.map(groupOf))
}

const publicGroups: Handler = async ({ db, url }) => {
  const filter = (name: string) => url.searchParams.get(name) || null
  const { results } = await db
    .prepare(
      `select ${GROUP} from groups g
       where g.visibility = 'public' and (?1 is null or g.type = ?1) and (?2 is null or g.location_type = ?2)
         and (?3 is null or instr(lower(g.name), lower(?3)) > 0)
       order by g.created_at desc limit 100`,
    )
    .bind(filter('type'), filter('location_type'), filter('search')?.slice(0, 100) ?? null)
    .all<Row>()
  return json(results.map(groupOf))
}

const oneGroup: Handler = async ({ db, user, params: [id] }) => {
  const row = await db
    .prepare(
      `select ${GROUP}, m.role from groups g
       left join group_members m on m.group_id = g.id and m.user_id = ?2
       where g.id = ?1 and (g.visibility = 'public' or m.role is not null)`,
    )
    .bind(id, user.id)
    .first<Row>()
  if (!row) throw notFound()
  return json(groupOf(row))
}

const createGroup: Handler = async ({ request, db, user, now }) => {
  const body = await readBody(request)
  const languages = body.languages
  if (!Array.isArray(languages) || languages.length === 0 || languages.length > 10) throw invalid('languages')
  if (!languages.every((l) => typeof l === 'string' && l.length <= 20)) throw invalid('languages')
  const id = crypto.randomUUID()
  await db.batch([
    db
      .prepare(
        `insert into groups (id, name, description, type, visibility, location_type, location_details,
           languages, created_by, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        id,
        text(body, 'name', 100),
        optionalText(body, 'description', 1000),
        oneOf(body.type, ['rosary', 'general'], 'type'),
        oneOf(body.visibility, ['public', 'private'], 'visibility'),
        oneOf(body.location_type, ['virtual', 'physical'], 'location_type'),
        optionalText(body, 'location_details', 300),
        JSON.stringify(languages),
        user.id,
        now,
      ),
    db
      .prepare(`insert into group_members (group_id, user_id, role, joined_at) values (?, ?, 'admin', ?)`)
      .bind(id, user.id, now),
  ])
  return json({ id }, 201)
}

const joinGroup: Handler = async ({ db, user, params: [id], now }) => {
  const group = await db
    .prepare(`select 1 from groups where id = ? and visibility = 'public'`)
    .bind(id)
    .first()
  if (!group) throw notFound()
  await addMember(db, id, user.id, now)
  return done()
}

const addMember = (db: D1Database, groupId: string, userId: string, now: string) =>
  db
    .prepare(`insert or ignore into group_members (group_id, user_id, role, joined_at) values (?, ?, 'member', ?)`)
    .bind(groupId, userId, now)
    .run()

const leaveGroup: Handler = async ({ db, user, params: [id] }) => {
  await db.prepare('delete from group_members where group_id = ? and user_id = ?').bind(id, user.id).run()
  return done()
}

const createInvite: Handler = async (call) => {
  const { db, user, params: [groupId], now } = call
  await requireLeader(call, groupId)
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  const token = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  await db
    .prepare('insert into invites (token, group_id, created_by, expires_at) values (?, ?, ?, ?)')
    .bind(token, groupId, user.id, new Date(Date.parse(now) + INVITE_MS).toISOString())
    .run()
  return json({ token }, 201)
}

const useInvite: Handler = async ({ db, user, params: [token], now }) => {
  const invite = await db
    .prepare('select group_id from invites where token = ? and expires_at > ?')
    .bind(token, now)
    .first<{ group_id: string }>()
  if (!invite) throw notFound()
  await addMember(db, invite.group_id, user.id, now)
  return json({ group_id: invite.group_id })
}

// Intentions

const intentions: Handler = async (call) => {
  await requireMember(call, call.params[0])
  const { results } = await call.db
    .prepare(
      `select id, content, is_anonymous, prayed_count, created_at from intentions
       where group_id = ? and is_hidden = 0 order by created_at desc limit 200`,
    )
    .bind(call.params[0])
    .all<Row>()
  return json(results.map((row) => withBooleans(row, 'is_anonymous')))
}

const addIntention: Handler = async (call) => {
  const { request, db, user, params: [groupId], now } = call
  await requireMember(call, groupId)
  const body = await readBody(request)
  const anonymous = bool(body, 'is_anonymous')
  await db
    .prepare(
      `insert into intentions (id, group_id, author_id, content, is_anonymous, created_at)
       values (?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      crypto.randomUUID(),
      groupId,
      anonymous ? null : user.id,
      text(body, 'content', 1000),
      anonymous ? 1 : 0,
      now,
    )
    .run()
  return done()
}

async function groupOfIntention({ db, params: [id] }: Call): Promise<string> {
  const row = await db
    .prepare('select group_id from intentions where id = ? and is_hidden = 0')
    .bind(id)
    .first<{ group_id: string }>()
  if (!row) throw notFound()
  return row.group_id
}

const changeIntention =
  (set: string, check: (call: Call, groupId: string) => Promise<void>): Handler =>
  async (call) => {
    await check(call, await groupOfIntention(call))
    await call.db.prepare(`update intentions set ${set} where id = ?`).bind(call.params[0]).run()
    return done()
  }

// Schedules and sessions

const schedules: Handler = async (call) => {
  await requireMember(call, call.params[0])
  const { results } = await call.db
    .prepare(
      `select id, title, start_at, duration_minutes, timezone, recurrence from schedules
       where group_id = ? order by start_at`,
    )
    .bind(call.params[0])
    .all<Row>()
  return json(results)
}

const createSchedule: Handler = async (call) => {
  const { request, db, user, params: [groupId], now } = call
  await requireLeader(call, groupId)
  const body = await readBody(request)
  const start = typeof body.start_at === 'string' ? Date.parse(body.start_at) : NaN
  if (Number.isNaN(start) || Math.abs(start - Date.parse(now)) > 2 * 365 * 24 * 60 * 60 * 1000) throw invalid('start_at')
  if (!isTimeZone(body.timezone)) throw invalid('timezone')
  const minutes = body.duration_minutes
  if (!Number.isInteger(minutes) || (minutes as number) < 5 || (minutes as number) > 1440) throw invalid('duration_minutes')
  const schedule = {
    id: crypto.randomUUID(),
    group_id: groupId,
    title: text(body, 'title', 120),
    start_at: new Date(start).toISOString(),
    duration_minutes: minutes as number,
    timezone: body.timezone,
    recurrence: oneOf<Recurrence>(body.recurrence, ['none', 'daily', 'weekly'], 'recurrence'),
    created_by: user.id,
  }
  const { sessions, filledUntil } = firstSessions(schedule, Date.parse(now))
  await db.batch([
    db
      .prepare(
        `insert into schedules (id, group_id, title, start_at, duration_minutes, timezone, recurrence,
           created_by, created_at, filled_until) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        schedule.id,
        groupId,
        schedule.title,
        schedule.start_at,
        schedule.duration_minutes,
        schedule.timezone,
        schedule.recurrence,
        user.id,
        now,
        filledUntil,
      ),
    saveSessions(db, schedule, sessions),
  ])
  return json({ id: schedule.id }, 201)
}

const SESSION = `s.id, s.group_id, s.schedule_id, s.title, s.starts_at, s.ends_at, s.status, s.leader_id,
  s.guided_audio_url, (select count(*) from session_participants p where p.session_id = s.id) as participant_count`

const groupSessions: Handler = async (call) => {
  await requireMember(call, call.params[0])
  const { results } = await call.db
    .prepare(
      // By the end time, so a session stays listed while people can still join it.
      `select ${SESSION} from sessions s where s.group_id = ? and s.ends_at >= ?
         and s.status in ('scheduled', 'live') order by s.starts_at limit 5`,
    )
    .bind(call.params[0], call.now)
    .all<Row>()
  return json(results)
}

const mySessions: Handler = async ({ db, user, now }) => {
  const { results } = await db
    .prepare(
      `select ${SESSION} from group_members m join sessions s on s.group_id = m.group_id
       where m.user_id = ? and s.ends_at >= ? and s.status in ('scheduled', 'live')
       order by s.starts_at limit 20`,
    )
    .bind(user.id, now)
    .all<Row>()
  return json(results)
}

interface SessionRow {
  id: string
  group_id: string
  status: string
  role: string
}

/** A session of one of this person's groups. */
async function requireSession({ db, user, params: [id] }: Call): Promise<SessionRow> {
  const row = await db
    .prepare(
      `select s.id, s.group_id, s.status, m.role from sessions s
       join group_members m on m.group_id = s.group_id and m.user_id = ? where s.id = ?`,
    )
    .bind(user.id, id)
    .first<SessionRow>()
  if (!row) throw notFound()
  return row
}

const oneSession: Handler = async (call) => {
  await requireSession(call)
  return json(
    await call.db.prepare(`select ${SESSION} from sessions s where s.id = ?`).bind(call.params[0]).first(),
  )
}

const joinSession: Handler = async (call) => {
  const session = await requireSession(call)
  await call.db
    .prepare('insert or ignore into session_participants (session_id, user_id, joined_at) values (?, ?, ?)')
    .bind(session.id, call.user.id, call.now)
    .run()
  return done()
}

const roomOf = (env: Env, sessionId: string) => env.ROOMS.get(env.ROOMS.idFromName(sessionId))

const startSession: Handler = async (call) => {
  const session = await requireSession(call)
  if (session.role === 'member') throw forbidden()
  const { meta } = await call.db
    .prepare(`update sessions set status = 'live', leader_id = ? where id = ? and status = 'scheduled'`)
    .bind(call.user.id, session.id)
    .run()
  // Already live, ended or cancelled.
  if (meta.changes === 0) throw new HttpError(409, 'not_scheduled')
  await roomOf(call.env, session.id).start(call.user.id)
  return done()
}

const completeSession: Handler = async (call) => {
  const session = await requireSession(call)
  if (session.role === 'member') throw forbidden()
  await call.db
    .prepare(
      `update sessions set status = 'completed', ends_at = min(ends_at, ?)
       where id = ? and status in ('scheduled', 'live')`,
    )
    .bind(call.now, session.id)
    .run()
  await roomOf(call.env, session.id).end()
  return done()
}

/** The connection that carries the beads and tells when the session starts or ends. */
const room: Handler = async (call) => {
  if (call.request.headers.get('Upgrade') !== 'websocket') throw new HttpError(426, 'websocket_only')
  requireOwnOrigin(call.request, call.env)
  const session = await requireSession(call)
  return roomOf(call.env, session.id).fetch('https://room/', {
    headers: { Upgrade: 'websocket', 'X-User-Id': call.user.id },
  })
}

const sound: Handler = async (call) => {
  const session = await requireSession(call)
  if (session.status !== 'live') throw new HttpError(409, 'not_live')
  if (!soundIsSetUp(call.env)) throw new HttpError(503, 'no_sound')
  const token = await roomOf(call.env, session.id).soundToken()
  if (!token) throw new HttpError(502, 'sound_failed')
  return json({ token })
}

// Settings

/** Works out when the next daily reminder is due. Call it after each change it depends on. */
async function planDaily(db: D1Database, userId: string, now: string) {
  const row = await db
    .prepare(
      `select p.daily_prompt, p.daily_prompt_time, p.push_subscription is not null as has_phone, u.timezone
       from prefs p join users u on u.id = p.user_id where p.user_id = ?`,
    )
    .bind(userId)
    .first<{ daily_prompt: number; daily_prompt_time: string; has_phone: number; timezone: string }>()
  if (!row) return
  const next =
    row.daily_prompt && row.has_phone
      ? new Date(nextDaily(row.daily_prompt_time, row.timezone, Date.parse(now))).toISOString()
      : null
  await db.prepare('update prefs set next_daily_at = ? where user_id = ?').bind(next, userId).run()
}

const prefs: Handler = async ({ db, user }) => {
  const row = await db
    .prepare(
      `select user_id, reminder_30, reminder_10, daily_prompt, daily_prompt_time, garden_enabled,
         push_subscription is not null as push_on from prefs where user_id = ?`,
    )
    .bind(user.id)
    .first<Row>()
  if (!row) {
    return json({
      user_id: user.id,
      reminder_30: true,
      reminder_10: true,
      daily_prompt: true,
      daily_prompt_time: '18:00',
      garden_enabled: true,
      push_on: false,
    })
  }
  return json(withBooleans(row, 'reminder_30', 'reminder_10', 'daily_prompt', 'garden_enabled', 'push_on'))
}

const savePrefs: Handler = async ({ request, db, user, now }) => {
  const body = await readBody(request)
  const changes: D1PreparedStatement[] = [
    db.prepare('insert or ignore into prefs (user_id) values (?)').bind(user.id),
  ]
  const set = (column: string, value: unknown) =>
    changes.push(db.prepare(`update prefs set ${column} = ? where user_id = ?`).bind(value, user.id))

  for (const field of ['reminder_30', 'reminder_10', 'daily_prompt', 'garden_enabled']) {
    if (field in body) set(field, bool(body, field) ? 1 : 0)
  }
  if ('push_subscription' in body) {
    const subscription = body.push_subscription === null ? null : readSubscription(body.push_subscription)
    if (body.push_subscription !== null && !subscription) throw invalid('push_subscription')
    if (subscription) {
      // Someone else may have used this phone before. It now belongs to this person.
      changes.push(
        db
          .prepare(
            `update prefs set push_subscription = null, next_daily_at = null
             where push_subscription ->> 'endpoint' = ? and user_id <> ?`,
          )
          .bind(subscription.endpoint, user.id),
      )
    }
    set('push_subscription', subscription && JSON.stringify(subscription))
  }
  await db.batch(changes)
  if ('daily_prompt' in body || 'push_subscription' in body) await planDaily(db, user.id, now)
  return done()
}

// The prayer garden

const prayers: Handler = async ({ db, user, url }) => {
  const after = Number(url.searchParams.get('after')) || 0
  const { results } = await db
    .prepare(
      `select id, kind, mystery_set, novena_id, novena_day, prayed_on, dedupe_key from prayer_log
       where user_id = ? and id > ? order by id limit ?`,
    )
    .bind(user.id, after, PRAYERS_PAGE)
    .all<Row>()
  const last = results.length === PRAYERS_PAGE ? results.at(-1)!.id : null
  return json({ entries: results.map(({ id: _id, ...entry }) => entry), next: last })
}

const isDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toJSON()?.startsWith(value) === true

const addPrayer: Handler = async ({ request, db, user }) => {
  const body = await readBody(request)
  const kind = oneOf(body.kind, ['rosary', 'novena_day'], 'kind')
  const day = body.novena_day
  if (kind === 'novena_day' && !(Number.isInteger(day) && (day as number) >= 1 && (day as number) <= 9)) {
    throw invalid('novena_day')
  }
  const prayedOn = text(body, 'prayed_on', 10)
  if (!isDate(prayedOn)) throw invalid('prayed_on')
  await db
    .prepare(
      `insert into prayer_log (user_id, kind, mystery_set, novena_id, novena_day, prayed_on, dedupe_key)
       values (?, ?, ?, ?, ?, ?, ?) on conflict (user_id, dedupe_key) do nothing`,
    )
    .bind(
      user.id,
      kind,
      kind === 'rosary' ? oneOf(body.mystery_set, MYSTERY_SETS, 'mystery_set') : null,
      kind === 'rosary' ? null : text(body, 'novena_id', 60),
      kind === 'rosary' ? null : day,
      prayedOn,
      text(body, 'dedupe_key', 200),
    )
    .run()
  return done()
}

const deletePrayers: Handler = async ({ db, user }) => {
  await db.prepare('delete from prayer_log where user_id = ?').bind(user.id).run()
  return done()
}

// ":" stands for one part of the address.
const ROUTES: [method: string, path: string, handler: Handler][] = [
  ['GET', 'me', me],
  ['PUT', 'profile', saveProfile],
  ['GET', 'groups', publicGroups],
  ['POST', 'groups', createGroup],
  ['GET', 'groups/mine', myGroups],
  ['GET', 'groups/:', oneGroup],
  ['PUT', 'groups/:/membership', joinGroup],
  ['DELETE', 'groups/:/membership', leaveGroup],
  ['POST', 'groups/:/invites', createInvite],
  ['POST', 'invites/:/use', useInvite],
  ['GET', 'groups/:/intentions', intentions],
  ['POST', 'groups/:/intentions', addIntention],
  ['POST', 'intentions/:/pray', changeIntention('prayed_count = prayed_count + 1', requireMember)],
  ['POST', 'intentions/:/report', changeIntention('is_reported = 1', requireMember)],
  ['POST', 'intentions/:/hide', changeIntention('is_hidden = 1', requireLeader)],
  ['GET', 'groups/:/schedules', schedules],
  ['POST', 'groups/:/schedules', createSchedule],
  ['GET', 'groups/:/sessions', groupSessions],
  ['GET', 'sessions', mySessions],
  ['GET', 'sessions/:', oneSession],
  ['PUT', 'sessions/:/participation', joinSession],
  ['POST', 'sessions/:/start', startSession],
  ['POST', 'sessions/:/complete', completeSession],
  ['GET', 'sessions/:/room', room],
  ['POST', 'sessions/:/sound', sound],
  ['GET', 'prefs', prefs],
  ['PATCH', 'prefs', savePrefs],
  ['GET', 'prayers', prayers],
  ['POST', 'prayers', addPrayer],
  ['DELETE', 'prayers', deletePrayers],
]

const patterns = ROUTES.map(
  ([method, path, handler]) =>
    [method, new RegExp(`^/api/${path.replaceAll(':', '([\\w-]{1,64})')}$`), handler] as const,
)

/** The address decides the handler. "groups/mine" is listed before "groups/:". */
export async function handleApi(request: Request, url: URL, env: Env, user: User): Promise<Response> {
  for (const [method, pattern, handler] of patterns) {
    const match = method === request.method && pattern.exec(url.pathname)
    if (!match) continue
    const now = new Date().toISOString()
    return handler({ request, url, env, db: env.DB, user, params: match.slice(1), now })
  }
  throw notFound()
}
