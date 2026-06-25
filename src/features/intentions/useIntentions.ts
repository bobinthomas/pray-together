import { useCallback, useEffect, useState } from 'react'
import { isSupabaseConfigured, requireSupabase } from '@/lib/supabase'
import type { Intention } from '@/types/database'

export function useGroupIntentions(groupId: string | undefined) {
  const [intentions, setIntentions] = useState<Intention[]>([])

  const refresh = useCallback(async () => {
    if (!groupId || !isSupabaseConfigured) return
    const client = requireSupabase()
    const { data } = await client
      .from('intentions')
      .select('*')
      .eq('group_id', groupId)
      .eq('is_hidden', false)
      .order('created_at', { ascending: false })
    setIntentions(data ?? [])
  }, [groupId])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { intentions, refresh }
}

export async function postIntention(input: {
  groupId: string
  content: string
  isAnonymous: boolean
  userId: string
}) {
  const client = requireSupabase()
  const { error } = await client.from('intentions').insert({
    group_id: input.groupId,
    content: input.content.trim(),
    is_anonymous: input.isAnonymous,
    author_id: input.isAnonymous ? null : input.userId,
  })
  if (error) throw error
}

export async function prayForIntention(intentionId: string) {
  const client = requireSupabase()
  const { data } = await client.from('intentions').select('prayed_count').eq('id', intentionId).single()
  if (!data) return
  await client.from('intentions').update({ prayed_count: data.prayed_count + 1 }).eq('id', intentionId)
}

export async function reportIntention(intentionId: string) {
  const client = requireSupabase()
  await client.from('intentions').update({ is_reported: true }).eq('id', intentionId)
}

export async function hideIntention(intentionId: string) {
  const client = requireSupabase()
  await client.from('intentions').update({ is_hidden: true }).eq('id', intentionId)
}
