import { useCallback, useEffect, useState } from 'react'
import { VAPID_PUBLIC_KEY } from '@/lib/constants'
import { isSupabaseConfigured, requireSupabase } from '@/lib/supabase'
import type { Database, NotificationPrefs } from '@/types/database'

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)))
}

export function useNotificationPrefs() {
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false)
      return
    }
    const client = requireSupabase()
    const {
      data: { user },
    } = await client.auth.getUser()
    if (!user) {
      setLoading(false)
      return
    }
    const { data } = await client.from('notification_prefs').select('*').eq('user_id', user.id).maybeSingle()
    setPrefs(data)
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { prefs, loading, refresh }
}

export async function updateNotificationPrefs(
  userId: string,
  updates: Partial<Pick<NotificationPrefs, 'reminder_30' | 'reminder_10' | 'daily_prompt' | 'daily_prompt_time'>>,
) {
  const client = requireSupabase()
  const { error } = await client.from('notification_prefs').upsert(
    {
      user_id: userId,
      ...updates,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  )
  if (error) throw error
}

export type PushProblem = 'unsupported' | 'notConfigured' | 'denied'

/** A reason the person can act on. The screen shows it in their language. */
export class PushError extends Error {
  readonly problem: PushProblem

  constructor(problem: PushProblem) {
    super(problem)
    this.problem = problem
  }
}

export async function subscribeToPush(userId: string) {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    throw new PushError('unsupported')
  }
  if (!VAPID_PUBLIC_KEY) {
    throw new PushError('notConfigured')
  }

  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    throw new PushError('denied')
  }

  const registration = await navigator.serviceWorker.ready
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
  })

  const client = requireSupabase()
  const { error } = await client.from('notification_prefs').upsert(
    {
      user_id: userId,
      push_subscription: JSON.parse(JSON.stringify(subscription.toJSON())) as Database['public']['Tables']['notification_prefs']['Insert']['push_subscription'],
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  )
  if (error) throw error

  return subscription
}

export async function unsubscribeFromPush(userId: string) {
  const registration = await navigator.serviceWorker.ready
  const subscription = await registration.pushManager.getSubscription()
  if (subscription) await subscription.unsubscribe()

  const client = requireSupabase()
  const { error } = await client.from('notification_prefs').upsert(
    {
      user_id: userId,
      push_subscription: null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  )
  if (error) throw error
}
