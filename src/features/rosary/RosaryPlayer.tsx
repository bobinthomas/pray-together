import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Mic, MicOff, RotateCcw, Square, Volume2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { ROSARY_MYSTERIES, type MysterySet } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { playChime, unlockAudio, vibrate } from '@/lib/audio'
import {
  CHILD_NOTES,
  alignSpokenWords,
  buildRosarySteps,
  tokenizePrayerText,
  type RosaryLang,
  type RosaryStep,
} from '@/features/rosary/rosary'
import { useSpeechAdvance, type SpeechErrorCode } from '@/features/rosary/useSpeechAdvance'
import { clearProgress, saveProgress } from '@/features/rosary/progress'

type BeadState = 'done' | 'current' | 'upcoming'

function beadState(stepIndex: number, currentIndex: number): BeadState {
  if (stepIndex < currentIndex) return 'done'
  if (stepIndex === currentIndex) return 'current'
  return 'upcoming'
}

const ERROR_MESSAGES: Record<RosaryLang, Record<SpeechErrorCode, string>> = {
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

const UI = {
  en: {
    opening: 'Opening',
    closing: 'Closing',
    decade: (n: number) => `Decade ${n} of 5`,
    bead: (n: number, total: number) => `Bead ${n} of ${total}`,
    upcoming: (total: number) => `Upcoming beads for this decade: ${total}`,
    percent: (p: number) => `${p}% prayed`,
    mysteryBody:
      'Rest a moment with this mystery. Then pray the Our Father to begin the decade.',
    voiceTracking: 'Voice tracking',
    quietTracking: 'Quiet mode',
    quietHint: 'Moves on after a set time with a soft chime.',
    largeText: 'Large text',
    listen: 'Listen',
    stopListening: 'Stop',
    unsupported: 'Not available in this browser. Tap Next to advance.',
    notActive: 'Voice tracking is not active. Tap Next, or turn it off and on.',
    listening:
      'Listening. Words highlight as you speak, and the screen moves on when the prayer ends.',
    allowing: 'Allow microphone access if your browser asks…',
    off: 'Off. Tap Next to advance, or turn voice tracking on.',
    on: 'On',
    offLabel: 'Off',
    hintStart: (hint: string) => `Say “${hint}” to begin the mystery.`,
    hintEnd: (hint: string) => `Say “${hint}” to finish this prayer.`,
    privacy:
      "Voice uses your browser's speech service. The app does not record or store your audio.",
    privacyOnDevice: 'Voice is recognized on this device. The app does not record or store your audio.',
    intention: 'Intention:',
    intentionLabel: 'Pray for (this decade)',
    intentionPlaceholder: 'Optional',
    back: 'Back',
    next: 'Next',
    finish: 'Finish',
    beginDecade: 'Begin decade',
    restart: 'Restart',
    complete: 'Rosary complete',
    peace: 'Peace be with you',
    prayed: (title: string) => `You prayed the ${title.toLowerCase()}.`,
    prayAgain: 'Pray again',
    chooseMystery: 'Choose another mystery',
  },
  ml: {
    opening: 'ആരംഭം',
    closing: 'സമാപനം',
    decade: (n: number) => `ദശകം ${n} / 5`,
    bead: (n: number, total: number) => `മണി ${n} / ${total}`,
    upcoming: (total: number) => `ഈ ദശകത്തിലെ വരാനുള്ള മണികൾ: ${total}`,
    percent: (p: number) => `${p}% പ്രാർത്ഥിച്ചു`,
    mysteryBody:
      'ഈ രഹസ്യത്തെക്കുറിച്ച് ഒരു നിമിഷം ധ്യാനിക്കുക. പിന്നെ ദശകം തുടങ്ങാൻ സ്വർഗ്ഗസ്ഥനായ ഞങ്ങളുടെ പിതാവിനെ ചൊല്ലുക.',
    voiceTracking: 'ശബ്ദ ട്രാക്കിംഗ്',
    quietTracking: 'നിശ്ശബ്ദ മോഡ്',
    quietHint: 'സമയം കഴിയുമ്പോൾ മൃദുവായ ശബ്ദത്തോടെ അടുത്ത ഘട്ടത്തിലേക്ക് നീങ്ങും.',
    largeText: 'വലിയ അക്ഷരങ്ങൾ',
    listen: 'കേൾക്കുക',
    stopListening: 'നിർത്തുക',
    unsupported: 'ഈ ബ്രൗസറിൽ ലഭ്യമല്ല. മുന്നോട്ട് പോകാൻ അടുത്തത് അമർത്തുക.',
    notActive:
      'ശബ്ദ ട്രാക്കിംഗ് നിലവിൽ ഇല്ല. അടുത്തത് അമർത്തുക, അല്ലെങ്കിൽ ഓഫ് ചെയ്ത് വീണ്ടും ഓൺ ചെയ്യുക.',
    listening:
      'കേൾക്കുന്നു. നിങ്ങൾ സംസാരിക്കുമ്പോൾ വാക്കുകൾ തെളിയും. പ്രാർത്ഥന കഴിയുമ്പോൾ അടുത്ത ഘട്ടത്തിലേക്ക് നീങ്ങും.',
    allowing: 'ബ്രൗസർ ചോദിച്ചാൽ മൈക്രോഫോണിന് അനുമതി നൽകുക…',
    off: 'ഓഫ്. മുന്നോട്ട് പോകാൻ അടുത്തത് അമർത്തുക, അല്ലെങ്കിൽ ശബ്ദ ട്രാക്കിംഗ് ഓൺ ചെയ്യുക.',
    on: 'ഓൺ',
    offLabel: 'ഓഫ്',
    hintStart: (hint: string) => `ഈ രഹസ്യം തുടങ്ങാൻ “${hint}” എന്ന് പറയുക.`,
    hintEnd: (hint: string) => `ഈ പ്രാർത്ഥന തീർക്കാൻ “${hint}” എന്ന് പറയുക.`,
    privacy:
      'ശബ്ദം ബ്രൗസറിന്റെ സ്പീച്ച് സേവനം ഉപയോഗിക്കുന്നു. ഈ ആപ്പ് നിങ്ങളുടെ ഓഡിയോ റെക്കോർഡ് ചെയ്യുന്നില്ല, സൂക്ഷിക്കുന്നില്ല.',
    privacyOnDevice:
      'ശബ്ദം ഈ ഉപകരണത്തിൽ തന്നെ തിരിച്ചറിയുന്നു. ഈ ആപ്പ് നിങ്ങളുടെ ഓഡിയോ റെക്കോർഡ് ചെയ്യുന്നില്ല, സൂക്ഷിക്കുന്നില്ല.',
    intention: 'ഉദ്ദേശ്യം:',
    intentionLabel: 'ഈ ദശകത്തിന്റെ ഉദ്ദേശ്യം',
    intentionPlaceholder: 'നിർബന്ധമില്ല',
    back: 'പിന്നോട്ട്',
    next: 'അടുത്തത്',
    finish: 'പൂർത്തിയാക്കുക',
    beginDecade: 'ദശകം തുടങ്ങുക',
    restart: 'വീണ്ടും തുടങ്ങുക',
    complete: 'ജപമാല പൂർത്തിയായി',
    peace: 'സമാധാനം നിങ്ങളോടുകൂടെ',
    prayed: (title: string) => `${title} പ്രാർത്ഥിച്ചു.`,
    prayAgain: 'വീണ്ടും പ്രാർത്ഥിക്കുക',
    chooseMystery: 'മറ്റൊരു രഹസ്യം തിരഞ്ഞെടുക്കുക',
  },
} as const

const LARGE_TEXT_KEY = 'rosary-large-text'

function readLargeText(): boolean {
  try {
    return localStorage.getItem(LARGE_TEXT_KEY) === '1'
  } catch {
    return false
  }
}

function saveLargeText(value: boolean) {
  try {
    localStorage.setItem(LARGE_TEXT_KEY, value ? '1' : '0')
  } catch {
    // Storage is not available.
  }
}

/** Rough time needed to say the prayer aloud, at about 2 words per second. */
function stepDurationMs(step: RosaryStep): number {
  if (!step.prayer) return 8000
  const words = step.prayer.text.split(/\s+/).length
  return Math.max(5000, words * 450 + 2500)
}

function useWakeLock() {
  useEffect(() => {
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> }
    }
    let sentinel: { release: () => Promise<void> } | null = null
    let mounted = true
    async function request() {
      if (!nav.wakeLock) return
      try {
        const lock = await nav.wakeLock.request('screen')
        if (!mounted) {
          void lock.release()
          return
        }
        sentinel = lock
      } catch {
        // The browser did not allow the wake lock.
      }
    }
    function onVisibility() {
      if (document.visibilityState === 'visible') void request()
    }
    void request()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      mounted = false
      document.removeEventListener('visibilitychange', onVisibility)
      if (sentinel) void sentinel.release()
    }
  }, [])
}

