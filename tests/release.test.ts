import assert from 'node:assert/strict'
import { test } from 'node:test'
// @ts-expect-error A plain script without types.
import { releaseProblems } from '../scripts/check-release.mjs'

const keys = ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT']
const sound = ['REALTIME_ACCOUNT_ID', 'REALTIME_APP_ID', 'REALTIME_PRESET', 'REALTIME_API_TOKEN']

test('a complete setup can be released, with or without sound', () => {
  assert.deepEqual(releaseProblems('id', keys), [])
  assert.deepEqual(releaseProblems('id', [...keys, ...sound]), [])
})

test('missing settings stop the release', () => {
  assert.equal(releaseProblems(undefined, []).length, 6)
  assert.deepEqual(releaseProblems('id', keys.slice(1)), ['GOOGLE_CLIENT_ID is not set.'])
  assert.deepEqual(releaseProblems('id', [...keys, ...sound.slice(1)]), ['REALTIME_ACCOUNT_ID is not set.'])
})
