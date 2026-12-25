import { Button } from '@/components/ui/button'
import type { SpeechAdvanceState, SpeechErrorCode } from '@/features/rosary/useSpeechAdvance'
import type { MatchMode } from '@/features/rosary/rosary'
import { useLang, type RosaryLang } from '@/lib/language'
import { cn } from '@/lib/utils'

const UI = {
  en: {
    unsupported: 'Your browser cannot follow your voice. Tap the button below after each prayer.',
    allowing: 'Allow the microphone if your browser asks…',
    hintStart: (hint: string) => `Listening. Say “${hint}” to begin.`,
    hintEnd: (hint: string) => `Listening. Ends with “${hint}”.`,
    retry: 'Try again',
  },
  ml: {
    unsupported:
      'ഈ ബ്രൗസറിന് നിങ്ങളുടെ ശബ്ദം പിന്തുടരാൻ കഴിയില്ല. ഓരോ പ്രാർത്ഥനയ്ക്കും ശേഷം താഴെയുള്ള ബട്ടൺ അമർത്തുക.',
    allowing: 'ബ്രൗസർ ചോദിച്ചാൽ മൈക്രോഫോണിന് അനുമതി നൽകുക…',
    hintStart: (hint: string) => `കേൾക്കുന്നു. തുടങ്ങാൻ “${hint}” എന്ന് പറയുക.`,
    hintEnd: (hint: string) => `കേൾക്കുന്നു, “${hint}” വരെ.`,
    retry: 'വീണ്ടും ശ്രമിക്കുക',
  },
} as const

const ERRORS: Record<RosaryLang, Record<SpeechErrorCode, string>> = {
  en: {
    blocked: 'The microphone is blocked. Allow it in your browser, then try again.',
    start: 'The microphone did not start. Check microphone access for this site.',
    network: 'Voice following is not reachable. You can tap to continue.',
    stopped: 'Voice following stopped. You can tap to continue.',
  },
  ml: {
    blocked: 'മൈക്രോഫോൺ തടഞ്ഞിരിക്കുന്നു. ബ്രൗസറിൽ അനുമതി നൽകി വീണ്ടും ശ്രമിക്കുക.',
    start: 'മൈക്രോഫോൺ തുടങ്ങിയില്ല. ഈ സൈറ്റിന് മൈക്രോഫോൺ അനുമതി ഉണ്ടോ എന്ന് പരിശോധിക്കുക.',
    network: 'ശബ്ദം പിന്തുടരാനുള്ള സേവനം ലഭ്യമല്ല. അമർത്തി തുടരാം.',
    stopped: 'ശബ്ദം പിന്തുടരുന്നത് നിന്നു. അമർത്തി തുടരാം.',
  },
}

/** One line above the Next button that says what voice following is doing. */
export function VoiceStatus({
  speech,
  hint,
  matchMode,
  onRetry,
}: {
  speech: SpeechAdvanceState
  hint: string
  matchMode: MatchMode
  onRetry: () => void
}) {
  const [lang] = useLang()
  const t = UI[lang]
  const { supported, listening, error } = speech

  if (!supported) return <p className="text-sm text-muted-foreground">{t.unsupported}</p>

  // The microphone restarts after some errors. Keep the message until speech is heard.
  if (error) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-destructive" role="alert">
          {ERRORS[lang][error]}
        </p>
        <Button size="sm" variant="outline" onClick={onRetry}>
          {t.retry}
        </Button>
      </div>
    )
  }

  return (
    <p className="flex items-center gap-2 text-sm text-muted-foreground">
      <span
        aria-hidden="true"
        className={cn(
          'h-3 w-3 shrink-0 rounded-full',
          listening ? 'animate-pulse bg-accent' : 'bg-input',
        )}
      />
      {listening ? (matchMode === 'start' ? t.hintStart(hint) : t.hintEnd(hint)) : t.allowing}
    </p>
  )
}
