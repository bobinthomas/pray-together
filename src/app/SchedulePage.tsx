import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { EmptyState, LoadingSpinner } from '@/components/ui/loading'
import { useAuth } from '@/features/auth/AuthProvider'
import { useUpcomingSessions } from '@/features/scheduling/useSchedules'
import { useLang } from '@/lib/language'
import { formatSessionTime } from '@/lib/utils'

const UI = {
  en: {
    title: 'My Schedule',
    noSessions: 'No upcoming sessions',
    noSessionsDesc: 'Join a group to see scheduled prayer sessions here.',
    browse: 'Browse groups',
    joinLive: 'Join live',
    view: 'View',
    status: {
      scheduled: 'Scheduled',
      live: 'Live',
      completed: 'Completed',
      cancelled: 'Cancelled',
    },
    mode: { live: 'Live', async: 'Guided' },
  },
  ml: {
    title: 'എന്റെ സമയക്രമം',
    noSessions: 'വരാനിരിക്കുന്ന സെഷനുകൾ ഇല്ല',
    noSessionsDesc: 'ഷെഡ്യൂൾ ചെയ്ത പ്രാർത്ഥനാ സെഷനുകൾ കാണാൻ ഒരു ഗ്രൂപ്പിൽ ചേരുക.',
    browse: 'ഗ്രൂപ്പുകൾ കാണുക',
    joinLive: 'ലൈവിൽ ചേരുക',
    view: 'കാണുക',
    status: {
      scheduled: 'ഷെഡ്യൂൾ ചെയ്തു',
      live: 'ലൈവ്',
      completed: 'പൂർത്തിയായി',
      cancelled: 'റദ്ദാക്കി',
    },
    mode: { live: 'ലൈവ്', async: 'ഗൈഡഡ്' },
  },
} as const

export function SchedulePage() {
  const [lang] = useLang()
  const t = UI[lang]
  const { profile } = useAuth()
  const { sessions, loading } = useUpcomingSessions()

  return (
    <div className="px-4 py-6">
      <h1 className="mb-6 text-2xl font-semibold text-primary">{t.title}</h1>
      {loading ? (
        <LoadingSpinner />
      ) : sessions.length === 0 ? (
        <EmptyState
          title={t.noSessions}
          description={t.noSessionsDesc}
          action={
            <Button asChild size="sm">
              <Link to="/groups">{t.browse}</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {sessions.map((session) => (
            <Card key={session.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-40 flex-1">
                  <p className="font-medium">{session.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatSessionTime(session.starts_at, profile?.timezone)}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {session.status !== 'live' && <Badge variant="outline">{t.mode[session.mode]}</Badge>}
                    <Badge variant={session.status === 'live' ? 'accent' : 'secondary'}>
                      {t.status[session.status]}
                    </Badge>
                  </div>
                </div>
                <Button asChild size="sm">
                  <Link to={`/sessions/${session.id}`}>
                    {session.status === 'live' ? t.joinLive : t.view}
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
