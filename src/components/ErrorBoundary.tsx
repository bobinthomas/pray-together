import type { ReactNode } from 'react'
import { Component } from 'react'
import { Button } from '@/components/ui/button'
import { getLang } from '@/lib/language'

const UI = {
  en: {
    title: 'Something went wrong',
    desc: 'Please refresh and try again.',
    refresh: 'Refresh',
  },
  ml: {
    title: 'എന്തോ കുഴപ്പം സംഭവിച്ചു',
    desc: 'ദയവായി പുതുക്കി വീണ്ടും ശ്രമിക്കുക.',
    refresh: 'പുതുക്കുക',
  },
} as const

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) {
      const t = UI[getLang()]
      return (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
          <h1 className="text-xl font-semibold text-primary">{t.title}</h1>
          <p className="text-sm text-muted-foreground">{t.desc}</p>
          <Button onClick={() => window.location.reload()}>{t.refresh}</Button>
        </div>
      )
    }
    return this.props.children
  }
}
