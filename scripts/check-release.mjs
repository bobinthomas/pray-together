/** Stops a release that would be built without its settings, or with a secret key inside. */
import { pathToFileURL } from 'node:url'
import { loadEnv } from 'vite'

const REQUIRED = [
  'VITE_SUPABASE_URL',
  'VITE_SUPABASE_ANON_KEY',
  'VITE_LIVEKIT_URL',
  'VITE_VAPID_PUBLIC_KEY',
]

function isSecretKey(key) {
  if (key.startsWith('sb_secret_')) return true
  try {
    return JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role === 'service_role'
  } catch {
    return false
  }
}

export function releaseProblems(env) {
  const problems = REQUIRED.filter((name) => !env[name] || env[name].includes('your-')).map(
    (name) => `${name} is not set.`,
  )
  for (const [name, value] of Object.entries(env)) {
    if (isSecretKey(value)) {
      problems.push(`${name} is a secret key. Everyone could read it. Use the anon or publishable key.`)
    }
  }
  return problems
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const problems = releaseProblems(loadEnv('production', process.cwd(), 'VITE_'))
  if (problems.length > 0) {
    console.error(`Not ready to release:\n- ${problems.join('\n- ')}\nSee README.md, "Configure environment".`)
    process.exit(1)
  }
}
