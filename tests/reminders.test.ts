import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import {
  readSubscription,
  sendReminders,
  type Delivery,
  type Reminder,
} from '../supabase/functions/send-reminders/reminders.ts'

const sub = (endpoint: unknown) => ({ endpoint, keys: { p256dh: 'p', auth: 'a' } })
const reminder = (n: number, endpoint: unknown = `https://fcm.googleapis.com/fcm/send/${n}`): Reminder => ({
  user_id: `u${n}`, key: `k${n}`, kind: 'before30', title: 'Rosary', url: '/sessions/1', subscription: sub(endpoint),
})

test('only the real push services are contacted', () => {
  for (const good of ['https://fcm.googleapis.com/fcm/send/x', 'https://web.push.apple.com/x',
    'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://wns2-pn1p.notify.windows.com/w/?token=x'])
    assert.ok(readSubscription(sub(good)), good)
  for (const bad of ['http://fcm.googleapis.com/x', 'https://127.0.0.1/x', 'https://evilfcm.googleapis.com.example.org/x',
    'https://notfcm.googleapis.com/x', 'https://fcm.googleapis.com:8080/x', 'https://fcm.googleapis.com@example.org/x', 'x', null, 5])
    assert.equal(readSubscription(sub(bad)), null, String(bad))
  assert.equal(readSubscription(null), null)
  assert.equal(readSubscription({ endpoint: 'https://fcm.googleapis.com/x' }), null)
})

async function run(due: Reminder[], deliver: (n: string) => Delivery) {
  // Like the database: a released reminder is due again.
  let waiting = [...due]
  const forgotten: string[] = []
  const released: string[] = []
  const payloads: unknown[] = []
  const counts = await sendReminders({
    claim: async () => {
      const batch = waiting.slice(0, 2)
      waiting = waiting.slice(2)
      return batch
    },
    deliver: async (s, payload) => {
      payloads.push(JSON.parse(payload))
      return deliver(s.endpoint.split('/').at(-1)!)
    },
    forget: async (r) => void forgotten.push(r.key),
    release: async (r) => {
      released.push(r.key)
      waiting.push(r)
    },
  })
  return { counts, forgotten, released, payloads }
}

test('every batch is sent, with what the phone needs', async () => {
  const { counts, payloads } = await run([1, 2, 3, 4, 5].map((n) => reminder(n)), () => 'sent')
  assert.deepEqual(counts, { sent: 5, gone: 0, failed: 0 })
  assert.deepEqual(payloads[0], { kind: 'before30', title: 'Rosary', url: '/sessions/1', tag: 'k1' })
})

test('dead phones are forgotten and failures are tried again later, not now', async () => {
  const { counts, forgotten, released } = await run([1, 2, 3, 4].map((n) => reminder(n)), (n) => {
    if (n === '1') return 'gone'
    if (n === '2') return 'failed'
    if (n === '3') throw new Error('timeout')
    return 'sent'
  })
  assert.deepEqual(counts, { sent: 1, gone: 1, failed: 2 })
  assert.deepEqual([forgotten, released], [['k1'], ['k2', 'k3']])
})

test('an address that is not a push service is never called', async () => {
  const { forgotten, payloads } = await run([reminder(1, 'https://example.org/x')], () => 'sent')
  assert.deepEqual([forgotten, payloads.length], [['k1'], 0])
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
