import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { useAuth } from '@/features/auth/AuthProvider'
import { isSupabaseConfigured, requireSupabase } from '@/lib/supabase'
import { getUserTimezone } from '@/lib/utils'
import { useLang } from '@/lib/language'
import {
  PRAYER_OPTIONS,
  loadPrayerChoices,
  savePrayerChoices,
  type PrayerId,
} from '@/features/prayers/catalog'

const UI = {
  en: {
    welcome: 'Welcome',
    desc: 'Tell us a little about yourself to get started',
    displayName: 'Display name',
    parish: 'Parish (optional)',
    parishPlaceholder: "St. Mary's, Bengaluru",
    timezone: 'Timezone',
    language: 'Language',
    prayers: 'Prayers you want to pray',
    pickOne: 'Pick at least one prayer.',
    saving: 'Saving...',
    continue: 'Continue',
    failed: 'Something went wrong',
  },
  ml: {
    welcome: 'സ്വാഗതം',
    desc: 'തുടങ്ങാൻ നിങ്ങളെക്കുറിച്ച് അൽപ്പം പറയുക',
    displayName: 'പ്രദർശിപ്പിക്കുന്ന പേര്',
    parish: 'പള്ളി (നിർബന്ധമില്ല)',
    parishPlaceholder: "സെന്റ് മേരീസ്, ബെംഗളൂരു",
    timezone: 'സമയമേഖല',
    language: 'ഭാഷ',
    prayers: 'നിങ്ങൾ ചൊല്ലാൻ ആഗ്രഹിക്കുന്ന പ്രാർത്ഥനകൾ',
    pickOne: 'കുറഞ്ഞത് ഒരു പ്രാർത്ഥനയെങ്കിലും തിരഞ്ഞെടുക്കുക.',
    saving: 'സേവ് ചെയ്യുന്നു...',
    continue: 'തുടരുക',
    failed: 'എന്തോ കുഴപ്പം സംഭവിച്ചു',
  },
} as const

export function OnboardingPage() {
  const { user, profile, refreshProfile } = useAuth()
  const navigate = useNavigate()
  const [lang, setLang] = useLang()
  const t = UI[lang]
  const [displayName, setDisplayName] = useState(profile?.display_name ?? '')
  const [parish, setParish] = useState(profile?.parish ?? '')
  const [prayers, setPrayers] = useState<PrayerId[]>(loadPrayerChoices)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function togglePrayer(id: PrayerId) {
    setPrayers((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!displayName.trim() || prayers.length === 0) return
    setLoading(true)
    setError(null)
    savePrayerChoices(prayers)

    if (isSupabaseConfigured && user) {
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
      } catch (err) {
        setError(err instanceof Error ? err.message : t.failed)
        setLoading(false)
        return
      }
    }

    setLoading(false)
    navigate('/')
  }

  return (
    <div className="flex min-h-dvh flex-col justify-center px-4 py-8">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl text-primary">{t.welcome}</CardTitle>
          <CardDescription>{t.desc}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="name">{t.displayName}</Label>
              <Input
                id="name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Maria"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="parish">{t.parish}</Label>
              <Input
                id="parish"
                value={parish}
                onChange={(e) => setParish(e.target.value)}
                placeholder={t.parishPlaceholder}
              />
            </div>

            <div className="space-y-2">
              <Label>{t.language}</Label>
              <div>
                <LanguageSwitch lang={lang} onChange={setLang} />
              </div>
            </div>

            <div className="space-y-2">
              <Label>{t.prayers}</Label>
              <div className="flex flex-wrap gap-2">
                {PRAYER_OPTIONS.map((option) => (
                  <Button
                    key={option.id}
                    type="button"
                    size="sm"
                    variant={prayers.includes(option.id) ? 'default' : 'outline'}
                    aria-pressed={prayers.includes(option.id)}
                    onClick={() => togglePrayer(option.id)}
                  >
                    {option.name[lang]}
                  </Button>
                ))}
              </div>
              {prayers.length === 0 && <p className="text-xs text-destructive">{t.pickOne}</p>}
            </div>

            <p className="text-xs text-muted-foreground">
              {t.timezone}: {getUserTimezone()}
            </p>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button
              type="submit"
              className="w-full"
              disabled={loading || !displayName.trim() || prayers.length === 0}
            >
              {loading ? t.saving : t.continue}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
