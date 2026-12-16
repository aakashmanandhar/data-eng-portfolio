import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Home, Compass, Search } from 'lucide-react'

function NotFound() {
  useEffect(() => {
    const prev = document.title
    document.title = 'Page not found | Aakash Manandhar'
    const m = document.createElement('meta')
    m.name = 'robots'
    m.content = 'noindex'
    document.head.appendChild(m)
    return () => { document.title = prev; m.remove() }
  }, [])
  return (
    <main className="nf" id="main-content" tabIndex={-1}>
      <div className="nf-code" aria-hidden="true">404</div>
      <h1>This page doesn’t exist</h1>
      <p>The link may be old or mistyped. Here is where you can go from here.</p>
      <div className="nf-actions">
        <Link to="/" className="nf-btn primary"><Home size={16} /> Back to home</Link>
        <Link to="/architecture" className="nf-btn"><Compass size={16} /> How this site works</Link>
        <button type="button" className="nf-btn" onClick={() => window.dispatchEvent(new Event('open-palette'))}><Search size={16} /> Search the site</button>
      </div>
    </main>
  )
}

export default NotFound
