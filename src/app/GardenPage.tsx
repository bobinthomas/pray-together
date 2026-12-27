import type { ComponentType } from 'react'
import { Check } from 'lucide-react'
import { Link, Navigate } from 'react-router-dom'
import { BackLink } from '@/components/BackLink'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { EmptyState, LoadingSpinner } from '@/components/ui/loading'
import { localDate } from '@/features/novena/progress'
import { countText } from '@/features/rewards/counts'
import { DeleteHistory } from '@/features/rewards/DeleteHistory'
import { Candle, Rose } from '@/features/rewards/Drawings'
import { byMonth, milestones, weekDays } from '@/features/rewards/log'
import { MILESTONE_TEXT } from '@/features/rewards/milestoneText'
import { useRewards } from '@/features/rewards/RewardsProvider'
import { useLang } from '@/lib/language'
import { cn } from '@/lib/utils'

const UI = {
  en: {
    title: 'My garden',
    intro: 'A rose for every Rosary, a candle for every novena day. Only you can see this.',
    week: 'This week',
    days: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
    dayNames: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    prayed: 'prayed',
    milestones: 'Milestones',
    toCome: 'Still to come',
    emptyTitle: 'Your garden is ready',
    emptyDesc: 'Finish a Rosary to plant your first rose.',
    pray: 'Pray now',
    offline:
      'Your whole garden could not be loaded. This shows what is on this phone. The rest will appear when you are connected.',
    offTitle: 'Your garden is turned off',
    offDesc: 'New prayers are not being saved. You can turn it on in Profile.',
    profile: 'Open Profile',
  },
  ml: {
    title: 'എന്റെ പൂന്തോട്ടം',
    intro:
      'ഓരോ ജപമാലയ്ക്കും ഒരു റോസാപ്പൂ, ഓരോ നൊവേന ദിവസത്തിനും ഒരു തിരി. ഇത് നിങ്ങൾക്ക് മാത്രമേ കാണാനാകൂ.',
    week: 'ഈ ആഴ്ച',
    days: ['ഞാ', 'തി', 'ചൊ', 'ബു', 'വ്യാ', 'വെ', 'ശ'],
    dayNames: ['ഞായർ', 'തിങ്കൾ', 'ചൊവ്വ', 'ബുധൻ', 'വ്യാഴം', 'വെള്ളി', 'ശനി'],
    prayed: 'പ്രാർത്ഥിച്ചു',
    milestones: 'നാഴികക്കല്ലുകൾ',
    toCome: 'ഇനി വരാനുള്ളത്',
    emptyTitle: 'നിങ്ങളുടെ പൂന്തോട്ടം തയ്യാറാണ്',
    emptyDesc: 'ആദ്യ റോസാപ്പൂവിനായി ഒരു ജപമാല പൂർത്തിയാക്കുക.',
    pray: 'ഇപ്പോൾ പ്രാർത്ഥിക്കുക',
    offline:
      'പൂന്തോട്ടം മുഴുവൻ ലഭിച്ചില്ല. ഈ ഫോണിലുള്ളത് മാത്രമാണ് കാണിക്കുന്നത്. ഇന്റർനെറ്റ് ബന്ധം ലഭിക്കുമ്പോൾ ബാക്കി കാണാം.',
    offTitle: 'പൂന്തോട്ടം ഓഫാണ്',
    offDesc: 'പുതിയ പ്രാർത്ഥനകൾ സൂക്ഷിക്കുന്നില്ല. പ്രൊഫൈലിൽ ഇത് ഓണാക്കാം.',
    profile: 'പ്രൊഫൈൽ തുറക്കുക',
  },
} as const

const MAX_DRAWN = 31

