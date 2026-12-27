/** Live sound through Cloudflare RealtimeKit. It learns no names, only random ids. */
import type { Env } from './env.ts'

const TOKEN_MS = 6 * 60 * 60 * 1000

export const soundIsSetUp = (env: Env) =>
  Boolean(env.REALTIME_ACCOUNT_ID && env.REALTIME_APP_ID && env.REALTIME_PRESET && env.REALTIME_API_TOKEN)

async function call<T>(env: Env, method: string, path: string, body: unknown): Promise<T> {
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${env.REALTIME_ACCOUNT_ID}/realtime/kit/${env.REALTIME_APP_ID}/${path}`,
    {
      method,
      headers: {
        Authorization: `Bearer ${env.REALTIME_API_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    },
  )
  if (!response.ok) throw new Error(`RealtimeKit answered ${response.status} to ${method} ${path.split('/')[0]}`)
  return (await response.json<{ data: T }>()).data
}

export async function createMeeting(env: Env): Promise<string> {
  const { id } = await call<{ id: string }>(env, 'POST', 'meetings', { title: 'Prayer' })
  return id
}

/** A new id each time: what happens when one is used twice is not documented. */
export async function createParticipant(env: Env, meetingId: string): Promise<string> {
  const { token } = await call<{ token: string }>(env, 'POST', `meetings/${meetingId}/participants`, {
    preset_name: env.REALTIME_PRESET,
    custom_participant_id: crypto.randomUUID(),
    token: { expires_on: new Date(Date.now() + TOKEN_MS).toISOString() },
  })
  return token
}

/** Also takes out everyone who is still in, so no more minutes are used. */
export async function endMeeting(env: Env, meetingId: string) {
  try {
    await call(env, 'PATCH', `meetings/${meetingId}`, { status: 'INACTIVE' })
  } catch (error) {
    console.error('The sound of an ended room is still open', error)
  }
}
