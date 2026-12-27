import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/api'
import type { NotificationPrefs } from '@/types/database'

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
    try {
      setPrefs(await api<NotificationPrefs>('GET', 'prefs'))
    } catch {
      // Keep the settings that are already there.
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { prefs, loading, refresh }
}

export function updateNotificationPrefs(
  updates: Partial<Pick<NotificationPrefs, 'reminder_30' | 'reminder_10' | 'daily_prompt'>>,
) {
  return api('PATCH', 'prefs', updates)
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

export async function subscribeToPush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    throw new PushError('unsupported')
  }
  // Ask first: a phone shows this question only shortly after the tap.
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    throw new PushError('denied')
  }
  const { key } = await api<{ key: string | null }>('GET', 'push-key')
  if (!key) {
    throw new PushError('notConfigured')
  }

  const registration = await navigator.serviceWorker.ready
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(key),
  })
  await api('PATCH', 'prefs', { push_subscription: subscription.toJSON() })
}

export async function unsubscribeFromPush() {
  const registration = await navigator.serviceWorker.ready
  const subscription = await registration.pushManager.getSubscription()
  if (subscription) await subscription.unsubscribe()
  await api('PATCH', 'prefs', { push_subscription: null })
}
