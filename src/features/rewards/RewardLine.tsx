import { Link } from 'react-router-dom'
import { localDate } from '@/features/novena/progress'
import { Candle, Rose } from '@/features/rewards/Drawings'
import { weekDays } from '@/features/rewards/log'
import { MILESTONE_TEXT } from '@/features/rewards/milestoneText'
import { useRewards, type Recorded } from '@/features/rewards/RewardsProvider'
import { useLang } from '@/lib/language'

const UI = {
  en: {
    rosary: 'A rose for your garden',
    novena_day: 'A candle for your garden',
    week: (n: number) => `You prayed on ${n} ${n === 1 ? 'day' : 'days'} this week`,
    link: 'See my garden',
    note: 'Saved privately to your account. You can turn this off in Profile.',
  },
  ml: {
    rosary: 'നിങ്ങളുടെ പൂന്തോട്ടത്തിലേക്ക് ഒരു റോസാപ്പൂ',
    novena_day: 'നിങ്ങളുടെ പൂന്തോട്ടത്തിൽ ഒരു തിരി',
    week: (n: number) => `ഈ ആഴ്ച ${n} ദിവസം നിങ്ങൾ പ്രാർത്ഥിച്ചു`,
    link: 'എന്റെ പൂന്തോട്ടം കാണുക',
    note: 'നിങ്ങളുടെ അക്കൗണ്ടിൽ സ്വകാര്യമായി സൂക്ഷിക്കുന്നു. പ്രൊഫൈലിൽ ഇത് ഓഫാക്കാം.',
  },
} as const

/** What a finished prayer added to the garden. Shows nothing when it added nothing. */
export function RewardLine({
  kind,
  result,
  compact = false,
}: {
  kind: 'rosary' | 'novena_day'
  result: Recorded | null
  /** For the live room: no link that leaves the prayer, and little space above the buttons. */
  compact?: boolean
}) {
  const [lang] = useLang()
  const t = UI[lang]
  const { enabled, entries, status } = useRewards()
  if (!enabled || !result?.isNew) return null

  const days = weekDays(entries, localDate()).filter(Boolean).length
  const milestone = result.milestone ? MILESTONE_TEXT[lang][result.milestone] : null
  const Drawing = kind === 'rosary' ? Rose : Candle

  return (
    <div className="space-y-3 text-center" role="status">
      <div className="flex items-center justify-center gap-3">
        <Drawing />
        <p className="font-medium text-primary">{t[kind]}</p>
      </div>
      {!compact && status === 'ready' && days > 0 && (
        <p className="text-sm text-muted-foreground">{t.week(days)}</p>
      )}
      {!compact && milestone && (
        <div className="rounded-lg border-2 border-accent-strong bg-muted p-4">
          <p className="font-medium text-primary">{milestone.name}</p>
          {milestone.verse && <p className="mt-1">{milestone.verse}</p>}
          <p className="mt-1 text-sm text-muted-foreground">{milestone.reference}</p>
        </div>
      )}
      {result.first && <p className="text-sm text-muted-foreground">{t.note}</p>}
      {!compact && (
        <Link
          to="/garden"
          className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4"
        >
          {t.link}
        </Link>
      )}
    </div>
  )
}
