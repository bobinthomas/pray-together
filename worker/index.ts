import { handleApi } from './api.ts'
import { currentUser, finishGoogle, requireOwnOrigin, signOut, startGoogle } from './auth.ts'
import type { Env } from './env.ts'
import { HttpError, json } from './http.ts'
import { forgetOldReminders, sendReminders } from './reminders.ts'
import { fillSchedules } from './schedules.ts'

export { LiveRoom } from './room.ts'

async function answer(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url)
  const route = `${request.method} ${url.pathname}`
  if (route === 'GET /api/auth/google') return startGoogle(request, env)
  if (route === 'GET /api/auth/google/callback') return finishGoogle(request, env)
  // The key is public. Phones need it to turn on reminders.
  if (route === 'GET /api/push-key') return json({ key: env.VAPID_PUBLIC_KEY ?? null })

  if (request.method !== 'GET') requireOwnOrigin(request, env)
  if (route === 'POST /api/auth/sign-out') {
    return new Response(null, { status: 204, headers: { 'Set-Cookie': await signOut(request, env) } })
  }
  const login = await currentUser(request, env)
  if (!login) throw new HttpError(401, 'signed_out')
  const response = await handleApi(request, url, env, login.user)
  if (login.setCookie && response.status !== 101) response.headers.append('Set-Cookie', login.setCookie)
  return response
}

export default {
  async fetch(request, env) {
    try {
      return await answer(request, env)
    } catch (error) {
      if (error instanceof HttpError) return json({ error: error.code }, error.status)
      console.error(error)
      return json({ error: 'failed' }, 500)
    }
  },

  async scheduled(controller, env) {
    const now = controller.scheduledTime
    const counts = await sendReminders(env, now)
    if (counts.failed > 0) console.warn('Reminders', counts)
    // Other work waits for a minute without reminders.
    if (counts.sent + counts.gone + counts.failed > 0) return
    if ((await fillSchedules(env, now)) === 0 && new Date(now).getUTCMinutes() === 0) {
      await forgetOldReminders(env, now)
    }
  },
} satisfies ExportedHandler<Env>
