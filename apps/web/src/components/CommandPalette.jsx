import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { PALETTES, setPalette } from '../theme'
import { setView } from '../view'
import { Maximize2, Rows3, Globe2 } from 'lucide-react'
import {
  Search, CornerDownLeft, Home, Layers, Briefcase, FolderGit2, FileText, User, Mail, Sparkles,
  FlaskConical, Sun, Moon, Palette, Github, Linkedin, BarChart3, ArrowUpRight,
} from 'lucide-react'

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

const SLIDES = [
  'Salary Intelligence', 'GitHub Trends', 'AI Adoption', 'Historical Survey',
  'Community Survey', 'OSS Landscape', 'News & Sentiment', 'AI & DE Research',
]

const ITEMS = [
  { id: 'home', group: 'Go to', label: 'Home', icon: Home, kind: 'route', to: '/' },
  { id: 'arch', group: 'Go to', label: 'Architecture', hint: 'how the platform is built', icon: Layers, kind: 'route', to: '/architecture', kw: 'stack airflow dbt terraform lineage' },
  { id: 'analytics', group: 'Go to', label: 'Visitor analytics', hint: 'live globe, KPIs and AI forecast', icon: Globe2, kind: 'route', to: '/analytics', kw: 'visitors traffic countries globe forecast kpi audience' },
  { id: 'career', group: 'Go to', label: 'Career', hint: 'experience & timeline', icon: Briefcase, kind: 'route', to: '/career', kw: 'experience cv resume work' },
  { id: 'projects', group: 'Sections', label: 'Projects & case studies', icon: FolderGit2, kind: 'hash', hash: '#projects' },
  { id: 'lab', group: 'Sections', label: 'Pipeline Lab', hint: 'break a pipeline, watch it heal', icon: FlaskConical, kind: 'hash', hash: '#lab', kw: 'simulator data quality dbt tests faults demo interactive' },
  { id: 'adrs', group: 'Sections', label: 'Architecture decisions (ADRs)', icon: FileText, kind: 'hash', hash: '#adrs', kw: 'adr decision record' },
  { id: 'about', group: 'Sections', label: 'About', icon: User, kind: 'hash', hash: '#about' },
  { id: 'contact', group: 'Sections', label: 'Contact', hint: 'send a message', icon: Mail, kind: 'hash', hash: '#contact', kw: 'email hire message' },
  ...SLIDES.map((label, index) => ({
    id: `slide-${index}`, group: 'Live analytics', label, hint: 'open this view', icon: BarChart3, kind: 'slide', index, kw: 'slide chart data dashboard',
  })),
  { id: 'ask', group: 'Actions', label: 'Ask the AI assistant', hint: 'career, site or live data', icon: Sparkles, kind: 'action', run: 'ask' },
  { id: 'theme', group: 'Actions', label: 'Toggle light / dark theme', icon: Sun, kind: 'action', run: 'theme', kw: 'dark light mode appearance' },
  ...PALETTES.map((p) => ({ id: `pal-${p.id}`, group: 'Appearance', label: `Theme: ${p.name}`, hint: p.note, icon: Palette, kind: 'action', run: 'palette', palette: p.id, kw: 'colour color theme palette appearance' })),
  { id: 'view-focus', group: 'Appearance', label: 'View: Focus (one screen at a time)', hint: 'no page scrolling', icon: Maximize2, kind: 'action', run: 'view', view: 'focus', kw: 'view focus presentation fullscreen no scroll screens' },
  { id: 'view-classic', group: 'Appearance', label: 'View: Classic (scrolling pages)', hint: 'the normal layout', icon: Rows3, kind: 'action', run: 'view', view: 'classic', kw: 'view classic scroll normal' },
  { id: 'gh', group: 'Links', label: 'GitHub', hint: 'aakashmanandhar', icon: Github, kind: 'external', url: 'https://github.com/aakashmanandhar' },
  { id: 'li', group: 'Links', label: 'LinkedIn', hint: 'aakashmanandhar', icon: Linkedin, kind: 'external', url: 'https://www.linkedin.com/in/aakashmanandhar/' },
]

function matches(item, q) {
  if (!q) return true
  const hay = `${item.label} ${item.hint || ''} ${item.kw || ''} ${item.group}`.toLowerCase()
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((t) => hay.includes(t))
}

