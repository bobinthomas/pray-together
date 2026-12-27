/** Web Push: encryption (RFC 8291) and the sender's signature (RFC 8292). */

export interface PushSubscription {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

export interface PushKeys {
  publicKey: string
  privateKey: string
  subject: string
}

const PUSH_HOSTS = [
  'fcm.googleapis.com',
  'push.services.mozilla.com',
  'push.apple.com',
  'notify.windows.com',
]
const MAX_ENDPOINT = 1000
const TOKEN_SECONDS = 12 * 60 * 60

const encoder = new TextEncoder()

export function fromBase64url(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
}

export function toBase64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function join(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const all = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0))
  let at = 0
  for (const part of parts) {
    all.set(part, at)
    at += part.length
  }
  return all
}

/**
 * People can send any text as their subscription. Only accept the real push
 * services, so the server cannot be made to call other addresses.
 */
export function readSubscription(value: unknown): PushSubscription | null {
  const sub = value as Partial<PushSubscription> | null
  if (typeof sub?.endpoint !== 'string' || sub.endpoint.length > MAX_ENDPOINT) return null
  let url: URL
  try {
    url = new URL(sub.endpoint)
    if (fromBase64url(sub.keys!.p256dh).length !== 65 || fromBase64url(sub.keys!.auth).length !== 16) return null
  } catch {
    return null
  }
  const known = PUSH_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`))
  if (url.protocol !== 'https:' || url.port !== '' || !known) return null
  return { endpoint: url.href, keys: { p256dh: sub.keys!.p256dh, auth: sub.keys!.auth } }
}

async function derive(secret: Uint8Array<ArrayBuffer>, salt: Uint8Array<ArrayBuffer>, info: Uint8Array<ArrayBuffer>, bytes: number) {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, bytes * 8)
  return new Uint8Array(bits)
}

const ECDH = { name: 'ECDH', namedCurve: 'P-256' }

export async function encrypt(subscription: PushSubscription, message: string): Promise<Uint8Array<ArrayBuffer>> {
  const phoneKey = fromBase64url(subscription.keys.p256dh)
  const own = (await crypto.subtle.generateKey(ECDH, true, ['deriveBits'])) as CryptoKeyPair
  const ownPublic = new Uint8Array((await crypto.subtle.exportKey('raw', own.publicKey)) as ArrayBuffer)
  const phonePublic = await crypto.subtle.importKey('raw', phoneKey, ECDH, false, [])
  const shared = new Uint8Array(
    // The Workers types call this field "$public". The runtime uses the standard name.
    await crypto.subtle.deriveBits({ name: 'ECDH', public: phonePublic } as never, own.privateKey, 256),
  )
  const secret = await derive(
    shared,
    fromBase64url(subscription.keys.auth),
    join(encoder.encode('WebPush: info\0'), phoneKey, ownPublic),
    32,
  )
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const [key, nonce] = await Promise.all([
    derive(secret, salt, encoder.encode('Content-Encoding: aes128gcm\0'), 16),
    derive(secret, salt, encoder.encode('Content-Encoding: nonce\0'), 12),
  ])
  const aes = await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt'])
  // The byte 2 marks the last (here the only) record.
  const plain = join(encoder.encode(message), Uint8Array.of(2))
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, plain))
  // Salt, record size 4096, length of the key, the key, the message.
  return join(salt, Uint8Array.of(0, 0, 16, 0, ownPublic.length), ownPublic, sealed)
}

/** The sender's signature for one push service. */
async function signature(origin: string, keys: PushKeys, now: number): Promise<string> {
  const point = fromBase64url(keys.publicKey)
  const key = await crypto.subtle.importKey(
    'jwk',
    {
      kty: 'EC',
      crv: 'P-256',
      x: toBase64url(point.slice(1, 33)),
      y: toBase64url(point.slice(33)),
      d: keys.privateKey,
    },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  )
  const part = (value: unknown) => toBase64url(encoder.encode(JSON.stringify(value)))
  const claims = { aud: origin, exp: Math.floor(now / 1000) + TOKEN_SECONDS, sub: keys.subject }
  const text = `${part({ typ: 'JWT', alg: 'ES256' })}.${part(claims)}`
  const signed = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, encoder.encode(text))
  return `vapid t=${text}.${toBase64url(new Uint8Array(signed))}, k=${keys.publicKey}`
}

/** 'gone': the phone no longer accepts reminders. 'failed': try again at the next check. */
export type Delivery = 'sent' | 'gone' | 'failed'

/** Signs once for each push service, because signing takes the most time. */
export function pusher(keys: PushKeys, now = Date.now()) {
  const signatures = new Map<string, Promise<string>>()
  return async (subscription: PushSubscription, message: string): Promise<Delivery> => {
    const { origin } = new URL(subscription.endpoint)
    let signed = signatures.get(origin)
    if (!signed) signatures.set(origin, (signed = signature(origin, keys, now)))
    const response = await fetch(subscription.endpoint, {
      method: 'POST',
      headers: {
        Authorization: await signed,
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        // A late reminder is of no use.
        TTL: '600',
        Urgency: 'high',
      },
      body: await encrypt(subscription, message),
      redirect: 'manual',
      signal: AbortSignal.timeout(10_000),
    })
    // Frees the connection. Only a few can be open at once.
    await response.body?.cancel()
    if (response.ok) return 'sent'
    return response.status === 404 || response.status === 410 ? 'gone' : 'failed'
  }
}
