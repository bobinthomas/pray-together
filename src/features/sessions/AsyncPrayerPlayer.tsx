import { useEffect, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { GUIDED_AUDIO_OPTIONS, ROSARY_MYSTERIES, type MysterySet } from '@/lib/constants'
import { useLang } from '@/lib/language'

const UI = {
  en: {
    previous: 'Previous',
    next: 'Next',
    mysteryCount: (n: number, total: number) => `Mystery ${n} of ${total}`,
    guidedAudio: 'Guided Rosary audio',
    endSession: 'End session',
    play: 'Play',
    pause: 'Pause',
  },
  ml: {
    previous: 'മുൻപത്തേത്',
    next: 'അടുത്തത്',
    mysteryCount: (n: number, total: number) => `രഹസ്യം ${n} / ${total}`,
    guidedAudio: 'ജപമാല ഓഡിയോ',
    endSession: 'സെഷൻ അവസാനിപ്പിക്കുക',
    play: 'പ്ലേ ചെയ്യുക',
    pause: 'നിർത്തുക',
  },
} as const

export function AsyncPrayerPlayer({
  audioUrl,
  onComplete,
}: {
  audioUrl?: string
  onComplete?: () => void
}) {
  const [lang] = useLang()
  const t = UI[lang]
  const audioRef = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [selected, setSelected] = useState<(typeof GUIDED_AUDIO_OPTIONS)[number]>(GUIDED_AUDIO_OPTIONS[0])
  const [mysteryIndex, setMysteryIndex] = useState(0)

  const mysteries = ROSARY_MYSTERIES[selected.mysterySet as MysterySet]
  const title = lang === 'ml' ? mysteries.titleMl : mysteries.title
  const names = lang === 'ml' ? mysteries.mysteriesMl : mysteries.mysteries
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
          <p className="text-lg font-medium">{title}</p>
          <p className="text-primary">{names[mysteryIndex]}</p>
          <p className="text-sm text-muted-foreground">
            {t.mysteryCount(mysteryIndex + 1, names.length)}
          </p>
          <div className="flex justify-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={mysteryIndex === 0}
              onClick={() => setMysteryIndex((i) => i - 1)}
            >
              {t.previous}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={mysteryIndex >= names.length - 1}
              onClick={() => setMysteryIndex((i) => i + 1)}
            >
              {t.next}
            </Button>
          </div>
        </CardContent>
      </Card>

      {!audioUrl && (
        <div className="flex flex-wrap justify-center gap-2">
          {GUIDED_AUDIO_OPTIONS.map((option) => {
            const set = ROSARY_MYSTERIES[option.mysterySet as MysterySet]
            return (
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
                {lang === 'ml' ? set.titleMl : set.title}
              </Button>
            )
          })}
        </div>
      )}

      <div className="flex flex-col items-center gap-4">
        <audio ref={audioRef} src={src} preload="metadata" />
        <Button
          size="lg"
          className="h-16 w-16 rounded-full"
          onClick={togglePlay}
          aria-label={playing ? t.pause : t.play}
        >
          {playing ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6" />}
        </Button>
        <p className="text-sm text-muted-foreground">{t.guidedAudio}</p>
      </div>

      {onComplete && (
        <Button variant="secondary" className="w-full" onClick={onComplete}>
          {t.endSession}
        </Button>
      )}
    </div>
  )
}
