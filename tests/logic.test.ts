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

const { saveReturnTo, readReturnTo, clearReturnTo } = await import('../src/lib/returnTo.ts')
const { readNovena, saveNovena, finishDay, isRestingToday, localDate } = await import(
  '../src/features/novena/progress.ts'
)
const { readPrayerMode, savePrayerMode } = await import('../src/features/rosary/mode.ts')

beforeEach(() => store.clear())

const { hasVoice, pickVoice, wordAt } = await import('../src/lib/readAloud.ts')

test('return path survives until cleared', () => {
  saveReturnTo('/join/abc')
  assert.equal(readReturnTo(), '/join/abc')
  clearReturnTo()
  assert.equal(readReturnTo(), null)
})

test('return path expires after 24 hours', () => {
  saveReturnTo('/join/abc', 1_000)
  assert.equal(readReturnTo(1_000 + 86_400_000 - 1), '/join/abc')
  assert.equal(readReturnTo(1_000 + 86_400_000 + 1), null)
})

test('return path never leaves the app', () => {
  for (const bad of ['//evil.com', '/\\evil.com', 'https://evil.com', 'javascript:alert(1)', '']) {
    saveReturnTo(bad)
    assert.equal(readReturnTo(), null, bad)
  }
  store.set('return-to', JSON.stringify({ path: '//evil.com', savedAt: Date.now() }))
  assert.equal(readReturnTo(), null)
  store.set('return-to', '{broken')
  assert.equal(readReturnTo(), null)
})

test('novena starts on day 1', () => {
  assert.deepEqual(readNovena('x', 9), { day: 1, lastPrayed: null })
})

test('old novena progress keeps its day', () => {
  store.set('novena-progress-x', '4')
  assert.deepEqual(readNovena('x', 9), { day: 4, lastPrayed: null })
})

test('broken novena progress falls back to day 1', () => {
  for (const bad of ['0', '10', '{oops', '{"day":99}', 'null']) {
    store.set('novena-progress-x', bad)
    assert.deepEqual(readNovena('x', 9), { day: 1, lastPrayed: null }, bad)
  }
})

test('finishing a day rests until tomorrow', () => {
  const next = finishDay({ day: 3, lastPrayed: null }, 9, '2026-12-25')
  assert.deepEqual(next, { day: 4, lastPrayed: '2026-12-25' })
  assert.ok(next)
  assert.equal(isRestingToday(next, '2026-12-25'), true)
  assert.equal(isRestingToday(next, '2026-12-26'), false)
  saveNovena('x', next)
  assert.deepEqual(readNovena('x', 9), next)
})

test('finishing day 9 completes the novena', () => {
  assert.equal(finishDay({ day: 9, lastPrayed: '2026-12-24' }, 9, '2026-12-25'), null)
})

test('localDate uses the local calendar day', () => {
  assert.equal(localDate(new Date(2026, 0, 5, 23, 59)), '2026-01-05')
})

test('prayer mode is unset until chosen, then remembered', () => {
  assert.equal(readPrayerMode(), null)
  savePrayerMode('timed')
  assert.equal(readPrayerMode(), 'timed')
  store.set('prayer-mode', 'nonsense')
  assert.equal(readPrayerMode(), null)
})

test('a voice counts only when it speaks the language', () => {
  const chrome = [{ lang: 'en-US' }, { lang: 'hi-IN' }]
  assert.equal(hasVoice(chrome, 'en-IN'), true)
  assert.equal(hasVoice(chrome, 'ml-IN'), false)
  assert.equal(hasVoice([{ lang: 'ml_IN' }], 'ml-IN'), true) // Android spelling
  assert.equal(hasVoice([], 'ml-IN'), true) // The list is not loaded yet, so try.
})

test('the word being read is found by its place in the text', () => {
  const words = ['Hail', 'Mary,', 'full', 'of', 'grace.']
  const tokens = 'Hail Mary, — full  of grace.'
    .split(/(\s+)/)
    .map((text) => ({ text, wordIndex: words.includes(text) ? words.indexOf(text) : null }))
  assert.equal(wordAt(tokens, null), null)
  assert.equal(wordAt(tokens, 0), 0)
  assert.equal(wordAt(tokens, 5), 1)
  assert.equal(wordAt(tokens, 9), 1) // the comma
  assert.equal(wordAt(tokens, 11), 1) // the dash keeps the word before it
  assert.equal(wordAt(tokens, 13), 2)
  assert.equal(wordAt(tokens, 19), 3)
  assert.equal(wordAt(tokens, 22), 4)
})

test('read to me is remembered', () => {
  savePrayerMode('read')
  assert.equal(readPrayerMode(), 'read')
})

test('a voice on the device is picked only when none matches exactly', () => {
  const online = { lang: 'en-US', localService: false }
  const local = { lang: 'en-GB', localService: true }
  const exact = { lang: 'en-IN', localService: false }
  assert.equal(pickVoice([online, local], 'en-IN'), local)
  assert.equal(pickVoice([online, local, exact], 'en-IN'), null) // The browser finds it itself.
  assert.equal(pickVoice([online], 'en-IN'), null)
  assert.equal(pickVoice([local], 'ml-IN'), null)
})
