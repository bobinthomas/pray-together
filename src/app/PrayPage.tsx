import { useMemo, useState } from 'react'
import { Play } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Sheet } from '@/components/ui/dialog'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { MYSTERY_ORDER, ROSARY_MYSTERIES, type MysterySet } from '@/lib/constants'
import { useLang } from '@/lib/language'
import { unlockAudio } from '@/lib/audio'
import { unlockSpeech } from '@/lib/readAloud'
import { ModePicker } from '@/features/rosary/ModePicker'
import {
  MODE_LABELS,
  readPrayerMode,
  savePrayerMode,
  type PrayerMode,
} from '@/features/rosary/mode'
import { buildRosarySteps, getTodayMysterySet } from '@/features/rosary/rosary'
import { readProgress, type RosaryRun } from '@/features/rosary/progress'
import { RosaryPlayer } from '@/features/rosary/RosaryPlayer'
import { NOVENAS, loadPrayerChoices, type NovenaContent } from '@/features/prayers/catalog'
import { NovenaPlayer } from '@/features/novena/NovenaPlayer'

const KIDS_KEY = 'rosary-kids'

function readKidsMode(): boolean {
  try {
    return localStorage.getItem(KIDS_KEY) === '1'
  } catch {
    return false
  }
}

function saveKidsMode(value: boolean) {
  try {
    localStorage.setItem(KIDS_KEY, value ? '1' : '0')
  } catch {
    // Storage is not available.
  }
}

const UI = {
  en: {
    solo: 'Solo prayer',
    title: 'Pray the Rosary',
    intro: 'Pray at your own pace. The app keeps your place on the beads.',
    howToMove: 'How do you want to move on?',
    howToMoveDesc: 'You can change this at any time in Settings.',
    change: 'Change',
    today: "Today's mysteries",
    prayNow: 'Pray now',
    choose: 'Choose another set of mysteries',
    continueTitle: 'Continue where you left off',
    continueBtn: 'Continue',
    stepOf: (step: number, total: number) => `Step ${step} of ${total}`,
    kids: "Children's mode",
    yourPrayers: 'Your prayers',
    morePrayers: 'More prayers',
    novenasIntro: 'Pray a novena on nine days, on your own.',
  },
  ml: {
    solo: 'ഏകാന്ത പ്രാർത്ഥന',
    title: 'ജപമാല ചൊല്ലുക',
    intro: 'നിങ്ങളുടെ വേഗത്തിൽ പ്രാർത്ഥിക്കുക. മണികളിൽ നിങ്ങളുടെ സ്ഥാനം ആപ്പ് ഓർത്തുവെക്കും.',
    howToMove: 'എങ്ങനെ മുന്നോട്ട് നീങ്ങണം?',
    howToMoveDesc: 'ഇത് എപ്പോൾ വേണമെങ്കിലും ക്രമീകരണത്തിൽ മാറ്റാം.',
    change: 'മാറ്റുക',
    today: 'ഇന്നത്തെ രഹസ്യങ്ങൾ',
    prayNow: 'ഇപ്പോൾ പ്രാർത്ഥിക്കുക',
    choose: 'മറ്റൊരു രഹസ്യക്കൂട്ടം തിരഞ്ഞെടുക്കുക',
    continueTitle: 'നിർത്തിയിടത്ത് നിന്ന് തുടരുക',
    continueBtn: 'തുടരുക',
    stepOf: (step: number, total: number) => `ഘട്ടം ${step} / ${total}`,
    kids: 'കുട്ടികളുടെ മോഡ്',
    yourPrayers: 'നിങ്ങളുടെ പ്രാർത്ഥനകൾ',
    morePrayers: 'കൂടുതൽ പ്രാർത്ഥനകൾ',
    novenasIntro: 'ഒമ്പത് ദിവസം ഒരു നൊവേന ചൊല്ലുക. ഒറ്റയ്ക്ക് പ്രാർത്ഥിക്കുക.',
  },
} as const

interface RosaryStart {
  set: MysterySet
  startIndex: number
  /** Set when an unfinished Rosary is continued. */
  run?: RosaryRun
}

