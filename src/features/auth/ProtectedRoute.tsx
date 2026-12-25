import { useEffect } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { LoadingSpinner } from '@/components/ui/loading'
import { useAuth } from '@/features/auth/AuthProvider'
import { clearReturnTo, readReturnTo, saveReturnTo } from '@/lib/returnTo'

/** Pages people open from a shared link or a reminder. */
const LINKED_PAGE = /^\/(groups|sessions)\/./

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, profile, loading, isConfigured } = useAuth()
  const location = useLocation()

  const path = location.pathname
  const needsOnboarding = Boolean(profile && !profile.onboarding_complete)
  const interrupted = isConfigured && !loading && (!user || needsOnboarding)
  const arrived = isConfigured && Boolean(user && profile?.onboarding_complete)

  // Remember the page when login or onboarding gets in the way. Forget it on arrival.
  useEffect(() => {
    if (interrupted && LINKED_PAGE.test(path)) saveReturnTo(path)
    else if (arrived && readReturnTo() === path) clearReturnTo()
  }, [interrupted, arrived, path])

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <LoadingSpinner />
      </div>
    )
  }

  if (!isConfigured) {
    return <>{children}</>
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (needsOnboarding && path !== '/onboarding') {
    return <Navigate to="/onboarding" replace />
  }

  // Every login method lands on the home page. Continue to the remembered page from there.
  const returnTo = arrived && path === '/' ? readReturnTo() : null
  if (returnTo && returnTo !== '/') return <Navigate to={returnTo} replace />

  return <>{children}</>
}
