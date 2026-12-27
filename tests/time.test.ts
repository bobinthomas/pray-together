import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nextDaily, occurrences } from '../worker/time.ts'

const at = (text: string) => Date.parse(text)
const iso = (n: number) => new Date(n).toISOString().slice(0, 16)

test('a repeating prayer keeps its local time when the clocks change', () => {
  const list = (from: string, until: string) =>
    occurrences(at('2026-03-27T18:00Z'), 'daily', 'Europe/London', at(from), at(until)).map((o) => iso(o.startsAt))
  assert.deepEqual(list('2026-03-27T00:00Z', '2026-03-31T00:00Z'), ['2026-03-27T18:00', '2026-03-28T18:00', '2026-03-29T17:00', '2026-03-30T17:00'])
  assert.deepEqual(list('2026-10-24T00:00Z', '2026-10-27T00:00Z'), ['2026-10-24T17:00', '2026-10-25T18:00', '2026-10-26T18:00'])
})

test('the day of a session is the day where the group prays', () => {
  const [first] = occurrences(at('2026-01-01T20:00Z'), 'weekly', 'Asia/Kolkata', at('2026-01-08T00:00Z'), at('2026-01-10T00:00Z'))
  assert.deepEqual([iso(first.startsAt), first.localDate], ['2026-01-08T20:00', '2026-01-09'])
})

test('no session is lost or doubled where one part ends and the next begins', () => {
  for (const zone of ['Pacific/Kiritimati', 'Pacific/Pago_Pago', 'America/New_York', 'Australia/Lord_Howe']) {
    const start = at('2026-01-01T00:30Z')
    const whole = occurrences(start, 'daily', zone, start, start + 400 * 86_400_000)
    const parts = []
    for (let from = start; from < start + 400 * 86_400_000; from += 10 * 86_400_000)
      parts.push(...occurrences(start, 'daily', zone, from, from + 10 * 86_400_000))
    assert.deepEqual(parts, whole, zone)
    assert.equal(new Set(whole.map((o) => o.localDate)).size, whole.length, zone)
    assert.ok(Math.abs(whole.length - 400) <= 1, zone)
  }
})

test('the daily reminder is once a day, also when the clocks change', () => {
  // 02:30 does not exist on 8 March 2026 in New York.
  let now = at('2026-03-07T00:00Z')
  const seen: string[] = []
  for (let i = 0; i < 4; i++) seen.push(iso((now = nextDaily('02:30', 'America/New_York', now))))
  assert.deepEqual(seen, ['2026-03-07T07:30', '2026-03-08T07:30', '2026-03-09T06:30', '2026-03-10T06:30'])
  assert.equal(iso(nextDaily('18:00', 'Asia/Kolkata', at('2026-01-01T12:30Z'))), '2026-01-02T12:30')
})