export function PrayPage() {
  const [lang, setLang] = useLang()
  const [selected, setSelected] = useState<RosaryStart | null>(null)
  const [mode, setMode] = useState(readPrayerMode)
  const [modeSheetOpen, setModeSheetOpen] = useState(false)
  /** Rosary waiting for the first "how do you want to move on?" answer. */
  const [pendingStart, setPendingStart] = useState<RosaryStart | null>(null)
  const [selectedNovena, setSelectedNovena] = useState<NovenaContent | null>(null)
  const [resume, setResume] = useState(readProgress)
  const [kidsMode, setKidsMode] = useState(readKidsMode)
  const today = getTodayMysterySet()
  const t = UI[lang]
  const todayMysteries = ROSARY_MYSTERIES[today]
  const todayTitle = lang === 'ml' ? todayMysteries.titleMl : todayMysteries.title
  const todayNames = lang === 'ml' ? todayMysteries.mysteriesMl : todayMysteries.mysteries
  const totalSteps = buildRosarySteps(today, lang).length
  const { yourNovenas, moreNovenas } = useMemo(() => {
    const chosen = loadPrayerChoices()
    return {
      yourNovenas: NOVENAS.filter((n) => chosen.includes(n.id)),
      moreNovenas: NOVENAS.filter((n) => !chosen.includes(n.id)),
    }
  }, [])

  function novenaGrid(list: NovenaContent[]) {
    return (
      <div className="grid grid-cols-2 gap-3">
        {list.map((novena) => (
          <Button
            key={novena.id}
            variant="outline"
            className="h-auto whitespace-normal break-words py-3 text-center leading-snug"
            onClick={() => setSelectedNovena(novena)}
          >
            {novena.name[lang]}
          </Button>
        ))}
      </div>
    )
  }

  function start(next: RosaryStart) {
    if (!mode) {
      setPendingStart(next)
      setModeSheetOpen(true)
      return
    }
    // Sound can only be unlocked during a tap.
    if (mode === 'timed') unlockAudio()
    if (mode === 'read') unlockSpeech()
    setSelected(next)
  }

  function chooseMode(next: PrayerMode) {
    setMode(next)
    savePrayerMode(next)
    setModeSheetOpen(false)
    if (pendingStart) {
      if (next === 'timed') unlockAudio()
      if (next === 'read') unlockSpeech()
      setSelected(pendingStart)
      setPendingStart(null)
    }
  }

  function toggleKids() {
    const next = !kidsMode
    setKidsMode(next)
    saveKidsMode(next)
  }

  if (selectedNovena) {
    return <NovenaPlayer novena={selectedNovena} onExit={() => {
          setSelectedNovena(null)
          setMode(readPrayerMode())
        }} />
  }

  if (selected) {
    return (
      <RosaryPlayer
        mysterySet={selected.set}
        lang={lang}
        onLangChange={setLang}
        initialIndex={selected.startIndex}
        run={selected.run}
        kidsMode={kidsMode}
        onExit={() => {
          setSelected(null)
          setResume(readProgress())
          setMode(readPrayerMode())
        }}
      />
    )
  }

  const resumeTitle = resume
    ? lang === 'ml'
      ? ROSARY_MYSTERIES[resume.mysterySet].titleMl
      : ROSARY_MYSTERIES[resume.mysterySet].title
    : ''

  return (
    <div className="px-4 py-6">
      <header className="mb-6">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">{t.solo}</p>
          <LanguageSwitch lang={lang} onChange={setLang} />
        </div>
        <h1 className="text-2xl font-semibold text-primary">{t.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t.intro}</p>
      </header>

      {resume && (
        <Card className="mb-6">
          <CardContent className="space-y-3 p-5">
            <div>
              <p className="font-medium">{t.continueTitle}</p>
              <p className="text-sm text-muted-foreground">
                {resumeTitle} · {t.stepOf(resume.index + 1, totalSteps)}
              </p>
            </div>
            <Button
              size="lg"
              className="w-full"
              onClick={() => start({ set: resume.mysterySet, startIndex: resume.index, run: resume.run })}
            >
              <Play className="h-4 w-4" /> {t.continueBtn}
            </Button>
          </CardContent>
        </Card>
      )}

      <Card className="mb-6">
        <CardContent className="space-y-4 p-5">
          <Badge variant="accent">{t.today}</Badge>
          <p className="text-xl font-medium text-primary">{todayTitle}</p>
          <div className="space-y-1">
            {todayNames.map((mystery, i) => (
              <p key={mystery} className="text-sm text-muted-foreground">
                {i + 1}. {mystery}
              </p>
            ))}
          </div>
          <Button size="lg" className="w-full" variant={resume ? 'outline' : 'default'} onClick={() => start({ set: today, startIndex: 0 })}>
            <Play className="h-4 w-4" /> {t.prayNow}
          </Button>
          {mode && (
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="text-muted-foreground">{MODE_LABELS[lang][mode]}</span>
              <Button variant="ghost" size="sm" onClick={() => setModeSheetOpen(true)}>
                {t.change}
              </Button>
            </div>
          )}
          <Button
            type="button"
            size="sm"
            variant={kidsMode ? 'default' : 'outline'}
            aria-pressed={kidsMode}
            onClick={toggleKids}
          >
            {t.kids}
          </Button>
        </CardContent>
      </Card>

      <h2 className="mb-3 font-medium">{t.choose}</h2>
      <div className="grid grid-cols-2 gap-3">
        {MYSTERY_ORDER.map((set) => (
          <Button
            key={set}
            variant="outline"
            className="h-auto whitespace-normal break-words py-3 text-center leading-snug"
            onClick={() => start({ set, startIndex: 0 })}
          >
            {lang === 'ml' ? ROSARY_MYSTERIES[set].titleMl : ROSARY_MYSTERIES[set].title}
          </Button>
        ))}
      </div>

      <p className="mb-2 mt-8 text-sm text-muted-foreground">{t.novenasIntro}</p>
      {yourNovenas.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 font-medium">{t.yourPrayers}</h2>
          {novenaGrid(yourNovenas)}
        </section>
      )}
      {moreNovenas.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 font-medium">{t.morePrayers}</h2>
          {novenaGrid(moreNovenas)}
        </section>
      )}

      <Sheet
        open={modeSheetOpen}
        onOpenChange={(open) => {
          setModeSheetOpen(open)
          if (!open) setPendingStart(null)
        }}
        title={t.howToMove}
        description={t.howToMoveDesc}
      >
        <ModePicker value={mode} options={['voice', 'tap', 'read', 'timed']} onChange={chooseMode} />
      </Sheet>
    </div>
  )
}
