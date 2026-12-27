/**
 * Only for "npm run dev": http://localhost:5173/dev-sign-in?as=Maria signs in
 * without Google. It writes to the database on this computer. The Worker does
 * not know this page, so it cannot exist online.
 */
import { execFile } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const run = promisify(execFile)
const project = fileURLToPath(new URL('..', import.meta.url))
const sha256 = (text) => createHash('sha256').update(text).digest('base64url')

async function signIn(name) {
  const id = `dev-${sha256(name).slice(0, 20)}`
  const token = randomBytes(32).toString('base64url')
  const sql = `
    insert or ignore into users (id, google_id, email, display_name, created_at)
      values ('${id}', '${id}', '${id}@example.com', '${name}', '${new Date().toISOString()}');
    insert into logins (token_hash, user_id, expires_at) values ('${sha256(token)}', '${id}', '2099-01-01T00:00:00.000Z');`
  const wrangler = ['node_modules/wrangler/bin/wrangler.js', 'd1', 'execute', 'DB', '--local', '--command', sql]
  await run(process.execPath, wrangler, { cwd: project })
  return token
}

export function devSignIn() {
  return {
    name: 'dev-sign-in',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/dev-sign-in', async (request, response) => {
        const asked = new URL(request.url, 'http://localhost').searchParams.get('as') ?? ''
        const name = asked.replace(/[^\p{L}\p{M}\p{N} ]/gu, '').trim().slice(0, 40) || 'Maria'
        try {
          const token = await signIn(name)
          response.writeHead(302, { Location: '/', 'Set-Cookie': `login=${token}; Path=/; HttpOnly; SameSite=Lax` })
          response.end()
        } catch (error) {
          console.error(error)
          response.writeHead(500, { 'Content-Type': 'text/plain' }).end(`Is "npm run dev:api" running?\n\n${error.stdout ?? ''}\n${error.stderr ?? ''}\n${error}`)
        }
      })
    },
  }
}
