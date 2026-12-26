import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/api'
import type { Intention } from '@/types/database'

export function useGroupIntentions(groupId: string | undefined) {
  const [intentions, setIntentions] = useState<Intention[]>([])

  const refresh = useCallback(async () => {
    if (!groupId) return
    try {
      setIntentions(await api<Intention[]>('GET', `groups/${groupId}/intentions`))
    } catch {
      // Keep the list that is already there.
    }
  }, [groupId])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { intentions, refresh }
}

export function postIntention(input: { groupId: string; content: string; isAnonymous: boolean }) {
  return api('POST', `groups/${input.groupId}/intentions`, {
    content: input.content.trim(),
    is_anonymous: input.isAnonymous,
  })
}

const change = (intentionId: string, action: 'pray' | 'report' | 'hide') =>
  api('POST', `intentions/${intentionId}/${action}`).catch(console.error)

export const prayForIntention = (intentionId: string) => change(intentionId, 'pray')
export const reportIntention = (intentionId: string) => change(intentionId, 'report')
export const hideIntention = (intentionId: string) => change(intentionId, 'hide')
