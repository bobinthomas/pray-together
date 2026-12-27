import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'

const store = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  },
})

const {
  addWaiting,
  byMonth,
  clearWaiting,
  flushIfEnabled,
  flushWaiting,
  liveRosaryDone,
  mergeEntries,
  milestones,
  newMilestone,
  novenaEntry,
  prayedLongEnough,
  readEnabled,
  readWaiting,
  removeWaiting,
  rosaryEntry,
  saveEnabled,
  weekDays,
} = await import('../src/features/rewards/log.ts')

const { newRun, readProgress, saveProgress } = await import('../src/features/rosary/progress.ts')

const { countText } = await import('../src/features/rewards/counts.ts')

beforeEach(() => store.clear())

const R = (n: number, set = 'joyful', day = '2026-12-20') => rosaryEntry({ runId: `r${n}` }, set, day)


test('dedupe keys', () => {
  assert.equal(R(1).dedupe_key, 'solo:r1')
  assert.equal(rosaryEntry({ room: 'session-a' }, 'joyful', '2026-12-20').dedupe_key, 'live:session-a:joyful')
  assert.equal(novenaEntry('stJude', 3, '2026-12-20').dedupe_key, 'novena:stJude:3:2026-12-20')
})

test('five minute rule', () => {
  assert.equal(prayedLongEnough(0, 299_999), false)
  assert.equal(prayedLongEnough(0, 300_000), true)
  assert.equal(prayedLongEnough(null, 1), true)
})

test('week starts on Sunday', () => {
  // 2026-12-26 is a Saturday; 2026-12-19 belongs to the week before.
  const entries = [R(1, 'joyful', '2026-12-19'), R(2, 'joyful', '2026-12-20'), R(3, 'joyful', '2026-12-26')]
  assert.deepEqual(weekDays(entries, '2026-12-26'), [true, false, false, false, false, false, true])
})

test('week crosses the new year', () => {
  assert.equal(weekDays([R(1, 'joyful', '2026-12-31')], '2027-01-01')[4], true)
})

test('months are newest first with separate counts', () => {
  assert.deepEqual(byMonth([R(1, 'joyful', '2026-11-30'), R(2), novenaEntry('stJude', 1, '2026-12-01')]), [
    { month: '2026-12', roses: 1, candles: 1 },
    { month: '2026-11', roses: 1, candles: 0 },
  ])
})

test('milestones use the day they were reached', () => {
  const ten = Array.from({ length: 10 }, (_, i) => R(i, 'joyful', `2026-12-${String(i + 1).padStart(2, '0')}`))
  const m = Object.fromEntries(milestones(ten.toReversed()).map((x) => [x.id, x.reachedOn]))
  assert.equal(m.firstRosary, '2026-12-01')
  assert.equal(m.rosary10, '2026-12-10')
  assert.equal(m.fourSets, null)
  assert.equal(m.firstNovena, null)
})

test('four sets and day 9 are milestones', () => {
  const three = ['joyful', 'sorrowful', 'glorious'].map((s, i) => R(i, s))
  assert.equal(newMilestone(three, [...three, R(9, 'luminous')]), 'fourSets')
  assert.equal(newMilestone([], [novenaEntry('stJude', 8, '2026-12-20')]), null)
  assert.equal(newMilestone([], [novenaEntry('stJude', 9, '2026-12-20')]), 'firstNovena')
})

test('waiting list is separate for each account and keeps the prayed day', () => {
  addWaiting('a', R(1, 'joyful', '2026-12-25'))
  addWaiting('a', R(1, 'joyful', '2026-12-26'))
  assert.deepEqual(readWaiting('a').map((e) => e.prayed_on), ['2026-12-25'])
  assert.deepEqual(readWaiting('b'), [])
})

test('broken waiting list is ignored', () => {
  store.set('prayer-waiting-a', '{"x":1}')
  assert.deepEqual(readWaiting('a'), [])
})

test('merge drops duplicates', () => assert.equal(mergeEntries([R(1)], [R(1), R(2)]).length, 2))

