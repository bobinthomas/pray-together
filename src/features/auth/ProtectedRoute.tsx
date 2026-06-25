import { Navigate, useLocation } from 'react-router-dom'
import { LoadingSpinner } from '@/components/ui/loading'
import { useAuth } from '@/features/auth/AuthProvider'

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, profile, loading, isConfigured } = useAuth()
  const location = useLocation()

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
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (profile && !profile.onboarding_complete && location.pathname !== '/onboarding') {
    return <Navigate to="/onboarding" replace />
  }

  return <>{children}</>
}
