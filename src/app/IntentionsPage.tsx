import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { Flag, Heart, ShieldOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/features/auth/AuthProvider'
import { useGroup } from '@/features/groups/useGroups'
import {
  hideIntention,
  postIntention,
  prayForIntention,
  reportIntention,
  useGroupIntentions,
} from '@/features/intentions/useIntentions'

export function IntentionsPage() {
  const { id: groupId } = useParams<{ id: string }>()
  const { user } = useAuth()
  const { role } = useGroup(groupId)
  const { intentions, refresh } = useGroupIntentions(groupId)
  const [content, setContent] = useState('')
  const [isAnonymous, setIsAnonymous] = useState(false)
  const [loading, setLoading] = useState(false)

  const isLeader = role === 'leader' || role === 'admin'

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!groupId || !user || !content.trim()) return
    setLoading(true)
    try {
      await postIntention({ groupId, content, isAnonymous, userId: user.id })
      setContent('')
      await refresh()
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="px-4 py-6">
      <h1 className="mb-6 text-2xl font-semibold text-primary">Prayer Intentions</h1>

      <form onSubmit={handleSubmit} className="mb-8 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="intention">Share an intention</Label>
          <Textarea
            id="intention"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Please pray for..."
            required
          />
        </div>
        <div className="flex items-center justify-between">
          <Label htmlFor="anonymous">Post anonymously</Label>
          <Switch id="anonymous" checked={isAnonymous} onCheckedChange={setIsAnonymous} />
        </div>
        <Button type="submit" disabled={loading || !content.trim()}>
          Share intention
        </Button>
      </form>

      <div className="space-y-3">
        {intentions.map((intention) => (
          <Card key={intention.id}>
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-base font-normal">{intention.content}</CardTitle>
              <p className="text-xs text-muted-foreground">
                {intention.is_anonymous ? 'Anonymous' : 'Community member'} ·{' '}
                {new Date(intention.created_at).toLocaleDateString()}
              </p>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2 p-4 pt-0">
              <Button
                size="sm"
                variant="secondary"
                onClick={async () => {
                  await prayForIntention(intention.id)
                  await refresh()
                }}
              >
                <Heart className="h-4 w-4" />
                Praying ({intention.prayed_count})
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={async () => {
                  await reportIntention(intention.id)
                  await refresh()
                }}
              >
                <Flag className="h-4 w-4" />
                Report
              </Button>
              {isLeader && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    await hideIntention(intention.id)
                    await refresh()
                  }}
                >
                  <ShieldOff className="h-4 w-4" />
                  Hide
                </Button>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
