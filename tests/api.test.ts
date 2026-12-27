import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { eventually, GROUP, hash, ORIGIN, startWorker } from './worker.ts'

type App = Awaited<ReturnType<typeof startWorker>>
let app: App

before(async () => {
  app = await startWorker({
    GOOGLE_CLIENT_ID: 'client',
    GOOGLE_CLIENT_SECRET: 'secret',
    REALTIME_ACCOUNT_ID: 'acc',
    REALTIME_APP_ID: 'app',
    REALTIME_PRESET: 'prayer',
    REALTIME_API_TOKEN: 'key',
  })
})
after(() => app.stop())

const soon = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString()
const plan = (over = {}) => ({
  title: 'Evening Rosary', start_at: soon(60), duration_minutes: 30, timezone: 'Asia/Kolkata', recurrence: 'none', ...over,
})

/** Anna leads a private group with one session. Ben is a member. Cara is an outsider. */
async function family(over = {}) {
  const [anna, ben, cara] = await Promise.all(['Anna', 'Ben', 'Cara'].map((n) => app.person(n)))
  const { id: group } = (await anna.call('POST', 'groups', { ...GROUP, ...over })).body
  const { token } = (await anna.call('POST', `groups/${group}/invites`)).body
  assert.deepEqual((await ben.call('POST', `invites/${token}/use`)).body, { group_id: group })
  assert.equal((await anna.call('POST', `groups/${group}/schedules`, plan())).status, 201)
  const session = (await ben.call('GET', `groups/${group}/sessions`)).body[0].id as string
  return { anna, ben, cara, group: group as string, session, token: token as string }
}

test('an outsider can neither see nor use anything of a private group', async () => {
  const { ben, cara, group, session } = await family()
  await ben.call('POST', `groups/${group}/intentions`, { content: 'For peace', is_anonymous: false })
  const [intention] = (await ben.call('GET', `groups/${group}/intentions`)).body
  for (const [method, path, body] of [
    ['GET', `groups/${group}`],
    ['PUT', `groups/${group}/membership`],
    ['POST', `groups/${group}/invites`],
    ['GET', `groups/${group}/intentions`],
    ['POST', `groups/${group}/intentions`, { content: 'x', is_anonymous: true }],
    ['POST', `intentions/${intention.id}/pray`],
    ['POST', `intentions/${intention.id}/report`],
    ['POST', `intentions/${intention.id}/hide`],
    ['GET', `groups/${group}/schedules`],
    ['POST', `groups/${group}/schedules`, plan()],
    ['GET', `groups/${group}/sessions`],
    ['GET', `sessions/${session}`],
    ['PUT', `sessions/${session}/participation`],
    ['POST', `sessions/${session}/start`],
    ['POST', `sessions/${session}/complete`],
    ['POST', `sessions/${session}/sound`],
  ] as const) {
    assert.equal((await cara.call(method, path, body)).status, 404, `${method} ${path}`)
  }
  assert.equal((await cara.room(session)).status, 404)
  assert.deepEqual((await cara.call('GET', 'sessions')).body, [])
  assert.deepEqual((await cara.call('GET', 'groups/mine')).body, [])
  assert.ok(!(await cara.call('GET', 'groups')).body.some((g: { id: string }) => g.id === group))
  assert.equal((await app.rows('select * from group_members where user_id = ?', cara.id)).length, 0)
  assert.equal((await ben.call('GET', `sessions/${session}`)).body.status, 'scheduled')
})

test('a member cannot do what only leaders may', async () => {
  const { ben, group, session } = await family()
  await ben.call('POST', `groups/${group}/intentions`, { content: 'For peace', is_anonymous: false })
  const [intention] = (await ben.call('GET', `groups/${group}/intentions`)).body
  for (const path of [`groups/${group}/invites`, `intentions/${intention.id}/hide`, `sessions/${session}/start`, `sessions/${session}/complete`])
    assert.equal((await ben.call('POST', path)).status, 403, path)
  assert.equal((await ben.call('POST', `groups/${group}/schedules`, plan())).status, 403)
})

test('anyone can join a public group, but only as a member', async () => {
  const { cara, group } = await family({ visibility: 'public' })
  assert.equal((await cara.call('GET', `groups/${group}`)).body.role, null)
  assert.equal((await cara.call('PUT', `groups/${group}/membership`, { role: 'admin' })).status, 204)
  const seen = (await cara.call('GET', `groups/${group}`)).body
  assert.deepEqual([seen.role, seen.member_count, seen.languages], ['member', 3, ['en']])
  await cara.call('DELETE', `groups/${group}/membership`)
  assert.equal((await cara.call('GET', `groups/${group}`)).body.role, null)
})

