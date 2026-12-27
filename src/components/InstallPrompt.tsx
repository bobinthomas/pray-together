import { useEffect, useState } from 'react'
import { Download, X } from 'lucide-react'
import { useLang } from '@/lib/language'
import { Button } from '@/components/ui/button'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const UI = {
  en: {
    title: 'Install PrayTogether',
    desc: 'Add to your home screen for quick access and reminders.',
    dismiss: 'Dismiss',
    install: 'Install',
    later: 'Not now',
  },
  ml: {
    title: 'PrayTogether ഇൻസ്റ്റാൾ ചെയ്യുക',
    desc: 'വേഗത്തിൽ തുറക്കാനും ഓർമ്മപ്പെടുത്തലുകൾക്കും ഹോം സ്ക്രീനിൽ ചേർക്കുക.',
    dismiss: 'അടയ്ക്കുക',
    install: 'ഇൻസ്റ്റാൾ',
    later: 'ഇപ്പോൾ വേണ്ട',
  },
} as const

export function InstallPrompt() {
  const [lang] = useLang()
  const t = UI[lang]
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [dismissed, setDismissed] = useState(() => localStorage.getItem('pwa-install-dismissed') === '1')

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  if (!deferredPrompt || dismissed) return null

  return (
    <div className="fixed bottom-20 left-4 right-4 z-50 mx-auto max-w-lg rounded-xl border border-border bg-background p-4 shadow-lg">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-medium">{t.title}</p>
          <p className="text-sm text-muted-foreground">{t.desc}</p>
        </div>
        <button type="button" onClick={() => setDismissed(true)} className="-m-2 flex h-11 w-11 shrink-0 items-center justify-center" aria-label={t.dismiss}>
          <X className="h-4 w-4 text-muted-foreground" />
        </button>
      </div>
      <div className="mt-3 flex gap-2">
        <Button
          size="sm"
          onClick={async () => {
            await deferredPrompt.prompt()
            setDeferredPrompt(null)
          }}
        >
          <Download className="h-4 w-4" />
          {t.install}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            localStorage.setItem('pwa-install-dismissed', '1')
            setDismissed(true)
          }}
        >
          {t.later}
        </Button>
      </div>
    </div>
  )
}
