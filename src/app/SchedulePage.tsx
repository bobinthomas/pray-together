import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { EmptyState, LoadingSpinner } from '@/components/ui/loading'
import { useAuth } from '@/features/auth/AuthProvider'
import { useUpcomingSessions } from '@/features/scheduling/useSchedules'
import { formatSessionTime } from '@/lib/utils'

export function SchedulePage() {
  const { profile } = useAuth()
  const { sessions, loading } = useUpcomingSessions()

  return (
    <div className="px-4 py-6">
      <h1 className="mb-6 text-2xl font-semibold text-primary">My Schedule</h1>
      {loading ? (
        <LoadingSpinner />
      ) : sessions.length === 0 ? (
        <EmptyState
          title="No upcoming sessions"
          description="Join a group to see scheduled prayer sessions here."
          action={
            <Button asChild size="sm">
              <Link to="/groups">Browse groups</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {sessions.map((session) => (
            <Card key={session.id}>
              <CardContent className="flex items-center justify-between gap-3 p-4">
                <div>
                  <p className="font-medium">{session.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatSessionTime(session.starts_at, profile?.timezone)}
                  </p>
                  <div className="mt-1 flex gap-2">
                    <Badge variant="outline">{session.mode}</Badge>
                    <Badge variant={session.status === 'live' ? 'accent' : 'secondary'}>{session.status}</Badge>
                  </div>
                </div>
                <Button asChild size="sm">
                  <Link to={`/sessions/${session.id}`}>
                    {session.status === 'live' ? 'Join live' : 'View'}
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