test('an old or wrong invite does not work, and using one again keeps the role', async () => {
  const { anna, cara, group, token } = await family()
  assert.equal((await cara.call('POST', 'invites/wrong/use')).status, 404)
  await anna.call('POST', `invites/${token}/use`)
  assert.equal((await anna.call('GET', `groups/${group}`)).body.role, 'admin')
  await app.db.prepare('update invites set expires_at = ? where token = ?').bind(soon(-1), token).run()
  assert.equal((await cara.call('POST', `invites/${token}/use`)).status, 404)
})

test('groups can be searched, and the text is not a pattern', async () => {
  const { anna } = await family()
  await anna.call('POST', 'groups', { ...GROUP, visibility: 'public', name: 'Kochi ജപമാല 100%' })
  const found = async (q: string) => (await anna.call('GET', `groups?${q}`)).body.map((g: { name: string }) => g.name)
  for (const q of ['search=kochi', `search=${encodeURIComponent('ജപമാല')}`, 'search=100%25', 'search=kochi&type=rosary'])
    assert.deepEqual(await found(q), ['Kochi ജപമാല 100%'], q)
  assert.deepEqual(await found('search=k_chi'), [])
  assert.deepEqual(await found('search=kochi&location_type=physical'), [])
})

test('an anonymous intention does not keep who wrote it', async () => {
  const { ben, anna, group } = await family()
  await ben.call('POST', `groups/${group}/intentions`, { content: ' For my mother ', is_anonymous: true })
  const [seen] = (await anna.call('GET', `groups/${group}/intentions`)).body
  assert.deepEqual([seen.content, seen.is_anonymous, seen.prayed_count], ['For my mother', true, 0])
  assert.deepEqual(await app.rows('select author_id from intentions where id = ?', seen.id), [{ author_id: null }])
  await anna.call('POST', `intentions/${seen.id}/pray`)
  assert.equal((await ben.call('GET', `groups/${group}/intentions`)).body[0].prayed_count, 1)
  await anna.call('POST', `intentions/${seen.id}/hide`)
  assert.deepEqual((await ben.call('GET', `groups/${group}/intentions`)).body, [])
})

test('nobody can read, add or delete the prayers of someone else', async () => {
  const { anna, ben } = await family()
  const prayer = { kind: 'rosary', mystery_set: 'joyful', novena_id: null, novena_day: null, prayed_on: '2026-12-20', dedupe_key: 'k' }
  assert.equal((await anna.call('POST', 'prayers', { ...prayer, user_id: ben.id })).status, 204)
  await anna.call('POST', 'prayers', prayer) // The same one again.
  assert.deepEqual((await ben.call('GET', 'prayers')).body, { entries: [], next: null })
  await ben.call('DELETE', 'prayers')
  assert.deepEqual((await anna.call('GET', 'prayers')).body, { entries: [prayer], next: null })
  await anna.call('DELETE', 'prayers')
  assert.deepEqual((await anna.call('GET', 'prayers')).body.entries, [])
})

test('a prayer that can never be saved gets 422, so the phone can drop it', async () => {
  const anna = await app.person('Anna')
  const good = { kind: 'novena_day', novena_id: 'n', novena_day: 9, prayed_on: '2026-12-20', dedupe_key: 'k' }
  for (const bad of [{ kind: 'x' }, { novena_day: 10 }, { novena_id: '' }, { prayed_on: '2026-02-30' }, { prayed_on: 'yesterday' },
    { dedupe_key: 'k'.repeat(201) }, { kind: 'rosary', mystery_set: 'x' }])
    assert.equal((await anna.call('POST', 'prayers', { ...good, ...bad })).status, 422, JSON.stringify(bad))
  assert.equal((await anna.call('POST', 'prayers', good)).status, 204)
})

test('more than a thousand prayers come in parts', async () => {
  const anna = await app.person('Anna')
  await app.db.prepare(`insert into prayer_log (user_id, kind, mystery_set, prayed_on, dedupe_key)
    with recursive n(i) as (select 1 union all select i + 1 from n where i < 1001)
    select ?, 'rosary', 'joyful', '2026-12-20', 'k' || i from n`).bind(anna.id).run()
  const first = (await anna.call('GET', 'prayers')).body
  const second = (await anna.call('GET', `prayers?after=${first.next}`)).body
  assert.deepEqual([first.entries.length, second.entries.length, second.next], [1000, 1, null])
})