/** Turns YYYY-MM or YYYY-MM-DD into a local date. */
function toDate(value: string): Date {
  const [year, month, day = 1] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

function Drawings({ count, of: Drawing }: { count: number; of: ComponentType<{ className?: string }> }) {
  if (count === 0) return null
  return (
    <div className="flex flex-wrap items-center gap-1">
      {Array.from({ length: Math.min(count, MAX_DRAWN) }, (_, i) => (
        <Drawing key={i} className="h-9 w-7" />
      ))}
      {count > MAX_DRAWN && (
        <span className="text-sm font-medium text-muted-foreground" aria-hidden="true">
          +{count - MAX_DRAWN}
        </span>
      )}
    </div>
  )
}

export function GardenPage() {
  const [lang] = useLang()
  const t = UI[lang]
  const { available, enabled, entries, status } = useRewards()
  const locale = lang === 'ml' ? 'ml-IN' : undefined

  if (!available) return <Navigate to="/" replace />

  const week = weekDays(entries, localDate())
  const allMilestones = milestones(entries)
  const reached = allMilestones.filter((m) => m.reachedOn)
  const toCome = allMilestones.filter((m) => !m.reachedOn)

  return (
    <div className="px-4 py-6">
      <BackLink to="/" />
      <h1 className="text-2xl font-semibold leading-snug text-primary">{t.title}</h1>

      {!enabled ? (
        <EmptyState
          title={t.offTitle}
          description={t.offDesc}
          action={
            <Button asChild>
              <Link to="/profile">{t.profile}</Link>
            </Button>
          }
        />
      ) : status === 'loading' ? (
        <div className="flex justify-center py-12">
          <LoadingSpinner />
        </div>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted-foreground">{t.intro}</p>
          {status === 'offline' && (
            <p className="mt-4 rounded-lg bg-muted p-4 text-sm" role="status">
              {t.offline}
            </p>
          )}

          {entries.length === 0 ? (
            status === 'ready' && (
              <EmptyState
                title={t.emptyTitle}
                description={t.emptyDesc}
                action={
                  <Button asChild size="lg">
                    <Link to="/pray">{t.pray}</Link>
                  </Button>
                }
              />
            )
          ) : (
            <div className="mt-6 space-y-6">
              <section>
                <h2 className="mb-3 font-medium">{t.week}</h2>
                <ul className="flex justify-between gap-1">
                  {week.map((prayed, i) => (
                    <li key={t.dayNames[i]} className="flex flex-col items-center gap-1">
                      <span className="text-sm text-muted-foreground" aria-hidden="true">
                        {t.days[i]}
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          'flex h-9 w-9 items-center justify-center rounded-full border-2',
                          prayed ? 'border-accent-strong bg-accent' : 'border-border',
                        )}
                      >
                        {prayed && <Check className="h-5 w-5" />}
                      </span>
                      <span className="sr-only">
                        {t.dayNames[i]}
                        {prayed && `: ${t.prayed}`}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>

              {byMonth(entries).map(({ month, roses, candles }) => (
                <Card key={month}>
                  <CardContent className="space-y-3 p-4">
                    <div>
                      <h2 className="font-medium">
                        {toDate(month).toLocaleDateString(locale, { month: 'long', year: 'numeric' })}
                      </h2>
                      <p className="text-sm text-muted-foreground">{countText(lang, roses, candles)}</p>
                    </div>
                    <Drawings count={roses} of={Rose} />
                    <Drawings count={candles} of={Candle} />
                  </CardContent>
                </Card>
              ))}

              {/* Part of the history could show a milestone on the wrong day. */}
              {status === 'ready' && (
                <section>
                  <h2 className="mb-3 font-medium">{t.milestones}</h2>
                  <div className="space-y-3">
                    {reached.map(({ id, reachedOn }) => {
                      const { name, verse, reference } = MILESTONE_TEXT[lang][id]
                      return (
                        <Card key={id} className="border-accent-strong">
                          <CardContent className="p-4">
                            <p className="font-medium text-primary">{name}</p>
                            {verse && <p className="mt-1">{verse}</p>}
                            <p className="mt-1 text-sm text-muted-foreground">
                              {reference}
                              {reachedOn &&
                                ` · ${toDate(reachedOn).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })}`}
                            </p>
                          </CardContent>
                        </Card>
                      )
                    })}
                    {toCome.length > 0 && (
                      <p className="text-sm text-muted-foreground">
                        {t.toCome}: {toCome.map(({ id }) => MILESTONE_TEXT[lang][id].name).join(', ')}
                      </p>
                    )}
                  </div>
                </section>
              )}
            </div>
          )}
          <div className="mt-8">
            <DeleteHistory />
          </div>
        </>
      )}
    </div>
  )
}
