import { Link } from 'react-router-dom'
import { Bell, LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { LoadingSpinner } from '@/components/ui/loading'
import { useAuth } from '@/features/auth/AuthProvider'
import {
  subscribeToPush,
  unsubscribeFromPush,
  updateNotificationPrefs,
  useNotificationPrefs,
} from '@/features/notifications/useNotifications'
import { useState } from 'react'

export function ProfilePage() {
  const { user, profile, signOut } = useAuth()
  const { prefs, loading, refresh } = useNotificationPrefs()
  const [pushStatus, setPushStatus] = useState<string | null>(null)

  async function togglePref(key: 'reminder_30' | 'reminder_10' | 'daily_prompt', value: boolean) {
    if (!user) return
    await updateNotificationPrefs(user.id, { [key]: value })
    await refresh()
  }

  async function handlePushToggle(enabled: boolean) {
    if (!user) return
    setPushStatus(null)
    try {
      if (enabled) {
        await subscribeToPush(user.id)
        setPushStatus('Push notifications enabled')
      } else {
        await unsubscribeFromPush(user.id)
        setPushStatus('Push notifications disabled')
      }
      await refresh()
    } catch (err) {
      setPushStatus(err instanceof Error ? err.message : 'Failed to update push settings')
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <LoadingSpinner />
      </div>
    )
  }

  return (
    <div className="px-4 py-6">
      <h1 className="mb-6 text-2xl font-semibold text-primary">Profile</h1>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>{profile?.display_name ?? 'Your profile'}</CardTitle>
          <CardDescription>{user?.email}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-1 text-sm text-muted-foreground">
          {profile?.parish && <p>Parish: {profile.parish}</p>}
          <p>Timezone: {profile?.timezone}</p>
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Bell className="h-4 w-4" />
            Notifications
          </CardTitle>
          <CardDescription>Session reminders and daily Rosary prompts</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Label htmlFor="reminder30">30 minutes before session</Label>
            <Switch
              id="reminder30"
              checked={prefs?.reminder_30 ?? true}
              onCheckedChange={(v) => togglePref('reminder_30', v)}
            />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="reminder10">10 minutes before session</Label>
            <Switch
              id="reminder10"
              checked={prefs?.reminder_10 ?? true}
              onCheckedChange={(v) => togglePref('reminder_10', v)}
            />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="daily">Daily Rosary prompt (6 PM)</Label>
            <Switch
              id="daily"
              checked={prefs?.daily_prompt ?? true}
              onCheckedChange={(v) => togglePref('daily_prompt', v)}
            />
          </div>
          <div className="flex items-center justify-between border-t border-border pt-4">
            <Label htmlFor="push">Push notifications</Label>
            <Switch
              id="push"
              checked={!!prefs?.push_subscription}
              onCheckedChange={handlePushToggle}
            />
          </div>
          {pushStatus && <p className="text-xs text-muted-foreground">{pushStatus}</p>}
        </CardContent>
      </Card>

      <div className="space-y-3">
        <Button asChild variant="outline" className="w-full">
          <Link to="/privacy">Privacy Policy</Link>
        </Button>
        <Button variant="ghost" className="w-full text-destructive" onClick={() => signOut()}>
          <LogOut className="h-4 w-4" />
          Sign out
        </Button>
      </div>
    </div>
  )
}
