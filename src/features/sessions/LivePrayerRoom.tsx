import { useEffect, useState } from 'react'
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
import { LoadingSpinner } from '@/components/ui/loading'
import { LIVEKIT_URL, fetchLiveKitToken } from '@/lib/livekit'
import { MYSTERY_ORDER, ROSARY_MYSTERIES, type MysterySet } from '@/lib/constants'
import { useLang, type RosaryLang } from '@/lib/language'
import { getTodayMysterySet } from '@/features/rosary/rosary'
import { RosaryPlayer } from '@/features/rosary/RosaryPlayer'

const ROSARY_TOPIC = 'rosary'

const UI = {
  en: {
    liveNote: 'Live prayer room — voice only, reverent silence between decades.',
    liveUnavailable: 'Live audio unavailable. Please use guided async prayer instead.',
    setUrl: 'Set VITE_LIVEKIT_URL to enable live prayer rooms.',
    leading: 'You are leading',
    mute: 'Mute microphone',
    unmute: 'Unmute microphone',
    leave: 'Leave room',
    chooseMystery: 'Choose the mysteries. Others follow your beads.',
    waiting: 'Waiting for the leader to start the Rosary…',
  },
  ml: {
    liveNote: 'ലൈവ് പ്രാർത്ഥനാ മുറി — ശബ്ദം മാത്രം, ദശകങ്ങൾക്കിടയിൽ മൗനം.',
    liveUnavailable: 'ലൈവ് ഓഡിയോ ലഭ്യമല്ല. ദയവായി ഗൈഡഡ് പ്രാർത്ഥന ഉപയോഗിക്കുക.',
    setUrl: 'ലൈവ് പ്രാർത്ഥനാ മുറികൾക്കായി VITE_LIVEKIT_URL സജ്ജീകരിക്കുക.',
    leading: 'നിങ്ങളാണ് നയിക്കുന്നത്',
    mute: 'മൈക്രോഫോൺ നിശ്ശബ്ദമാക്കുക',
    unmute: 'മൈക്രോഫോൺ ഓണാക്കുക',
    leave: 'മുറി വിടുക',
    chooseMystery: 'രഹസ്യങ്ങൾ തിരഞ്ഞെടുക്കുക. മറ്റുള്ളവർ നിങ്ങളുടെ മണികളെ പിന്തുടരും.',
    waiting: 'നേതാവ് ജപമാല തുടങ്ങുന്നതിനായി കാത്തിരിക്കുന്നു…',
  },
} as const

function LiveControls({ isLeader, onLeave }: { isLeader: boolean; onLeave: () => void }) {
  const { localParticipant } = useLocalParticipant()
  const [lang] = useLang()
  const t = UI[lang]
  const [muted, setMuted] = useState(false)

  function toggleMute() {
    localParticipant.setMicrophoneEnabled(muted)
    setMuted(!muted)
  }

  return (
    <div className="flex justify-center gap-4 py-6">
      <Button
        size="lg"
        variant={muted ? 'destructive' : 'secondary'}
        className="rounded-full"
        onClick={toggleMute}
        aria-label={muted ? t.unmute : t.mute}
      >
        {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
      </Button>
      <Button
        size="lg"
        variant="destructive"
        className="rounded-full"
        onClick={onLeave}
        aria-label={t.leave}
      >
        <PhoneOff className="h-5 w-5" />
      </Button>
      {isLeader && <p className="self-center text-sm text-muted-foreground">{t.leading}</p>}
    </div>
  )
}

interface SharedRosary {
  mysterySet: MysterySet
  lang: RosaryLang
  index: number
}

/**
 * The leader picks the mysteries and moves the beads. Each move is sent to the
 * room as a data message, and everyone else follows the same step.
 */
function SharedRosaryStudio({ isLeader, onLeave }: { isLeader: boolean; onLeave: () => void }) {
  const room = useRoomContext()
  const [lang, setLang] = useLang()
  const t = UI[lang]
  const [shared, setShared] = useState<SharedRosary | null>(null)
  const [leaderSet, setLeaderSet] = useState<MysterySet | null>(null)
  const [leaderIndex, setLeaderIndex] = useState(0)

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

  if (isLeader) {
    return (
      <>
        {leaderSet ? (
          <RosaryPlayer
            key={leaderSet}
            mysterySet={leaderSet}
            lang={lang}
            allowVoice={false}
            persist={false}
            onLangChange={(next) => {
              setLang(next)
              publish(leaderSet, leaderIndex, next)
            }}
            onStepChange={(next) => {
              setLeaderIndex(next)
              publish(leaderSet, next)
            }}
          />
        ) : (
          <div className="space-y-3 px-4 py-4">
            <p className="text-sm text-muted-foreground">{t.chooseMystery}</p>
            <div className="grid grid-cols-2 gap-2">
              {MYSTERY_ORDER.map((set) => (
                <Button
                  key={set}
                  variant={set === getTodayMysterySet() ? 'default' : 'outline'}
                  onClick={() => {
                    setLeaderSet(set)
                    setLeaderIndex(0)
                    publish(set, 0)
                  }}
                >
                  {lang === 'ml' ? ROSARY_MYSTERIES[set].titleMl : ROSARY_MYSTERIES[set].title}
                </Button>
              ))}
            </div>
          </div>
        )}
        <LiveControls isLeader onLeave={onLeave} />
      </>
    )
  }

  if (!shared) {
    return (
      <div className="space-y-4 py-6 text-center">
        <LoadingSpinner />
        <p className="text-sm text-muted-foreground">{t.waiting}</p>
        <LiveControls isLeader={false} onLeave={onLeave} />
      </div>
    )
  }

  return (
    <>
      <RosaryPlayer
        mysterySet={shared.mysterySet}
        lang={shared.lang}
        onLangChange={() => {}}
        stepIndex={shared.index}
        readOnly
        allowVoice={false}
        persist={false}
      />
      <LiveControls isLeader={false} onLeave={onLeave} />
    </>
  )
}

export function LivePrayerRoom({
  roomName,
  isLeader,
  onLeave,
}: {
  roomName: string
  isLeader: boolean
  onLeave: () => void
}) {
  const [token, setToken] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const [lang] = useLang()
  const t = UI[lang]

  useEffect(() => {
    fetchLiveKitToken(roomName)
      .then(setToken)
      .catch(() => setError(true))
  }, [roomName])

  if (error) {
    return <p className="text-center text-sm text-destructive">{t.liveUnavailable}</p>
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
      onDisconnected={onLeave}
    >
      <RoomAudioRenderer />
      <p className="mb-4 text-center text-sm text-muted-foreground">{t.liveNote}</p>
      <SharedRosaryStudio isLeader={isLeader} onLeave={onLeave} />
    </LiveKitRoom>
  )
}
