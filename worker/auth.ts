/** Sign-in with Google, and the cookie that keeps a person signed in. */
import type { Env } from './env.ts'
import { HttpError } from './http.ts'

const DAY_MS = 24 * 60 * 60 * 1000
const STAY_MS = 90 * DAY_MS
/** A used login is extended at most once in this time, to save writes. */
const EXTEND_AFTER_MS = 7 * DAY_MS
const GOOGLE_SECONDS = 600

export interface User {
  id: string
  email: string
  display_name: string
  parish: string | null
  timezone: string
  onboarding_complete: number
}

export const appOrigin = (request: Request, env: Env) => env.APP_ORIGIN ?? new URL(request.url).origin

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const randomText = () => base64url(crypto.getRandomValues(new Uint8Array(32)))
const sha256 = async (text: string) =>
  base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))))

/** "__Host-" makes browsers refuse a cookie set by another subdomain. It needs https. */
const cookieName = (name: string, origin: string) =>
  origin.startsWith('https:') ? `__Host-${name}` : name

function cookie(name: string, value: string, maxAge: number, origin: string): string {
  const secure = origin.startsWith('https:') ? '; Secure' : ''
  return `${cookieName(name, origin)}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`
}

function readCookie(request: Request, name: string, origin: string): string | null {
  const wanted = `${cookieName(name, origin)}=`
  const found = (request.headers.get('Cookie') ?? '').split(/;\s*/).find((c) => c.startsWith(wanted))
  return found?.slice(wanted.length) || null
}

/**
 * The browser adds the Origin header itself, so another site cannot make
 * changes or open a live room with this person's cookie.
 */
export function requireOwnOrigin(request: Request, env: Env) {
  if (request.headers.get('Origin') !== appOrigin(request, env)) throw new HttpError(403, 'wrong_origin')
}

export async function currentUser(
  request: Request,
  env: Env,
): Promise<{ user: User; setCookie: string | null } | null> {
  const origin = appOrigin(request, env)
  const token = readCookie(request, 'login', origin)
  if (!token) return null
  const hash = await sha256(token)
  const now = Date.now()
  const row = await env.DB.prepare(
    `select u.id, u.email, u.display_name, u.parish, u.timezone, u.onboarding_complete, l.expires_at
     from logins l join users u on u.id = l.user_id where l.token_hash = ? and l.expires_at > ?`,
  )
    .bind(hash, new Date(now).toISOString())
    .first<User & { expires_at: string }>()
  if (!row) return null
  const { expires_at, ...user } = row
  if (Date.parse(expires_at) - now > STAY_MS - EXTEND_AFTER_MS) return { user, setCookie: null }
  await env.DB.prepare('update logins set expires_at = ? where token_hash = ?')
    .bind(new Date(now + STAY_MS).toISOString(), hash)
    .run()
  return { user, setCookie: cookie('login', token, STAY_MS / 1000, origin) }
}

export async function signOut(request: Request, env: Env): Promise<string> {
  const origin = appOrigin(request, env)
  const token = readCookie(request, 'login', origin)
  if (token) {
    await env.DB.prepare('delete from logins where token_hash = ?').bind(await sha256(token)).run()
  }
  return cookie('login', '', 0, origin)
}

const redirect = (location: string, cookies: string[]) => {
  const headers = new Headers({ Location: location, 'Cache-Control': 'no-store' })
  for (const value of cookies) headers.append('Set-Cookie', value)
  return new Response(null, { status: 302, headers })
}

export async function startGoogle(request: Request, env: Env): Promise<Response> {
  const origin = appOrigin(request, env)
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    return redirect(`${origin}/login?error=setup`, [])
  }
  const [state, nonce, verifier] = [randomText(), randomText(), randomText()]
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: `${origin}/api/auth/google/callback`,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    nonce,
    code_challenge: await sha256(verifier),
    code_challenge_method: 'S256',
    prompt: 'select_account',
  }).toString()
  return redirect(url.href, [cookie('google', [state, nonce, verifier].join('.'), GOOGLE_SECONDS, origin)])
}

interface GoogleClaims {
  iss: string
  aud: string
  exp: number
  nonce: string
  sub: string
  email: string
  email_verified: boolean
  name?: string
}

/** The token comes straight from Google over https, so its signature needs no check of its own. */
async function fetchClaims(env: Env, code: string, verifier: string, origin: string) {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID!,
      client_secret: env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: `${origin}/api/auth/google/callback`,
      grant_type: 'authorization_code',
      code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) throw new Error(`Google answered ${response.status}`)
  const { id_token } = await response.json<{ id_token: string }>()
  const part = id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
  const bytes = Uint8Array.from(atob(part), (c) => c.charCodeAt(0))
  return JSON.parse(new TextDecoder().decode(bytes)) as GoogleClaims
}

function claimsAreGood(claims: GoogleClaims, env: Env, nonce: string): boolean {
  return (
    (claims.iss === 'https://accounts.google.com' || claims.iss === 'accounts.google.com') &&
    claims.aud === env.GOOGLE_CLIENT_ID &&
    claims.exp * 1000 > Date.now() &&
    claims.nonce === nonce &&
    typeof claims.sub === 'string' &&
    claims.sub !== '' &&
    claims.email_verified === true
  )
}

export async function finishGoogle(request: Request, env: Env): Promise<Response> {
  const origin = appOrigin(request, env)
  const params = new URL(request.url).searchParams
  const forget = cookie('google', '', 0, origin)
  const failed = (why: string) => redirect(`${origin}/login?error=${why}`, [forget])

  const [state, nonce, verifier] = (readCookie(request, 'google', origin) ?? '').split('.')
  const code = params.get('code')
  if (params.get('error') === 'access_denied') return failed('cancelled')
  if (!code || !state || !verifier || params.get('state') !== state) return failed('failed')

  let claims: GoogleClaims
  try {
    claims = await fetchClaims(env, code, verifier, origin)
  } catch (error) {
    console.error('Google sign-in failed', error)
    return failed('failed')
  }
  if (!claimsAreGood(claims, env, nonce)) return failed('failed')

  const now = Date.now()
  const user = await env.DB.prepare(
    `insert into users (id, google_id, email, display_name, created_at) values (?, ?, ?, ?, ?)
     on conflict (google_id) do update set email = excluded.email returning id`,
  )
    .bind(
      crypto.randomUUID(),
      claims.sub,
      claims.email,
      (claims.name?.trim() || claims.email.split('@')[0]).slice(0, 80),
      new Date(now).toISOString(),
    )
    .first<{ id: string }>()
  const token = randomText()
  await env.DB.batch([
    env.DB.prepare('insert into logins (token_hash, user_id, expires_at) values (?, ?, ?)').bind(
      await sha256(token),
      user!.id,
      new Date(now + STAY_MS).toISOString(),
    ),
    env.DB.prepare('delete from logins where expires_at < ?').bind(new Date(now).toISOString()),
  ])
  return redirect(`${origin}/`, [forget, cookie('login', token, STAY_MS / 1000, origin)])
}
