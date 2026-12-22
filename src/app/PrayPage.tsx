import { useMemo, useState } from 'react'
import { Mic, Play } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { MYSTERY_ORDER, ROSARY_MYSTERIES, type MysterySet } from '@/lib/constants'
import { useLang } from '@/lib/language'
import { buildRosarySteps, getTodayMysterySet } from '@/features/rosary/rosary'
import { readProgress } from '@/features/rosary/progress'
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
    intro: 'The screen follows your voice and moves to the next bead when you finish each prayer.',
    today: "Today's mysteries",
    prayNow: 'Pray now',
    choose: 'Choose another set of mysteries',
    continueTitle: 'Continue where you left off',
    continueBtn: 'Continue',
    stepOf: (step: number, total: number) => `Step ${step} of ${total}`,
    kids: "Children's mode",
    novenas: 'Novenas',
    novenasIntro: 'Pray a novena on nine days, alone or with your group.',
  },
  ml: {
    solo: 'ഏകാന്ത പ്രാർത്ഥന',
    title: 'ജപമാല ചൊല്ലുക',
    intro:
      'നിങ്ങളുടെ ശബ്ദം അനുസരിച്ച് സ്ക്രീൻ മുന്നോട്ട് പോകും. ഓരോ പ്രാർത്ഥനയും കഴിയുമ്പോൾ അടുത്ത മണിയിലേക്ക് നീങ്ങും.',
    today: 'ഇന്നത്തെ രഹസ്യങ്ങൾ',
    prayNow: 'ഇപ്പോൾ പ്രാർത്ഥിക്കുക',
    choose: 'മറ്റൊരു രഹസ്യക്കൂട്ടം തിരഞ്ഞെടുക്കുക',
    continueTitle: 'നിർത്തിയിടത്ത് നിന്ന് തുടരുക',
    continueBtn: 'തുടരുക',
    stepOf: (step: number, total: number) => `ഘട്ടം ${step} / ${total}`,
    kids: 'കുട്ടികളുടെ മോഡ്',
    novenas: 'നൊവേനകൾ',
    novenasIntro: 'ഒമ്പത് ദിവസം ഒരു നൊവേന ചൊല്ലുക. ഒറ്റയ്ക്കോ ഗ്രൂപ്പിനൊപ്പമോ.',
  },
} as const

export function PrayPage() {
  const [lang, setLang] = useLang()
  const [selected, setSelected] = useState<{ set: MysterySet; startIndex: number } | null>(null)
  const [selectedNovena, setSelectedNovena] = useState<NovenaContent | null>(null)
  const [resume, setResume] = useState(readProgress)
  const [kidsMode, setKidsMode] = useState(readKidsMode)
  const today = getTodayMysterySet()
  const t = UI[lang]
  const todayMysteries = ROSARY_MYSTERIES[today]
  const todayTitle = lang === 'ml' ? todayMysteries.titleMl : todayMysteries.title
  const todayNames = lang === 'ml' ? todayMysteries.mysteriesMl : todayMysteries.mysteries
  const totalSteps = buildRosarySteps(today, lang).length
  const novenas = useMemo(() => {
    const chosen = loadPrayerChoices()
    return [...NOVENAS].sort(
      (a, b) => Number(chosen.includes(b.id)) - Number(chosen.includes(a.id)),
    )
  }, [])

  function toggleKids() {
    const next = !kidsMode
    setKidsMode(next)
    saveKidsMode(next)
  }

  if (selectedNovena) {
    return <NovenaPlayer novena={selectedNovena} onExit={() => setSelectedNovena(null)} />
  }

  if (selected) {
    return (
      <RosaryPlayer
        mysterySet={selected.set}
        lang={lang}
        onLangChange={setLang}
        initialIndex={selected.startIndex}
        kidsMode={kidsMode}
        onExit={() => {
          setSelected(null)
          setResume(readProgress())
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
              onClick={() => {
                setSelected({ set: resume.mysterySet, startIndex: resume.index })
                setResume(null)
              }}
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
          <Button size="lg" className="w-full" onClick={() => setSelected({ set: today, startIndex: 0 })}>
            <Mic className="h-4 w-4" /> {t.prayNow}
          </Button>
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
            onClick={() => setSelected({ set, startIndex: 0 })}
          >
            {lang === 'ml' ? ROSARY_MYSTERIES[set].titleMl : ROSARY_MYSTERIES[set].title}
          </Button>
        ))}
      </div>

      <h2 className="mb-2 mt-8 font-medium">{t.novenas}</h2>
      <p className="mb-3 text-sm text-muted-foreground">{t.novenasIntro}</p>
      <div className="grid grid-cols-2 gap-3">
        {novenas.map((novena) => (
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
    </div>
  )
}
