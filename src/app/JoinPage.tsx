import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { LoadingSpinner } from '@/components/ui/loading'
import { useAuth } from '@/features/auth/AuthProvider'
import { redeemInvite } from '@/features/groups/useGroups'

export function JoinPage() {
  const { token } = useParams<{ token: string }>()
  const { user, loading: authLoading } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function join() {
      if (!token || authLoading) return
      if (!user) {
        navigate('/login', { state: { from: `/join/${token}` } })
        return
      }
      try {
        const groupId = await redeemInvite(token, user.id)
        navigate(`/groups/${groupId}`, { replace: true })
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not join group')
      }
    }
    join()
  }, [token, user, authLoading, navigate])

  if (error) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
        <p className="text-destructive">{error}</p>
      </div>
    )
  }

  return (
    <div className="flex min-h-dvh items-center justify-center">
      <LoadingSpinner />
    </div>
  )
}
