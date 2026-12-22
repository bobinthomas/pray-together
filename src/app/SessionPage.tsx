import { lazy, Suspense, useEffect, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { LoadingSpinner } from '@/components/ui/loading'
import { useAuth } from '@/features/auth/AuthProvider'
import {
  completeSession,
  joinSession,
  startLiveSession,
  useSession,
} from '@/features/scheduling/useSchedules'
import { AsyncPrayerPlayer } from '@/features/sessions/AsyncPrayerPlayer'
import { useLang } from '@/lib/language'
import { formatSessionTime } from '@/lib/utils'

const LivePrayerRoom = lazy(() =>
  import('@/features/sessions/LivePrayerRoom').then((m) => ({ default: m.LivePrayerRoom })),
)

const UI = {
  en: {
    praying: (n: number) => `${n} praying with you`,
    leaderPrompt: 'As group leader, start the session when ready.',
    startLive: 'Start live prayer',
    status: {
      scheduled: 'Scheduled',
      live: 'Live',
      completed: 'Completed',
      cancelled: 'Cancelled',
    },
  },
  ml: {
    praying: (n: number) => `${n} പേർ നിങ്ങളോടൊപ്പം പ്രാർത്ഥിക്കുന്നു`,
    leaderPrompt: 'ഗ്രൂപ്പ് നേതാവെന്ന നിലയിൽ, തയ്യാറാകുമ്പോൾ സെഷൻ തുടങ്ങുക.',
    startLive: 'ലൈവ് പ്രാർത്ഥന തുടങ്ങുക',
    status: {
      scheduled: 'ഷെഡ്യൂൾ ചെയ്തു',
      live: 'ലൈവ്',
      completed: 'പൂർത്തിയായി',
      cancelled: 'റദ്ദാക്കി',
    },
  },
} as const

export function SessionPage() {
  const { id } = useParams<{ id: string }>()
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const [lang] = useLang()
  const t = UI[lang]
  const { session, loading, refresh } = useSession(id)
  const joinedRef = useRef(false)

  useEffect(() => {
    async function markJoined() {
      if (!id || !user || joinedRef.current) return
      joinedRef.current = true
      await joinSession(id, user.id)
    }
    markJoined()
  }, [id, user])

  if (loading || !session) {
    return (
      <div className="flex justify-center py-12">
        <LoadingSpinner />
      </div>
    )
  }

  const isLeader = session.leader_id === user?.id
  const groupId = session.group_id

  async function handleStartLive() {
    if (!id || !user) return
    await startLiveSession(id, user.id)
    await refresh()
  }

  async function handleComplete() {
    if (!id) return
    await completeSession(id)
    navigate(`/groups/${groupId}`)
  }

  function handleLeaveRoom() {
    if (isLeader) {
      void handleComplete()
    } else {
      navigate(`/groups/${groupId}`)
    }
  }

  return (
    <div className="px-4 py-6">
      <div className="mb-6 text-center">
        <Badge variant={session.status === 'live' ? 'accent' : 'secondary'} className="mb-2">
          {t.status[session.status]}
        </Badge>
        <h1 className="text-2xl font-semibold text-primary">{session.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {formatSessionTime(session.starts_at, profile?.timezone)}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">{t.praying(session.participant_count)}</p>
      </div>

      {session.status === 'scheduled' && isLeader && (
        <Card className="mb-6">
          <CardContent className="flex flex-col gap-2 p-4">
            <p className="text-sm text-muted-foreground">{t.leaderPrompt}</p>
            <Button onClick={handleStartLive}>{t.startLive}</Button>
          </CardContent>
        </Card>
      )}

      {session.status === 'live' && session.livekit_room_name ? (
        <Suspense fallback={<LoadingSpinner />}>
          <LivePrayerRoom
            roomName={session.livekit_room_name}
            isLeader={isLeader}
            onLeave={handleLeaveRoom}
          />
        </Suspense>
      ) : (
        <AsyncPrayerPlayer
          audioUrl={session.guided_audio_url ?? undefined}
          onComplete={isLeader ? handleComplete : undefined}
        />
      )}
    </div>
  )
}
