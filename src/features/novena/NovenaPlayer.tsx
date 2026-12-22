import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Mic, MicOff, RotateCcw, Square, Volume2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { cn } from '@/lib/utils'
import { useLang } from '@/lib/language'
import { vibrate } from '@/lib/audio'
import { NOVENA_DAYS, type NovenaContent } from '@/features/prayers/catalog'
import { alignSpokenWords, tokenizePrayerText } from '@/features/rosary/rosary'
import { useSpeechAdvance, type SpeechErrorCode } from '@/features/rosary/useSpeechAdvance'

const UI = {
  en: {
    day: (n: number, total: number) => `Day ${n} of ${total}`,
    dayShort: (n: number) => `Day ${n}`,
    voiceTracking: 'Voice tracking',
    listening: 'Listening. Words highlight as you speak, and the screen moves on when the prayer ends.',
    allowing: 'Allow microphone access if your browser asks…',
    notActive: 'Voice tracking is not active. Tap Next, or turn it off and on.',
    unsupported: 'Not available in this browser. Tap Next to advance.',
    on: 'On',
    offLabel: 'Off',
    off: 'Off. Tap Next to advance, or turn voice tracking on.',
    hint: (hint: string) => `Say “${hint}” to finish this prayer.`,
    listen: 'Listen',
    stopListening: 'Stop',
    privacy:
      "Voice uses your browser's speech service. The app does not record or store your audio.",
    privacyOnDevice: 'Voice is recognized on this device. The app does not record or store your audio.',
    back: 'Back',
    next: 'Next',
    finish: 'Finish',
    backToPrayers: 'Back to prayers',
    complete: 'Novena complete',
    prayed: (name: string) => `You prayed the ${name}.`,
    prayAgain: 'Pray again',
  },
  ml: {
    day: (n: number, total: number) => `ദിവസം ${n} / ${total}`,
    dayShort: (n: number) => `ദിവസം ${n}`,
    voiceTracking: 'ശബ്ദ ട്രാക്കിംഗ്',
    listening:
      'കേൾക്കുന്നു. നിങ്ങൾ സംസാരിക്കുമ്പോൾ വാക്കുകൾ തെളിയും. പ്രാർത്ഥന കഴിയുമ്പോൾ അടുത്ത ദിവസത്തിലേക്ക് നീങ്ങും.',
    allowing: 'ബ്രൗസർ ചോദിച്ചാൽ മൈക്രോഫോണിന് അനുമതി നൽകുക…',
    notActive:
      'ശബ്ദ ട്രാക്കിംഗ് നിലവിൽ ഇല്ല. അടുത്തത് അമർത്തുക, അല്ലെങ്കിൽ ഓഫ് ചെയ്ത് വീണ്ടും ഓൺ ചെയ്യുക.',
    unsupported: 'ഈ ബ്രൗസറിൽ ലഭ്യമല്ല. മുന്നോട്ട് പോകാൻ അടുത്തത് അമർത്തുക.',
    on: 'ഓൺ',
    offLabel: 'ഓഫ്',
    off: 'ഓഫ്. മുന്നോട്ട് പോകാൻ അടുത്തത് അമർത്തുക, അല്ലെങ്കിൽ ശബ്ദ ട്രാക്കിംഗ് ഓൺ ചെയ്യുക.',
    hint: (hint: string) => `ഈ പ്രാർത്ഥന തീർക്കാൻ “${hint}” എന്ന് പറയുക.`,
    listen: 'കേൾക്കുക',
    stopListening: 'നിർത്തുക',
    privacy:
      'ശബ്ദം ബ്രൗസറിന്റെ സ്പീച്ച് സേവനം ഉപയോഗിക്കുന്നു. ഈ ആപ്പ് നിങ്ങളുടെ ഓഡിയോ റെക്കോർഡ് ചെയ്യുന്നില്ല, സൂക്ഷിക്കുന്നില്ല.',
    privacyOnDevice:
      'ശബ്ദം ഈ ഉപകരണത്തിൽ തന്നെ തിരിച്ചറിയുന്നു. ഈ ആപ്പ് നിങ്ങളുടെ ഓഡിയോ റെക്കോർഡ് ചെയ്യുന്നില്ല, സൂക്ഷിക്കുന്നില്ല.',
    back: 'പിന്നോട്ട്',
    next: 'അടുത്തത്',
    finish: 'പൂർത്തിയാക്കുക',
    backToPrayers: 'പ്രാർത്ഥനകളിലേക്ക് തിരികെ',
    complete: 'നൊവേന പൂർത്തിയായി',
    prayed: (name: string) => `${name} പ്രാർത്ഥിച്ചു.`,
    prayAgain: 'വീണ്ടും പ്രാർത്ഥിക്കുക',
  },
} as const

