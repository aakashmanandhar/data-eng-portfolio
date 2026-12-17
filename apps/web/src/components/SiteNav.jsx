import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { Menu, X, Search, Sun, Moon, ArrowUpRight, Layers } from 'lucide-react'
import PlatformsMenu from './PlatformsMenu'
import PlatformIcon from './PlatformIcon'
import { PLATFORM_ICONS, usePlatforms } from './platformsData'
import ViewToggle from './ViewToggle'
import PalettePicker from './PalettePicker'
import { useTheme, toggleTheme } from '../theme'

// Width from which the links sit in the bar; below it they live in the drawer. Keep in step with nav.css.
const DESKTOP = '(min-width: 1024px)'

const openPalette = () => window.dispatchEvent(new Event('open-palette'))
const jumpToExplorer = (e) => {
  e.preventDefault()
  window.dispatchEvent(new CustomEvent('carousel-jump', { detail: { index: 2 } }))
}
const goHome = (e) => {
  if (document.documentElement.hasAttribute('data-fs-ready')) {
    e.preventDefault()
    window.dispatchEvent(new CustomEvent('focus-goto', { detail: { hash: '#root > .hx' } }))
  } else {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

/** The same links, in the bar (desktop) and in the drawer (tablet and phone). */
function Links({ onNavigate, withPlatformsMenu }) {
  const done = () => onNavigate && onNavigate()
  return (
    <>
      <a href="#projects" onClick={done}>Projects</a>
      <a href="#explorer" onClick={(e) => { jumpToExplorer(e); done() }}>Explorer</a>
      <Link to="/architecture" onClick={done}>Architecture</Link>
      {withPlatformsMenu && <PlatformsMenu />}
      <Link to="/career" className="nav-link-highlight" onClick={done}>Career</Link>
      <a href="#adrs" onClick={done}>ADRs</a>
      <a href="#about" onClick={done}>About</a>
      <a href="#contact" onClick={done}>Contact</a>
    </>
  )
}

function Drawer({ onClose, returnFocusTo }) {
  const panel = useRef(null)
  const platforms = usePlatforms()

  useEffect(() => {
    const root = document.documentElement
    const prevOverflow = root.style.overflow
    root.style.overflow = 'hidden' // scroll lock
    document.body.classList.add('nav-drawer-open')
    const items = () => Array.from(panel.current ? panel.current.querySelectorAll('a[href], button:not([disabled])') : [])
    const first = items()[0]
    if (first) first.focus()

    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); return }
      if (e.key !== 'Tab') {
        // keep focus view's arrow-key screen switching out of the open menu
        if (['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(e.key)) e.stopPropagation()
        return
      }
      const list = items()
      if (!list.length) return
      const a = list[0]
      const z = list[list.length - 1]
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus() }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() }
      else if (!panel.current.contains(document.activeElement)) { e.preventDefault(); a.focus() }
    }
    const mq = window.matchMedia(DESKTOP)
    const onWide = () => { if (mq.matches) onClose() }
    window.addEventListener('keydown', onKey, true)
    mq.addEventListener('change', onWide)
    const btn = returnFocusTo.current
    return () => {
      window.removeEventListener('keydown', onKey, true)
      mq.removeEventListener('change', onWide)
      root.style.overflow = prevOverflow
      document.body.classList.remove('nav-drawer-open')
      if (btn && document.contains(btn)) btn.focus({ preventScroll: true })
    }
  }, [onClose, returnFocusTo])

  return createPortal(
    <div className="nav-drawer-root" data-fs-noswipe="">
      <div className="nav-scrim" onClick={onClose} aria-hidden="true" />
      <div className="nav-drawer" id="site-menu" role="dialog" aria-modal="true" aria-label="Site menu" ref={panel}>
        <div className="nav-drawer-head">
          <span className="nav-drawer-title">Menu</span>
          <button type="button" className="nav-icon" onClick={onClose} aria-label="Close menu"><X size={20} /></button>
        </div>
        <nav className="nav-drawer-links" aria-label="Sections">
          <Links onNavigate={onClose} />
        </nav>
        {platforms.length > 0 && (
          <section className="nav-drawer-group" aria-labelledby="nav-drawer-platforms">
            <h2 id="nav-drawer-platforms" className="nav-drawer-label">Data &amp; AI platforms</h2>
            <ul className="nav-drawer-platforms">
              {platforms.map((p) => (
                <li key={p.id}>
                  <a href={p.url} target={p.open_in_new_tab ? '_blank' : undefined} rel={p.open_in_new_tab ? 'noopener noreferrer' : undefined} onClick={onClose}>
                    <PlatformIcon p={p} Fallback={PLATFORM_ICONS[p.icon] || Layers} />
                    <span className="nav-drawer-platform-text">
                      <span>{p.name}</span>
                      {p.tagline && <small>{p.tagline}</small>}
                    </span>
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="nav-drawer-group" aria-labelledby="nav-drawer-theme">
          <h2 id="nav-drawer-theme" className="nav-drawer-label">Colour theme</h2>
          <PalettePicker variant="row" />
        </section>
        <div className="nav-drawer-foot">
          <ViewToggle variant="row" />
        </div>
      </div>
    </div>,
    document.body,
  )
}

export default function SiteNav() {
  const theme = useTheme()
  const [open, setOpen] = useState(false)
  const menuBtn = useRef(null)
  const close = useCallback(() => setOpen(false), [])

  return (
    <>
      <nav className="nav" aria-label="Main">
        <Link to="/" className="nav-logo" aria-label="Aakash Manandhar, home" title="Aakash Manandhar" onClick={goHome}>
          <img src="/favicon.svg" alt="" width="36" height="36" />
        </Link>
        <div className="nav-links">
          <Links withPlatformsMenu />
        </div>
        <div className="nav-tools">
          <button type="button" className="nav-search" onClick={openPalette} aria-label="Search the site (Command K)" title="Search · Ctrl/⌘ K">
            <Search size={16} /><span className="ns-text">Search</span><kbd>⌘K</kbd>
          </button>
          <button type="button" className="nav-icon theme-toggle" onClick={toggleTheme}
            aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'} title={theme === 'light' ? 'Dark mode' : 'Light mode'}>
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>
          <PalettePicker />
          <ViewToggle />
          <button type="button" className="nav-icon nav-menu-btn" ref={menuBtn} onClick={() => setOpen(true)}
            aria-label="Open menu" aria-expanded={open} aria-controls="site-menu" aria-haspopup="dialog">
            <Menu size={20} />
          </button>
        </div>
      </nav>
      {open && <Drawer onClose={close} returnFocusTo={menuBtn} />}
    </>
  )
}
