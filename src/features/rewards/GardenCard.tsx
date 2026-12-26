import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { localDate } from '@/features/novena/progress'
import { countText } from '@/features/rewards/counts'
import { Rose } from '@/features/rewards/Drawings'
import { byMonth, weekDays } from '@/features/rewards/log'
import { useRewards } from '@/features/rewards/RewardsProvider'
import { useLang } from '@/lib/language'

const UI = {
  en: {
    title: 'My garden',
    month: (counts: string) => `This month: ${counts}`,
    week: (n: number) => `You prayed on ${n} ${n === 1 ? 'day' : 'days'} this week`,
  },
  ml: {
    title: 'എന്റെ പൂന്തോട്ടം',
    month: (counts: string) => `ഈ മാസം: ${counts}`,
    week: (n: number) => `ഈ ആഴ്ച ${n} ദിവസം നിങ്ങൾ പ്രാർത്ഥിച്ചു`,
  },
} as const

/** Small summary on Home. Appears after the first prayer. */
export function GardenCard() {
  const [lang] = useLang()
  const t = UI[lang]
  const { enabled, entries, status } = useRewards()
  if (!enabled || status === 'loading' || entries.length === 0) return null

  // Without the full history, counts would look as if prayers were lost.
  const known = status === 'ready'
  const today = localDate()
  const month = byMonth(entries).find((m) => m.month === today.slice(0, 7))
  const days = weekDays(entries, today).filter(Boolean).length

  return (
    <Link to="/garden" className="mb-6 block">
      <Card className="transition-colors hover:bg-muted/50">
        <CardContent className="flex items-center gap-3 p-4">
          <Rose />
          <div className="min-w-0 flex-1">
            <p className="font-medium">{t.title}</p>
            {known && month && (
              <p className="text-sm text-muted-foreground">
                {t.month(countText(lang, month.roses, month.candles))}
              </p>
            )}
            {known && days > 0 && <p className="text-sm text-muted-foreground">{t.week(days)}</p>}
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        </CardContent>
      </Card>
    </Link>
  )
}
