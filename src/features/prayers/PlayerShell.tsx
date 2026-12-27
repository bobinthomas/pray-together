import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Settings, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useLang } from '@/lib/language'

const UI = {
  en: { close: 'Close', settings: 'Settings' },
  ml: { close: 'അടയ്ക്കുക', settings: 'ക്രമീകരണം' },
} as const

/**
 * Full-screen layer for praying. The header and footer stay in place and only
 * the prayer scrolls, so Next is always in reach. The rest of the app is inert.
 */
export function PlayerShell({
  onClose,
  onSettings,
  percent,
  scrollKey,
  footer,
  children,
}: {
  onClose?: () => void
  onSettings?: () => void
  percent: number
  /** Scroll back to the top when this changes. */
  scrollKey: string
  footer: ReactNode
  children: ReactNode
}) {
  const [lang] = useLang()
  const t = UI[lang]
  const shellRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = document.getElementById('root')
    if (root) root.inert = true
    shellRef.current?.focus()
    return () => {
      if (root) root.inert = false
    }
  }, [])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [scrollKey])

  return createPortal(
    <div
      ref={shellRef}
      tabIndex={-1}
      className="fixed inset-0 z-[60] flex flex-col bg-background pt-[env(safe-area-inset-top)] focus:outline-none"
    >
      {(onClose || onSettings) && (
        <div className="mx-auto flex w-full max-w-lg items-center justify-between px-2 py-1">
          {onClose ? (
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="h-5 w-5" /> {t.close}
            </Button>
          ) : (
            <span />
          )}
          {onSettings && (
            <Button variant="ghost" size="sm" onClick={onSettings}>
              <Settings className="h-5 w-5" /> {t.settings}
            </Button>
          )}
        </div>
      )}
      <div className="h-1.5 shrink-0 bg-secondary" aria-hidden="true">
        <div
          className="h-full bg-accent transition-all duration-500"
          style={{ width: `${percent}%` }}
        />
      </div>
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-lg space-y-4 px-4 py-4">{children}</div>
      </div>
      <div className="shrink-0 border-t border-border bg-card pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto max-w-lg space-y-3 px-4 py-3">{footer}</div>
      </div>
    </div>,
    document.body,
  )
}
