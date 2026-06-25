import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/features/auth/AuthProvider'
import { requireSupabase } from '@/lib/supabase'
import { getUserTimezone } from '@/lib/utils'

export function OnboardingPage() {
  const { user, refreshProfile } = useAuth()
  const navigate = useNavigate()
  const [displayName, setDisplayName] = useState('')
  const [parish, setParish] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!user) return
    setLoading(true)
    setError(null)
    try {
      const client = requireSupabase()
      const { error: profileError } = await client.from('profiles').upsert({
        id: user.id,
        display_name: displayName.trim(),
        parish: parish.trim() || null,
        timezone: getUserTimezone(),
        onboarding_complete: true,
        updated_at: new Date().toISOString(),
      })
      if (profileError) throw profileError

      await client.from('notification_prefs').upsert({
        user_id: user.id,
        reminder_30: true,
        reminder_10: true,
        daily_prompt: true,
        daily_prompt_time: '18:00',
        updated_at: new Date().toISOString(),
      })

      await refreshProfile()
      navigate('/')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col justify-center px-4 py-8">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl text-primary">Welcome</CardTitle>
          <CardDescription>Tell us a little about yourself to get started</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Display name</Label>
              <Input
                id="name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Maria"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="parish">Parish (optional)</Label>
              <Input
                id="parish"
                value={parish}
                onChange={(e) => setParish(e.target.value)}
                placeholder="St. Mary's, Bengaluru"
              />
            </div>
            <p className="text-xs text-muted-foreground">Timezone: {getUserTimezone()}</p>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading || !displayName.trim()}>
              {loading ? 'Saving...' : 'Continue'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
