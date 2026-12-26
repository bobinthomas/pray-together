import { useCallback, useEffect, useRef, useState } from 'react'
import { ROSARY_MYSTERIES, type MysterySet } from '@/lib/constants'
import type { RosaryLang } from '@/lib/language'

export interface SharedRosary {
  mysterySet: MysterySet
  lang: RosaryLang
  index: number
}

export interface Room {
  connected: boolean
  /** The bead that the leader showed last. */
  place: SharedRosary | null
  /** Shows a bead to everyone. The server accepts it only from the leader. */
  send: (place: SharedRosary) => void
}

const LAST_STEP = 78
const PING_MS = 25_000
const PONG_MS = 10_000
const MAX_WAIT_MS = 15_000

function readPlace(value: unknown): SharedRosary | null {
  const place = value as Partial<SharedRosary> | null
  if (typeof place?.mysterySet !== 'string' || !(place.mysterySet in ROSARY_MYSTERIES)) return null
  if (place.lang !== 'en' && place.lang !== 'ml') return null
  if (typeof place.index !== 'number' || place.index < 0 || place.index > LAST_STEP) return null
  return { mysterySet: place.mysterySet, lang: place.lang, index: place.index }
}

/**
 * Stays connected to the room of a session, and connects again by itself.
 * `onChanged` runs when the session may have started or ended.
 */
export function useRoom(sessionId: string | undefined, onChanged: () => void): Room {
  const [connected, setConnected] = useState(false)
  const [place, setPlace] = useState<SharedRosary | null>(null)
  const socketRef = useRef<WebSocket | null>(null)
  const changedRef = useRef(onChanged)
  useEffect(() => {
    changedRef.current = onChanged
  })

  useEffect(() => {
    if (!sessionId) return
    let failures = 0
    let retry: number | undefined
    let ping: number | undefined
    let noPong: number | undefined

    function connect() {
      window.clearTimeout(retry)
      const url = `${location.origin.replace(/^http/, 'ws')}/api/sessions/${sessionId}/room`
      const socket = new WebSocket(url)
      socketRef.current = socket

      socket.onopen = () => {
        failures = 0
        setConnected(true)
        // Something may have happened while there was no connection.
        changedRef.current()
        ping = window.setInterval(check, PING_MS)
      }
      socket.onmessage = ({ data }) => {
        window.clearTimeout(noPong)
        if (data === 'pong') return
        try {
          const message = JSON.parse(data as string) as { type?: string; place?: unknown }
          if (message.type === 'changed') changedRef.current()
          const next = message.type === 'place' ? readPlace(message.place) : null
          if (next) setPlace(next)
        } catch {
          // Not a message for this version of the app.
        }
      }
      // Also runs when connecting did not work.
      socket.onclose = () => lost(socket)
    }

    function lost(socket: WebSocket) {
      if (socketRef.current !== socket) return
      drop()
      retry = window.setTimeout(connect, Math.min(1000 * 2 ** failures, MAX_WAIT_MS))
      failures += 1
    }

    function drop() {
      const socket = socketRef.current
      socketRef.current = null
      window.clearTimeout(retry)
      window.clearInterval(ping)
      window.clearTimeout(noPong)
      setConnected(false)
      socket?.close()
    }

    /** A phone does not always notice that its connection is gone. */
    function check() {
      const socket = socketRef.current
      if (socket?.readyState !== WebSocket.OPEN) return
      socket.send('ping')
      window.clearTimeout(noPong)
      noPong = window.setTimeout(() => lost(socket), PONG_MS)
    }

    /** The phone is back online, or the app is on the screen again. */
    function wake() {
      if (document.visibilityState !== 'visible') return
      if (socketRef.current) return check()
      failures = 0
      connect()
    }

    connect()
    window.addEventListener('online', wake)
    document.addEventListener('visibilitychange', wake)
    return () => {
      window.removeEventListener('online', wake)
      document.removeEventListener('visibilitychange', wake)
      drop()
      setPlace(null)
    }
  }, [sessionId])

  const send = useCallback((next: SharedRosary) => {
    const socket = socketRef.current
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(next))
  }, [])

  return { connected, place, send }
}