const ERROR_MESSAGES: Record<keyof typeof UI, Record<SpeechErrorCode, string>> = {
  en: {
    blocked:
      'Microphone permission is blocked. Allow it in your browser, then turn voice tracking on again.',
    start:
      'Microphone did not start. Check microphone access for this site, then turn voice tracking on again.',
    network: 'The browser speech service is not reachable. Tap Next to continue, or try again.',
    stopped: 'Voice tracking stopped. Tap Next to continue, or turn voice tracking off and on.',
  },
  ml: {
    blocked:
      'മൈക്രോഫോണിനുള്ള അനുമതി തടഞ്ഞിരിക്കുന്നു. ബ്രൗസറിൽ അനുമതി നൽകി, വീണ്ടും ശബ്ദ ട്രാക്കിംഗ് ഓൺ ചെയ്യുക.',
    start:
      'മൈക്രോഫോൺ തുടങ്ങിയില്ല. ഈ സൈറ്റിന് മൈക്രോഫോൺ അനുമതി ഉണ്ടോ എന്ന് പരിശോധിച്ച്, വീണ്ടും ഓൺ ചെയ്യുക.',
    network:
      'ബ്രൗസറിന്റെ സ്പീച്ച് സേവനം ലഭ്യമല്ല. തുടരാൻ അടുത്തത് അമർത്തുക, അല്ലെങ്കിൽ വീണ്ടും ശ്രമിക്കുക.',
    stopped:
      'ശബ്ദ ട്രാക്കിംഗ് നിന്നു. തുടരാൻ അടുത്തത് അമർത്തുക, അല്ലെങ്കിൽ ഓഫ് ചെയ്ത് വീണ്ടും ഓൺ ചെയ്യുക.',
  },
}

function progressKey(id: string) {
  return `novena-progress-${id}`
}

function readDay(id: string): number {
  try {
    const value = Number(localStorage.getItem(progressKey(id)))
    return Number.isInteger(value) && value >= 1 && value <= NOVENA_DAYS ? value : 1
  } catch {
    return 1
  }
}

function saveDay(id: string, day: number) {
  try {
    localStorage.setItem(progressKey(id), String(day))
  } catch {
    // Storage is not available.
  }
}

function clearDay(id: string) {
  try {
    localStorage.removeItem(progressKey(id))
  } catch {
    // Storage is not available.
  }
}

