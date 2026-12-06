import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Link } from 'react-router'

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main id="main" tabIndex={-1} className="wrap page">
        <div className="big-state stack">
          <span className="eyebrow">Something went wrong</span>
          <h1>This page could not be displayed</h1>
          <p className="muted">The catalogue itself is unaffected. Reload the page, or continue from the catalogue.</p>
          <div className="btn-row" style={{ justifyContent: 'center' }}>
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              Reload page
            </button>
            <Link className="btn" to="/catalogue/">
              Go to the catalogue
            </Link>
          </div>
        </div>
      </main>
    )
  }
}