/** Global Cmd/Ctrl+K palette: jump to pages, sections and analytics views, toggle theme, or hand a question to the assistant. */
export default function CommandPalette() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef(null)
  const listRef = useRef(null)
  const navigate = useNavigate()
  const { pathname } = useLocation()

  // open / close triggers
  useEffect(() => {
    const onKey = (e) => {
      const t = e.target
      const typing = t && (t.closest?.('input, textarea, select') || t.isContentEditable)
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen((o) => !o)
      } else if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault()
        setOpen(true)
      }
    }
    const onOpen = () => setOpen(true)
    document.addEventListener('keydown', onKey)
    window.addEventListener('open-palette', onOpen)
    return () => { document.removeEventListener('keydown', onKey); window.removeEventListener('open-palette', onOpen) }
  }, [])

  useEffect(() => {
    if (!open) return undefined
    setQuery('')
    setActive(0)
    document.body.classList.add('cp-open')
    const opener = document.activeElement
    const t = setTimeout(() => inputRef.current && inputRef.current.focus(), 30)
    // Esc closes from anywhere in the dialog; Tab stays inside it (modal)
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); setOpen(false); return }
      if (e.key !== 'Tab') return
      const panel = document.querySelector('.cp-panel')
      if (!panel) return
      const f = [...panel.querySelectorAll('input, button, [tabindex]:not([tabindex="-1"])')].filter((el) => !el.disabled && el.offsetParent !== null)
      if (!f.length) return
      const first = f[0], last = f[f.length - 1]
      if (!panel.contains(document.activeElement)) { e.preventDefault(); first.focus() }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(t)
      document.removeEventListener('keydown', onKey)
      document.body.classList.remove('cp-open')
      if (opener && opener !== document.body && document.contains(opener) && opener.focus) opener.focus()
    }
  }, [open])

  const results = useMemo(() => {
    const found = ITEMS.filter((it) => matches(it, query.trim()))
    const q = query.trim()
    if (q.length > 1) {
      found.push({ id: 'ask-q', group: 'Ask the assistant', label: `“${q}”`, hint: 'send as a question', icon: Sparkles, kind: 'action', run: 'ask-q' })
    }
    return found
  }, [query])

  useEffect(() => { setActive(0) }, [query])

  useEffect(() => {
    const el = listRef.current && listRef.current.querySelector('[data-active="true"]')
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' })
  }, [active, results])

  const choose = (item) => {
    if (!item) return
    setOpen(false)
    const onHome = pathname === '/'
    if (item.kind === 'route') navigate(item.to)
    else if (item.kind === 'hash') {
      if (onHome) {
        const el = document.querySelector(item.hash)
        if (document.documentElement.hasAttribute('data-fs-ready')) window.dispatchEvent(new CustomEvent('focus-goto', { detail: { hash: item.hash } }))
        else if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      } else navigate(`/${item.hash}`)
    } else if (item.kind === 'slide') {
      if (onHome) window.dispatchEvent(new CustomEvent('carousel-jump', { detail: { index: item.index } }))
      else navigate(`/#slide=${slug(SLIDES[item.index])}`)
    } else if (item.kind === 'external') {
      window.open(item.url, '_blank', 'noopener,noreferrer')
    } else if (item.run === 'theme') {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'
      document.documentElement.setAttribute('data-theme', next)
      try { localStorage.setItem('theme', next) } catch { /* ignore */ }
      window.dispatchEvent(new Event('theme-sync'))
    } else if (item.run === 'palette') {
      setPalette(item.palette)
    } else if (item.run === 'view') {
      setView(item.view)
    } else if (item.run === 'ask') {
      setTimeout(() => window.dispatchEvent(new Event('open-chat-widget')), 60)
    } else if (item.run === 'ask-q') {
      const question = query.trim()
      setTimeout(() => window.dispatchEvent(new CustomEvent('open-chat-widget', { detail: { question } })), 60)
    }
  }

  const onInputKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
    else if (e.key === 'Enter') { e.preventDefault(); choose(results[active]) }
    else if (e.key === 'Escape') { e.preventDefault(); setOpen(false) }
  }

  if (!open) return null

  let lastGroup = null
  const dark = document.documentElement.getAttribute('data-theme') === 'dark'
  return (
    <div className="cp-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false) }}>
      <div className="cp-panel" role="dialog" aria-modal="true" aria-label="Command palette">
        <div className="cp-search">
          <Search size={17} aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onInputKey}
            placeholder="Search pages, data views, or ask a question…"
            aria-label="Search"
            role="combobox"
            aria-expanded="true"
            aria-controls="cp-list"
            autoComplete="off"
            spellCheck="false"
          />
          <kbd className="cp-esc">esc</kbd>
        </div>
        <div className="cp-list" id="cp-list" role="listbox" ref={listRef}>
          {results.length === 0 && <div className="cp-empty">Nothing matches that.</div>}
          {results.map((it, i) => {
            const header = it.group !== lastGroup
            lastGroup = it.group
            const Icon = it.run === 'theme' ? (dark ? Sun : Moon) : it.icon
            return (
              <div key={it.id}>
                {header && <div className="cp-group">{it.group}</div>}
                <button
                  type="button"
                  role="option"
                  aria-selected={i === active}
                  data-active={i === active}
                  className={`cp-item${i === active ? ' on' : ''}`}
                  onMouseMove={() => active !== i && setActive(i)}
                  onClick={() => choose(it)}
                >
                  <span className="cp-ico"><Icon size={15} /></span>
                  <span className="cp-label">{it.label}</span>
                  {it.hint && <span className="cp-hint">{it.hint}</span>}
                  {it.kind === 'external' && <ArrowUpRight size={13} className="cp-go" />}
                </button>
              </div>
            )
          })}
        </div>
        <div className="cp-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
          <span><kbd><CornerDownLeft size={10} /></kbd> select</span>
          <span className="cp-foot-right"><kbd>⌘</kbd><kbd>K</kbd> or <kbd>/</kbd> anywhere</span>
        </div>
      </div>
    </div>
  )
}
