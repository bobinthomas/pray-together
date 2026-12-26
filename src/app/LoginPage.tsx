import { Navigate, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { useAuth } from '@/features/auth/AuthProvider'
import { useLang } from '@/lib/language'

const UI = {
  en: {
    title: 'Welcome',
    desc: 'Sign in to join your prayer community',
    google: 'Continue with Google',
    first: 'The first time, this also creates your account.',
    failed: 'Signing in did not work. Please try again.',
    setup: 'Sign-in is not available yet. Please try again later.',
  },
  ml: {
    title: 'സ്വാഗതം',
    desc: 'നിങ്ങളുടെ പ്രാർത്ഥനാ സമൂഹത്തിൽ ചേരാൻ സൈൻ ഇൻ ചെയ്യുക',
    google: 'Google ഉപയോഗിച്ച് തുടരുക',
    first: 'ആദ്യമായാണെങ്കിൽ ഇതോടെ നിങ്ങളുടെ അക്കൗണ്ടും തുടങ്ങും.',
    failed: 'സൈൻ ഇൻ ചെയ്യാൻ കഴിഞ്ഞില്ല. വീണ്ടും ശ്രമിക്കുക.',
    setup: 'സൈൻ ഇൻ ഇപ്പോൾ ലഭ്യമല്ല. പിന്നീട് വീണ്ടും ശ്രമിക്കുക.',
  },
} as const

export function LoginPage() {
  const [lang, setLang] = useLang()
  const t = UI[lang]
  const { user } = useAuth()
  const problem = useSearchParams()[0].get('error')

  if (user) return <Navigate to="/" replace />

  return (
    <div className="flex min-h-dvh flex-col justify-center px-4 py-8">
      <div className="mb-4 flex justify-center">
        <LanguageSwitch lang={lang} onChange={setLang} />
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl text-primary">{t.title}</CardTitle>
          <CardDescription>{t.desc}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* 'cancelled' needs no message: the person chose it. */}
          {(problem === 'failed' || problem === 'setup') && (
            <p className="text-sm text-destructive" role="alert">
              {t[problem]}
            </p>
          )}
          <Button asChild size="lg" className="w-full">
            {/* A plain link: the server sends the browser on to Google. */}
            <a href="/api/auth/google">{t.google}</a>
          </Button>
          <p className="text-center text-sm text-muted-foreground">{t.first}</p>
        </CardContent>
      </Card>
    </div>
  )
}
