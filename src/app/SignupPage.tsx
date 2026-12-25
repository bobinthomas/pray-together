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
    checkEmail: 'Check your email to confirm your account, then sign in.',
    title: 'Join PrayTogether',
    desc: 'Create an account to pray with your community',
    email: 'Email',
    password: 'Password',
    passwordHint: 'At least 8 characters',
    creating: 'Creating account...',
    create: 'Create account',
    have: 'Already have an account?',
    signIn: 'Sign in',
  },
  ml: {
    notConfigured: 'Supabase സജ്ജീകരിച്ചിട്ടില്ല. README കാണുക.',
    checkEmail: 'അക്കൗണ്ട് സ്ഥിരീകരിക്കാൻ ഇമെയിൽ പരിശോധിക്കുക, പിന്നെ സൈൻ ഇൻ ചെയ്യുക.',
    title: 'PrayTogether-ൽ ചേരുക',
    desc: 'നിങ്ങളുടെ സമൂഹത്തോടൊപ്പം പ്രാർത്ഥിക്കാൻ അക്കൗണ്ട് തുടങ്ങുക',
    email: 'ഇമെയിൽ',
    password: 'പാസ്‌വേഡ്',
    passwordHint: 'കുറഞ്ഞത് 8 അക്ഷരങ്ങൾ',
    creating: 'അക്കൗണ്ട് തുടങ്ങുന്നു...',
    create: 'അക്കൗണ്ട് തുടങ്ങുക',
    have: 'അക്കൗണ്ട് ഉണ്ടോ?',
    signIn: 'സൈൻ ഇൻ',
  },
} as const

export function SignupPage() {
  const [lang, setLang] = useLang()
  const t = UI[lang]
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault()
    if (!isSupabaseConfigured) {
      setError(t.notConfigured)
      return
    }
    setLoading(true)
    setError(null)
    const { data, error: authError } = await supabase.auth.signUp({ email, password })
    setLoading(false)
    if (authError) {
      setError(authError.message)
      return
    }
    if (data.session) {
      navigate('/onboarding')
    } else {
      setMessage(t.checkEmail)
    }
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
          <form onSubmit={handleSignup} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">{t.email}</Label>
              <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">{t.password}</Label>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                aria-describedby="password-hint"
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <p id="password-hint" className="text-xs text-muted-foreground">
                {t.passwordHint}
              </p>
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            {message && <p className="text-sm text-primary">{message}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? t.creating : t.create}
            </Button>
          </form>
          <p className="mt-6 text-center text-sm text-muted-foreground">
            {t.have}{' '}
            <Link to="/login" className="text-primary underline-offset-4 hover:underline">
              {t.signIn}
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
