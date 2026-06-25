import { useEffect, useState } from 'react'
import { LiveKitRoom, RoomAudioRenderer, useLocalParticipant } from '@livekit/components-react'
import '@livekit/components-styles'
import { Mic, MicOff, PhoneOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { LIVEKIT_URL, fetchLiveKitToken } from '@/lib/livekit'
import { LoadingSpinner } from '@/components/ui/loading'

function LiveControls({ isLeader, onLeave }: { isLeader: boolean; onLeave: () => void }) {
  const { localParticipant } = useLocalParticipant()
  const [muted, setMuted] = useState(false)

  function toggleMute() {
    localParticipant.setMicrophoneEnabled(muted)
    setMuted(!muted)
  }

  return (
    <div className="flex justify-center gap-4 py-6">
      <Button size="lg" variant={muted ? 'destructive' : 'secondary'} className="rounded-full" onClick={toggleMute}>
        {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
      </Button>
      <Button size="lg" variant="destructive" className="rounded-full" onClick={onLeave}>
        <PhoneOff className="h-5 w-5" />
      </Button>
      {isLeader && <p className="self-center text-sm text-muted-foreground">You are leading</p>}
    </div>
  )
}

export function LivePrayerRoom({
  roomName,
  participantName,
  isLeader,
  onLeave,
}: {
  roomName: string
  participantName: string
  isLeader: boolean
  onLeave: () => void
}) {
  const [token, setToken] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchLiveKitToken(roomName, participantName)
      .then(setToken)
      .catch(() => setError('Live audio unavailable. Please use guided async prayer instead.'))
  }, [roomName, participantName])

  if (error) {
    return <p className="text-center text-sm text-destructive">{error}</p>
  }

  if (!token || !LIVEKIT_URL) {
    return (
      <div className="space-y-4 text-center">
        <LoadingSpinner />
        {!LIVEKIT_URL && (
          <p className="text-sm text-muted-foreground">
            Set VITE_LIVEKIT_URL to enable live prayer rooms.
          </p>
        )}
      </div>
    )
  }

  return (
    <LiveKitRoom
      token={token}
      serverUrl={LIVEKIT_URL}
      connect
      audio
      video={false}
      onDisconnected={onLeave}
    >
      <RoomAudioRenderer />
      <p className="mb-4 text-center text-sm text-muted-foreground">
        Live prayer room — voice only, reverent silence between decades.
      </p>
      <LiveControls isLeader={isLeader} onLeave={onLeave} />
    </LiveKitRoom>
  )
}
