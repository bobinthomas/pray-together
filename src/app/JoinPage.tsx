import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { LoadingSpinner } from '@/components/ui/loading'
import { useAuth } from '@/features/auth/AuthProvider'
import { redeemInvite } from '@/features/groups/useGroups'
import { useLang } from '@/lib/language'
import { clearReturnTo, saveReturnTo } from '@/lib/returnTo'

const UI = {
  en: {
    failed: 'We could not add you to the group',
    failedDesc: 'The invite link may be wrong or out of date. Ask the group leader for a new one.',
    home: 'Go to home',
  },
  ml: {
    failed: 'നിങ്ങളെ ഗ്രൂപ്പിൽ ചേർക്കാൻ കഴിഞ്ഞില്ല',
    failedDesc:
      'ക്ഷണ ലിങ്ക് തെറ്റായിരിക്കാം, അല്ലെങ്കിൽ കാലാവധി കഴിഞ്ഞിരിക്കാം. ഗ്രൂപ്പ് നേതാവിനോട് പുതിയത് ചോദിക്കുക.',
    home: 'ഹോമിലേക്ക് പോകുക',
  },
} as const

export function JoinPage() {
  const { token } = useParams<{ token: string }>()
  const { user, loading: authLoading } = useAuth()
  const navigate = useNavigate()
  const [lang] = useLang()
  const t = UI[lang]
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    async function join() {
      if (!token || authLoading) return
      if (!user) {
        saveReturnTo(`/join/${token}`)
        navigate('/login', { replace: true })
        return
      }
      clearReturnTo()
      try {
        const groupId = await redeemInvite(token, user.id)
        navigate(`/groups/${groupId}`, { replace: true })
      } catch {
        setFailed(true)
      }
    }
    join()
  }, [token, user, authLoading, navigate])

  if (failed) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
        <h1 className="text-xl font-semibold text-primary">{t.failed}</h1>
        <p className="text-muted-foreground">{t.failedDesc}</p>
        <Button asChild className="mt-2">
          <Link to="/">{t.home}</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="flex min-h-dvh items-center justify-center">
      <LoadingSpinner />
    </div>
  )
}
