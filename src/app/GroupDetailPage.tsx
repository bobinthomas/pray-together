import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronRight, Copy, Share2, Users, Calendar, Heart } from 'lucide-react'
import { BackLink } from '@/components/BackLink'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { LoadingSpinner } from '@/components/ui/loading'
import { useAuth } from '@/features/auth/AuthProvider'
import {
  createInvite,
  joinGroup,
  leaveGroup,
  useGroup,
} from '@/features/groups/useGroups'
import { useGroupSchedules, useGroupSessions } from '@/features/scheduling/useSchedules'
import { useGroupIntentions } from '@/features/intentions/useIntentions'
import { useLang } from '@/lib/language'
import { formatSessionTime } from '@/lib/utils'

const UI = {
  en: {
    notFound: 'Group not found',
    join: 'Join group',
    schedule: 'Schedule',
    invite: 'Invite',
    leave: 'Leave',
    copied: 'Copied',
    copy: 'Copy',
    shareText: 'Join our prayer group on PrayTogether',
    members: (n: number) => `${n} members`,
    upcoming: 'Upcoming sessions',
    noSessions: 'No sessions scheduled yet.',
    recurring: 'Recurring',
    live: 'Live now',
    intentions: 'Prayer intentions',
    viewAll: 'View all',
    noIntentions: 'No intentions shared yet.',
    praying: (n: number) => `${n} praying`,
    anonymous: 'Anonymous',
    shared: 'Shared',
    rosary: 'Rosary',
    general: 'General prayer',
    publicGroup: 'Public',
    privateGroup: 'Private',
    virtual: 'Virtual',
    physical: 'In-person',
  },
  ml: {
    notFound: 'ഗ്രൂപ്പ് കണ്ടെത്തിയില്ല',
    join: 'ഗ്രൂപ്പിൽ ചേരുക',
    schedule: 'സമയക്രമം',
    invite: 'ക്ഷണിക്കുക',
    leave: 'വിട്ടുപോകുക',
    copied: 'പകർത്തി',
    copy: 'പകർത്തുക',
    shareText: 'PrayTogether-ൽ ഞങ്ങളുടെ പ്രാർത്ഥനാ ഗ്രൂപ്പിൽ ചേരുക',
    members: (n: number) => `${n} അംഗങ്ങൾ`,
    upcoming: 'വരാനിരിക്കുന്ന സെഷനുകൾ',
    noSessions: 'സെഷനുകൾ ഇതുവരെ ഷെഡ്യൂൾ ചെയ്തിട്ടില്ല.',
    recurring: 'ആവർത്തിക്കുന്നു',
    live: 'ഇപ്പോൾ ലൈവ്',
    intentions: 'പ്രാർത്ഥനാ ഉദ്ദേശ്യങ്ങൾ',
    viewAll: 'എല്ലാം കാണുക',
    noIntentions: 'ഉദ്ദേശ്യങ്ങൾ ഇതുവരെ പങ്കിട്ടിട്ടില്ല.',
    praying: (n: number) => `${n} പേർ പ്രാർത്ഥിക്കുന്നു`,
    anonymous: 'അജ്ഞാതൻ',
    shared: 'പങ്കിട്ടു',
    rosary: 'ജപമാല',
    general: 'പൊതു പ്രാർത്ഥന',
    publicGroup: 'പൊതു',
    privateGroup: 'സ്വകാര്യം',
    virtual: 'ഓൺലൈൻ',
    physical: 'നേരിട്ട്',
  },
} as const

