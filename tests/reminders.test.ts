import assert from 'node:assert/strict'
import { createDecipheriv, createECDH, createPublicKey, hkdfSync, randomBytes, verify } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, test } from 'node:test'
import vm from 'node:vm'
import { readSubscription } from '../worker/push.ts'
import { BATCH } from '../worker/reminders.ts'
import { startWorker } from './worker.ts'

type App = Awaited<ReturnType<typeof startWorker>>
let app: App
let count = 0

const curve = () => createECDH('prime256v1')
const sender = curve()
sender.generateKeys()

before(async () => {
  app = await startWorker({
    VAPID_PUBLIC_KEY: sender.getPublicKey('base64url'),
    VAPID_PRIVATE_KEY: sender.getPrivateKey('base64url'),
    VAPID_SUBJECT: 'https://app.test',
  })
})
after(() => app.stop())

interface Sent { url: string; headers: Headers; body: Buffer }
let inbox: Sent[] = []
let status: (url: string) => number = () => 201

beforeEach(async () => {
  inbox = []
  status = () => 201
  app.state.outside = async (request) => {
    inbox.push({ url: request.url, headers: request.headers, body: Buffer.from(await request.arrayBuffer()) })
    return new Response(null, { status: status(request.url) })
  }
  for (const table of ['sent_reminders', 'sessions', 'prefs', 'group_members']) await app.db.prepare(`delete from ${table}`).run()
})

/** What a phone does with a message (RFC 8291 and RFC 8188). */
function decrypt(body: Buffer, phone: { publicKey: Buffer; privateKey: Buffer; auth: Buffer }) {
  const salt = body.subarray(0, 16)
  const from = body.subarray(21, 21 + body[20])
  const sealed = body.subarray(21 + body[20])
  const ecdh = curve()
  ecdh.setPrivateKey(phone.privateKey)
  const hkdf = (key: Buffer, s: Buffer, info: Buffer | string, n: number) => Buffer.from(hkdfSync('sha256', key, s, info, n))
  const secret = hkdf(ecdh.computeSecret(from), phone.auth, Buffer.concat([Buffer.from('WebPush: info\0'), phone.publicKey, from]), 32)
  const open = createDecipheriv('aes-128-gcm', hkdf(secret, salt, 'Content-Encoding: aes128gcm\0', 16), hkdf(secret, salt, 'Content-Encoding: nonce\0', 12))
  open.setAuthTag(sealed.subarray(-16))
  const plain = Buffer.concat([open.update(sealed.subarray(0, -16)), open.final()])
  assert.equal(plain.at(-1), 2)
  return plain.subarray(0, -1).toString()
}

async function phone(name: string, timezone = 'UTC', prefs: Record<string, unknown> = {}) {
  const who = await app.person(name, timezone)
  const ecdh = curve()
  const keys = { publicKey: ecdh.generateKeys(), privateKey: ecdh.getPrivateKey(), auth: randomBytes(16) }
  const endpoint = `https://fcm.googleapis.com/fcm/send/${name}-${++count}`
  const subscription = { endpoint, keys: { p256dh: keys.publicKey.toString('base64url'), auth: keys.auth.toString('base64url') } }
  assert.equal((await who.call('PATCH', 'prefs', { push_subscription: subscription, daily_prompt: false, ...prefs })).status, 204)
  const read = () => inbox.filter((m) => m.url === endpoint).map((m) => JSON.parse(decrypt(m.body, keys)))
  return { ...who, endpoint, read }
}

async function session(members: { id: string }[], startsAt: string) {
  const [group, id] = [crypto.randomUUID(), crypto.randomUUID()]
  const by = members[0].id
  await app.db.batch([
    app.db.prepare(`insert into groups (id, name, type, visibility, location_type, languages, created_by, created_at)
      values (?, 'G', 'rosary', 'private', 'virtual', '[]', ?, '2026')`).bind(group, by),
    ...members.map((m) => app.db.prepare(`insert into group_members values (?, ?, 'member', '2026')`).bind(group, m.id)),
    app.db.prepare(`insert into sessions (id, group_id, local_date, title, starts_at, ends_at)
      values (?, ?, '2030-01-01', 'Evening Rosary', ?, ?)`).bind(id, group, startsAt, startsAt),
  ])
  return id
}

test('the test phone reads the example of RFC 8291', () => {
  const b = (text: string) => Buffer.from(text, 'base64url')
  assert.equal(
    decrypt(b('DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN'), {
      auth: b('BTBZMqHH6r4Tts7J_aSIgg'),
      privateKey: b('q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94'),
      publicKey: b('BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4'),
    }),
    'When I grow up, I want to be a watermelon',
  )
})

