import { isSupabaseConfigured, requireSupabase } from '@/lib/supabase'

export const LIVEKIT_URL = import.meta.env.VITE_LIVEKIT_URL ?? ''

export async function fetchLiveKitToken(roomName: string): Promise<string> {
  if (!isSupabaseConfigured) throw new Error('Supabase is not configured')
  const client = requireSupabase()
  const {
    data: { session },
  } = await client.auth.getSession()
  if (!session) throw new Error('Not signed in')

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
  const response = await fetch(`${supabaseUrl}/functions/v1/livekit-token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({ roomName }),
  })

  if (!response.ok) {
    throw new Error('Failed to get LiveKit token')
  }

  const data = (await response.json()) as { token: string }
  return data.token
}