test('settings are kept, and a phone belongs to the last person who used it', async () => {
  const { anna, ben } = await family()
  assert.equal((await anna.call('GET', 'prefs')).body.reminder_30, true)
  const phone = { endpoint: `https://fcm.googleapis.com/fcm/send/${anna.id}`, keys: { p256dh: 'BP'.padEnd(87, 'A'), auth: 'A'.repeat(22) } }
  assert.equal((await anna.call('PATCH', 'prefs', { push_subscription: phone, reminder_30: false })).status, 204)
  const { push_on, reminder_30, reminder_10 } = (await anna.call('GET', 'prefs')).body
  assert.deepEqual([push_on, reminder_30, reminder_10], [true, false, true])
  await ben.call('PATCH', 'prefs', { push_subscription: phone })
  assert.equal((await anna.call('GET', 'prefs')).body.push_on, false)
  assert.equal((await ben.call('GET', 'prefs')).body.push_on, true)
  const bad = { ...phone, endpoint: 'https://example.org/x' }
  assert.equal((await ben.call('PATCH', 'prefs', { push_subscription: bad })).status, 422)
  await ben.call('PATCH', 'prefs', { push_subscription: null })
  assert.equal((await ben.call('GET', 'prefs')).body.push_on, false)
})

test('without a login, or from another site, nothing is changed', async () => {
  const { anna, session } = await family()
  assert.equal((await app.fetchApp('/api/me')).status, 401)
  assert.equal((await app.fetchApp('/api/me', { headers: { Cookie: '__Host-login=wrong' } })).status, 401)
  const other = { Origin: 'https://evil.test' }
  assert.equal((await anna.call('DELETE', 'prayers', undefined, other)).status, 403)
  assert.equal((await anna.room(session, 'https://evil.test')).status, 403)
  assert.equal((await app.fetchApp('/api/prayers', { method: 'DELETE', headers: { Cookie: anna.cookie } })).status, 403)
  assert.equal((await app.fetchApp('/api/auth/sign-out', { method: 'POST', headers: { Cookie: anna.cookie, ...other } })).status, 403)
  assert.equal((await anna.call('GET', 'me')).status, 200)
  assert.equal((await anna.call('POST', 'auth/sign-out')).status, 204)
  assert.equal((await anna.call('GET', 'me')).status, 401)
})

test('an expired login ends, and a used one is extended', async () => {
  const anna = await app.person('Anna')
  const until = (at: string) => app.db.prepare('update logins set expires_at = ? where user_id = ?').bind(at, anna.id).run()
  await until(soon(60))
  const response = await app.fetchApp('/api/me', { headers: { Cookie: anna.cookie } })
  assert.match(response.headers.get('set-cookie')!, /^__Host-login=.*; Path=\/; HttpOnly; SameSite=Lax; Max-Age=7776000; Secure$/)
  const [{ expires_at }] = await app.rows('select expires_at from logins where user_id = ?', anna.id)
  assert.ok((expires_at as string) > soon(80 * 24 * 60))
  await until(soon(-1))
  assert.equal((await anna.call('GET', 'me')).status, 401)
})

// Google

async function google(claims: Record<string, unknown> = {}, tamper: (url: URL) => void = () => {}, keepCookie = true) {
  const start = await app.fetchApp('/api/auth/google')
  const to = new URL(start.headers.get('location')!)
  const cookie = start.headers.get('set-cookie')!.split(';')[0]
  let sent = new URLSearchParams()
  app.state.outside = async (request) => {
    assert.equal(request.url, 'https://oauth2.googleapis.com/token')
    sent = new URLSearchParams(await request.text())
    const body = { iss: 'https://accounts.google.com', aud: 'client', exp: Date.now() / 1000 + 60, nonce: to.searchParams.get('nonce'),
      sub: 'g1', email: 'maria@x.test', email_verified: true, name: 'മരിയ', ...claims }
    return Response.json({ id_token: `x.${Buffer.from(JSON.stringify(body)).toString('base64url')}.x` })
  }
  const back = new URL(`${ORIGIN}/api/auth/google/callback?code=c&state=${to.searchParams.get('state')}`)
  tamper(back)
  const end = await app.fetchApp(back.pathname + back.search, { headers: keepCookie ? { Cookie: cookie } : {} })
  const login = end.headers.getSetCookie().find((c) => c.startsWith('__Host-login='))?.split(';')[0]
  return { to, sent, location: end.headers.get('location'), login }
}

