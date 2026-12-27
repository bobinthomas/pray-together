import { cn } from '@/lib/utils'
import type { RosaryLang } from '@/lib/language'

export function LanguageSwitch({
  lang,
  onChange,
}: {
  lang: RosaryLang
  onChange: (lang: RosaryLang) => void
}) {
  return (
    <div
      className="inline-flex rounded-full border border-input bg-card p-0.5"
      role="group"
      aria-label={lang === 'ml' ? 'ഭാഷ' : 'Language'}
    >
      {(['en', 'ml'] as const).map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => onChange(code)}
          aria-pressed={lang === code}
          className={cn(
            'min-h-10 rounded-full px-3 py-1 text-sm font-medium transition-colors',
            lang === code
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {code === 'en' ? 'English' : 'മലയാളം'}
        </button>
      ))}
    </div>
  )
}
