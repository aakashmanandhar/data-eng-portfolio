import { Component } from 'react'

/* If a screen throws while rendering, show a calm recovery page instead of a blank white one. */
class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { failed: false } }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(err) { console.error('Rendering failed:', err) }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="nf" id="main-content" tabIndex={-1}>
        <div className="nf-code" aria-hidden="true">!</div>
        <h1>Something went wrong</h1>
        <p>This part of the page failed to load. Reloading usually fixes it.</p>
        <div className="nf-actions">
          <button type="button" className="nf-btn primary" onClick={() => window.location.reload()}>Reload the page</button>
          <a className="nf-btn" href="/">Go to home</a>
        </div>
      </main>
    )
  }
}

export default ErrorBoundary
