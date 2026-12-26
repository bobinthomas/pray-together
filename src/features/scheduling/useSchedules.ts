import { useCallback, useEffect, useState } from 'react'
import { api, ApiError } from '@/lib/api'
import { readCopy, saveCopy } from '@/lib/copies'
import type { Recurrence, Schedule, Session } from '@/types/database'

const COPY = 'sessions'

export function useGroupSchedules(groupId: string | undefined) {
  const [schedules, setSchedules] = useState<Schedule[]>([])

  useEffect(() => {
    if (!groupId) return
    api<Schedule[]>('GET', `groups/${groupId}/schedules`).then(setSchedules, () => {})
  }, [groupId])

  return { schedules }
}

export function useGroupSessions(groupId: string | undefined) {
  const [sessions, setSessions] = useState<Session[]>([])

  useEffect(() => {
    if (!groupId) return
    api<Session[]>('GET', `groups/${groupId}/sessions`).then(setSessions, () => {})
  }, [groupId])

  return { sessions }
}

/** The last known list, without the sessions that ended since then. */
function readSessions(): Session[] {
  const now = new Date().toISOString()
  return (readCopy<Session[]>(COPY) ?? []).filter((s) => s.ends_at >= now)
}

export function useUpcomingSessions() {
  const [sessions, setSessions] = useState<Session[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const next = await api<Session[]>('GET', 'sessions')
      saveCopy(COPY, next)
      setSessions(next)
    } catch (error) {
      const signedOut = error instanceof ApiError && error.status === 401
      setSessions(signedOut ? [] : readSessions())
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { sessions, loading, refresh }
}

export function createSchedule(input: {
  groupId: string
  title: string
  startAt: Date
  durationMinutes: number
  timezone: string
  recurrence: Recurrence
}) {
  return api<{ id: string }>('POST', `groups/${input.groupId}/schedules`, {
    title: input.title,
    start_at: input.startAt.toISOString(),
    duration_minutes: input.durationMinutes,
    timezone: input.timezone,
    recurrence: input.recurrence,
  })
}

export function useSession(sessionId: string | undefined) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!sessionId) return setLoading(false)
    try {
      setSession(await api<Session>('GET', `sessions/${sessionId}`))
    } catch (error) {
      // A short loss of connection must not close a session that is open.
      if (error instanceof ApiError && error.status === 404) setSession(null)
    }
    setLoading(false)
  }, [sessionId])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { session, loading, refresh }
}

export const startLiveSession = (sessionId: string) => api('POST', `sessions/${sessionId}/start`)

export const completeSession = (sessionId: string) => api('POST', `sessions/${sessionId}/complete`)

export const joinSession = (sessionId: string) =>
  api('PUT', `sessions/${sessionId}/participation`).catch(() => {})
