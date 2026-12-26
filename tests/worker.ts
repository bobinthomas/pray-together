/**
 * Runs the real Worker in the Workers runtime, with a real D1 database and
 * Durable Objects. Calls to the outside (Google, push services, RealtimeKit)
 * end in `outside`, so nothing leaves this computer.
 */
import { createHash, randomUUID } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { build } from 'esbuild'
import { convertV4MiniflareOptions, Miniflare, Response as MiniResponse } from 'miniflare'

export const ORIGIN = 'https://app.test'
export const hash = (text: string) => createHash('sha256').update(text).digest('base64url')

export type Outside = (request: Request) => Response | Promise<Response>

export async function startWorker(vars: Record<string, string> = {}) {
  const { outputFiles } = await build({
    entryPoints: ['worker/index.ts'],
    bundle: true,
    format: 'esm',
    target: 'es2023',
    external: ['cloudflare:workers'],
    write: false,
  })
  const state: { outside: Outside; calls: string[] } = {
    outside: () => new Response('not expected', { status: 500 }),
    calls: [],
  }
  const mf = new Miniflare(convertV4MiniflareOptions({
    modules: true,
    script: outputFiles[0].text,
    compatibilityDate: '2026-12-17',
    d1Databases: ['DB'],
    durableObjects: { ROOMS: { className: 'LiveRoom', useSQLite: true } },
    bindings: vars,
    outboundService: async (request: Request) => {
      state.calls.push(`${request.method} ${request.url}`)
      const answer = await state.outside(request)
      return new MiniResponse(await answer.arrayBuffer(), {
        status: answer.status,
        headers: [...answer.headers],
      })
    },
  } as never))
  const db = await mf.getD1Database('DB')
  for (const file of readdirSync('migrations').filter((f) => /^\d+.*\.sql$/.test(f)).sort()) {
    const sql = readFileSync(`migrations/${file}`, 'utf8').replace(/--.*$/gm, '')
    for (const statement of sql.split(';')) if (statement.trim()) await db.prepare(statement).run()
  }

  const fetchApp = (path: string, init: RequestInit = {}) =>
    mf.dispatchFetch(ORIGIN + path, { redirect: 'manual', ...init } as never) as unknown as Promise<Response>

  /** Makes a person who is signed in. The cookie is what Google sign-in would have given them. */
  async function person(name: string, timezone = 'Asia/Kolkata') {
    const id = randomUUID()
    const cookie = `__Host-login=${name}-${id}`
    await db.batch([
      db
        .prepare(
          `insert into users (id, google_id, email, display_name, timezone, onboarding_complete, created_at)
           values (?, ?, ?, ?, ?, 1, '2026-01-01T00:00:00.000Z')`,
        )
        .bind(id, `g-${id}`, `${name}@x.test`, name, timezone),
      db
        .prepare(`insert into logins (token_hash, user_id, expires_at) values (?, ?, '2099-01-01T00:00:00.000Z')`)
        .bind(hash(`${name}-${id}`), id),
    ])
    async function call(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
      const response = await fetchApp(`/api/${path}`, {
        method,
        headers: { Cookie: cookie, Origin: ORIGIN, ...headers },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
      const text = await response.text()
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return { status: response.status, body: (text ? JSON.parse(text) : null) as any }
    }
    /** Opens the connection of a live room and collects what arrives. */
    async function room(sessionId: string, origin = ORIGIN) {
      const response = (await fetchApp(`/api/sessions/${sessionId}/room`, {
        headers: { Cookie: cookie, Origin: origin, Upgrade: 'websocket' },
      })) as Response & { webSocket: WebSocket & { accept(): void } }
      const got: unknown[] = []
      const socket = response.webSocket
      if (socket) {
        socket.addEventListener('message', (e) => got.push(e.data === 'pong' ? 'pong' : JSON.parse(e.data as string)))
        socket.accept()
      }
      return { status: response.status, socket, got }
    }
    return { id, name, cookie, call, room }
  }

  async function minute(at: string) {
    const worker = await mf.getWorker()
    await worker.scheduled({ scheduledTime: new Date(at), cron: '* * * * *' })
  }

  const rows = async (sql: string, ...values: unknown[]) =>
    (await db.prepare(sql).bind(...values).all<Record<string, unknown>>()).results

  return { state, db, fetchApp, person, minute, rows, stop: () => mf.dispose() }
}

export async function eventually(check: () => boolean, what: string) {
  for (let i = 0; i < 100; i++) {
    if (check()) return
    await new Promise((done) => setTimeout(done, 20))
  }
  throw new Error(`Did not happen: ${what}`)
}

export const GROUP = {
  name: 'Family',
  description: '',
  type: 'rosary',
  visibility: 'private',
  location_type: 'virtual',
  location_details: '',
  languages: ['en'],
}
