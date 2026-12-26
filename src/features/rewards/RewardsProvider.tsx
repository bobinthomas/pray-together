import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useAuth } from '@/features/auth/AuthProvider'
import {
  deleteEntries,
  fetchEnabled,
  fetchEntries,
  saveEnabledRemote,
  sendWaiting,
} from '@/features/rewards/api'
import {
  addWaiting,
  clearWaiting,
  mergeEntries,
  newMilestone,
  readEnabled,
  readWaiting,
  saveEnabled,
  type MilestoneId,
  type PrayerEntry,
} from '@/features/rewards/log'

/** What finishing one prayer added to the garden. */
export interface Recorded {
  /** False when this prayer was already counted. */
  isNew: boolean
  first: boolean
  milestone: MilestoneId | null
}

interface RewardsState {
  userId: string | null
  enabled: boolean
  entries: PrayerEntry[]
  /** 'offline': only the prayers known to this phone are listed. */
  status: 'loading' | 'ready' | 'offline'
}

interface RewardsContextValue {
  available: boolean
  enabled: boolean
  entries: PrayerEntry[]
  status: RewardsState['status']
  record: (entry: PrayerEntry) => Recorded | null
  setEnabled: (on: boolean) => Promise<void>
  deleteHistory: () => Promise<void>
}

const RewardsContext = createContext<RewardsContextValue | null>(null)

function startState(userId: string | null): RewardsState {
  return {
    userId,
    enabled: userId !== null && readEnabled(userId),
    entries: userId ? readWaiting(userId) : [],
    status: 'loading',
  }
}

export function RewardsProvider({ children }: { children: ReactNode }) {
  const { user, isConfigured } = useAuth()
  const userId = isConfigured ? (user?.id ?? null) : null
  const [state, setState] = useState(() => startState(userId))
  // The newest state, for changes made between two renders.
  const latest = useRef(state)
  const loadId = useRef(0)
  // Never show one account's prayers to the next, not even for one render.
  const current = state.userId === userId ? state : startState(userId)

  const change = useCallback((id: string, update: (s: RewardsState) => Partial<RewardsState>) => {
    if (latest.current.userId !== id) return
    latest.current = { ...latest.current, ...update(latest.current) }
    setState(latest.current)
  }, [])

  const load = useCallback(
    async (id: string) => {
      const thisLoad = ++loadId.current
      const stale = () => thisLoad !== loadId.current
      await sendWaiting(id)
      try {
        const enabled = await fetchEnabled(id)
        if (stale()) return
        saveEnabled(id, enabled)
        change(id, () => (enabled ? { enabled } : { enabled, entries: [], status: 'ready' }))
        if (!enabled) return
        const saved = await fetchEntries(id)
        if (stale()) return
        change(id, (s) => ({ entries: mergeEntries(saved, s.entries), status: 'ready' }))
      } catch {
        if (!stale()) change(id, () => ({ status: 'offline' }))
      }
    },
    [change],
  )

  useEffect(() => {
    latest.current = startState(userId)
    setState(latest.current)
    if (!userId) return
    const reload = () => void load(userId)
    reload()
    window.addEventListener('online', reload)
    return () => {
      loadId.current += 1
      window.removeEventListener('online', reload)
    }
  }, [userId, load])

  const record = useCallback(
    (entry: PrayerEntry): Recorded | null => {
      const { enabled, entries, status } = latest.current
      if (!userId || latest.current.userId !== userId || !enabled) return null
      if (entries.some((e) => e.dedupe_key === entry.dedupe_key)) {
        return { isNew: false, first: false, milestone: null }
      }
      const after = [...entries, entry]
      addWaiting(userId, entry)
      change(userId, () => ({ entries: after }))
      void sendWaiting(userId)
      // Without the full history, "first" would be a guess.
      const known = status === 'ready'
      return {
        isNew: true,
        first: known && entries.length === 0,
        milestone: known ? newMilestone(entries, after) : null,
      }
    },
    [userId, change],
  )

  const setEnabled = useCallback(
    async (on: boolean) => {
      if (!userId) return
      await saveEnabledRemote(userId, on)
      saveEnabled(userId, on)
      loadId.current += 1
      change(userId, () =>
        on
          ? { enabled: on, entries: readWaiting(userId), status: 'loading' }
          : { enabled: on, entries: [] },
      )
      if (on) void load(userId)
    },
    [userId, change, load],
  )

  const deleteHistory = useCallback(async () => {
    if (!userId) return
    await deleteEntries(userId)
    clearWaiting(userId)
    // A load that started earlier may still hold the deleted prayers.
    loadId.current += 1
    change(userId, () => ({ entries: [], status: 'ready' }))
  }, [userId, change])

  const { enabled, entries, status } = current
  const value = useMemo(
    () => ({
      available: userId !== null,
      enabled,
      entries,
      status,
      record,
      setEnabled,
      deleteHistory,
    }),
    [userId, enabled, entries, status, record, setEnabled, deleteHistory],
  )

  return <RewardsContext.Provider value={value}>{children}</RewardsContext.Provider>
}

export function useRewards() {
  const ctx = useContext(RewardsContext)
  if (!ctx) throw new Error('useRewards must be used within RewardsProvider')
  return ctx
}
