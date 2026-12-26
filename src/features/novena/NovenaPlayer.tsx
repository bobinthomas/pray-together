import { useEffect, useMemo, useState } from 'react'
import { Check, RotateCcw, Square, Volume2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Sheet } from '@/components/ui/dialog'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { cn } from '@/lib/utils'
import { useLang } from '@/lib/language'
import { vibrate } from '@/lib/audio'
import { NOVENA_DAYS, type NovenaContent } from '@/features/prayers/catalog'
import { novenaEntry } from '@/features/rewards/log'
import { RewardLine } from '@/features/rewards/RewardLine'
import { useRewards, type Recorded } from '@/features/rewards/RewardsProvider'
import { alignSpokenWords, tokenizePrayerText } from '@/features/rosary/rosary'
import { useSpeechAdvance } from '@/features/rosary/useSpeechAdvance'
import { VoiceStatus } from '@/features/rosary/VoiceStatus'
import { ModePicker } from '@/features/rosary/ModePicker'
import { readPrayerMode, savePrayerMode, type PrayerMode } from '@/features/rosary/mode'
import { readLargeText, saveLargeText } from '@/features/prayers/largeText'
import { PlayerShell } from '@/features/prayers/PlayerShell'
import {
  clearNovena,
  finishDay,
  isRestingToday,
  localDate,
  readNovena,
  saveNovena,
} from '@/features/novena/progress'

const UI = {
  en: {
    day: (n: number, total: number) => `Day ${n} of ${total}`,
    dayShort: (n: number) => `Day ${n}`,
    finishDay: (n: number) => `I have prayed day ${n}`,
    rested: (n: number) => `Day ${n} prayed`,
    tomorrow: (n: number) => `Come back tomorrow for day ${n}.`,
    catchUp: (n: number) => `I missed a day. Pray day ${n} now`,
    again: (n: number) => `Pray day ${n} again`,
    settings: 'Settings',
    howToMove: 'How do you want to move on?',
    largeText: 'Large text',
    language: 'Language',
    done: 'Done',
    listen: 'Listen',
    stopListening: 'Stop',
    privacy:
      "Voice uses your browser's speech service. The app does not record or store your audio.",
    privacyOnDevice: 'Voice is recognized on this device. The app does not record or store your audio.',
    backToPrayers: 'Back to prayers',
    complete: 'Novena complete',
    prayed: (name: string) => `You prayed the ${name}.`,
    prayAgain: 'Pray again',
  },
  ml: {
    day: (n: number, total: number) => `ദിവസം ${n} / ${total}`,
    dayShort: (n: number) => `ദിവസം ${n}`,
    finishDay: (n: number) => `ദിവസം ${n} പ്രാർത്ഥിച്ചു`,
    rested: (n: number) => `ദിവസം ${n} പൂർത്തിയായി`,
    tomorrow: (n: number) => `ദിവസം ${n}-നായി നാളെ വീണ്ടും വരുക.`,
    catchUp: (n: number) => `ഒരു ദിവസം വിട്ടുപോയി. ദിവസം ${n} ഇപ്പോൾ ചൊല്ലുക`,
    again: (n: number) => `ദിവസം ${n} വീണ്ടും ചൊല്ലുക`,
    settings: 'ക്രമീകരണം',
    howToMove: 'എങ്ങനെ മുന്നോട്ട് നീങ്ങണം?',
    largeText: 'വലിയ അക്ഷരങ്ങൾ',
    language: 'ഭാഷ',
    done: 'ശരി',
    listen: 'കേൾക്കുക',
    stopListening: 'നിർത്തുക',
    privacy:
      'ശബ്ദം ബ്രൗസറിന്റെ സ്പീച്ച് സേവനം ഉപയോഗിക്കുന്നു. ഈ ആപ്പ് നിങ്ങളുടെ ഓഡിയോ റെക്കോർഡ് ചെയ്യുന്നില്ല, സൂക്ഷിക്കുന്നില്ല.',
    privacyOnDevice:
      'ശബ്ദം ഈ ഉപകരണത്തിൽ തന്നെ തിരിച്ചറിയുന്നു. ഈ ആപ്പ് നിങ്ങളുടെ ഓഡിയോ റെക്കോർഡ് ചെയ്യുന്നില്ല, സൂക്ഷിക്കുന്നില്ല.',
    backToPrayers: 'പ്രാർത്ഥനകളിലേക്ക് തിരികെ',
    complete: 'നൊവേന പൂർത്തിയായി',
    prayed: (name: string) => `${name} പ്രാർത്ഥിച്ചു.`,
    prayAgain: 'വീണ്ടും പ്രാർത്ഥിക്കുക',
  },
} as const

