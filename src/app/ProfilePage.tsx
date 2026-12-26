import { Link } from 'react-router-dom'
import { Bell, LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { LoadingSpinner } from '@/components/ui/loading'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { useAuth } from '@/features/auth/AuthProvider'
import {
  subscribeToPush,
  unsubscribeFromPush,
  updateNotificationPrefs,
  useNotificationPrefs,
} from '@/features/notifications/useNotifications'
import { DeleteHistory } from '@/features/rewards/DeleteHistory'
import { useRewards } from '@/features/rewards/RewardsProvider'
import { useLang } from '@/lib/language'
import { useState } from 'react'

const UI = {
  en: {
    title: 'Profile',
    yourProfile: 'Your profile',
    parish: 'Parish',
    timezone: 'Timezone',
    language: 'Language',
    languageDesc: 'Language for prayers, the Rosary and screens.',
    notifications: 'Notifications',
    notificationsDesc: 'Session reminders and daily Rosary prompts',
    before30: '30 minutes before session',
    before10: '10 minutes before session',
    daily: 'Daily Rosary prompt (6 PM)',
    push: 'Push notifications',
    enabled: 'Push notifications enabled',
    disabled: 'Push notifications disabled',
    failed: 'Failed to update push settings',
    saveFailed: 'That was not saved. Check your connection and try again.',
    garden: 'Prayer garden',
    gardenDesc: 'A rose for every Rosary and a candle for every novena day, saved privately to your account.',
    gardenSwitch: 'Save my prayers',
    gardenOff: 'New prayers are not saved. Earlier ones stay until you delete them.',
    gardenLink: 'See my garden',
    privacy: 'Privacy Policy',
    signOut: 'Sign out',
  },
  ml: {
    title: 'പ്രൊഫൈൽ',
    yourProfile: 'നിങ്ങളുടെ പ്രൊഫൈൽ',
    parish: 'പള്ളി',
    timezone: 'സമയമേഖല',
    language: 'ഭാഷ',
    languageDesc: 'പ്രാർത്ഥനകൾക്കും ജപമാലയ്ക്കും സ്ക്രീനുകൾക്കുമുള്ള ഭാഷ.',
    notifications: 'അറിയിപ്പുകൾ',
    notificationsDesc: 'സെഷൻ ഓർമ്മപ്പെടുത്തലുകളും ദിവസേനയുള്ള ജപമാല ഓർമ്മപ്പെടുത്തലുകളും',
    before30: 'സെഷന് 30 മിനിറ്റ് മുൻപ്',
    before10: 'സെഷന് 10 മിനിറ്റ് മുൻപ്',
    daily: 'ദിവസേനയുള്ള ജപമാല ഓർമ്മപ്പെടുത്തൽ (വൈകുന്നേരം 6 മണി)',
    push: 'പുഷ് അറിയിപ്പുകൾ',
    enabled: 'പുഷ് അറിയിപ്പുകൾ ഓണാക്കി',
    disabled: 'പുഷ് അറിയിപ്പുകൾ ഓഫാക്കി',
    failed: 'പുഷ് ക്രമീകരണം മാറ്റാൻ കഴിഞ്ഞില്ല',
    saveFailed: 'അത് സേവ് ചെയ്യാനായില്ല. ഇന്റർനെറ്റ് ബന്ധം പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കുക.',
    garden: 'പ്രാർത്ഥനാ പൂന്തോട്ടം',
    gardenDesc:
      'ഓരോ ജപമാലയ്ക്കും ഒരു റോസാപ്പൂ, ഓരോ നൊവേന ദിവസത്തിനും ഒരു തിരി. നിങ്ങളുടെ അക്കൗണ്ടിൽ സ്വകാര്യമായി സൂക്ഷിക്കുന്നു.',
    gardenSwitch: 'എന്റെ പ്രാർത്ഥനകൾ സൂക്ഷിക്കുക',
    gardenOff: 'പുതിയ പ്രാർത്ഥനകൾ സൂക്ഷിക്കുന്നില്ല. മുൻപുള്ളവ നിങ്ങൾ നീക്കം ചെയ്യുന്നതുവരെ നിലനിൽക്കും.',
    gardenLink: 'എന്റെ പൂന്തോട്ടം കാണുക',
    privacy: 'സ്വകാര്യതാ നയം',
    signOut: 'സൈൻ ഔട്ട്',
  },
} as const

export function ProfilePage() {
  const { user, profile, signOut } = useAuth()
  const { prefs, loading, refresh } = useNotificationPrefs()
  const [lang, setLang] = useLang()
  const t = UI[lang]
  const [pushStatus, setPushStatus] = useState<string | null>(null)
  const [prefFailed, setPrefFailed] = useState(false)
  const garden = useRewards()
  const [gardenBusy, setGardenBusy] = useState(false)
  const [gardenFailed, setGardenFailed] = useState(false)

  async function togglePref(key: 'reminder_30' | 'reminder_10' | 'daily_prompt', value: boolean) {
    if (!user) return
    setPrefFailed(false)
    try {
      await updateNotificationPrefs(user.id, { [key]: value })
      await refresh()
    } catch {
      setPrefFailed(true)
    }
  }

  async function toggleGarden(value: boolean) {
    setGardenBusy(true)
    setGardenFailed(false)
    try {
      await garden.setEnabled(value)
    } catch {
      setGardenFailed(true)
    }
    setGardenBusy(false)
  }

  async function handlePushToggle(enabled: boolean) {
    if (!user) return
    setPushStatus(null)
    try {
      if (enabled) {
        await subscribeToPush(user.id)
        setPushStatus(t.enabled)
      } else {
        await unsubscribeFromPush(user.id)
        setPushStatus(t.disabled)
      }
      await refresh()
    } catch (err) {
      setPushStatus(err instanceof Error ? err.message : t.failed)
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
      <h1 className="mb-6 text-2xl font-semibold text-primary">{t.title}</h1>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>{profile?.display_name ?? t.yourProfile}</CardTitle>
          <CardDescription>{user?.email}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-1 text-sm text-muted-foreground">
          {profile?.parish && (
            <p>
              {t.parish}: {profile.parish}
            </p>
          )}
          <p>
            {t.timezone}: {profile?.timezone}
          </p>
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-base">{t.language}</CardTitle>
          <CardDescription>{t.languageDesc}</CardDescription>
        </CardHeader>
        <CardContent>
          <LanguageSwitch lang={lang} onChange={setLang} />
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Bell className="h-4 w-4" />
            {t.notifications}
          </CardTitle>
          <CardDescription>{t.notificationsDesc}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Label htmlFor="reminder30">{t.before30}</Label>
            <Switch
              id="reminder30"
              checked={prefs?.reminder_30 ?? true}
              onCheckedChange={(v) => togglePref('reminder_30', v)}
            />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="reminder10">{t.before10}</Label>
            <Switch
              id="reminder10"
              checked={prefs?.reminder_10 ?? true}
              onCheckedChange={(v) => togglePref('reminder_10', v)}
            />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="daily">{t.daily}</Label>
            <Switch
              id="daily"
              checked={prefs?.daily_prompt ?? true}
              onCheckedChange={(v) => togglePref('daily_prompt', v)}
            />
          </div>
          {prefFailed && (
            <p className="text-sm text-destructive" role="alert">
              {t.saveFailed}
            </p>
          )}
          <div className="flex items-center justify-between border-t border-border pt-4">
            <Label htmlFor="push">{t.push}</Label>
            <Switch
              id="push"
              checked={!!prefs?.push_subscription}
              onCheckedChange={handlePushToggle}
            />
          </div>
          {pushStatus && <p className="text-xs text-muted-foreground">{pushStatus}</p>}
        </CardContent>
      </Card>

      {garden.available && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-base">{t.garden}</CardTitle>
            <CardDescription>{t.gardenDesc}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="garden">{t.gardenSwitch}</Label>
              <Switch
                id="garden"
                checked={garden.enabled}
                disabled={gardenBusy}
                onCheckedChange={(v) => void toggleGarden(v)}
              />
            </div>
            {gardenFailed && (
              <p className="text-sm text-destructive" role="alert">
                {t.saveFailed}
              </p>
            )}
            {garden.enabled ? (
              <Button asChild variant="outline" className="w-full">
                <Link to="/garden">{t.gardenLink}</Link>
              </Button>
            ) : (
              <p className="text-sm text-muted-foreground">{t.gardenOff}</p>
            )}
            <DeleteHistory />
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        <Button asChild variant="outline" className="w-full">
          <Link to="/privacy">{t.privacy}</Link>
        </Button>
        <Button variant="ghost" className="w-full text-destructive" onClick={() => signOut()}>
          <LogOut className="h-4 w-4" /> {t.signOut}
        </Button>
      </div>
    </div>
  )
}
