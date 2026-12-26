import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Square, Volume2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { ConfirmDialog, Sheet } from '@/components/ui/dialog'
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
import { useSpeechAdvance } from '@/features/rosary/useSpeechAdvance'
import { VoiceStatus } from '@/features/rosary/VoiceStatus'
import { ModePicker } from '@/features/rosary/ModePicker'
import { readPrayerMode, savePrayerMode, type PrayerMode } from '@/features/rosary/mode'
import { readLargeText, saveLargeText } from '@/features/prayers/largeText'
import { PlayerShell } from '@/features/prayers/PlayerShell'
import { localDate } from '@/features/novena/progress'
import { prayedLongEnough, rosaryEntry } from '@/features/rewards/log'
import { RewardLine } from '@/features/rewards/RewardLine'
import { useRewards, type Recorded } from '@/features/rewards/RewardsProvider'
import { clearProgress, newRun, saveProgress, type RosaryRun } from '@/features/rosary/progress'

type BeadState = 'done' | 'current' | 'upcoming'

function beadState(stepIndex: number, currentIndex: number): BeadState {
  if (stepIndex < currentIndex) return 'done'
  if (stepIndex === currentIndex) return 'current'
  return 'upcoming'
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
    settings: 'Settings',
    howToMove: 'How do you want to move on?',
    timed: 'Moves on by itself.',
    paused: 'Paused',
    reading: 'Reading aloud',
    pause: 'Pause',
    resume: 'Resume',
    language: 'Language',
    done: 'Done',
    restartTitle: 'Start again from the beginning?',
    restartDesc: 'You will lose your place in this Rosary.',
    keepPraying: 'Keep praying',
    largeText: 'Large text',
    listen: 'Listen',
    stopListening: 'Stop',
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
    settings: 'ക്രമീകരണം',
    howToMove: 'എങ്ങനെ മുന്നോട്ട് നീങ്ങണം?',
    timed: 'തനിയെ മുന്നോട്ട് നീങ്ങും.',
    paused: 'നിർത്തിവെച്ചു',
    reading: 'ഉറക്കെ വായിക്കുന്നു',
    pause: 'നിർത്തിവെക്കുക',
    resume: 'തുടരുക',
    language: 'ഭാഷ',
    done: 'ശരി',
    restartTitle: 'തുടക്കം മുതൽ വീണ്ടും തുടങ്ങണോ?',
    restartDesc: 'ഈ ജപമാലയിൽ നിങ്ങൾ എത്തിയ സ്ഥാനം നഷ്ടപ്പെടും.',
    keepPraying: 'പ്രാർത്ഥന തുടരുക',
    largeText: 'വലിയ അക്ഷരങ്ങൾ',
    listen: 'കേൾക്കുക',
    stopListening: 'നിർത്തുക',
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
  run: savedRun,
  controls,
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
  /** The Rosary being continued. Leave out to start a new one. */
  run?: RosaryRun
  /** Extra controls pinned at the bottom, such as the live room buttons. */
  controls?: ReactNode
  onStepChange?: (index: number) => void
}) {
  const t = UI[lang]
  const steps = useMemo(() => buildRosarySteps(mysterySet, lang), [mysterySet, lang])
  const [localIndex, setLocalIndex] = useState(initialIndex)
  const [completed, setCompleted] = useState(false)
  const { record } = useRewards()
  const [run, setRun] = useState(() => savedRun ?? newRun())
  const [reward, setReward] = useState<Recorded | null>(null)
  const [mode, setMode] = useState<PrayerMode>(() => {
    if (readOnly || !persist) return 'tap'
    return readPrayerMode() ?? 'tap'
  })
  const [paused, setPaused] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [confirmRestart, setConfirmRestart] = useState(false)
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

  const voiceMode = mode === 'voice' && allowVoice && !readOnly
  const timedMode = mode === 'timed' && !readOnly
  // Reading aloud pauses both modes, so the app does not hear itself.
  const running = !paused && !speaking && !completed

  const speech = useSpeechAdvance({
    enabled: voiceMode && running && !settingsOpen && !confirmRestart,
    stepId: step.id,
    anchors: step.anchors,
    matchMode: step.matchMode,
    onAdvance: advance,
    lang: speechLang,
    attempt,
  })
  const { supported, heard } = speech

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
    else saveProgress({ mysterySet, index, run })
  }, [readOnly, persist, completed, index, mysterySet, run])

  // Stop reading aloud when the player closes.
  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    }
  }, [])

  // Timed mode: move on after a set time and play a soft chime.
  useEffect(() => {
    if (!timedMode || !running || settingsOpen || confirmRestart) return
    const timer = window.setTimeout(() => {
      playChime()
      advance()
    }, stepDurationMs(step))
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timedMode, running, settingsOpen, confirmRestart, step])

  function goToStep(next: number) {
    if (stepIndex === undefined || stepIndex === null) setLocalIndex(next)
    onStepChange?.(next)
  }

  function advance() {
    if (index >= steps.length - 1) {
      stopSpeaking()
      setCompleted(true)
      clearProgress()
      // Live rooms do not keep a place here. They count the prayer themselves.
      if (persist && prayedLongEnough(run.startedAt)) {
        const result = record(rosaryEntry(run, mysterySet, localDate()))
        if (result?.isNew) setReward(result)
      }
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
    setRun(newRun())
    setReward(null)
    setPaused(false)
    stopSpeaking()
    setDecadeIntentions({})
    clearProgress()
    onStepChange?.(0)
  }

  function changeMode(next: PrayerMode) {
    setMode(next)
    setPaused(false)
    stopSpeaking()
    if (persist) savePrayerMode(next)
    if (next === 'timed') unlockAudio()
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
            <RewardLine kind="rosary" result={reward} />
            <div className="flex flex-col gap-2 pt-2">
              <Button onClick={restart}>
                <RotateCcw className="h-4 w-4" /> {t.prayAgain}
              </Button>
              {onExit && (
                <Button
                  variant="outline"
                  className="h-auto min-h-11 whitespace-normal py-2"
                  onClick={onExit}
                >
                  {t.chooseMystery}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
        {controls}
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

  const footer = (
    <>
      {voiceMode && supported && (paused || speaking) ? (
        <p className="text-sm text-muted-foreground">{speaking ? t.reading : t.paused}</p>
      ) : voiceMode ? (
        <VoiceStatus
          speech={speech}
          hint={step.hint}
          matchMode={step.matchMode}
          onRetry={() => setAttempt((n) => n + 1)}
        />
      ) : timedMode ? (
        <p className="text-sm text-muted-foreground">{speaking ? t.reading : paused ? t.paused : t.timed}</p>
      ) : null}
      {!readOnly && (
        <div className="flex gap-3">
          <Button
            variant="outline"
            size="lg"
            className="px-4"
            onClick={goBack}
            disabled={index === 0}
          >
            {!voiceMode && !timedMode && <ChevronLeft className="h-5 w-5" />} {t.back}
          </Button>
          {((voiceMode && supported) || timedMode) && (
            <Button
              variant="outline"
              size="lg"
              className="px-4"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? t.resume : t.pause}
            >
              {paused ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}
            </Button>
          )}
          <Button size="lg" className="min-w-0 flex-1 px-3" onClick={advance}>
            {isLastStep ? t.finish : step.kind === 'mystery' ? t.beginDecade : t.next}
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>
      )}
      {controls}
    </>
  )

  return (
    <PlayerShell
      onClose={onExit}
      onSettings={() => setSettingsOpen(true)}
      percent={percent}
      scrollKey={step.id}
      footer={footer}
    >
      <p className="sr-only" aria-live="polite">
        {step.title}. {step.subtitle}. {beadLabel}. {t.percent(percent)}
      </p>

      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold leading-snug text-primary">{step.title}</h1>
        <span className="shrink-0 text-sm text-muted-foreground">
          {step.phase === 'opening'
            ? t.opening
            : step.phase === 'closing'
              ? t.closing
              : t.decade((step.decadeIndex ?? 0) + 1)}
        </span>
      </div>
      <p className="!mt-1 text-sm text-muted-foreground">
        {mysteryTitle} · {step.subtitle}
      </p>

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
                state === 'upcoming' && 'border border-input bg-card text-muted-foreground',
              )}
            >
              {m + 1}
            </span>
          )
        })}
      </div>

      <div
        className="flex flex-wrap items-center justify-center gap-2 py-2"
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
                state === 'done' &&
                  (largeText ? 'border-primary bg-primary' : 'border-accent-strong bg-accent'),
                state === 'current' &&
                  (largeText
                    ? 'scale-125 border-primary bg-primary ring-2 ring-primary'
                    : 'scale-125 border-primary bg-primary ring-2 ring-primary/30'),
                state === 'upcoming' && (largeText ? 'border-primary bg-card' : 'border-input bg-card'),
              )}
            />
          )
        })}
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
                  largeText ? 'text-2xl' : kidsMode ? 'text-xl' : 'text-lg',
                  'break-words leading-relaxed',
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
                        !spokenWords.has(token.wordIndex) && voiceMode && supported && 'text-muted-foreground',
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
                  'text-muted-foreground',
                  kidsMode || largeText ? 'text-xl' : 'text-base',
                  'break-words leading-relaxed',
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

      <Sheet open={settingsOpen} onOpenChange={setSettingsOpen} title={t.settings}>
        <div className="space-y-6">
          {!readOnly && (
            <section>
              <h3 className="mb-3 font-medium">{t.howToMove}</h3>
              <ModePicker
                value={mode}
                options={allowVoice ? ['voice', 'tap', 'timed'] : ['tap', 'timed']}
                onChange={changeMode}
              />
              {allowVoice && (
                <p className="mt-3 text-xs text-muted-foreground">
                  {speech.onDevice ? t.privacyOnDevice : t.privacy}
                </p>
              )}
            </section>
          )}
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="large-text" className="text-base">
              {t.largeText}
            </Label>
            <Switch id="large-text" checked={largeText} onCheckedChange={toggleLargeText} />
          </div>
          {!readOnly && (
            <div className="flex items-center justify-between gap-3">
              <span className="font-medium">{t.language}</span>
              <LanguageSwitch lang={lang} onChange={onLangChange} />
            </div>
          )}
          <Button size="lg" className="w-full" onClick={() => setSettingsOpen(false)}>
            {t.done}
          </Button>
          {!readOnly && (
            <Button
              variant="ghost"
              className="w-full text-destructive"
              onClick={() => {
                setSettingsOpen(false)
                setConfirmRestart(true)
              }}
            >
              <RotateCcw className="h-4 w-4" /> {t.restart}
            </Button>
          )}
        </div>
      </Sheet>

      <ConfirmDialog
        open={confirmRestart}
        onOpenChange={setConfirmRestart}
        title={t.restartTitle}
        description={t.restartDesc}
        confirmLabel={t.restart}
        cancelLabel={t.keepPraying}
        onConfirm={restart}
      />
    </PlayerShell>
  )
}
