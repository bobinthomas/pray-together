import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Copy, Share2, Users, Calendar, Heart } from 'lucide-react'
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
import { useGroupSchedules } from '@/features/scheduling/useSchedules'
import { useGroupIntentions } from '@/features/intentions/useIntentions'
import { formatSessionTime } from '@/lib/utils'

export function GroupDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const { group, memberCount, isMember, role, loading, refresh } = useGroup(id)
  const { schedules } = useGroupSchedules(id)
  const { intentions } = useGroupIntentions(id)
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
    return <div className="px-4 py-6 text-center text-muted-foreground">Group not found</div>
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
      await navigator.share({ title: group!.name, text: 'Join our prayer group on PrayTogether', url })
    }
  }

  async function handleCopy() {
    if (!inviteUrl) return
    await navigator.clipboard.writeText(inviteUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const isLeader = role === 'leader' || role === 'admin'

  return (
    <div className="px-4 py-6">
      <div className="mb-6">
        <div className="mb-2 flex flex-wrap gap-2">
          <Badge variant={group.type === 'rosary' ? 'accent' : 'secondary'}>{group.type}</Badge>
          <Badge variant="outline">{group.visibility}</Badge>
          <Badge variant="outline">{group.location_type}</Badge>
        </div>
        <h1 className="text-2xl font-semibold text-primary">{group.name}</h1>
        {group.description && <p className="mt-2 text-muted-foreground">{group.description}</p>}
        <div className="mt-3 flex items-center gap-4 text-sm text-muted-foreground">
          <span className="flex items-center gap-1">
            <Users className="h-4 w-4" />
            {memberCount} members
          </span>
          {group.location_details && <span>{group.location_details}</span>}
        </div>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {!isMember ? (
          <Button onClick={handleJoin} disabled={actionLoading}>
            Join group
          </Button>
        ) : (
          <>
            {isLeader && (
              <>
                <Button asChild variant="secondary">
                  <Link to={`/groups/${id}/schedule/new`}>
                    <Calendar className="h-4 w-4" />
                    Schedule
                  </Link>
                </Button>
                <Button variant="outline" onClick={handleInvite}>
                  <Share2 className="h-4 w-4" />
                  Invite
                </Button>
              </>
            )}
            <Button variant="ghost" onClick={handleLeave} disabled={actionLoading}>
              Leave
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
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </CardContent>
        </Card>
      )}

      {isMember && (
        <>
          <section className="mb-8">
            <h2 className="mb-3 font-medium">Upcoming sessions</h2>
            {schedules.length === 0 ? (
              <p className="text-sm text-muted-foreground">No sessions scheduled yet.</p>
            ) : (
              <div className="space-y-2">
                {schedules.slice(0, 5).map((schedule) => (
                  <Card key={schedule.id}>
                    <CardContent className="p-4">
                      <p className="font-medium">{schedule.title}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatSessionTime(schedule.start_at, schedule.timezone)}
                        {schedule.recurrence_rule ? ' · Recurring' : ''}
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </section>

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-medium">
                <Heart className="h-4 w-4" />
                Prayer intentions
              </h2>
              <Button asChild size="sm" variant="outline">
                <Link to={`/groups/${id}/intentions`}>View all</Link>
              </Button>
            </div>
            {intentions.length === 0 ? (
              <p className="text-sm text-muted-foreground">No intentions shared yet.</p>
            ) : (
              <div className="space-y-2">
                {intentions.slice(0, 3).map((intention) => (
                  <Card key={intention.id}>
                    <CardHeader className="p-4">
                      <CardTitle className="text-sm font-normal">{intention.content}</CardTitle>
                      <p className="text-xs text-muted-foreground">
                        {intention.prayed_count} praying ·{' '}
                        {intention.is_anonymous ? 'Anonymous' : 'Shared'}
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