test('Google sign-in makes an account once and signs in', async () => {
  const { to, sent, location, login } = await google()
  assert.equal(to.origin + to.pathname, 'https://accounts.google.com/o/oauth2/v2/auth')
  assert.equal(to.searchParams.get('redirect_uri'), `${ORIGIN}/api/auth/google/callback`)
  assert.equal(to.searchParams.get('code_challenge'), hash(sent.get('code_verifier')!))
  assert.equal(location, `${ORIGIN}/`)
  const me = async (cookie: string) => (await app.fetchApp('/api/me', { headers: { Cookie: cookie } })).json() as Promise<{ user: object; profile: { id: string; display_name: string; onboarding_complete: boolean } }>
  const { user, profile } = await me(login!)
  assert.deepEqual([user, profile.display_name, profile.onboarding_complete], [{ id: profile.id, email: 'maria@x.test' }, 'മരിയ', false])
  const again = await google({ email: 'new@x.test', name: 'Other' })
  const second = await me(again.login!)
  assert.deepEqual([second.user, second.profile.display_name], [{ id: profile.id, email: 'new@x.test' }, 'മരിയ'])
  const stored = JSON.stringify(await app.rows('select * from logins'))
  assert.ok(!stored.includes(login!.split('=')[1]), 'only the hash is stored')
})

test('a Google answer that does not fit signs nobody in', async () => {
  const cases: [string, Parameters<typeof google>][] = [
    ['wrong state', [{}, (u) => u.searchParams.set('state', 'x')]],
    ['no cookie', [{}, undefined, false]],
    ['other app', [{ aud: 'x' }]],
    ['other sender', [{ iss: 'https://evil.test' }]],
    ['old token', [{ exp: 1 }]],
    ['wrong nonce', [{ nonce: 'x' }]],
    ['unproven email', [{ email_verified: false }]],
  ]
  for (const [what, args] of cases) {
    const { login, location } = await google(...args)
    assert.deepEqual([login, location], [undefined, `${ORIGIN}/login?error=failed`], what)
  }
  const cancelled = await google({}, (u) => u.searchParams.set('error', 'access_denied'))
  assert.equal(cancelled.location, `${ORIGIN}/login?error=cancelled`)
})

// Live rooms

const place = (index: number, over = {}) => ({ mysterySet: 'joyful', lang: 'ml', index, ...over })

test('the leader moves the beads and everyone follows, also those who come later', async () => {
  const { anna, ben, group, session } = await family()
  const follower = await ben.room(session)
  assert.equal(follower.status, 101)
  assert.equal((await anna.call('POST', `sessions/${session}/start`)).status, 204)
  await eventually(() => follower.got.length === 1, 'told that it started')
  assert.deepEqual(follower.got, [{ type: 'changed' }])
  assert.equal((await ben.call('GET', `sessions/${session}`)).body.leader_id, anna.id)
  assert.equal((await anna.call('POST', `sessions/${session}/start`)).status, 409)

  const leader = await anna.room(session)
  follower.socket.send(JSON.stringify(place(70))) // Only the leader may.
  for (const bad of ['x', '{}', JSON.stringify(place(79)), JSON.stringify(place(1.5)), JSON.stringify(place(1, { lang: 'x' }))])
    leader.socket.send(bad)
  leader.socket.send(JSON.stringify(place(3)))
  leader.socket.send('ping')
  await eventually(() => follower.got.length === 2 && leader.got.length === 1, 'bead moved')
  assert.deepEqual([follower.got[1], leader.got], [{ type: 'place', place: place(3) }, ['pong']])
  const late = await ben.room(session)
  await eventually(() => late.got.length === 1, 'late phone gets the place')
  assert.deepEqual(late.got, [{ type: 'place', place: place(3) }])

  await anna.call('POST', `sessions/${session}/complete`)
  await eventually(() => follower.got.length === 3, 'told that it ended')
  assert.equal((await ben.call('GET', `sessions/${session}`)).body.status, 'completed')
  assert.equal((await anna.call('POST', `sessions/${session}/start`)).status, 409)
  assert.deepEqual((await ben.call('GET', `groups/${group}/sessions`)).body, [])
})

