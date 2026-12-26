import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { BackLink } from '@/components/BackLink'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { EmptyState, LoadingSpinner } from '@/components/ui/loading'
import { useAuth } from '@/features/auth/AuthProvider'
import {
  completeSession,
  joinSession,
  startLiveSession,
  useSession,
} from '@/features/scheduling/useSchedules'
import { AsyncPrayerPlayer } from '@/features/sessions/AsyncPrayerPlayer'
import { useRoom } from '@/features/sessions/useRoom'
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
    ended: 'This session has ended',
    endedDesc: 'Thank you for praying together.',
    cancelledTitle: 'This session was cancelled',
    cancelledDesc: 'See the group for other prayer times.',
    notFound: 'Session not found',
    notFoundDesc: 'It may have been removed, or you may not be in this group.',
    failed: 'That did not work. Check your connection and try again.',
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
    ended: 'ഈ സെഷൻ അവസാനിച്ചു',
    endedDesc: 'ഒരുമിച്ച് പ്രാർത്ഥിച്ചതിന് നന്ദി.',
    cancelledTitle: 'ഈ സെഷൻ റദ്ദാക്കി',
    cancelledDesc: 'മറ്റ് പ്രാർത്ഥനാ സമയങ്ങൾക്കായി ഗ്രൂപ്പ് കാണുക.',
    notFound: 'സെഷൻ കണ്ടെത്തിയില്ല',
    notFoundDesc: 'ഇത് നീക്കം ചെയ്തിരിക്കാം, അല്ലെങ്കിൽ നിങ്ങൾ ഈ ഗ്രൂപ്പിൽ അംഗമല്ലായിരിക്കാം.',
    failed: 'അത് നടന്നില്ല. ഇന്റർനെറ്റ് ബന്ധം പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കുക.',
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
  const ended = session?.status === 'completed' || session?.status === 'cancelled'
  const room = useRoom(session && !ended ? session.id : undefined, refresh)
  const joinedRef = useRef(false)
  const [actionError, setActionError] = useState(false)

  useEffect(() => {
    async function markJoined() {
      if (!id || !user || joinedRef.current) return
      joinedRef.current = true
      await joinSession(id)
    }
    markJoined()
  }, [id, user])

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <LoadingSpinner />
      </div>
    )
  }

  if (!session) {
    return (
      <div className="px-4 py-6">
        <BackLink to="/schedule" />
        <EmptyState title={t.notFound} description={t.notFoundDesc} />
      </div>
    )
  }

  const isLeader = session.leader_id === user?.id
  const groupId = session.group_id

  async function handleStartLive() {
    if (!id || !user) return
    setActionError(false)
    try {
      await startLiveSession(id)
      await refresh()
    } catch {
      setActionError(true)
    }
  }

  async function handleComplete() {
    if (!id) return
    setActionError(false)
    try {
      await completeSession(id)
      navigate(`/groups/${groupId}`)
    } catch {
      setActionError(true)
    }
  }

  return (
    <div className="px-4 py-6">
      <BackLink to={`/groups/${groupId}`} />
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

      {actionError && (
        <p className="mb-4 text-center text-sm text-destructive" role="alert">
          {t.failed}
        </p>
      )}

      {session.status === 'scheduled' && isLeader && (
        <Card className="mb-6">
          <CardContent className="flex flex-col gap-2 p-4">
            <p className="text-sm text-muted-foreground">{t.leaderPrompt}</p>
            <Button onClick={handleStartLive}>{t.startLive}</Button>
          </CardContent>
        </Card>
      )}

      {ended ? (
        <EmptyState
          title={session.status === 'cancelled' ? t.cancelledTitle : t.ended}
          description={session.status === 'cancelled' ? t.cancelledDesc : t.endedDesc}
        />
      ) : session.status === 'live' ? (
        <Suspense fallback={<LoadingSpinner />}>
          <LivePrayerRoom
            sessionId={session.id}
            room={room}
            isLeader={isLeader}
            onLeave={() => navigate(`/groups/${groupId}`)}
            onEnd={() => void handleComplete()}
            error={actionError ? t.failed : undefined}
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
