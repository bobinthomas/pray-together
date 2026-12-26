import { Link } from 'react-router-dom'
import { Plus, Users, Calendar, Mic } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { EmptyState, LoadingSpinner } from '@/components/ui/loading'
import { useAuth } from '@/features/auth/AuthProvider'
import { GardenCard } from '@/features/rewards/GardenCard'
import { useMyGroups } from '@/features/groups/useGroups'
import { useUpcomingSessions } from '@/features/scheduling/useSchedules'
import { useLang } from '@/lib/language'
import { formatSessionTime } from '@/lib/utils'

const UI = {
  en: {
    tagline: 'Pray the Rosary together, wherever you are.',
    peace: 'Peace be with you',
    greet: (name: string) => `Peace, ${name}`,
    prayNow: 'Pray Now',
    startGroup: 'Start a Group',
    findGroup: 'Find a Group',
    upcoming: 'Upcoming Sessions',
    viewAll: 'View all',
    noSessions: 'No upcoming sessions',
    noSessionsDesc: 'Join a group or create one to schedule communal prayer.',
    browse: 'Browse groups',
    join: 'Join',
    yourGroups: 'Your Groups',
    discover: 'Discover',
    connect: 'Connect Supabase to enable groups and sessions. See README for setup.',
    noGroups: 'No groups yet',
    noGroupsDesc: 'Create a prayer group or join one in your community.',
    members: (n: number) => `${n} members`,
    rosaryType: 'Rosary',
    generalType: 'General prayer',
    reminder: 'Daily Rosary reminder at 6 PM if enabled in Profile.',
  },
  ml: {
    tagline: 'എവിടെയായിരുന്നാലും ഒരുമിച്ച് ജപമാല ചൊല്ലുക.',
    peace: 'സമാധാനം നിങ്ങളോടുകൂടെ',
    greet: (name: string) => `സമാധാനം, ${name}`,
    prayNow: 'ഇപ്പോൾ പ്രാർത്ഥിക്കുക',
    startGroup: 'ഗ്രൂപ്പ് തുടങ്ങുക',
    findGroup: 'ഗ്രൂപ്പ് കണ്ടെത്തുക',
    upcoming: 'വരാനിരിക്കുന്ന സെഷനുകൾ',
    viewAll: 'എല്ലാം കാണുക',
    noSessions: 'വരാനിരിക്കുന്ന സെഷനുകൾ ഇല്ല',
    noSessionsDesc: 'സമൂഹ പ്രാർത്ഥനയ്ക്കായി ഒരു ഗ്രൂപ്പിൽ ചേരുക അല്ലെങ്കിൽ ഗ്രൂപ്പ് തുടങ്ങുക.',
    browse: 'ഗ്രൂപ്പുകൾ കാണുക',
    join: 'ചേരുക',
    yourGroups: 'നിങ്ങളുടെ ഗ്രൂപ്പുകൾ',
    discover: 'കണ്ടെത്തുക',
    connect: 'ഗ്രൂപ്പുകൾക്കും സെഷനുകൾക്കും Supabase ബന്ധിപ്പിക്കുക. സജ്ജീകരണത്തിന് README കാണുക.',
    noGroups: 'ഗ്രൂപ്പുകൾ ഇതുവരെ ഇല്ല',
    noGroupsDesc: 'ഒരു പ്രാർത്ഥന ഗ്രൂപ്പ് തുടങ്ങുക അല്ലെങ്കിൽ നിങ്ങളുടെ സമൂഹത്തിലെ ഒന്നിൽ ചേരുക.',
    members: (n: number) => `${n} അംഗങ്ങൾ`,
    rosaryType: 'ജപമാല',
    generalType: 'പൊതു പ്രാർത്ഥന',
    reminder: 'പ്രൊഫൈലിൽ ഓൺ ചെയ്താൽ വൈകുന്നേരം 6 മണിക്ക് ജപമാല ഓർമ്മപ്പെടുത്തൽ.',
  },
} as const

