import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { api, ApiError, whenSignedOut } from '@/lib/api'
import { clearCopies, readCopy, saveCopy, whenCopyChanges } from '@/lib/copies'
import type { Profile, User } from '@/types/database'

interface Person {
  user: User
  profile: Profile
}

interface AuthContextValue {
  user: User | null
  profile: Profile | null
  loading: boolean
  refreshProfile: () => Promise<void>
  /** Fails without a connection, because only the server can end the sign-in. */
  signOut: () => Promise<void>
}

const COPY = 'person'
const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  // The person who used this phone last stays signed in without a connection.
  const [person, setPerson] = useState(() => readCopy<Person>(COPY))
  const [loading, setLoading] = useState(person === null)

  const forget = useCallback(() => {
    clearCopies()
    setPerson(null)
    setLoading(false)
  }, [])

  const refreshProfile = useCallback(async () => {
    const next = await api<Person>('GET', 'me')
    if (readCopy<Person>(COPY)?.user.id !== next.user.id) clearCopies()
    saveCopy(COPY, next)
    setPerson(next)
  }, [])

  useEffect(() => {
    // "Signed out" is handled by whenSignedOut. Any other problem keeps the last person.
    const check = () => void refreshProfile().catch(() => {}).finally(() => setLoading(false))
    const stopListening = whenSignedOut(forget)
    // Another tab signed out, or someone else signed in there.
    const stopWatching = whenCopyChanges(COPY, () => setPerson(readCopy<Person>(COPY)))
    check()
    window.addEventListener('online', check)
    return () => {
      stopListening()
      stopWatching()
      window.removeEventListener('online', check)
    }
  }, [refreshProfile, forget])

  const signOut = useCallback(async () => {
    try {
      await api('POST', 'auth/sign-out')
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) throw error
    }
    forget()
  }, [forget])

  const value = useMemo(
    () => ({
      user: person?.user ?? null,
      profile: person?.profile ?? null,
      loading,
      refreshProfile,
      signOut,
    }),
    [person, loading, refreshProfile, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
