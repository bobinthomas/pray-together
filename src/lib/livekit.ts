export const LIVEKIT_URL = import.meta.env.VITE_LIVEKIT_URL ?? ''

export async function fetchLiveKitToken(
  roomName: string,
  participantName: string,
): Promise<string> {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

  const response = await fetch(`${supabaseUrl}/functions/v1/livekit-token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${anonKey}`,
    },
    body: JSON.stringify({ roomName, participantName }),
  })

  if (!response.ok) {
    throw new Error('Failed to get LiveKit token')
  }

  const data = (await response.json()) as { token: string }
  return data.token
}