export function GroupDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { user, profile } = useAuth()
  const { group, memberCount, isMember, role, loading, refresh } = useGroup(id)
  const { schedules } = useGroupSchedules(id)
  const { sessions } = useGroupSessions(id)
  const { intentions } = useGroupIntentions(id)
  const [lang] = useLang()
  const t = UI[lang]
  const [inviteUrl, setInviteUrl] = useState<string | null>(null)
  const [actionLoading, setActionLoading] = useState(false)
  const [copied, setCopied] = useState(false)

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <LoadingSpinner />
      </div>
    )
  }

  if (!group) {
    return (
      <div className="px-4 py-6">
        <BackLink to="/groups" />
        <p className="text-center text-muted-foreground">{t.notFound}</p>
      </div>
    )
  }

  async function handleJoin() {
    if (!user || !id) return
    setActionLoading(true)
    try {
      await joinGroup(id, user.id)
      await refresh()
    } finally {
      setActionLoading(false)
    }
  }

  async function handleLeave() {
    if (!user || !id) return
    setActionLoading(true)
    try {
      await leaveGroup(id, user.id)
      await refresh()
    } finally {
      setActionLoading(false)
    }
  }

  async function handleInvite() {
    if (!user || !id) return
    const invite = await createInvite(id, user.id)
    const url = `${window.location.origin}/join/${invite.token}`
    setInviteUrl(url)
    if (navigator.share) {
      await navigator.share({ title: group!.name, text: t.shareText, url })
    }
  }

  async function handleCopy() {
    if (!inviteUrl) return
    await navigator.clipboard.writeText(inviteUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const recurringIds = new Set(schedules.filter((s) => s.recurrence_rule).map((s) => s.id))
  const isLeader = role === 'leader' || role === 'admin'

  return (
    <div className="px-4 py-6">
      <BackLink to="/groups" />
      <div className="mb-6">
        <div className="mb-2 flex flex-wrap gap-2">
          <Badge variant={group.type === 'rosary' ? 'accent' : 'secondary'}>
            {group.type === 'rosary' ? t.rosary : t.general}
          </Badge>
          <Badge variant="outline">
            {group.visibility === 'private' ? t.privateGroup : t.publicGroup}
          </Badge>
          <Badge variant="outline">
            {group.location_type === 'virtual' ? t.virtual : t.physical}
          </Badge>
        </div>
        <h1 className="text-2xl font-semibold text-primary">{group.name}</h1>
        {group.description && <p className="mt-2 text-muted-foreground">{group.description}</p>}
        <div className="mt-3 flex items-center gap-4 text-sm text-muted-foreground">
          <span className="flex items-center gap-1">
            <Users className="h-4 w-4" />
            {t.members(memberCount)}
          </span>
          {group.location_details && <span>{group.location_details}</span>}
        </div>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {!isMember ? (
          <Button onClick={handleJoin} disabled={actionLoading}>
            {t.join}
          </Button>
        ) : (
          <>
            {isLeader && (
              <>
                <Button asChild variant="secondary">
                  <Link to={`/groups/${id}/schedule/new`}>
                    <Calendar className="h-4 w-4" />
                    {t.schedule}
                  </Link>
                </Button>
                <Button variant="outline" onClick={handleInvite}>
                  <Share2 className="h-4 w-4" />
                  {t.invite}
                </Button>
              </>
            )}
            <Button variant="ghost" onClick={handleLeave} disabled={actionLoading}>
              {t.leave}
            </Button>
          </>
        )}
      </div>

      {inviteUrl && (
        <Card className="mb-6">
          <CardContent className="flex items-center gap-2 p-4">
            <code className="flex-1 truncate text-xs">{inviteUrl}</code>
            <Button size="sm" variant="outline" onClick={handleCopy}>
              <Copy className="h-4 w-4" />
              {copied ? t.copied : t.copy}
            </Button>
          </CardContent>
        </Card>
      )}

      {isMember && (
        <>
          <section className="mb-8">
            <h2 className="mb-3 font-medium">{t.upcoming}</h2>
            {sessions.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t.noSessions}</p>
            ) : (
              <div className="space-y-2">
                {sessions.map((session) => (
                  <Link key={session.id} to={`/sessions/${session.id}`} className="block">
                    <Card className="transition-colors hover:bg-muted/50">
                      <CardContent className="flex items-center justify-between gap-3 p-4">
                        <div>
                          <p className="font-medium">{session.title}</p>
                          <p className="text-sm text-muted-foreground">
                            {formatSessionTime(session.starts_at, profile?.timezone)}
                            {session.schedule_id && recurringIds.has(session.schedule_id)
                              ? ` · ${t.recurring}`
                              : ''}
                          </p>
                          {session.status === 'live' && (
                            <Badge variant="accent" className="mt-1">
                              {t.live}
                            </Badge>
                          )}
                        </div>
                        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-medium">
                <Heart className="h-4 w-4 shrink-0" />
                {t.intentions}
              </h2>
              <Button asChild size="sm" variant="outline">
                <Link to={`/groups/${id}/intentions`}>{t.viewAll}</Link>
              </Button>
            </div>
            {intentions.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t.noIntentions}</p>
            ) : (
              <div className="space-y-2">
                {intentions.slice(0, 3).map((intention) => (
                  <Card key={intention.id}>
                    <CardHeader className="p-4">
                      <CardTitle className="text-sm font-normal">{intention.content}</CardTitle>
                      <p className="text-xs text-muted-foreground">
                        {t.praying(intention.prayed_count)} ·{' '}
                        {intention.is_anonymous ? t.anonymous : t.shared}
                      </p>
                    </CardHeader>
                  </Card>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