test('a phone that leaves gets its goodbye, and the others stay connected', async () => {
  const { anna, ben, session } = await family()
  await anna.call('POST', `sessions/${session}/start`)
  const [leaving, staying] = [await ben.room(session), await ben.room(session)]
  const codes: number[] = []
  leaving.socket.addEventListener('close', (e) => codes.push(e.code))
  leaving.socket.close(1000)
  await eventually(() => codes.length === 1, 'connection closed')
  assert.deepEqual(codes, [1000])
  const leader = await anna.room(session)
  leader.socket.send(JSON.stringify(place(1)))
  await eventually(() => staying.got.length === 1, 'the others still get the beads')
})

test('people are counted once each', async () => {
  const { anna, ben, session } = await family()
  for (const who of [anna, ben, ben]) await who.call('PUT', `sessions/${session}/participation`)
  assert.equal((await ben.call('GET', `sessions/${session}`)).body.participant_count, 2)
})

test('everyone in a live room gets sound from the same meeting', async () => {
  const { anna, ben, session } = await family()
  assert.equal((await ben.call('POST', `sessions/${session}/sound`)).status, 409)
  await anna.call('POST', `sessions/${session}/start`)
  const seen: { path: string; body: Record<string, unknown> }[] = []
  let failing = true
  app.state.outside = async (request) => {
    assert.equal(request.headers.get('authorization'), 'Bearer key')
    const path = new URL(request.url).pathname.replace('/client/v4/accounts/acc/realtime/kit/app/', `${request.method} `)
    if (failing) return new Response('', { status: 500 })
    seen.push({ path, body: await request.json() as Record<string, unknown> })
    await new Promise((done) => setTimeout(done, 50))
    return Response.json({ data: path === 'POST meetings' ? { id: 'm1' } : { token: `t${seen.length}` } }, { status: 201 })
  }
  assert.equal((await ben.call('POST', `sessions/${session}/sound`)).status, 502)
  failing = false
  const answers = await Promise.all([anna, ben].map((p) => p.call('POST', `sessions/${session}/sound`)))
  assert.deepEqual(answers.map((a) => a.status), [200, 200])
  assert.deepEqual(seen.map((s) => s.path), ['POST meetings', 'POST meetings/m1/participants', 'POST meetings/m1/participants'])
  assert.equal(seen[1].body.preset_name, 'prayer')
  assert.notEqual(seen[1].body.custom_participant_id, seen[2].body.custom_participant_id)
  assert.doesNotMatch(JSON.stringify(seen), /Anna|Ben/)
  await anna.call('POST', `sessions/${session}/complete`)
  assert.deepEqual(seen.at(-1), { path: 'PATCH meetings/m1', body: { status: 'INACTIVE' } })
})

// Schedules

test('a repeating schedule keeps going and never doubles a day', async () => {
  const { anna, group } = await family()
  const { id } = (await anna.call('POST', `groups/${group}/schedules`, plan({ recurrence: 'daily' }))).body
  const days = async () => (await app.rows('select local_date, status from sessions where schedule_id = ? order by local_date', id))
  assert.equal((await days()).length, 14)
  await app.db.prepare(`update sessions set status = 'cancelled' where schedule_id = ? and local_date = (select max(local_date) from sessions where schedule_id = ?)`).bind(id, id).run()
  const later = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString()
  await app.minute(later(0))
  assert.equal((await days()).length, 14)
  for (const d of [3, 3, 40]) for (let i = 0; i < 5; i++) await app.minute(later(d))
  const all = await days()
  assert.equal(new Set(all.map((s) => s.local_date)).size, all.length)
  assert.equal(all.filter((s) => s.status === 'cancelled').length, 1)
  assert.equal(all.length, 17 + 14) // After the pause it goes on from "now".
})

test('a weekly schedule far ahead already shows its first session', async () => {
  const { anna, group } = await family()
  const { id } = (await anna.call('POST', `groups/${group}/schedules`, plan({ recurrence: 'weekly', start_at: soon(30 * 24 * 60) }))).body
  assert.equal((await app.rows('select 1 from sessions where schedule_id = ?', id)).length, 1)
  for (const bad of [{ recurrence: 'x' }, { start_at: 'x' }, { timezone: 'Moon/Base' }, { duration_minutes: 0 }, { title: ' ' }])
    assert.equal((await anna.call('POST', `groups/${group}/schedules`, plan(bad))).status, 422, JSON.stringify(bad))
})