test('members get each reminder once, 30 and 10 minutes before', async () => {
  const [anna, ben, off] = [await phone('anna'), await phone('ben', 'UTC', { reminder_10: false }), await phone('off', 'UTC', { reminder_30: false, reminder_10: false })]
  const outsider = await phone('outsider')
  const id = await session([anna, ben, off], '2030-01-01T12:00:00.000Z')
  for (const at of ['11:29', '11:30', '11:31', '11:34', '11:49', '11:50', '11:51', '12:00']) await app.minute(`2030-01-01T${at}:00Z`)
  const tag = `${id}:2030-01-01T12:00:00.000Z`
  const before30 = { kind: 'before30', title: 'Evening Rosary', url: `/sessions/${id}`, tag: `before30:${tag}` }
  assert.deepEqual(anna.read(), [before30, { ...before30, kind: 'before10', tag: `before10:${tag}` }])
  assert.deepEqual(ben.read(), [before30])
  assert.deepEqual([...off.read(), ...outsider.read()], [])
})

test('a push service can check who sent it', async () => {
  const anna = await phone('anna')
  await session([anna], '2030-01-01T12:00:00.000Z')
  await app.minute('2030-01-01T11:30:00Z')
  const { headers } = inbox[0]
  assert.deepEqual([headers.get('content-encoding'), headers.get('ttl')], ['aes128gcm', '600'])
  const [, head, claims, signature, key] = headers.get('authorization')!.match(/^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/)!
  const point = Buffer.from(key, 'base64url')
  assert.deepEqual(point, sender.getPublicKey())
  const publicKey = createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: point.subarray(1, 33).toString('base64url'), y: point.subarray(33).toString('base64url') } })
  assert.ok(verify('sha256', Buffer.from(`${head}.${claims}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url')))
  const { aud, sub, exp } = JSON.parse(Buffer.from(claims, 'base64url').toString())
  assert.deepEqual([aud, sub], ['https://fcm.googleapis.com', 'https://app.test'])
  assert.ok(exp > Date.now() / 1000 && exp < Date.now() / 1000 + 24 * 3600)
})

test('the daily reminder comes at 6 in the evening where the person is', async () => {
  const anna = await phone('anna', 'Asia/Kolkata', { daily_prompt: true })
  await app.db.prepare(`update prefs set next_daily_at = '2030-01-01T12:30:00.000Z'`).run()
  for (const at of ['01T12:29', '01T12:30', '01T12:31', '02T12:29', '02T12:30', '02T12:40']) await app.minute(`2030-01-${at}:00Z`)
  assert.deepEqual(anna.read().map((m) => [m.kind, m.url]), [['daily', '/pray'], ['daily', '/pray']])
})

test('a daily reminder missed by a long pause comes the next day, not late', async () => {
  const anna = await phone('anna', 'Asia/Kolkata', { daily_prompt: true })
  await app.db.prepare(`update prefs set next_daily_at = '2030-01-01T12:30:00.000Z'`).run()
  await app.minute('2030-01-01T20:00:00Z')
  assert.deepEqual(anna.read(), [])
  assert.deepEqual(await app.rows('select next_daily_at from prefs'), [{ next_daily_at: '2030-01-02T12:30:00.000Z' }])
})

test('a phone that is gone is forgotten, and a failed reminder is tried again', async () => {
  const [gone, slow] = [await phone('gone'), await phone('slow')]
  await session([gone, slow], '2030-01-01T12:00:00.000Z')
  status = (url) => (url === gone.endpoint ? 410 : 503)
  await app.minute('2030-01-01T11:30:00Z')
  assert.equal((await gone.call('GET', 'prefs')).body.push_on, false)
  assert.equal((await slow.call('GET', 'prefs')).body.push_on, true)
  status = () => 201
  await app.minute('2030-01-01T11:31:00Z')
  await app.minute('2030-01-01T11:32:00Z')
  assert.deepEqual([gone.read().length, slow.read().length], [1, 2])
})

test('a big group is reached within the few minutes a reminder may be late', async () => {
  const anna = await phone('anna')
  const others = Array.from({ length: 4 * BATCH + 5 }, (_, i) => ({ id: `big-${i}` }))
  const [{ push_subscription }] = await app.rows('select push_subscription from prefs')
  const saved = JSON.parse(push_subscription as string)
  await app.db.batch(others.flatMap(({ id }) => [
    app.db.prepare(`insert into users (id, google_id, email, display_name, created_at) values (?1, ?1, 'x', 'x', '2026')`).bind(id),
    app.db.prepare('insert into prefs (user_id, push_subscription) values (?, ?)').bind(id, JSON.stringify({ ...saved, endpoint: `${saved.endpoint}-${id}` })),
  ]))
  await session([anna, ...others], '2030-01-01T12:00:00.000Z')
  const each: number[] = []
  for (const at of ['30', '31', '32', '33', '34', '35']) {
    const had = inbox.length
    await app.minute(`2030-01-01T11:${at}:00Z`)
    each.push(inbox.length - had)
  }
  assert.deepEqual(each, [BATCH, BATCH, BATCH, BATCH, 6, 0])
  assert.equal(new Set(inbox.map((m) => m.url)).size, others.length + 1)
})

test('a missed check is made up for within five minutes, not later', async () => {
  const [anna, ben] = [await phone('anna'), await phone('ben')]
  await session([anna], '2030-01-01T12:00:00.000Z')
  await session([ben], '2030-01-01T12:01:00.000Z')
  await app.minute('2030-01-01T11:35:00Z')
  assert.deepEqual([anna.read().length, ben.read().length], [0, 1])
})

test('no reminder for a cancelled session, and a new one when it moves', async () => {
  const anna = await phone('anna')
  const id = await session([anna], '2030-01-01T12:00:00.000Z')
  await app.db.prepare(`update sessions set status = 'cancelled'`).run()
  await app.minute('2030-01-01T11:30:00Z')
  assert.equal(anna.read().length, 0)
  await app.db.prepare(`update sessions set status = 'scheduled'`).run()
  await app.minute('2030-01-01T11:31:00Z')
  await app.db.prepare('update sessions set starts_at = ? where id = ?').bind('2030-01-01T13:00:00.000Z', id).run()
  await app.minute('2030-01-01T12:30:00Z')
  assert.equal(anna.read().length, 2)
})

test('moving to another time zone moves the daily reminder', async () => {
  const anna = await phone('anna', 'Asia/Kolkata', { daily_prompt: true })
  const hour = async () => ((await app.rows('select next_daily_at from prefs'))[0].next_daily_at as string).slice(11, 16)
  assert.equal(await hour(), '12:30')
  const profile = { display_name: 'Anna', parish: '', timezone: 'Asia/Dubai' }
  assert.equal((await anna.call('PUT', 'profile', profile)).status, 204)
  assert.equal(await hour(), '14:00')
  assert.equal((await anna.call('PUT', 'profile', { ...profile, timezone: 'Moon/Base' })).status, 422)
  await anna.call('PATCH', 'prefs', { daily_prompt: false })
  assert.deepEqual(await app.rows('select next_daily_at from prefs'), [{ next_daily_at: null }])
})

test('only the real push services are contacted', () => {
  const sub = (endpoint: unknown) => ({ endpoint, keys: { p256dh: 'BP'.padEnd(87, 'A'), auth: 'A'.repeat(22) } })
  for (const good of ['https://fcm.googleapis.com/fcm/send/x', 'https://web.push.apple.com/x',
    'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://wns2-pn1p.notify.windows.com/w/?token=x'])
    assert.ok(readSubscription(sub(good)), good)
  for (const bad of ['http://fcm.googleapis.com/x', 'https://127.0.0.1/x', 'https://evilfcm.googleapis.com.example.org/x',
    'https://notfcm.googleapis.com/x', 'https://fcm.googleapis.com:8080/x', 'https://fcm.googleapis.com@example.org/x', 'x', null, 5])
    assert.equal(readSubscription(sub(bad)), null, String(bad))
  assert.equal(readSubscription(null), null)
  assert.equal(readSubscription({ endpoint: 'https://fcm.googleapis.com/x' }), null)
})

async function shown(lang: string | null, data: unknown) {
  const handlers: Record<string, (e: unknown) => void> = {}
  const notes: [string, { body: string; tag?: string; data: { url: string } }][] = []
  const self = {
    addEventListener: (name: string, f: (e: unknown) => void) => void (handlers[name] = f),
    registration: { showNotification: async (...a: (typeof notes)[0]) => void notes.push(a) },
  }
  const caches = { open: async () => ({ match: async () => (lang === null ? undefined : { text: async () => lang }) }) }
  vm.runInNewContext(readFileSync(new URL('../public/push-sw.js', import.meta.url), 'utf8'), { self, caches, URL })
  let done: Promise<unknown> | undefined
  handlers.push({ data: { json: () => data }, waitUntil: (p: Promise<unknown>) => void (done = p) })
  await done
  return notes[0]
}

test('the phone writes the reminder in the language of the app', async () => {
  const data = { kind: 'before10', title: 'Evening Rosary', url: '/sessions/1', tag: 'k' }
  const [title, options] = await shown('en', data)
  assert.deepEqual([title, options.body, options.tag, options.data.url],
    ['Evening Rosary', 'Prayer begins in about 10 minutes.', 'k', '/sessions/1'])
  assert.match((await shown('ml', data))[1].body, /പ്രാർത്ഥന/)
  assert.equal((await shown(null, { kind: 'daily', title: null, url: '/pray' }))[0], 'Time for the Rosary')
  assert.equal((await shown('en', null))[0], 'PrayTogether')
})
