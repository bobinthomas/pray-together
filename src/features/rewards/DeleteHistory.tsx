import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/dialog'
import { useRewards } from '@/features/rewards/RewardsProvider'
import { useLang } from '@/lib/language'

const UI = {
  en: {
    remove: 'Delete my prayer history',
    title: 'Delete your prayer history?',
    desc: 'Every rose, candle and milestone will be removed from your account. This cannot be undone.',
    keep: 'Keep my history',
    done: 'Your prayer history was deleted.',
    failed: 'Nothing was deleted. Check your connection and try again.',
  },
  ml: {
    remove: 'എന്റെ പ്രാർത്ഥനാ ചരിത്രം നീക്കം ചെയ്യുക',
    title: 'പ്രാർത്ഥനാ ചരിത്രം നീക്കം ചെയ്യണോ?',
    desc: 'എല്ലാ റോസാപ്പൂക്കളും തിരികളും നാഴികക്കല്ലുകളും നിങ്ങളുടെ അക്കൗണ്ടിൽ നിന്ന് നീക്കം ചെയ്യും. ഇത് പഴയപടിയാക്കാനാവില്ല.',
    keep: 'ചരിത്രം സൂക്ഷിക്കുക',
    done: 'നിങ്ങളുടെ പ്രാർത്ഥനാ ചരിത്രം നീക്കം ചെയ്തു.',
    failed: 'ഒന്നും നീക്കം ചെയ്തില്ല. ഇന്റർനെറ്റ് ബന്ധം പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കുക.',
  },
} as const

export function DeleteHistory() {
  const [lang] = useLang()
  const t = UI[lang]
  const { deleteHistory } = useRewards()
  const [open, setOpen] = useState(false)
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle')

  async function remove() {
    setState('busy')
    try {
      await deleteHistory()
      setState('done')
    } catch {
      setState('failed')
    }
  }

  return (
    <div className="space-y-2">
      <Button
        variant="outline"
        className="h-auto min-h-11 w-full whitespace-normal text-destructive"
        disabled={state === 'busy'}
        onClick={() => setOpen(true)}
      >
        {t.remove}
      </Button>
      {state === 'done' && (
        <p className="text-sm text-muted-foreground" role="status">
          {t.done}
        </p>
      )}
      {state === 'failed' && (
        <p className="text-sm text-destructive" role="alert">
          {t.failed}
        </p>
      )}
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t.title}
        description={t.desc}
        confirmLabel={t.remove}
        cancelLabel={t.keep}
        onConfirm={() => void remove()}
      />
    </div>
  )
}
