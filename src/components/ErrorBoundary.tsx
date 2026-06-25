import type { ReactNode } from 'react'
import { Component } from 'react'
import { Button } from '@/components/ui/button'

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
      return (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
          <h1 className="text-xl font-semibold text-primary">Something went wrong</h1>
          <p className="text-sm text-muted-foreground">Please refresh and try again.</p>
          <Button onClick={() => window.location.reload()}>Refresh</Button>
        </div>
      )
    }
    return this.props.children
  }
}
