import { Link } from 'react-router-dom'
import { Plus, Users, Calendar } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { EmptyState, LoadingSpinner } from '@/components/ui/loading'
import { useAuth } from '@/features/auth/AuthProvider'
import { useMyGroups } from '@/features/groups/useGroups'
import { useUpcomingSessions } from '@/features/scheduling/useSchedules'
import { formatSessionTime } from '@/lib/utils'

export function HomePage() {
  const { profile, isConfigured } = useAuth()
  const { groups, loading: groupsLoading } = useMyGroups()
  const { sessions, loading: sessionsLoading } = useUpcomingSessions()

  const greeting = profile?.display_name ? `Peace, ${profile.display_name}` : 'Peace be with you'

  return (
    <div className="px-4 py-6">
      <header className="mb-6">
        <p className="text-sm text-muted-foreground">PrayTogether</p>
        <h1 className="text-2xl font-semibold text-primary">{greeting}</h1>
        <p className="mt-1 text-sm text-muted-foreground">Pray the Rosary together, wherever you are.</p>
      </header>

      <div className="mb-6 grid grid-cols-2 gap-3">
        <Button asChild variant="default" className="h-auto flex-col gap-2 py-4">
          <Link to="/groups/new">
            <Plus className="h-5 w-5" />
            Start a Group
          </Link>
        </Button>
        <Button asChild variant="secondary" className="h-auto flex-col gap-2 py-4">
          <Link to="/groups">
            <Users className="h-5 w-5" />
            Find a Group
          </Link>
        </Button>
      </div>

      <section className="mb-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-medium">Upcoming Sessions</h2>
          <Link to="/schedule" className="text-sm text-primary">
            View all
          </Link>
        </div>
        {sessionsLoading ? (
          <LoadingSpinner />
        ) : sessions.length === 0 ? (
          <EmptyState
            title="No upcoming sessions"
            description="Join a group or create one to schedule communal prayer."
            action={
              <Button asChild size="sm">
                <Link to="/groups">Browse groups</Link>
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            {sessions.slice(0, 3).map((session) => (
              <Card key={session.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="font-medium">{session.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatSessionTime(session.starts_at, profile?.timezone)}
                    </p>
                  </div>
                  <Button asChild size="sm">
                    <Link to={`/sessions/${session.id}`}>Join</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-medium">Your Groups</h2>
          <Link to="/groups" className="text-sm text-primary">
            Discover
          </Link>
        </div>
        {!isConfigured ? (
          <Card>
            <CardContent className="p-4 text-sm text-muted-foreground">
              Connect Supabase to enable groups and sessions. See README for setup.
            </CardContent>
          </Card>
        ) : groupsLoading ? (
          <LoadingSpinner />
        ) : groups.length === 0 ? (
          <EmptyState
            title="No groups yet"
            description="Create a prayer group or join one in your community."
          />
        ) : (
          <div className="space-y-3">
            {groups.slice(0, 4).map((group) => (
              <Link key={group.id} to={`/groups/${group.id}`}>
                <Card className="transition-colors hover:bg-muted/50">
                  <CardHeader className="flex-row items-center justify-between space-y-0 p-4">
                    <div>
                      <CardTitle className="text-base">{group.name}</CardTitle>
                      <p className="text-sm text-muted-foreground">{group.member_count} members</p>
                    </div>
                    <Badge variant={group.type === 'rosary' ? 'accent' : 'secondary'}>
                      {group.type}
                    </Badge>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      <div className="mt-8 flex items-center gap-2 rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">
        <Calendar className="h-4 w-4 shrink-0" />
        <span>Daily Rosary reminder at 6 PM if enabled in Profile.</span>
      </div>
    </div>
  )
}
