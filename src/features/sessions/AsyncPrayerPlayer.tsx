import { useEffect, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { GUIDED_AUDIO_OPTIONS, ROSARY_MYSTERIES, type MysterySet } from '@/lib/constants'

export function AsyncPrayerPlayer({
  audioUrl,
  onComplete,
}: {
  audioUrl?: string
  onComplete?: () => void
}) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [selected, setSelected] = useState<(typeof GUIDED_AUDIO_OPTIONS)[number]>(GUIDED_AUDIO_OPTIONS[0])
  const [mysteryIndex, setMysteryIndex] = useState(0)

  const mysteries = ROSARY_MYSTERIES[selected.mysterySet as MysterySet]
  const src = audioUrl ?? selected.url

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    const onEnded = () => setPlaying(false)
    audio.addEventListener('ended', onEnded)
    return () => audio.removeEventListener('ended', onEnded)
  }, [])

  function togglePlay() {
    const audio = audioRef.current
    if (!audio) return
    if (playing) {
      audio.pause()
    } else {
      audio.play()
    }
    setPlaying(!playing)
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-4 p-6 text-center">
          <p className="text-lg font-medium">{mysteries.title}</p>
          <p className="text-primary">{mysteries.mysteries[mysteryIndex]}</p>
          <p className="text-sm text-muted-foreground">
            Mystery {mysteryIndex + 1} of {mysteries.mysteries.length}
          </p>
          <div className="flex justify-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={mysteryIndex === 0}
              onClick={() => setMysteryIndex((i) => i - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={mysteryIndex >= mysteries.mysteries.length - 1}
              onClick={() => setMysteryIndex((i) => i + 1)}
            >
              Next
            </Button>
          </div>
        </CardContent>
      </Card>

      {!audioUrl && (
        <div className="flex flex-wrap justify-center gap-2">
          {GUIDED_AUDIO_OPTIONS.map((option) => (
            <Button
              key={option.id}
              size="sm"
              variant={selected.id === option.id ? 'default' : 'outline'}
              onClick={() => {
                setSelected(option)
                setMysteryIndex(0)
                setPlaying(false)
                if (audioRef.current) {
                  audioRef.current.pause()
                  audioRef.current.load()
                }
              }}
            >
              {option.label}
            </Button>
          ))}
        </div>
      )}

      <div className="flex flex-col items-center gap-4">
        <audio ref={audioRef} src={src} preload="metadata" />
        <Button size="lg" className="h-16 w-16 rounded-full" onClick={togglePlay}>
          {playing ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6" />}
        </Button>
        <p className="text-sm text-muted-foreground">Guided Rosary audio</p>
      </div>

      {onComplete && (
        <Button variant="secondary" className="w-full" onClick={onComplete}>
          End session
        </Button>
      )}
    </div>
  )
}
