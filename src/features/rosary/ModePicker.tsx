import { Hand, Mic, Timer } from 'lucide-react'
import { isSpeechSupported } from '@/features/rosary/useSpeechAdvance'
import { MODE_LABELS, type PrayerMode } from '@/features/rosary/mode'
import { useLang } from '@/lib/language'
import { cn } from '@/lib/utils'

const ICONS = { voice: Mic, tap: Hand, timed: Timer }

const UI = {
  en: {
    voice: 'The screen moves on as you pray aloud.',
    tap: 'Tap Next after each prayer.',
    timed: 'Moves on after a set time, with a soft chime.',
    unsupported: 'Not available in this browser.',
  },
  ml: {
    voice: 'നിങ്ങൾ ഉറക്കെ ചൊല്ലുമ്പോൾ സ്ക്രീൻ മുന്നോട്ട് നീങ്ങും.',
    tap: 'ഓരോ പ്രാർത്ഥനയ്ക്കും ശേഷം അടുത്തത് അമർത്തുക.',
    timed: 'സമയം കഴിയുമ്പോൾ മൃദുവായ ശബ്ദത്തോടെ മുന്നോട്ട് നീങ്ങും.',
    unsupported: 'ഈ ബ്രൗസറിൽ ലഭ്യമല്ല.',
  },
} as const

export function ModePicker({
  value,
  options,
  onChange,
}: {
  value: PrayerMode | null
  options: readonly PrayerMode[]
  onChange: (mode: PrayerMode) => void
}) {
  const [lang] = useLang()
  const t = UI[lang]
  return (
    <div className="space-y-3">
      {options.map((mode) => {
        const Icon = ICONS[mode]
        const label = MODE_LABELS[lang][mode]
        const hint = t[mode]
        const disabled = mode === 'voice' && !isSpeechSupported()
        return (
          <button
            key={mode}
            type="button"
            disabled={disabled}
            aria-pressed={value === mode}
            onClick={() => onChange(mode)}
            className={cn(
              'flex w-full items-center gap-4 rounded-xl border-2 p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60',
              value === mode ? 'border-primary bg-muted' : 'border-border bg-card hover:bg-muted',
            )}
          >
            <Icon className="h-6 w-6 shrink-0 text-primary" />
            <span>
              <span className="block font-medium">{label}</span>
              <span className="block text-sm text-muted-foreground">
                {disabled ? t.unsupported : hint}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
