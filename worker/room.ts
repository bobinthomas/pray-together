/** One live prayer room. It keeps the current bead and passes it on to everyone. */
import { DurableObject } from 'cloudflare:workers'
import type { Env } from './env.ts'
import { createMeeting, createParticipant, endMeeting } from './sound.ts'

const MYSTERY_SETS = ['joyful', 'sorrowful', 'glorious', 'luminous']
const LAST_STEP = 78
const MAX_MESSAGE = 200

interface Place {
  mysterySet: string
  lang: 'en' | 'ml'
  index: number
}

function readPlace(message: string | ArrayBuffer): Place | null {
  if (typeof message !== 'string' || message.length > MAX_MESSAGE) return null
  try {
    const { mysterySet, lang, index } = JSON.parse(message) as Place
    if (!MYSTERY_SETS.includes(mysterySet) || (lang !== 'en' && lang !== 'ml')) return null
    if (!Number.isInteger(index) || index < 0 || index > LAST_STEP) return null
    return { mysterySet, lang, index }
  } catch {
    return null
  }
}

export class LiveRoom extends DurableObject<Env> {
  private meeting: Promise<string> | null = null

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    // Answered without waking the room, so an open connection costs nothing.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
  }

  /** The Worker has already checked that this person is a member. */
  override async fetch(request: Request): Promise<Response> {
    const { 0: phone, 1: server } = new WebSocketPair()
    this.ctx.acceptWebSocket(server)
    server.serializeAttachment(request.headers.get('X-User-Id'))
    const place = await this.ctx.storage.get<Place>('place')
    if (place) server.send(JSON.stringify({ type: 'place', place }))
    return new Response(null, { status: 101, webSocket: phone })
  }

  override async webSocketMessage(socket: WebSocket, message: string | ArrayBuffer) {
    const place = readPlace(message)
    // Only the leader moves the beads.
    if (!place || socket.deserializeAttachment() !== (await this.ctx.storage.get('leader'))) return
    await this.ctx.storage.put('place', place)
    this.tell({ type: 'place', place }, socket)
  }

  /** Without an answer the phone waits ten seconds before it sees the connection as closed. */
  override webSocketClose(socket: WebSocket, code: number) {
    // The codes for "no code" and "connection lost" cannot be sent.
    socket.close(code === 1005 || code === 1006 ? 1000 : code)
  }

  private tell(message: unknown, except?: WebSocket) {
    const text = JSON.stringify(message)
    for (const socket of this.ctx.getWebSockets()) {
      if (socket === except) continue
      try {
        socket.send(text)
      } catch {
        // This phone is just leaving.
      }
    }
  }

  async start(leaderId: string) {
    await this.ctx.storage.put('leader', leaderId)
    this.tell({ type: 'changed' })
  }

  async end() {
    const meetingId = await this.ctx.storage.get<string>('meeting')
    this.meeting = null
    await this.ctx.storage.deleteAll()
    this.tell({ type: 'changed' })
    if (meetingId) await endMeeting(this.env, meetingId)
  }

  /** Two people who join at the same moment must get the same meeting. */
  private findMeeting(): Promise<string> {
    this.meeting ??= (async () => {
      const saved = await this.ctx.storage.get<string>('meeting')
      if (saved) return saved
      const created = await createMeeting(this.env)
      await this.ctx.storage.put('meeting', created)
      return created
    })()
    this.meeting.catch(() => (this.meeting = null))
    return this.meeting
  }

  /** Null when the sound could not be set up. */
  async soundToken(): Promise<string | null> {
    try {
      return await createParticipant(this.env, await this.findMeeting())
    } catch (error) {
      console.error('No sound for this room', error)
      return null
    }
  }
}
