/** Stops a release that has no database, or no keys for sign-in and reminders. */
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { unstable_readConfig } from 'wrangler'

const REQUIRED = [
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'VAPID_PUBLIC_KEY',
  'VAPID_PRIVATE_KEY',
  'VAPID_SUBJECT',
]
const FOR_SOUND = ['REALTIME_ACCOUNT_ID', 'REALTIME_APP_ID', 'REALTIME_PRESET', 'REALTIME_API_TOKEN']

/** `names` are the names of the secrets and plain values that the live Worker has. */
export function releaseProblems(databaseId, names) {
  const problems = databaseId ? [] : ['The database has no id in wrangler.jsonc.']
  const missing = (list) => list.filter((name) => !names.includes(name))
  problems.push(...missing(REQUIRED).map((name) => `${name} is not set.`))
  const sound = missing(FOR_SOUND)
  // Live prayer also works without sound, but half of the settings is a mistake.
  if (sound.length > 0 && sound.length < FOR_SOUND.length) problems.push(...sound.map((name) => `${name} is not set.`))
  return problems
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const config = unstable_readConfig({ config: 'wrangler.jsonc' })
  let secrets = []
  try {
    const list = execFileSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'secret', 'list'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    secrets = JSON.parse(list.slice(list.indexOf('['))).map((secret) => secret.name)
  } catch {
    console.error('Could not read the names of the secrets from Cloudflare. Are you signed in (npx wrangler login)?')
  }
  const problems = releaseProblems(config.d1_databases[0]?.database_id, [...secrets, ...Object.keys(config.vars ?? {})])
  if (problems.length > 0) {
    console.error(`Not ready to release:\n- ${problems.join('\n- ')}\nSee README.md, "Put it online".`)
    process.exit(1)
  }
}
