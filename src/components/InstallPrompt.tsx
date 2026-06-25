import { useEffect, useState } from 'react'
import { Download, X } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export function InstallPrompt() {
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
          <p className="font-medium">Install PrayTogether</p>
          <p className="text-sm text-muted-foreground">Add to your home screen for quick access and reminders.</p>
        </div>
        <button type="button" onClick={() => setDismissed(true)} aria-label="Dismiss">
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
          Install
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            localStorage.setItem('pwa-install-dismissed', '1')
            setDismissed(true)
          }}
        >
          Not now
        </Button>
      </div>
    </div>
  )
}