export function NovenaPlayer({ novena, onExit }: { novena: NovenaContent; onExit: () => void }) {
  const [lang, setLang] = useLang()
  const t = UI[lang]
  const [day, setDay] = useState(() => readDay(novena.id))
  const [completed, setCompleted] = useState(false)
  const [voiceEnabled, setVoiceEnabled] = useState(false)
  const [speaking, setSpeaking] = useState(false)

  const prayerText = novena.prayer[lang]
  const prayerTokens = useMemo(() => tokenizePrayerText(prayerText), [prayerText])
  const anchors = useMemo(() => {
    const words = prayerText.split(/\s+/).filter(Boolean)
    return [words.slice(-5).join(' ')]
  }, [prayerText])
  const speechLang = lang === 'ml' ? 'ml-IN' : 'en-IN'
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window

  const { supported, listening, interim, heard, error, onDevice } = useSpeechAdvance({
    enabled: voiceEnabled && !completed,
    stepId: `${novena.id}-${day}-${lang}`,
    anchors,
    matchMode: 'end',
    onAdvance: advanceDay,
    lang: speechLang,
  })
  const spokenWords = useMemo(() => alignSpokenWords(prayerTokens, heard), [prayerTokens, heard])

  useEffect(() => {
    if (completed) clearDay(novena.id)
    else saveDay(novena.id, day)
  }, [novena.id, day, completed])

  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    }
  }, [])

  function stopSpeaking() {
    setSpeaking(false)
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }

  function goToDay(next: number) {
    stopSpeaking()
    vibrate()
    setDay(next)
  }

  function advanceDay() {
    if (day >= NOVENA_DAYS) {
      setCompleted(true)
      setVoiceEnabled(false)
      stopSpeaking()
      return
    }
    goToDay(day + 1)
  }

  function restart() {
    setCompleted(false)
    setVoiceEnabled(false)
    stopSpeaking()
    setDay(1)
  }

  function toggleVoice() {
    const next = !voiceEnabled
    setVoiceEnabled(next)
    if (next) stopSpeaking()
  }

  function toggleListen() {
    if (!ttsSupported) return
    const synth = window.speechSynthesis
    if (speaking) {
      stopSpeaking()
      return
    }
    synth.cancel()
    setVoiceEnabled(false)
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
            <div className="flex flex-col gap-2 pt-2">
              <Button onClick={restart}>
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

  return (
    <div className="space-y-4 px-4 py-6">
      <div className="flex items-center justify-between gap-2">
        <Badge variant="accent">{novena.name[lang]}</Badge>
        <LanguageSwitch lang={lang} onChange={setLang} />
      </div>

      <p className="sr-only" aria-live="polite">
        {novena.name[lang]}. {t.day(day, NOVENA_DAYS)}.
      </p>

      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-primary">{novena.name[lang]}</h1>
        <span className="shrink-0 text-xs text-muted-foreground">{t.day(day, NOVENA_DAYS)}</span>
      </div>

      <div className="flex justify-center gap-1.5" aria-hidden="true">
        {Array.from({ length: NOVENA_DAYS }, (_, i) => i + 1).map((n) => (
          <span
            key={n}
            title={t.dayShort(n)}
            className={cn(
              'h-3 w-3 rounded-full border-2 transition-colors',
              n < day && 'border-accent bg-accent',
              n === day && 'scale-125 border-primary bg-primary/20 ring-2 ring-primary/20',
              n > day && 'border-border bg-background',
            )}
          />
        ))}
      </div>

      <p className="text-sm text-muted-foreground">{novena.intro[lang]}</p>

      <Card>
        <CardContent className="space-y-3 p-5">
          <p className="text-lg leading-relaxed">
            {prayerTokens.map((token, i) =>
              token.wordIndex === null ? (
                token.text
              ) : (
                <span
                  key={i}
                  className={cn(
                    'rounded-sm transition-colors duration-150',
                    spokenWords.has(token.wordIndex) && 'bg-accent/30 font-medium text-primary',
                    !spokenWords.has(token.wordIndex) && voiceEnabled && 'text-muted-foreground',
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

      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-medium">{t.voiceTracking}</p>
              <p className="text-xs text-muted-foreground" role="status">
                {!supported
                  ? t.unsupported
                  : voiceEnabled
                    ? error
                      ? t.notActive
                      : listening
                        ? t.listening
                        : t.allowing
                    : t.off}
              </p>
            </div>
            <Button
              variant={voiceEnabled ? 'default' : 'outline'}
              size="sm"
              onClick={toggleVoice}
              disabled={!supported}
              aria-pressed={voiceEnabled}
              className="shrink-0"
            >
              {voiceEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
              {voiceEnabled ? t.on : t.offLabel}
            </Button>
          </div>

          {voiceEnabled && !error && (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <span
                className={cn(
                  'h-2 w-2 rounded-full',
                  listening ? 'animate-pulse bg-accent' : 'bg-muted-foreground',
                )}
              />
              {t.hint(anchors[0])}
            </p>
          )}

          {voiceEnabled && interim && (
            <p className="truncate text-xs italic text-muted-foreground">“{interim}”</p>
          )}

          {error && (
            <p className="text-xs text-destructive" role="alert">
              {ERROR_MESSAGES[lang][error]}
            </p>
          )}

          <p className="text-[11px] text-muted-foreground">
            {onDevice ? t.privacyOnDevice : t.privacy}
          </p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <Button
          variant="outline"
          size="lg"
          onClick={() => goToDay(day - 1)}
          disabled={day === 1}
        >
          <ChevronLeft className="h-4 w-4" /> {t.back}
        </Button>
        <Button size="lg" onClick={advanceDay}>
          {day >= NOVENA_DAYS ? t.finish : t.next}
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <div className="text-center">
        <Button variant="ghost" size="sm" onClick={onExit}>
          {t.backToPrayers}
        </Button>
      </div>
    </div>
  )
}
