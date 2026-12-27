import { Square, Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { RosaryLang } from '@/lib/language'

const UI = {
  en: {
    listen: 'Listen',
    stop: 'Stop',
    noVoice: 'This browser has no English voice, so it cannot read aloud. Try Microsoft Edge.',
  },
  ml: {
    listen: 'കേൾക്കുക',
    stop: 'നിർത്തുക',
    noVoice:
      'ഈ ബ്രൗസറിൽ മലയാളം ശബ്ദം ഇല്ലാത്തതിനാൽ ഉറക്കെ വായിക്കാൻ കഴിയില്ല. Microsoft Edge ഉപയോഗിച്ചു നോക്കുക.',
  },
} as const

export function NoVoiceNote({ lang }: { lang: RosaryLang }) {
  return (
    <p role="alert" className="mt-1 text-sm text-muted-foreground">
      {UI[lang].noVoice}
    </p>
  )
}

export function ListenButton({
  lang,
  speaking,
  noVoice,
  onClick,
}: {
  lang: RosaryLang
  speaking: boolean
  noVoice: boolean
  onClick: () => void
}) {
  const t = UI[lang]
  return (
    <div>
      <Button type="button" variant="ghost" size="sm" aria-pressed={speaking} onClick={onClick}>
        {speaking ? <Square className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        {speaking ? t.stop : t.listen}
      </Button>
      {noVoice && <NoVoiceNote lang={lang} />}
    </div>
  )
}
