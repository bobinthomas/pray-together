import assert from 'node:assert/strict'
import { test } from 'node:test'
// @ts-expect-error A plain script without types.
import { releaseProblems } from '../scripts/check-release.mjs'

const jwt = (role: string) => `x.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.x`
const good = {
  VITE_SUPABASE_URL: 'https://abc.supabase.co',
  VITE_SUPABASE_ANON_KEY: jwt('anon'),
  VITE_LIVEKIT_URL: 'wss://abc.livekit.cloud',
  VITE_VAPID_PUBLIC_KEY: 'BPk',
}

test('a complete set of public values can be released', () => {
  assert.deepEqual(releaseProblems(good), [])
  assert.deepEqual(releaseProblems({ ...good, VITE_SUPABASE_ANON_KEY: 'sb_publishable_x' }), [])
})

test('missing or example values stop the release', () => {
  assert.equal(releaseProblems({}).length, 4)
  assert.equal(releaseProblems({ ...good, VITE_SUPABASE_URL: 'https://your-project.supabase.co' }).length, 1)
})

test('a secret key stops the release', () => {
  assert.match(releaseProblems({ ...good, VITE_SUPABASE_ANON_KEY: jwt('service_role') })[0], /secret key/)
  assert.match(releaseProblems({ ...good, VITE_SUPABASE_ANON_KEY: 'sb_secret_x' })[0], /secret key/)
})