export function HomePage() {
  const [lang] = useLang()
  const t = UI[lang]
  const { profile, isConfigured } = useAuth()
  const { groups, loading: groupsLoading } = useMyGroups()
  const { sessions, loading: sessionsLoading } = useUpcomingSessions()

  const greeting = profile?.display_name ? t.greet(profile.display_name) : t.peace

  return (
    <div className="px-4 py-6">
      <header className="mb-6">
        <p className="text-sm text-muted-foreground">PrayTogether</p>
        <h1 className="text-2xl font-semibold text-primary">{greeting}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t.tagline}</p>
      </header>

      <div className="mb-3">
        <Button asChild variant="default" className="h-auto w-full flex-col gap-2 py-5 text-lg">
          <Link to="/pray">
            <Mic className="h-5 w-5" />
            {t.prayNow}
          </Link>
        </Button>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3">
        <Button asChild variant="outline" className="h-auto flex-col gap-2 whitespace-normal py-4 text-center">
          <Link to="/groups/new">
            <Plus className="h-5 w-5" />
            {t.startGroup}
          </Link>
        </Button>
        <Button asChild variant="outline" className="h-auto flex-col gap-2 whitespace-normal py-4 text-center">
          <Link to="/groups">
            <Users className="h-5 w-5" />
            {t.findGroup}
          </Link>
        </Button>
      </div>

      <GardenCard />

      <section className="mb-8">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-medium">{t.upcoming}</h2>
          <Link to="/schedule" className="shrink-0 py-2 text-sm font-medium text-primary underline-offset-4 hover:underline">
            {t.viewAll}
          </Link>
        </div>
        {sessionsLoading ? (
          <LoadingSpinner />
        ) : sessions.length === 0 ? (
          <EmptyState
            title={t.noSessions}
            description={t.noSessionsDesc}
            action={
              <Button asChild size="sm" variant="outline">
                <Link to="/groups">{t.browse}</Link>
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            {sessions.slice(0, 3).map((session) => (
              <Card key={session.id}>
                <CardContent className="flex items-center justify-between gap-3 p-4">
                  <div>
                    <p className="font-medium">{session.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatSessionTime(session.starts_at, profile?.timezone)}
                    </p>
                  </div>
                  <Button asChild size="sm">
                    <Link to={`/sessions/${session.id}`}>{t.join}</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-medium">{t.yourGroups}</h2>
          <Link to="/groups" className="shrink-0 py-2 text-sm font-medium text-primary underline-offset-4 hover:underline">
            {t.discover}
          </Link>
        </div>
        {!isConfigured ? (
          <Card>
            <CardContent className="p-4 text-sm text-muted-foreground">{t.connect}</CardContent>
          </Card>
        ) : groupsLoading ? (
          <LoadingSpinner />
        ) : groups.length === 0 ? (
          <EmptyState title={t.noGroups} description={t.noGroupsDesc} />
        ) : (
          <div className="space-y-3">
            {groups.slice(0, 4).map((group) => (
              <Link key={group.id} to={`/groups/${group.id}`}>
                <Card className="transition-colors hover:bg-muted/50">
                  <CardHeader className="flex-row items-center justify-between space-y-0 p-4">
                    <div>
                      <CardTitle className="text-base">{group.name}</CardTitle>
                      <p className="text-sm text-muted-foreground">{t.members(group.member_count)}</p>
                    </div>
                    <Badge variant={group.type === 'rosary' ? 'accent' : 'secondary'}>
                      {group.type === 'rosary' ? t.rosaryType : t.generalType}
                    </Badge>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      <Link
        to="/pray"
        className="mt-8 flex items-center gap-2 rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground"
      >
        <Calendar className="h-4 w-4 shrink-0" />
        <span>{t.reminder}</span>
      </Link>
    </div>
  )
}
