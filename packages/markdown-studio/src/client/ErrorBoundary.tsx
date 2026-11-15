import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'

export class ErrorBoundary extends Component<{ readonly children: ReactNode }, { readonly error: Error | null }> {
  state: { readonly error: Error | null } = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {}

  render(): ReactNode {
    if (this.state.error !== null) {
      return (
        <section role="alert" aria-label="Markdown 写作器错误">
          <strong>写作器界面暂时无法显示</strong>
          <p>{this.state.error.message}</p>
        </section>
      )
    }
    return this.props.children
  }
}
