import { useEffect, useState } from 'react'
import { Mic, MicOff, PhoneOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/dialog'
import { LoadingSpinner } from '@/components/ui/loading'
import { MYSTERY_ORDER, ROSARY_MYSTERIES, type MysterySet } from '@/lib/constants'
import { useLang, type RosaryLang } from '@/lib/language'
import { localDate } from '@/features/novena/progress'
import { liveRosaryDone, rosaryEntry } from '@/features/rewards/log'
import { RewardLine } from '@/features/rewards/RewardLine'
import { useRewards, type Recorded } from '@/features/rewards/RewardsProvider'
import { buildRosarySteps, getTodayMysterySet } from '@/features/rosary/rosary'
import { RosaryPlayer } from '@/features/rosary/RosaryPlayer'
import type { Room } from '@/features/sessions/useRoom'
import { useSound, type Sound } from '@/features/sessions/useSound'

const UI = {
  en: {
    liveNote: 'Live prayer room — voice only, reverent silence between decades.',
    lost: 'The connection to the prayer room was lost. Connecting again…',
    soundLost: 'The sound is not connected. The beads still move for everyone.',
    soundUnavailable: 'This room has no sound yet. Pray along with the beads.',
    micBlocked: 'The microphone is blocked. You can hear the others, but they cannot hear you.',
    connecting: 'Connecting the sound…',
    reconnect: 'Connect the sound',
    leaveShort: 'Leave',
    end: 'End session',
    endTitle: 'End the session for everyone?',
    endDesc: 'Everyone will leave the prayer room.',
    keepPraying: 'Keep praying',
    leading: 'You are leading',
    mute: 'Mute microphone',
    unmute: 'Unmute microphone',
    chooseMystery: 'Choose the mysteries. Others follow your beads.',
    waiting: 'Waiting for the leader to start the Rosary…',
  },
  ml: {
    liveNote: 'ലൈവ് പ്രാർത്ഥനാ മുറി — ശബ്ദം മാത്രം, ദശകങ്ങൾക്കിടയിൽ മൗനം.',
    lost: 'പ്രാർത്ഥനാ മുറിയുമായുള്ള ബന്ധം നഷ്ടപ്പെട്ടു. വീണ്ടും ബന്ധിപ്പിക്കുന്നു…',
    soundLost: 'ശബ്ദം ബന്ധിപ്പിച്ചിട്ടില്ല. മണികൾ എല്ലാവർക്കും നീങ്ങുന്നുണ്ട്.',
    soundUnavailable: 'ഈ മുറിയിൽ ഇപ്പോൾ ശബ്ദം ലഭ്യമല്ല. മണികൾക്കൊപ്പം പ്രാർത്ഥിക്കുക.',
    micBlocked: 'മൈക്രോഫോൺ തടഞ്ഞിരിക്കുന്നു. നിങ്ങൾക്ക് മറ്റുള്ളവരെ കേൾക്കാം, പക്ഷേ അവർക്ക് നിങ്ങളെ കേൾക്കാനാവില്ല.',
    connecting: 'ശബ്ദം ബന്ധിപ്പിക്കുന്നു…',
    reconnect: 'ശബ്ദം ബന്ധിപ്പിക്കുക',
    leaveShort: 'വിടുക',
    end: 'അവസാനിപ്പിക്കുക',
    endTitle: 'എല്ലാവർക്കുമായി സെഷൻ അവസാനിപ്പിക്കണോ?',
    endDesc: 'എല്ലാവരും പ്രാർത്ഥനാ മുറിയിൽ നിന്ന് പുറത്താകും.',
    keepPraying: 'പ്രാർത്ഥന തുടരുക',
    leading: 'നിങ്ങളാണ് നയിക്കുന്നത്',
    mute: 'മൈക്രോഫോൺ നിശ്ശബ്ദമാക്കുക',
    unmute: 'മൈക്രോഫോൺ ഓണാക്കുക',
    chooseMystery: 'രഹസ്യങ്ങൾ തിരഞ്ഞെടുക്കുക. മറ്റുള്ളവർ നിങ്ങളുടെ മണികളെ പിന്തുടരും.',
    waiting: 'നേതാവ് ജപമാല തുടങ്ങുന്നതിനായി കാത്തിരിക്കുന്നു…',
  },
} as const

/** What is wrong with the connection or the sound, and the way to fix it. */
function LiveNotice({ connected, sound }: { connected: boolean; sound: Sound }) {
  const [lang] = useLang()
  const t = UI[lang]
  if (!connected) {
    return (
      <p className="text-center text-sm text-destructive" role="alert">
        {t.lost}
      </p>
    )
  }
  if (sound.state === 'lost') {
    return (
      <div className="flex flex-col items-center gap-2 text-center text-sm" role="alert">
        <p>{t.soundLost}</p>
        <Button size="sm" variant="outline" onClick={sound.reconnect}>
          {t.reconnect}
        </Button>
      </div>
    )
  }
  const note =
    sound.state === 'unavailable'
      ? t.soundUnavailable
      : sound.state === 'connecting'
        ? t.connecting
        : sound.micBlocked
          ? t.micBlocked
          : null
  return (
    note && (
      <p className="text-center text-sm text-muted-foreground" role="status">
        {note}
      </p>
    )
  )
}

function LiveControls({
  isLeader,
  connected,
  sound,
  onLeave,
  error,
}: {
  isLeader: boolean
  connected: boolean
  sound: Sound
  onLeave: () => void
  error?: string
}) {
  const [lang] = useLang()
  const t = UI[lang]
  const [confirmEnd, setConfirmEnd] = useState(false)

  return (
    <div className="space-y-2">
      {error && (
        <p className="text-center text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
      <LiveNotice connected={connected} sound={sound} />
      <div className="flex justify-center gap-3">
        {sound.state === 'on' && (
          <Button
            variant={sound.micOn ? 'secondary' : 'destructive'}
            onClick={sound.toggleMic}
            aria-label={sound.micOn ? t.mute : t.unmute}
          >
            {sound.micOn ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
          </Button>
        )}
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
 * The leader picks the mysteries and moves the beads. Each move goes to the
 * room, and everyone else follows the same step.
 */
export function LivePrayerRoom({
  sessionId,
  room,
  isLeader,
  onLeave,
  onEnd,
  error,
}: {
  sessionId: string
  room: Room
  isLeader: boolean
  /** Go back to the group. The session stays open. */
  onLeave: () => void
  /** End the session for everyone. Leader only. */
  onEnd: () => void
  /** Shown next to the controls when an action failed. */
  error?: string
}) {
  const roomName = `session-${sessionId}`
  const { connected, place: shared, send } = room
  const sound = useSound(sessionId)
  const [lang, setLang] = useLang()
  const t = UI[lang]
  const [own, setOwn] = useState(() => (isLeader ? readLeaderPlace(roomName) : null))
  // On another phone the leader continues from the bead that everyone sees.
  const place = own ?? shared
  const reward = useLiveReward(roomName, isLeader ? place : shared)

  function publish(mysterySet: MysterySet, index: number, nextLang: RosaryLang = lang) {
    send({ mysterySet, lang: nextLang, index })
  }

  // The leader may have moved on while there was no connection.
  useEffect(() => {
    if (connected && isLeader && own) send({ ...own, lang })
    // Only when the connection is back. Each move is already sent by itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected, isLeader])

  function moveTo(next: LeaderPlace) {
    setOwn(next)
    saveLeaderPlace(roomName, next)
    publish(next.mysterySet, next.index)
  }

  const controls = (
    <div className="space-y-3">
      <RewardLine kind="rosary" result={reward} compact />
      <LiveControls
        isLeader={isLeader}
        connected={connected}
        sound={sound}
        onLeave={isLeader ? onEnd : onLeave}
        error={error}
      />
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
            <p className="text-center text-sm text-muted-foreground">{t.liveNote}</p>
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
        <p className="text-sm text-muted-foreground">{t.liveNote}</p>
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
