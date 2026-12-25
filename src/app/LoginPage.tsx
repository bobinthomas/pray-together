import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { useLang } from '@/lib/language'
import { isSupabaseConfigured, supabase } from '@/lib/supabase'

const UI = {
  en: {
    notConfigured: 'Supabase is not configured. See README.',
    phonePrompt: 'Enter your phone number with country code (e.g. +91...)',
    otpPrompt: 'Enter the code sent to your phone',
    title: 'Welcome back',
    desc: 'Sign in to join your prayer community',
    email: 'Email',
    password: 'Password',
    signingIn: 'Signing in...',
    signIn: 'Sign in',
    or: 'or',
    google: 'Continue with Google',
    phone: 'Continue with Phone',
    newHere: 'New here?',
    create: 'Create an account',
  },
  ml: {
    notConfigured: 'Supabase സജ്ജീകരിച്ചിട്ടില്ല. README കാണുക.',
    phonePrompt: 'രാജ്യ കോഡ് സഹിതം ഫോൺ നമ്പർ നൽകുക (ഉദാ. +91...)',
    otpPrompt: 'നിങ്ങളുടെ ഫോണിൽ ലഭിച്ച കോഡ് നൽകുക',
    title: 'വീണ്ടും സ്വാഗതം',
    desc: 'നിങ്ങളുടെ പ്രാർത്ഥനാ സമൂഹത്തിൽ ചേരാൻ സൈൻ ഇൻ ചെയ്യുക',
    email: 'ഇമെയിൽ',
    password: 'പാസ്‌വേഡ്',
    signingIn: 'സൈൻ ഇൻ ചെയ്യുന്നു...',
    signIn: 'സൈൻ ഇൻ',
    or: 'അല്ലെങ്കിൽ',
    google: 'Google ഉപയോഗിച്ച് തുടരുക',
    phone: 'ഫോൺ ഉപയോഗിച്ച് തുടരുക',
    newHere: 'പുതിയ ആളാണോ?',
    create: 'അക്കൗണ്ട് തുടങ്ങുക',
  },
} as const

export function LoginPage() {
  const [lang, setLang] = useLang()
  const t = UI[lang]
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleEmailLogin(e: React.FormEvent) {
    e.preventDefault()
    if (!isSupabaseConfigured) {
      setError(t.notConfigured)
      return
    }
    setLoading(true)
    setError(null)
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
    setLoading(false)
    if (authError) {
      setError(authError.message)
      return
    }
    navigate('/')
  }

  async function handleGoogleLogin() {
    if (!isSupabaseConfigured) {
      setError(t.notConfigured)
      return
    }
    const { error: authError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/` },
    })
    if (authError) setError(authError.message)
  }

  async function handlePhoneLogin() {
    const phone = prompt(t.phonePrompt)
    if (!phone || !isSupabaseConfigured) return
    const { error: authError } = await supabase.auth.signInWithOtp({ phone })
    if (authError) {
      setError(authError.message)
      return
    }
    const otp = prompt(t.otpPrompt)
    if (!otp) return
    const { error: verifyError } = await supabase.auth.verifyOtp({ phone, token: otp, type: 'sms' })
    if (verifyError) setError(verifyError.message)
    else navigate('/')
  }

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
        <CardContent>
          <form onSubmit={handleEmailLogin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">{t.email}</Label>
              <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">{t.password}</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? t.signingIn : t.signIn}
            </Button>
          </form>

          <div className="my-4 flex items-center gap-3">
            <div className="h-px flex-1 bg-border" />
            <span className="text-xs text-muted-foreground">{t.or}</span>
            <div className="h-px flex-1 bg-border" />
          </div>

          <div className="space-y-2">
            <Button type="button" variant="outline" className="w-full" onClick={handleGoogleLogin}>
              {t.google}
            </Button>
            <Button type="button" variant="outline" className="w-full" onClick={handlePhoneLogin}>
              {t.phone}
            </Button>
          </div>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {t.newHere}{' '}
            <Link to="/signup" className="text-primary underline-offset-4 hover:underline">
              {t.create}
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
