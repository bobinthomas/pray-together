import { useEffect, useRef, useState } from 'react'
import {
  LiveKitRoom,
  RoomAudioRenderer,
  useLocalParticipant,
  useRoomContext,
} from '@livekit/components-react'
import '@livekit/components-styles'
import { RoomEvent } from 'livekit-client'
import { Mic, MicOff, PhoneOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/dialog'
import { LoadingSpinner } from '@/components/ui/loading'
import { LIVEKIT_URL, fetchLiveKitToken } from '@/lib/livekit'
import { MYSTERY_ORDER, ROSARY_MYSTERIES, type MysterySet } from '@/lib/constants'
import { useLang, type RosaryLang } from '@/lib/language'
import { localDate } from '@/features/novena/progress'
import { liveRosaryDone, rosaryEntry } from '@/features/rewards/log'
import { RewardLine } from '@/features/rewards/RewardLine'
import { useRewards, type Recorded } from '@/features/rewards/RewardsProvider'
import { buildRosarySteps, getTodayMysterySet } from '@/features/rosary/rosary'
import { RosaryPlayer } from '@/features/rosary/RosaryPlayer'

const ROSARY_TOPIC = 'rosary'

const UI = {
  en: {
    liveNote: 'Live prayer room — voice only, reverent silence between decades.',
    liveUnavailable: 'Could not connect to the live prayer room.',
    lost: 'The connection to the prayer room was lost. The session is still open for everyone else.',
    reconnect: 'Reconnect',
    leaveShort: 'Leave',
    end: 'End session',
    endTitle: 'End the session for everyone?',
    endDesc: 'Everyone will leave the prayer room.',
    keepPraying: 'Keep praying',
    setUrl: 'Set VITE_LIVEKIT_URL to enable live prayer rooms.',
    leading: 'You are leading',
    mute: 'Mute microphone',
    unmute: 'Unmute microphone',
    chooseMystery: 'Choose the mysteries. Others follow your beads.',
    waiting: 'Waiting for the leader to start the Rosary…',
  },
  ml: {
    liveNote: 'ലൈവ് പ്രാർത്ഥനാ മുറി — ശബ്ദം മാത്രം, ദശകങ്ങൾക്കിടയിൽ മൗനം.',
    liveUnavailable: 'ലൈവ് പ്രാർത്ഥനാ മുറിയിലേക്ക് ബന്ധിപ്പിക്കാൻ കഴിഞ്ഞില്ല.',
    lost: 'പ്രാർത്ഥനാ മുറിയുമായുള്ള ബന്ധം നഷ്ടപ്പെട്ടു. മറ്റുള്ളവർക്ക് സെഷൻ തുടരുന്നുണ്ട്.',
    reconnect: 'വീണ്ടും ബന്ധിപ്പിക്കുക',
    leaveShort: 'വിടുക',
    end: 'അവസാനിപ്പിക്കുക',
    endTitle: 'എല്ലാവർക്കുമായി സെഷൻ അവസാനിപ്പിക്കണോ?',
    endDesc: 'എല്ലാവരും പ്രാർത്ഥനാ മുറിയിൽ നിന്ന് പുറത്താകും.',
    keepPraying: 'പ്രാർത്ഥന തുടരുക',
    setUrl: 'ലൈവ് പ്രാർത്ഥനാ മുറികൾക്കായി VITE_LIVEKIT_URL സജ്ജീകരിക്കുക.',
    leading: 'നിങ്ങളാണ് നയിക്കുന്നത്',
    mute: 'മൈക്രോഫോൺ നിശ്ശബ്ദമാക്കുക',
    unmute: 'മൈക്രോഫോൺ ഓണാക്കുക',
    chooseMystery: 'രഹസ്യങ്ങൾ തിരഞ്ഞെടുക്കുക. മറ്റുള്ളവർ നിങ്ങളുടെ മണികളെ പിന്തുടരും.',
    waiting: 'നേതാവ് ജപമാല തുടങ്ങുന്നതിനായി കാത്തിരിക്കുന്നു…',
  },
} as const

function LiveControls({
  isLeader,
  onLeave,
  error,
}: {
  isLeader: boolean
  onLeave: () => void
  error?: string
}) {
  const { localParticipant } = useLocalParticipant()
  const [lang] = useLang()
  const t = UI[lang]
  const [muted, setMuted] = useState(false)
  const [confirmEnd, setConfirmEnd] = useState(false)

  function toggleMute() {
    localParticipant.setMicrophoneEnabled(muted)
    setMuted(!muted)
  }

  return (
    <div className="space-y-2">
      {error && (
        <p className="text-center text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
      <div className="flex justify-center gap-3">
        <Button variant={muted ? 'destructive' : 'secondary'} onClick={toggleMute} aria-label={muted ? t.unmute : t.mute}>
          {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </Button>
        <Button
          variant="outline"
          className="text-destructive"
          onClick={() => (isLeader ? setConfirmEnd(true) : onLeave())}
        >
          <PhoneOff className="h-5 w-5" /> {isLeader ? t.end : t.leaveShort}
        </Button>
      </div>
      {isLeader && <p className="text-center text-sm text-muted-foreground">{t.leading}</p>}
      <ConfirmDialog
        open={confirmEnd}
        onOpenChange={setConfirmEnd}
        title={t.endTitle}
        description={t.endDesc}
        confirmLabel={t.end}
        cancelLabel={t.keepPraying}
        onConfirm={onLeave}
      />
    </div>
  )
}

interface SharedRosary {
  mysterySet: MysterySet
  lang: RosaryLang
  index: number
}

interface LeaderPlace {
  mysterySet: MysterySet
  index: number
}

const placeKey = (roomName: string) => `live-rosary-${roomName}`

/** The leader's place, kept for this tab so a reload or reconnect continues from it. */
function readLeaderPlace(roomName: string): LeaderPlace | null {
  try {
    const data = JSON.parse(sessionStorage.getItem(placeKey(roomName)) ?? 'null') as {
      mysterySet?: unknown
      index?: unknown
    } | null
    if (typeof data?.mysterySet !== 'string' || !(data.mysterySet in ROSARY_MYSTERIES)) return null
    if (typeof data.index !== 'number' || data.index < 0 || data.index > 78) return null
    return { mysterySet: data.mysterySet as MysterySet, index: data.index }
  } catch {
    return null
  }
}

function saveLeaderPlace(roomName: string, place: LeaderPlace) {
  try {
    sessionStorage.setItem(placeKey(roomName), JSON.stringify(place))
  } catch {
    // Storage is not available.
  }
}

/** When this person first followed these mysteries, kept for this tab across reconnects. */
function followingSince(roomName: string, mysterySet: MysterySet): number {
  const key = `live-since-${roomName}-${mysterySet}`
  const now = Date.now()
  try {
    const saved = Number(sessionStorage.getItem(key))
    if (saved > 0) return saved
    sessionStorage.setItem(key, String(now))
  } catch {
    // Storage is not available.
  }
  return now
}

/** Counts the shared Rosary for this person when it reaches the last prayer. */
function useLiveReward(roomName: string, place: LeaderPlace | null): Recorded | null {
  const { record } = useRewards()
  const [reward, setReward] = useState<Recorded | null>(null)
  const mysterySet = place?.mysterySet
  const index = place?.index ?? 0
  const lastIndex = mysterySet ? buildRosarySteps(mysterySet).length - 1 : 0

  useEffect(() => {
    if (!mysterySet) return
    const since = followingSince(roomName, mysterySet)
    if (!liveRosaryDone(index, lastIndex, since)) return
    const result = record(rosaryEntry({ room: roomName }, mysterySet, localDate()))
    if (result?.isNew) setReward(result)
  }, [roomName, mysterySet, index, lastIndex, record])

  return mysterySet && index >= lastIndex ? reward : null
}

/**
 * The leader picks the mysteries and moves the beads. Each move is sent to the
 * room as a data message, and everyone else follows the same step.
 */
function SharedRosaryStudio({
  roomName,
  isLeader,
  onLeave,
  error,
}: {
  roomName: string
  isLeader: boolean
  onLeave: () => void
  error?: string
}) {
  const room = useRoomContext()
  const [lang, setLang] = useLang()
  const t = UI[lang]
  const [shared, setShared] = useState<SharedRosary | null>(null)
  const [place, setPlace] = useState(() => (isLeader ? readLeaderPlace(roomName) : null))
  const reward = useLiveReward(roomName, isLeader ? place : shared)

  useEffect(() => {
    const onData = (payload: Uint8Array, _participant?: unknown, _kind?: unknown, topic?: string) => {
      if (topic !== ROSARY_TOPIC) return
      try {
        const message = JSON.parse(new TextDecoder().decode(payload)) as Partial<SharedRosary>
        if (typeof message.mysterySet !== 'string' || !(message.mysterySet in ROSARY_MYSTERIES)) return
        if (message.lang !== 'en' && message.lang !== 'ml') return
        if (typeof message.index !== 'number' || message.index < 0 || message.index > 78) return
        setShared({
          mysterySet: message.mysterySet as MysterySet,
          lang: message.lang,
          index: message.index,
        })
      } catch {
        // Ignore malformed messages.
      }
    }
    room.on(RoomEvent.DataReceived, onData)
    return () => {
      room.off(RoomEvent.DataReceived, onData)
    }
  }, [room])

  function publish(mysterySet: MysterySet, index: number, nextLang: RosaryLang = lang) {
    const payload: SharedRosary = { mysterySet, lang: nextLang, index }
    void room.localParticipant
      .publishData(new TextEncoder().encode(JSON.stringify(payload)), {
        reliable: true,
        topic: ROSARY_TOPIC,
      })
      .catch(() => {
        // The room is disconnected.
      })
  }

  function moveTo(next: LeaderPlace) {
    setPlace(next)
    saveLeaderPlace(roomName, next)
    publish(next.mysterySet, next.index)
  }

  // Send the current place when the leader reconnects and when someone joins,
  // so nobody waits for the next bead.
  const sendPlaceRef = useRef(() => {})
  useEffect(() => {
    sendPlaceRef.current = () => {
      if (isLeader && place) publish(place.mysterySet, place.index)
    }
  })
  useEffect(() => {
    if (!isLeader) return
    let timer: number | undefined
    // A new participant needs a moment before it can receive data.
    const send = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => sendPlaceRef.current(), 1000)
    }
    room.on(RoomEvent.Connected, send)
    room.on(RoomEvent.ParticipantConnected, send)
    return () => {
      window.clearTimeout(timer)
      room.off(RoomEvent.Connected, send)
      room.off(RoomEvent.ParticipantConnected, send)
    }
  }, [room, isLeader])

  const controls = (
    <div className="space-y-3">
      <RewardLine kind="rosary" result={reward} link={false} />
      <LiveControls isLeader={isLeader} onLeave={onLeave} error={error} />
    </div>
  )

  if (isLeader) {
    return (
      <>
        {place ? (
          <RosaryPlayer
            key={place.mysterySet}
            mysterySet={place.mysterySet}
            initialIndex={place.index}
            controls={controls}
            lang={lang}
            allowVoice={false}
            persist={false}
            onLangChange={(next) => {
              setLang(next)
              publish(place.mysterySet, place.index, next)
            }}
            onStepChange={(index) => moveTo({ mysterySet: place.mysterySet, index })}
          />
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">{t.chooseMystery}</p>
            <div className="grid grid-cols-2 gap-2">
              {MYSTERY_ORDER.map((set) => (
                <Button
                  key={set}
                  variant={set === getTodayMysterySet() ? 'default' : 'outline'}
                  className="h-auto min-h-11 whitespace-normal px-1 py-2 leading-snug"
                  onClick={() => moveTo({ mysterySet: set, index: 0 })}
                >
                  {lang === 'ml' ? ROSARY_MYSTERIES[set].titleMl : ROSARY_MYSTERIES[set].title}
                </Button>
              ))}
            </div>
            {controls}
          </div>
        )}
      </>
    )
  }

  if (!shared) {
    return (
      <div className="space-y-4 py-6 text-center">
        <LoadingSpinner />
        <p className="text-sm text-muted-foreground">{t.waiting}</p>
        {controls}
      </div>
    )
  }

  return (
    <RosaryPlayer
        mysterySet={shared.mysterySet}
        controls={controls}
        lang={shared.lang}
        onLangChange={() => {}}
        stepIndex={shared.index}
        readOnly
        allowVoice={false}
        persist={false}
      />
  )
}

export function LivePrayerRoom({
  roomName,
  isLeader,
  onLeave,
  onEnd,
  error,
}: {
  roomName: string
  isLeader: boolean
  /** Go back to the group. The session stays open. */
  onLeave: () => void
  /** End the session for everyone. Leader only. */
  onEnd: () => void
  /** Shown next to the controls when an action failed. */
  error?: string
}) {
  const [token, setToken] = useState<string | null>(null)
  const [problem, setProblem] = useState<'failed' | 'lost' | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [lang] = useLang()
  const t = UI[lang]

  useEffect(() => {
    let current = true
    fetchLiveKitToken(roomName)
      .then((next) => current && setToken(next))
      .catch(() => current && setProblem('failed'))
    return () => {
      current = false
    }
  }, [roomName, attempt])

  function reconnect() {
    setToken(null)
    setProblem(null)
    setAttempt((n) => n + 1)
  }

  if (problem) {
    return (
      <div className="space-y-4 text-center">
        <p role="alert">{problem === 'lost' ? t.lost : t.liveUnavailable}</p>
        <div className="flex flex-col gap-3">
          <Button size="lg" onClick={reconnect}>
            {t.reconnect}
          </Button>
          <Button variant="outline" onClick={onLeave}>
            {t.leaveShort}
          </Button>
        </div>
      </div>
    )
  }

  if (!token || !LIVEKIT_URL) {
    return (
      <div className="space-y-4 text-center">
        <LoadingSpinner />
        {!LIVEKIT_URL && <p className="text-sm text-muted-foreground">{t.setUrl}</p>}
      </div>
    )
  }

  return (
    <LiveKitRoom
      token={token}
      serverUrl={LIVEKIT_URL}
      connect
      audio
      video={false}
      // A lost connection must never end the session for the others.
      onDisconnected={() => setProblem('lost')}
    >
      <RoomAudioRenderer />
      <p className="mb-4 text-center text-sm text-muted-foreground">{t.liveNote}</p>
      <SharedRosaryStudio
        roomName={roomName}
        isLeader={isLeader}
        onLeave={isLeader ? onEnd : onLeave}
        error={error}
      />
    </LiveKitRoom>
  )
}