test('garden is on until turned off, per account', () => {
  saveEnabled('a', false)
  assert.equal(readEnabled('a'), false)
  assert.equal(readEnabled('b'), true)
})

test('sent prayers leave the waiting list one at a time', () => {
  addWaiting('a', R(1))
  addWaiting('a', R(2))
  removeWaiting('a', 'solo:r1')
  assert.deepEqual(readWaiting('a').map((e) => e.dedupe_key), ['solo:r2'])
  clearWaiting('a')
  assert.deepEqual(readWaiting('a'), [])
})

test('one failed prayer stays without blocking the rest', async () => {
  for (const n of [1, 2, 3]) addWaiting('a', R(n))
  const results = { 'solo:r1': 'failed', 'solo:r2': 'rejected', 'solo:r3': 'sent' } as const
  await flushWaiting('a', async (e) => results[e.dedupe_key as keyof typeof results])
  assert.deepEqual(readWaiting('a').map((e) => e.dedupe_key), ['solo:r1'])
})

test('a prayer finished during sending is kept', async () => {
  addWaiting('a', R(1))
  await flushWaiting('a', async () => {
    addWaiting('a', R(2))
    return 'sent'
  })
  assert.deepEqual(readWaiting('a').map((e) => e.dedupe_key), ['solo:r2'])
})

test('waiting prayers are dropped, not sent, when the account turned the garden off', async () => {
  addWaiting('a', R(1))
  let sent = 0
  const on = await flushIfEnabled('a', async () => false, async () => (sent++, 'sent'))
  assert.equal(on, false)
  assert.equal(sent, 0)
  assert.deepEqual(readWaiting('a'), [])
})

test('waiting prayers stay on the phone when the setting cannot be read', async () => {
  addWaiting('a', R(1))
  let sent = 0
  const unreadable = async () => {
    throw new Error('offline')
  }
  const on = await flushIfEnabled('a', unreadable, async () => (sent++, 'sent'))
  assert.equal(on, null)
  assert.equal(sent, 0)
  assert.equal(readWaiting('a').length, 1)
})

test('waiting prayers are sent when the garden is on', async () => {
  addWaiting('a', R(1))
  assert.equal(await flushIfEnabled('a', async () => true, async () => 'sent'), true)
  assert.deepEqual(readWaiting('a'), [])
})

test('continuing a Rosary keeps its run', () => {
  const run = { runId: 'r1', startedAt: 1000 }
  saveProgress({ mysterySet: 'joyful', index: 5, run })
  assert.deepEqual(readProgress()?.run, run)
})

test('a place saved before rewards still counts', () => {
  store.set('rosary-progress', JSON.stringify({ mysterySet: 'joyful', index: 5 }))
  const saved = readProgress()
  assert.equal(saved?.index, 5)
  assert.equal(saved?.run.startedAt, null)
  assert.ok(saved?.run.runId)
})

test('a place in an unknown mystery set is ignored', () => {
  store.set('rosary-progress', JSON.stringify({ mysterySet: 'toString', index: 5 }))
  assert.equal(readProgress(), null)
})

test('each new Rosary has its own run', () => {
  assert.notEqual(newRun().runId, newRun().runId)
})

test('live Rosary needs the last prayer and five minutes', () => {
  assert.equal(liveRosaryDone(77, 78, 0, 600_000), false)
  assert.equal(liveRosaryDone(78, 78, 0, 299_999), false)
  assert.equal(liveRosaryDone(78, 78, 0, 300_000), true)
  assert.equal(liveRosaryDone(78, 78, null, 600_000), false)
})

test('counts use the singular for one and leave out zero', () => {
  assert.equal(countText('en', 1, 2), '1 rose · 2 candles')
  assert.equal(countText('en', 0, 1), '1 candle')
  assert.equal(countText('ml', 1, 1), '1 റോസാപ്പൂ · 1 തിരി')
  assert.equal(countText('ml', 2, 2), '2 റോസാപ്പൂക്കൾ · 2 തിരികൾ')
})