export function NovenaPlayer({ novena, onExit }: { novena: NovenaContent; onExit: () => void }) {
  const [lang, setLang] = useLang()
  const t = UI[lang]
  const [progress, setProgress] = useState(() => readNovena(novena.id, NOVENA_DAYS))
  const [resting, setResting] = useState(() => isRestingToday(progress))
  const [completed, setCompleted] = useState(false)
  const { record } = useRewards()
  const [reward, setReward] = useState<Recorded | null>(null)
  const [mode, setMode] = useState<PrayerMode>(() => (readPrayerMode() === 'voice' ? 'voice' : 'tap'))
  const [attempt, setAttempt] = useState(0)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [largeText, setLargeText] = useState(readLargeText)
  const day = progress.day
  const voiceMode = mode === 'voice'
  const [speaking, setSpeaking] = useState(false)

  const prayerText = novena.prayer[lang]
  const prayerTokens = useMemo(() => tokenizePrayerText(prayerText), [prayerText])
  const anchors = useMemo(() => {
    const words = prayerText.split(/\s+/).filter(Boolean)
    return [words.slice(-5).join(' ')]
  }, [prayerText])
  const speechLang = lang === 'ml' ? 'ml-IN' : 'en-IN'
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window

  const speech = useSpeechAdvance({
    enabled: voiceMode && !completed && !resting && !speaking && !settingsOpen,
    stepId: `${novena.id}-${day}-${lang}`,
    anchors,
    matchMode: 'end',
    onAdvance: completeDay,
    lang: speechLang,
    attempt,
  })
  const { supported, heard } = speech
  const spokenWords = useMemo(() => alignSpokenWords(prayerTokens, heard), [prayerTokens, heard])

  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    }
  }, [])

  function stopSpeaking() {
    setSpeaking(false)
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }

  function completeDay() {
    stopSpeaking()
    vibrate()
    const result = record(novenaEntry(novena.id, progress.day, localDate()))
    if (result?.isNew) setReward(result)
    const next = finishDay(progress, NOVENA_DAYS)
    if (!next) {
      clearNovena(novena.id)
      setCompleted(true)
      return
    }
    saveNovena(novena.id, next)
    setProgress(next)
    setResting(true)
  }

  function prayAgain(previousDay: number) {
    const next = { day: previousDay, lastPrayed: null }
    saveNovena(novena.id, next)
    setProgress(next)
    setReward(null)
    setResting(false)
    setCompleted(false)
  }

  function changeMode(next: PrayerMode) {
    setMode(next)
    savePrayerMode(next)
    stopSpeaking()
  }

  function toggleListen() {
    if (!ttsSupported) return
    const synth = window.speechSynthesis
    if (speaking) {
      stopSpeaking()
      return
    }
    synth.cancel()
    const utterance = new SpeechSynthesisUtterance(prayerText)
    utterance.lang = speechLang
    utterance.onend = () => setSpeaking(false)
    utterance.onerror = () => setSpeaking(false)
    synth.speak(utterance)
    setSpeaking(true)
  }

  if (completed) {
    return (
      <div className="px-4 py-10 text-center">
        <Card>
          <CardContent className="space-y-4 p-8">
            <Badge variant="accent">{t.complete}</Badge>
            <h1 className="text-2xl font-semibold text-primary">{novena.name[lang]}</h1>
            <p className="text-sm text-muted-foreground">{t.prayed(novena.name[lang])}</p>
            <RewardLine kind="novena_day" result={reward} />
            <div className="flex flex-col gap-2 pt-2">
              <Button onClick={() => prayAgain(1)}>
                <RotateCcw className="h-4 w-4" /> {t.prayAgain}
              </Button>
              <Button variant="outline" onClick={onExit}>
                {t.backToPrayers}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (resting) {
    return (
      <div className="px-4 py-10 text-center">
        <Card>
          <CardContent className="space-y-4 p-6">
            <Badge variant="accent">{t.rested(day - 1)}</Badge>
            <h1 className="text-2xl font-semibold text-primary">{novena.name[lang]}</h1>
            <p className="text-muted-foreground">{t.tomorrow(day)}</p>
            <RewardLine kind="novena_day" result={reward} />
            <div className="flex flex-col gap-3 pt-2">
              <Button size="lg" className="px-3" onClick={onExit}>
                {t.backToPrayers}
              </Button>
              <Button
                variant="outline"
                className="h-auto min-h-11 whitespace-normal"
                onClick={() => {
                  setReward(null)
                  setResting(false)
                }}
              >
                {t.catchUp(day)}
              </Button>
              <Button variant="ghost" onClick={() => prayAgain(day - 1)}>
                <RotateCcw className="h-4 w-4" /> {t.again(day - 1)}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  const footer = (
    <>
      {voiceMode && !speaking && (
        <VoiceStatus
          speech={speech}
          hint={anchors[0]}
          matchMode="end"
          onRetry={() => setAttempt((n) => n + 1)}
        />
      )}
      <Button size="lg" className="w-full" onClick={completeDay}>
        <Check className="h-5 w-5" /> {t.finishDay(day)}
      </Button>
    </>
  )

  return (
    <PlayerShell
      onClose={onExit}
      onSettings={() => setSettingsOpen(true)}
      percent={Math.round(((day - 1) / NOVENA_DAYS) * 100)}
      scrollKey={`${novena.id}-${day}`}
      footer={footer}
    >
      <p className="sr-only" aria-live="polite">
        {novena.name[lang]}. {t.day(day, NOVENA_DAYS)}.
      </p>

      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold leading-snug text-primary">{novena.name[lang]}</h1>
        <span className="shrink-0 text-sm text-muted-foreground">{t.day(day, NOVENA_DAYS)}</span>
      </div>

      <div className="flex justify-center gap-2.5" aria-hidden="true">
        {Array.from({ length: NOVENA_DAYS }, (_, i) => i + 1).map((n) => (
          <span
            key={n}
            title={t.dayShort(n)}
            className={cn(
              'h-4 w-4 rounded-full border-2 transition-colors',
              n < day && 'border-accent-strong bg-accent',
              n === day && 'scale-125 border-primary bg-primary ring-2 ring-primary/30',
              n > day && 'border-input bg-card',
            )}
          />
        ))}
      </div>

      <p className="text-sm text-muted-foreground">{novena.intro[lang]}</p>

      <Card>
        <CardContent className="space-y-3 p-5">
          <p className={cn(largeText ? 'text-2xl' : 'text-lg', 'break-words leading-relaxed')}>
            {prayerTokens.map((token, i) =>
              token.wordIndex === null ? (
                token.text
              ) : (
                <span
                  key={i}
                  className={cn(
                    'rounded-sm transition-colors duration-150',
                    spokenWords.has(token.wordIndex) && 'bg-accent/30 font-medium text-primary',
                    !spokenWords.has(token.wordIndex) && voiceMode && supported && 'text-muted-foreground',
                  )}
                >
                  {token.text}
                </span>
              ),
            )}
          </p>
          {ttsSupported && (
            <Button type="button" variant="ghost" size="sm" aria-pressed={speaking} onClick={toggleListen}>
              {speaking ? <Square className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              {speaking ? t.stopListening : t.listen}
            </Button>
          )}
        </CardContent>
      </Card>

      <Sheet open={settingsOpen} onOpenChange={setSettingsOpen} title={t.settings}>
        <div className="space-y-6">
          <section>
            <h3 className="mb-3 font-medium">{t.howToMove}</h3>
            <ModePicker value={mode} options={['voice', 'tap']} onChange={changeMode} />
            <p className="mt-3 text-xs text-muted-foreground">
              {speech.onDevice ? t.privacyOnDevice : t.privacy}
            </p>
          </section>
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="large-text" className="text-base">
              {t.largeText}
            </Label>
            <Switch
              id="large-text"
              checked={largeText}
              onCheckedChange={(next) => {
                setLargeText(next)
                saveLargeText(next)
              }}
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="font-medium">{t.language}</span>
            <LanguageSwitch lang={lang} onChange={setLang} />
          </div>
          <Button size="lg" className="w-full" onClick={() => setSettingsOpen(false)}>
            {t.done}
          </Button>
        </div>
      </Sheet>
    </PlayerShell>
  )
}
