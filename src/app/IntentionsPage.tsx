import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { Flag, Heart, ShieldOff } from 'lucide-react'
import { BackLink } from '@/components/BackLink'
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
import { useLang } from '@/lib/language'

const UI = {
  en: {
    title: 'Prayer Intentions',
    shareLabel: 'Share an intention',
    placeholder: 'Please pray for...',
    anonymous: 'Post anonymously',
    submit: 'Share intention',
    praying: (n: number) => `Praying (${n})`,
    report: 'Report',
    hide: 'Hide',
    anonymousAuthor: 'Anonymous',
    member: 'Community member',
  },
  ml: {
    title: 'പ്രാർത്ഥനാ ഉദ്ദേശ്യങ്ങൾ',
    shareLabel: 'ഒരു ഉദ്ദേശ്യം പങ്കിടുക',
    placeholder: 'ദയവായി പ്രാർത്ഥിക്കണേ...',
    anonymous: 'പേരില്ലാതെ പങ്കിടുക',
    submit: 'ഉദ്ദേശ്യം പങ്കിടുക',
    praying: (n: number) => `പ്രാർത്ഥിക്കുന്നു (${n})`,
    report: 'റിപ്പോർട്ട് ചെയ്യുക',
    hide: 'മറയ്ക്കുക',
    anonymousAuthor: 'അജ്ഞാതൻ',
    member: 'സമൂഹാംഗം',
  },
} as const

export function IntentionsPage() {
  const { id: groupId } = useParams<{ id: string }>()
  const { user } = useAuth()
  const { role } = useGroup(groupId)
  const { intentions, refresh } = useGroupIntentions(groupId)
  const [lang] = useLang()
  const t = UI[lang]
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
      <BackLink to={`/groups/${groupId}`} />
      <h1 className="mb-6 text-2xl font-semibold text-primary">{t.title}</h1>

      <form onSubmit={handleSubmit} className="mb-8 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="intention">{t.shareLabel}</Label>
          <Textarea
            id="intention"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={t.placeholder}
            required
          />
        </div>
        <div className="flex items-center justify-between">
          <Label htmlFor="anonymous">{t.anonymous}</Label>
          <Switch id="anonymous" checked={isAnonymous} onCheckedChange={setIsAnonymous} />
        </div>
        <Button type="submit" disabled={loading || !content.trim()}>
          {t.submit}
        </Button>
      </form>

      <div className="space-y-3">
        {intentions.map((intention) => (
          <Card key={intention.id}>
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-base font-normal">{intention.content}</CardTitle>
              <p className="text-xs text-muted-foreground">
                {intention.is_anonymous ? t.anonymousAuthor : t.member} ·{' '}
                {new Date(intention.created_at).toLocaleDateString(lang === 'ml' ? 'ml-IN' : undefined)}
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
                {t.praying(intention.prayed_count)}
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
                {t.report}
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
                  {t.hide}
                </Button>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
