import { useEffect, useRef, useState } from 'react'
import type RealtimeKitClient from '@cloudflare/realtimekit'
import type { RTKParticipant } from '@cloudflare/realtimekit'
import { api, ApiError } from '@/lib/api'

export interface Sound {
  /** 'unavailable': this app is not set up for sound. */
  state: 'connecting' | 'on' | 'lost' | 'unavailable'
  micOn: boolean
  micBlocked: boolean
  toggleMic: () => void
  reconnect: () => void
}

/** Plays the voices of the others. The kit leaves that to the app. */
function playVoices(meeting: RealtimeKitClient) {
  const voices = new Map<string, HTMLAudioElement>()
  const { joined } = meeting.participants

  function play(audio: HTMLAudioElement) {
    audio.play().catch(() => {
      // Some browsers allow sound only after a tap.
      window.addEventListener('pointerdown', playAll, { once: true })
    })
  }
  function playAll() {
    for (const audio of voices.values()) if (audio.paused) play(audio)
  }
  function remove(id: string) {
    const audio = voices.get(id)
    if (audio) audio.srcObject = null
    voices.delete(id)
  }
  function update(participant: Pick<RTKParticipant, 'id' | 'audioEnabled' | 'audioTrack'>) {
    const { id, audioEnabled, audioTrack } = participant
    if (!audioEnabled || !audioTrack) return remove(id)
    const audio = voices.get(id) ?? new Audio()
    voices.set(id, audio)
    audio.srcObject = new MediaStream([audioTrack])
    play(audio)
  }

  joined.on('participantJoined', update)
  joined.on('audioUpdate', update)
  joined.on('participantLeft', ({ id }: { id: string }) => remove(id))
  for (const participant of joined.toArray()) update(participant)

  return () => {
    window.removeEventListener('pointerdown', playAll)
    for (const id of [...voices.keys()]) remove(id)
  }
}

/** Joins the voices of a live session, with the microphone on, until the screen closes. */
export function useSound(sessionId: string): Sound {
  const [state, setState] = useState<Sound['state']>('connecting')
  const [micOn, setMicOn] = useState(false)
  const [micBlocked, setMicBlocked] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const meetingRef = useRef<RealtimeKitClient | null>(null)

  useEffect(() => {
    let current = true
    let meeting: RealtimeKitClient | null = null
    let silence = () => {}

    async function join() {
      const [{ token }, { default: Kit }] = await Promise.all([
        api<{ token: string }>('POST', `sessions/${sessionId}/sound`),
        import('@cloudflare/realtimekit'),
      ])
      if (!current) return
      meeting = await Kit.init({ authToken: token, defaults: { audio: true, video: false } })
      if (!current) return leave()
      const { self } = meeting
      self.on('roomJoined', () => current && setState('on'))
      self.on('roomLeft', () => current && setState('lost'))
      self.on('audioUpdate', ({ audioEnabled }) => current && setMicOn(audioEnabled))
      self.on('mediaPermissionUpdate', ({ kind, message }) => {
        if (current && kind === 'audio') setMicBlocked(message !== 'ACCEPTED' && message !== 'NOT_REQUESTED')
      })
      silence = playVoices(meeting)
      await meeting.join()
      if (!current) return leave()
      meetingRef.current = meeting
      const permission = self.mediaPermissions.audio
      setMicBlocked(permission !== undefined && permission !== 'ACCEPTED' && permission !== 'NOT_REQUESTED')
      setMicOn(self.audioEnabled)
      setState('on')
    }

    function leave() {
      silence()
      meetingRef.current = null
      void meeting?.leave().catch(() => {})
      // Turns off the microphone light, also when joining was not finished.
      meeting?.self.audioTrack?.stop()
    }

    join().catch((error: unknown) => {
      if (!current) return
      leave()
      setState(error instanceof ApiError && error.message === 'no_sound' ? 'unavailable' : 'lost')
    })
    return () => {
      current = false
      leave()
    }
  }, [sessionId, attempt])

  async function toggleMic() {
    const self = meetingRef.current?.self
    if (!self) return
    try {
      if (self.audioEnabled) await self.disableAudio()
      else await self.enableAudio()
    } catch {
      // The event above reports a blocked microphone.
    }
    setMicOn(self.audioEnabled)
  }

  function reconnect() {
    setState('connecting')
    setMicOn(false)
    setAttempt((n) => n + 1)
  }

  return { state, micOn, micBlocked, toggleMic: () => void toggleMic(), reconnect }
}
