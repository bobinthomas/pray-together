import type { LiveRoom } from './room.ts'

export interface Env {
  DB: D1Database
  ROOMS: DurableObjectNamespace<LiveRoom>
  /** The address of the app, only needed when it differs from the Worker's own, as in development. */
  APP_ORIGIN?: string
  GOOGLE_CLIENT_ID?: string
  GOOGLE_CLIENT_SECRET?: string
  VAPID_PUBLIC_KEY?: string
  VAPID_PRIVATE_KEY?: string
  /** An address where push services can reach the owner: "mailto:..." or "https://...". */
  VAPID_SUBJECT?: string
  REALTIME_ACCOUNT_ID?: string
  REALTIME_APP_ID?: string
  REALTIME_PRESET?: string
  REALTIME_API_TOKEN?: string
}