export function RosaryPlayer({
  mysterySet,
  lang,
  onLangChange,
  onExit,
  initialIndex = 0,
  stepIndex,
  readOnly = false,
  allowVoice = true,
  kidsMode = false,
  persist = true,
  onStepChange,
}: {
  mysterySet: MysterySet
  lang: RosaryLang
  onLangChange: (lang: RosaryLang) => void
  onExit?: () => void
  initialIndex?: number
  /** When set, the player follows this step index (shared prayer). */
  stepIndex?: number | null
  readOnly?: boolean
  allowVoice?: boolean
  kidsMode?: boolean
  /** Save the bead position for "Continue" on the prayer page. */
  persist?: boolean
  onStepChange?: (index: number) => void
}) {
  const t = UI[lang]
  const steps = useMemo(() => buildRosarySteps(mysterySet, lang), [mysterySet, lang])
  const [localIndex, setLocalIndex] = useState(initialIndex)
  const [completed, setCompleted] = useState(false)
  const [voiceEnabled, setVoiceEnabled] = useState(false)
  const [quietMode, setQuietMode] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [largeText, setLargeText] = useState(readLargeText)
  const [decadeIntentions, setDecadeIntentions] = useState<Record<number, string>>({})

  const index = stepIndex ?? localIndex
  const step = steps[index]
  const mysteries = ROSARY_MYSTERIES[mysterySet]
  const mysteryTitle = lang === 'ml' ? mysteries.titleMl : mysteries.title
  const speechLang = lang === 'ml' ? 'ml-IN' : 'en-IN'
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window
  const childNote =
    kidsMode && step.mysteryIndex !== null ? CHILD_NOTES[lang][mysterySet][step.mysteryIndex] : null

  const { supported, listening, interim, heard, error, onDevice } = useSpeechAdvance({
    enabled: voiceEnabled && !completed && allowVoice && !readOnly,
    stepId: step.id,
    anchors: step.anchors,
    matchMode: step.matchMode,
    onAdvance: advance,
    lang: speechLang,
  })

  const prayerTokens = useMemo(
    () => (step.prayer ? tokenizePrayerText(step.prayer.text) : []),
    [step.prayer],
  )
  const spokenWords = useMemo(() => alignSpokenWords(prayerTokens, heard), [prayerTokens, heard])

  useWakeLock()

  // Keep the bead position so the user can continue after a reload or a visit.
  useEffect(() => {
    if (readOnly || !persist) return
    if (completed || index === 0) clearProgress()
    else saveProgress({ mysterySet, index })
  }, [readOnly, persist, completed, index, mysterySet])

  // Stop reading aloud when the player closes.
  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    }
  }, [])

  // Quiet mode: move on after a set time and play a soft chime.
  useEffect(() => {
    if (!quietMode || completed || readOnly) return
    const timer = window.setTimeout(() => {
      playChime()
      advance()
    }, stepDurationMs(step))
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quietMode, completed, readOnly, step])

  function goToStep(next: number) {
    if (stepIndex === undefined || stepIndex === null) setLocalIndex(next)
    onStepChange?.(next)
  }

  function advance() {
    if (index >= steps.length - 1) {
      setCompleted(true)
      setVoiceEnabled(false)
      setQuietMode(false)
      clearProgress()
      return
    }
    vibrate()
    stopSpeaking()
    goToStep(index + 1)
  }

  function goBack() {
    if (index > 0) {
      stopSpeaking()
      goToStep(index - 1)
    }
  }

  function stopSpeaking() {
    setSpeaking(false)
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }

  function restart() {
    setLocalIndex(0)
    setCompleted(false)
    setVoiceEnabled(false)
    setQuietMode(false)
    stopSpeaking()
    setDecadeIntentions({})
    clearProgress()
    onStepChange?.(0)
  }

  function toggleVoice() {
    const next = !voiceEnabled
    setVoiceEnabled(next)
    if (next) {
      setQuietMode(false)
      setSpeaking(false)
      if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    }
  }

  function toggleQuiet() {
    const next = !quietMode
    setQuietMode(next)
    if (next) {
      setVoiceEnabled(false)
      setSpeaking(false)
      if ('speechSynthesis' in window) window.speechSynthesis.cancel()
      unlockAudio()
    }
  }

  function toggleLargeText() {
    const next = !largeText
    setLargeText(next)
    saveLargeText(next)
  }

  function toggleListen() {
    if (!ttsSupported) return
    const synth = window.speechSynthesis
    if (speaking) {
      synth.cancel()
      setSpeaking(false)
      return
    }
    synth.cancel()
    setVoiceEnabled(false)
    setQuietMode(false)
    const text = step.prayer ? step.prayer.text : `${step.title}. ${t.mysteryBody}`
    const utterance = new SpeechSynthesisUtterance(text)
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
            <h1 className="text-2xl font-semibold text-primary">{t.peace}</h1>
            <p className="text-sm text-muted-foreground">{t.prayed(mysteryTitle)}</p>
            <div className="flex flex-col gap-2 pt-2">
              <Button onClick={restart}>
                <RotateCcw className="h-4 w-4" /> {t.prayAgain}
              </Button>
              {onExit && (
                <Button variant="outline" onClick={onExit}>
                  {t.chooseMystery}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Beads shown for the current part of the Rosary.
  const beadSteps = steps
    .map((s, i) => ({ step: s, index: i }))
    .filter(({ step: s }) =>
      step.phase === 'decade'
        ? s.phase === 'decade' && s.decadeIndex === step.decadeIndex && s.kind !== 'mystery'
        : s.phase === step.phase,
    )
  const currentBeadPosition = beadSteps.findIndex(({ index: i }) => i === index) + 1
  const beadLabel =
    currentBeadPosition > 0
      ? t.bead(currentBeadPosition, beadSteps.length)
      : t.upcoming(beadSteps.length)
  const percent = Math.round((index / (steps.length - 1)) * 100)
  const isLastStep = index >= steps.length - 1
  const intention =
    step.prayer && step.decadeIndex !== null ? decadeIntentions[step.decadeIndex]?.trim() : ''

  function mysteryMarkerState(m: number): BeadState {
    if (step.mysteryIndex === null) return step.phase === 'closing' ? 'done' : 'upcoming'
    if (m < step.mysteryIndex) return 'done'
    if (m === step.mysteryIndex) return 'current'
    return 'upcoming'
  }

  return (
    <div className="space-y-4 px-4 py-6">
      <div className="flex items-center justify-between gap-2">
        <Badge variant="accent">{mysteryTitle}</Badge>
        {!readOnly && (
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={largeText ? 'default' : 'outline'}
              className="h-7 px-2 text-xs"
              aria-pressed={largeText}
              aria-label={t.largeText}
              onClick={toggleLargeText}
            >
              Aa
            </Button>
            <LanguageSwitch lang={lang} onChange={onLangChange} />
          </div>
        )}
      </div>

      <p className="sr-only" aria-live="polite">
        {step.title}. {step.subtitle}. {beadLabel}
      </p>

      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-primary">{step.title}</h1>
        <span className="shrink-0 text-xs text-muted-foreground">
          {step.phase === 'opening'
            ? t.opening
            : step.phase === 'closing'
              ? t.closing
              : t.decade((step.decadeIndex ?? 0) + 1)}
        </span>
      </div>
      <p className="text-sm text-muted-foreground">{step.subtitle}</p>

      <div className="flex justify-center gap-2" aria-hidden="true">
        {mysteries.mysteries.map((name, m) => {
          const state = mysteryMarkerState(m)
          return (
            <span
              key={name}
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-full text-xs font-medium transition-colors',
                state === 'done' && 'bg-accent text-accent-foreground',
                state === 'current' && 'bg-primary text-primary-foreground',
                state === 'upcoming' && 'bg-muted text-muted-foreground',
              )}
            >
              {m + 1}
            </span>
          )
        })}
      </div>

      <div
        className="flex flex-wrap items-center justify-center gap-2.5 py-2"
        role="img"
        aria-label={beadLabel}
      >
        {beadSteps.map(({ step: s, index: i }) => {
          const state = beadState(i, index)
          const large = s.kind === 'ourFather'
          return (
            <span
              key={s.id}
              title={s.title}
              className={cn(
                'rounded-full border-2 transition-all duration-300',
                large ? 'h-6 w-6' : 'h-4 w-4',
                largeText && 'border-[3px]',
                state === 'done' && (largeText ? 'border-primary bg-primary' : 'border-accent bg-accent'),
                state === 'current' &&
                  (largeText
                    ? 'scale-125 border-primary bg-primary ring-2 ring-primary'
                    : 'scale-125 border-primary bg-primary/20 ring-2 ring-primary/20'),
                state === 'upcoming' && (largeText ? 'border-primary bg-background' : 'border-border bg-background'),
              )}
            />
          )
        })}
      </div>

      <div className="space-y-1">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-accent transition-all duration-500"
            style={{ width: `${percent}%` }}
          />
        </div>
        <p className="text-right text-xs text-muted-foreground">{t.percent(percent)}</p>
      </div>

      <Card>
        <CardContent className="space-y-3 p-5">
          {step.prayer ? (
            <>
              {intention && (
                <p className="text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">{t.intention}</span> {intention}
                </p>
              )}
              <p
                className={cn(
                  'leading-relaxed',
                  largeText ? 'text-2xl' : kidsMode ? 'text-xl' : 'text-lg',
                )}
              >
                {prayerTokens.map((token, i) =>
                  token.wordIndex === null ? (
                    token.text
                  ) : (
                    <span
                      key={i}
                      className={cn(
                        'rounded-sm transition-colors duration-150',
                        spokenWords.has(token.wordIndex) &&
                          'bg-accent/30 font-medium text-primary',
                        !spokenWords.has(token.wordIndex) && voiceEnabled && 'text-muted-foreground',
                      )}
                    >
                      {token.text}
                    </span>
                  ),
                )}
              </p>
              {!readOnly && ttsSupported && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-pressed={speaking}
                  onClick={toggleListen}
                >
                  {speaking ? <Square className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  {speaking ? t.stopListening : t.listen}
                </Button>
              )}
            </>
          ) : (
            <>
              <p
                className={cn(
                  'leading-relaxed text-muted-foreground',
                  kidsMode || largeText ? 'text-xl' : 'text-base',
                )}
              >
                <span className="font-medium text-foreground">{step.title}.</span>{' '}
                {childNote ?? t.mysteryBody}
              </p>
              {!readOnly && step.decadeIndex !== null && (
                <div className="space-y-1">
                  <Label htmlFor="decade-intention" className="text-sm">
                    {t.intentionLabel}
                  </Label>
                  <Input
                    id="decade-intention"
                    value={decadeIntentions[step.decadeIndex] ?? ''}
                    placeholder={t.intentionPlaceholder}
                    maxLength={120}
                    onChange={(e) =>
                      setDecadeIntentions((prev) => ({
                        ...prev,
                        [step.decadeIndex as number]: e.target.value,
                      }))
                    }
                  />
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {!readOnly && (
        <Card>
          <CardContent className="space-y-3 p-4">
            {allowVoice && (
              <>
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
                    {step.matchMode === 'start' ? t.hintStart(step.hint) : t.hintEnd(step.hint)}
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
              </>
            )}

            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-medium">{t.quietTracking}</p>
                <p className="text-xs text-muted-foreground">{t.quietHint}</p>
              </div>
              <Button
                variant={quietMode ? 'default' : 'outline'}
                size="sm"
                onClick={toggleQuiet}
                aria-pressed={quietMode}
                className="shrink-0"
              >
                {quietMode ? t.on : t.offLabel}
              </Button>
            </div>

            {allowVoice && (
              <p className="text-[11px] text-muted-foreground">
                {onDevice ? t.privacyOnDevice : t.privacy}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {!readOnly && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" size="lg" onClick={goBack} disabled={index === 0}>
              <ChevronLeft className="h-4 w-4" /> {t.back}
            </Button>
            <Button size="lg" onClick={advance}>
              {isLastStep ? t.finish : step.kind === 'mystery' ? t.beginDecade : t.next}
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="text-center">
            <Button variant="ghost" size="sm" onClick={restart}>
              <RotateCcw className="h-3.5 w-3.5" /> {t.restart}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
