import { useCallback, useEffect, useState } from 'react'
import { RRule } from 'rrule'
import { addMinutes, isAfter } from 'date-fns'
import { isSupabaseConfigured, requireSupabase } from '@/lib/supabase'
import type { Schedule, Session } from '@/types/database'

export function useGroupSchedules(groupId: string | undefined) {
  const [schedules, setSchedules] = useState<Schedule[]>([])

  useEffect(() => {
    if (!groupId || !isSupabaseConfigured) return
    const client = requireSupabase()
    client
      .from('schedules')
      .select('*')
      .eq('group_id', groupId)
      .order('start_at', { ascending: true })
      .then(({ data }) => setSchedules(data ?? []))
  }, [groupId])

  return { schedules }
}

export function useUpcomingSessions() {
  const [sessions, setSessions] = useState<Session[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setSessions([])
      setLoading(false)
      return
    }
    setLoading(true)
    const client = requireSupabase()
    const now = new Date().toISOString()
    const { data } = await client
      .from('sessions')
      .select('*')
      .gte('starts_at', now)
      .in('status', ['scheduled', 'live'])
      .order('starts_at', { ascending: true })
      .limit(20)
    setSessions(data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { sessions, loading, refresh }
}

export async function createSchedule(input: {
  groupId: string
  title: string
  startAt: Date
  durationMinutes: number
  timezone: string
  recurrence: 'none' | 'daily' | 'weekly'
  userId: string
}) {
  const client = requireSupabase()
  let recurrenceRule: string | null = null
  if (input.recurrence === 'daily') {
    recurrenceRule = new RRule({ freq: RRule.DAILY, dtstart: input.startAt }).toString()
  } else if (input.recurrence === 'weekly') {
    recurrenceRule = new RRule({ freq: RRule.WEEKLY, dtstart: input.startAt }).toString()
  }

  const { data: schedule, error } = await client
    .from('schedules')
    .insert({
      group_id: input.groupId,
      title: input.title,
      start_at: input.startAt.toISOString(),
      duration_minutes: input.durationMinutes,
      timezone: input.timezone,
      recurrence_rule: recurrenceRule,
      created_by: input.userId,
    })
    .select()
    .single()
  if (error) throw error

  await createSessionFromSchedule(schedule, input.userId)

  // Trigger calendar sync via edge function (best-effort)
  try {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
    const { data: { session } } = await client.auth.getSession()
    if (session?.access_token) {
      await fetch(`${supabaseUrl}/functions/v1/calendar-sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ scheduleId: schedule.id }),
      })
    }
  } catch {
    // Calendar sync is optional for MVP
  }

  return schedule
}

async function createSessionFromSchedule(schedule: Schedule, userId: string) {
  const client = requireSupabase()
  const startsAt = new Date(schedule.start_at)
  const endsAt = addMinutes(startsAt, schedule.duration_minutes)

  if (schedule.recurrence_rule) {
    const rule = RRule.fromString(schedule.recurrence_rule)
    const nextDates = rule.between(new Date(), addMinutes(new Date(), 60 * 24 * 30), true).slice(0, 8)
    if (nextDates.length === 0) {
      nextDates.push(startsAt)
    }
    await client.from('sessions').insert(
      nextDates.map((date) => ({
        group_id: schedule.group_id,
        schedule_id: schedule.id,
        title: schedule.title,
        starts_at: date.toISOString(),
        ends_at: addMinutes(date, schedule.duration_minutes).toISOString(),
        status: isAfter(date, new Date()) ? 'scheduled' : 'completed',
        mode: 'async' as const,
        leader_id: userId,
      })),
    )
  } else {
    await client.from('sessions').insert({
      group_id: schedule.group_id,
      schedule_id: schedule.id,
      title: schedule.title,
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
      status: 'scheduled',
      mode: 'async',
      leader_id: userId,
    })
  }
}

export function useSession(sessionId: string | undefined) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!sessionId || !isSupabaseConfigured) {
      setLoading(false)
      return
    }
    const client = requireSupabase()
    const { data } = await client.from('sessions').select('*').eq('id', sessionId).maybeSingle()
    setSession(data)
    setLoading(false)
  }, [sessionId])

  useEffect(() => {
    refresh()
    if (!sessionId || !isSupabaseConfigured) return
    const client = requireSupabase()
    const channel = client
      .channel(`session-${sessionId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'sessions', filter: `id=eq.${sessionId}` },
        () => refresh(),
      )
      .subscribe()
    return () => {
      client.removeChannel(channel)
    }
  }, [sessionId, refresh])

  return { session, loading, refresh }
}

export async function startLiveSession(sessionId: string, userId: string) {
  const client = requireSupabase()
  const roomName = `session-${sessionId}`
  const { data, error } = await client
    .from('sessions')
    .update({
      status: 'live',
      mode: 'live',
      livekit_room_name: roomName,
      leader_id: userId,
    })
    .eq('id', sessionId)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function completeSession(sessionId: string) {
  const client = requireSupabase()
  const { error } = await client
    .from('sessions')
    .update({ status: 'completed', ends_at: new Date().toISOString() })
    .eq('id', sessionId)
  if (error) throw error
}

export async function joinSession(sessionId: string, userId: string) {
  const client = requireSupabase()
  await client.from('session_participants').upsert({
    session_id: sessionId,
    user_id: userId,
    joined_at: new Date().toISOString(),
  })
  const { data: session } = await client.from('sessions').select('participant_count').eq('id', sessionId).single()
  if (session) {
    await client
      .from('sessions')
      .update({ participant_count: (session.participant_count ?? 0) + 1 })
      .eq('id', sessionId)
  }
}
