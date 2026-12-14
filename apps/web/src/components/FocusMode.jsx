import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  ChevronLeft, ChevronRight, ChevronUp, Home, UserRound, Activity, Compass, FlaskConical, FolderKanban, Gavel, Mail, Layers, GitBranch,
  Workflow, Brain, Lightbulb, Boxes, Rocket, BookOpen, ArrowRight, Briefcase, Hash, Clock, Sparkles, Globe2, MousePointerClick,
  TrendingUp, CalendarClock, ShieldCheck, Circle, BarChart3
} from 'lucide-react'
import { getView } from '../view'

/*
 * Focus view: the page never scrolls. Each page is split into "screens" (a hero, the live analytics, the lab ...) and
 * exactly one is shown at a time. Visitors move with the dock, the arrow keys, a horizontal swipe, or the mouse wheel.
 * A screen that is a little too tall for the window is scaled down (at most 20%); anything taller than that scrolls
 * inside its own panel, never the page.
 *
 * The pages themselves are untouched: this component only marks existing elements with data attributes, and
 * focus.css does the rest. Switching back to the classic view removes every mark again.
 */

const NARROW = '(max-width: 959px)'
const q = (s) => document.querySelector(s)
const minZoom = () => (window.innerWidth <= 640 ? 0.9 : 0.88) // keep text readable: below this the screen scrolls inside its own panel
// Roomy windows scale a short screen UP (never past this) so text is not tiny on a big display.
const maxZoomUp = () => {
  const w = window.innerWidth
  const h = window.innerHeight
  if (w < 700 || h < 560) return 1
  return w < 1000 ? 1.06 : w < 1280 ? 1.12 : w < 1600 ? 1.22 : 1.32
}

function definitions(path, narrow) {
  if (path === '/') {
    const hero = narrow
      ? [{ label: 'Home', sel: ['#root > .hx'], variant: 'copy' }, { label: 'Profile', sel: ['#root > .hx'], variant: 'side' }]
      : [{ label: 'Home', sel: ['#root > .hx'] }]
    return [
      ...hero,
      { label: 'Live', sel: ['#root > .lx'] },
      { label: 'Explorer', sel: ['#root > .carousel'] },
      { label: 'Lab', sel: ['#root > .pl'] },
      { label: 'Projects', sel: ['#root > #projects'] },
      { label: 'Decisions', sel: ['#root > #adrs'] },
      { label: 'Contact', sel: ['#root > .about-contact', '#root > .site-footer'] },
    ]
  }
  if (path === '/architecture') {
    return [
      { label: 'Overview', sel: ['.ar-page > .ar-hero'] },
      { label: 'Data flow', sel: ['.ar-page > #flow'] },
      { label: 'Pipelines', sel: ['.ar-page > #pipelines'] },
      { label: 'Models', sel: ['.ar-page > #models'] },
      { label: 'Design', sel: ['.ar-page > #principles'] },
      { label: 'Stack', sel: ['.ar-page > #stack'] },
      { label: 'Explore', sel: ['.ar-page > .ar-cta'] },
    ]
  }
  if (path === '/analytics') {
    return [
      { label: 'Overview', sel: ['.va-page > .va-hero'] },
      { label: 'Highlights', sel: ['.va-page > #highlights'] },
      { label: 'Audience', sel: ['.va-page > #audience'] },
      { label: 'Behaviour', sel: ['.va-page > #behaviour'] },
      { label: 'Forecast', sel: ['.va-page > #forecast'] },
      { label: 'Rhythm', sel: ['.va-page > #patterns'] },
      { label: 'How it works', sel: ['.va-page > #how'] },
    ]
  }
  if (path.startsWith('/case-studies/')) {
    return [
      { label: 'Overview', sel: ['.cd-page > .cd-hero', '.cd-page > .cd-glance'] },
      { label: 'Read', sel: ['.cd-page > .cd-layout'] },
      { label: 'More', sel: ['.cd-page > .cd-pn'] },
    ]
  }
  if (path === '/career') {
    const stage = q('.detail-page')
    if (!stage) return []
    const names = ['About', 'Numbers', 'Timeline']
    return [...stage.children]
      .filter((c) => !c.classList.contains('cv-page-top-row'))
      .map((el, i) => ({ label: names[i] || `Part ${i + 1}`, els: [el] }))
  }
  return []
}

function collect(path, narrow) {
  let screens = definitions(path, narrow).map((d) => ({
    label: d.label,
    variant: d.variant,
    els: d.els || d.sel.map((s) => q(s)).filter(Boolean),
  })).filter((s) => s.els.length)
  if (!screens.length) return { stage: null, screens: [] }
  const stage = screens[0].els[0].parentElement
  screens = screens
    .map((s) => ({ ...s, els: s.els.filter((e) => e.parentElement === stage) }))
    .filter((s) => s.els.length)
  return { stage, screens }
}

const sameScreens = (a, b) => a.length === b.length && a.every((s, i) => (
  s.label === b[i].label && s.variant === b[i].variant && s.els.length === b[i].els.length && s.els.every((e, j) => e === b[i].els[j])
))

function clearMarks() {
  const root = document.documentElement
  ;['data-fs-ready', 'data-fs-dir', 'data-fs-measure'].forEach((a) => root.removeAttribute(a))
  document.querySelectorAll('[data-fs-screen], [data-fs-stage]').forEach((e) => {
    ;['data-fs-screen', 'data-fs-active', 'data-fs-variant', 'data-fs-stage'].forEach((a) => e.removeAttribute(a))
    e.style.zoom = ''
    e.style.maxHeight = ''
    e.style.width = ''
  })
}

const ICONS = {
  Home, Profile: UserRound, Live: Activity, Explorer: Compass, Lab: FlaskConical, Projects: FolderKanban, Decisions: Gavel, Contact: Mail,
  Overview: Layers, 'Data flow': GitBranch, Pipelines: Workflow, Models: Brain, Design: Lightbulb, Stack: Boxes, Explore: Rocket,
  Read: BookOpen, More: ArrowRight, About: Briefcase, Numbers: Hash, Timeline: Clock, Highlights: Sparkles, Audience: Globe2,
  Behaviour: MousePointerClick, Forecast: TrendingUp, Rhythm: CalendarClock, 'How it works': ShieldCheck,
}

// Fade the edge of a screen that scrolls inside its own panel, so it is obvious there is more above or below.
function cue(el) {
  if (!el || !el.hasAttribute('data-fs-active')) return
  const more = el.scrollHeight - el.clientHeight - el.scrollTop > 6
  const top = el.scrollTop > 6
  el.toggleAttribute('data-fs-more', more)
  el.toggleAttribute('data-fs-top', top)
}

// Give the cards on the screen that just opened a staggered entrance (CSS reads --fs-i; reduced motion switches it off).
function stagger(els) {
  document.querySelectorAll('[data-fs-i]').forEach((e) => { e.removeAttribute('data-fs-i'); e.style.removeProperty('--fs-i') })
  let n = 0
  const seen = new Set()
  els.forEach((root) => {
    root.querySelectorAll(':scope > *, :scope > * > *, :scope > * > * > *').forEach((e) => {
      if (n >= 14 || seen.has(e)) return
      const cs = getComputedStyle(e)
      if (cs.display === 'none' || cs.position === 'fixed' || cs.position === 'absolute') return
      const r = e.getBoundingClientRect()
      const framed = cs.borderTopWidth !== '0px' || cs.boxShadow !== 'none' || cs.backgroundImage !== 'none' || e.matches('h1, h2, h3, header, button, a, img, svg')
      if (r.height < 36 || r.width < 90 || !framed) return
      // never animate an element that already sits inside one we are animating
      for (const p of seen) if (p.contains(e)) return
      seen.add(e)
      e.setAttribute('data-fs-i', '')
      e.style.setProperty('--fs-i', String(n))
      n += 1
    })
  })
}

const typing = (t) => t && t.closest && t.closest('input, textarea, select, [contenteditable="true"]')
const overlayOpen = () => document.body.classList.contains('chat-open') || document.body.classList.contains('cp-open')

export default function FocusMode() {
  const { pathname, hash } = useLocation()
  const [view, setViewState] = useState(getView)
  const [narrow, setNarrow] = useState(() => window.matchMedia(NARROW).matches)
  const [labels, setLabels] = useState([])
  const [active, setActive] = useState(0)
  const [coach, setCoach] = useState(false)
  const [phone, setPhone] = useState(() => window.matchMedia('(max-width: 640px)').matches)
  const [menu, setMenu] = useState(false)
  const m = useRef({ screens: [], stage: null, active: 0, lastNav: 0, lastScroll: 0, scrollable: false, go: () => {} })

  useEffect(() => {
    const onView = () => setViewState(getView())
    window.addEventListener('view-change', onView)
    const mq = window.matchMedia(NARROW)
    const onMq = () => setNarrow(mq.matches)
    mq.addEventListener('change', onMq)
    const pq = window.matchMedia('(max-width: 640px)')
    const onPq = () => setPhone(pq.matches)
    pq.addEventListener('change', onPq)
    return () => { window.removeEventListener('view-change', onView); mq.removeEventListener('change', onMq); pq.removeEventListener('change', onPq) }
  }, [])

  // the screen menu closes on Escape and whenever the screen changes
  useEffect(() => { setMenu(false) }, [active, pathname])
  useEffect(() => {
    if (!menu) return undefined
    const k = (e) => { if (e.key === 'Escape') setMenu(false) }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [menu])

  // One-time hint on touch screens: what a swipe does here.
  useEffect(() => {
    if (view !== 'focus' || !window.matchMedia('(pointer: coarse)').matches || labels.length < 2) return undefined
    let seen = false
    try { seen = localStorage.getItem('fs_coach') === '1' } catch { /* private mode */ }
    if (seen) return undefined
    const t0 = setTimeout(() => setCoach(true), 1200)
    return () => clearTimeout(t0)
  }, [view, labels.length])
  useEffect(() => {
    if (!coach) return undefined
    const done = () => { setCoach(false); try { localStorage.setItem('fs_coach', '1') } catch { /* ignore */ } }
    const t1 = setTimeout(done, 7000)
    return () => clearTimeout(t1)
  }, [coach])
  useEffect(() => {
    if (coach && active > 0) { setCoach(false); try { localStorage.setItem('fs_coach', '1') } catch { /* ignore */ } }
  }, [active, coach])

  useEffect(() => {
    if (view !== 'focus') {
      const prev = document.querySelector('[data-fs-active]')
      clearMarks()
      setLabels([])
      if (prev && prev.isConnected) prev.scrollIntoView({ block: 'start' })
      return undefined
    }
    const st = m.current
    const root = document.documentElement
    let raf = 0
    let timer = 0

    const fit = () => {
      const cur = st.screens[st.active]
      if (!cur || !st.stage) return
      cur.els.forEach((e) => { e.style.zoom = ''; e.style.maxHeight = ''; e.style.width = '' })
      root.setAttribute('data-fs-measure', '')
      const cs = getComputedStyle(st.stage)
      const inner = st.stage.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0)
      let used = 0
      for (const c of st.stage.children) {
        if (c.hasAttribute('data-fs-screen')) continue
        const s = getComputedStyle(c)
        if (s.display === 'none' || s.position === 'fixed' || s.position === 'absolute') continue
        used += c.getBoundingClientRect().height + (parseFloat(s.marginTop) || 0) + (parseFloat(s.marginBottom) || 0)
      }
      const avail = inner - used - 6
      let natural = 0
      cur.els.forEach((e) => { natural += e.scrollHeight })
      root.removeAttribute('data-fs-measure')
      let z = 1
      if (avail > 0 && natural > avail) z = Math.max(minZoom(), avail / natural)
      if (avail > 0 && natural < avail * 0.96 && maxZoomUp() > 1) {
        // grow to fill the height (CSS zoom already keeps width:100% at the window edge)
        const apply = (v) => cur.els.forEach((e) => { e.style.zoom = String(v) })
        const visual = () => {
          root.setAttribute('data-fs-measure', '')
          let h = 0
          cur.els.forEach((e) => { e.style.flex = 'none'; h += e.getBoundingClientRect().height; e.style.flex = '' })
          root.removeAttribute('data-fs-measure')
          return h
        }
        z = Math.min(maxZoomUp(), (avail * 0.95) / natural)
        for (let k = 0; k < 4 && z > 1.01; k += 1) {
          apply(z)
          const h = visual()
          if (h <= avail * 0.965) break
          z = Math.max(1, z * ((avail * 0.95) / h))
        }
        if (z <= 1.01) { z = 1; cur.els.forEach((e) => { e.style.zoom = ''; e.style.width = '' }) }
      } else if (z < 1) cur.els.forEach((e) => { e.style.zoom = String(z) })
      if (cur.els.length === 1 && avail > 0) cur.els[0].style.maxHeight = `${Math.floor(avail / z)}px`
      st.scrollable = z <= 1 && natural * z > avail + 2
      cur.els.forEach(cue)
      // the entrance animation briefly pushes cards below the fold: check again once it has settled so the "more below" fade is not left on
      clearTimeout(st.cueTimer)
      st.cueTimer = setTimeout(() => { cur.els.forEach(cue); st.cueTimer = setTimeout(() => cur.els.forEach(cue), 900) }, 700)
    }
    const scheduleFit = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fit) }

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleFit) : null
    let observed = []
    const observe = () => {
      if (!ro) return
      observed.forEach((e) => ro.unobserve(e))
      observed = st.screens[st.active] ? [...st.screens[st.active].els] : []
      observed.forEach((e) => ro.observe(e))
    }

    const paint = () => {
      const all = new Set()
      st.screens.forEach((s) => s.els.forEach((e) => all.add(e)))
      document.querySelectorAll('[data-fs-screen]').forEach((e) => {
        if (!all.has(e)) {
          ;['data-fs-screen', 'data-fs-active', 'data-fs-variant'].forEach((a) => e.removeAttribute(a))
          e.style.zoom = ''
          e.style.maxHeight = ''
        }
      })
      document.querySelectorAll('[data-fs-stage]').forEach((e) => { if (e !== st.stage) e.removeAttribute('data-fs-stage') })
      st.stage.setAttribute('data-fs-stage', '')
      all.forEach((e) => {
        e.setAttribute('data-fs-screen', '')
        e.removeAttribute('data-fs-active')
        e.removeAttribute('data-fs-variant')
        e.style.zoom = ''
        e.style.maxHeight = ''
        e.style.width = ''
      })
      const cur = st.screens[st.active]
      cur.els.forEach((e) => {
        e.setAttribute('data-fs-active', '')
        if (cur.variant) e.setAttribute('data-fs-variant', cur.variant)
        e.scrollTop = 0
      })
      root.setAttribute('data-fs-ready', '')
      root.style.setProperty('--fs-p', String(st.screens.length > 1 ? st.active / (st.screens.length - 1) : 0))
      stagger(cur.els)
      observe()
      fit()
    }

    const startIndex = (screens) => {
      let idx = 0
      const seen = new Set()
      screens.forEach((s, i) => {
        const first = !seen.has(s.els[0])
        seen.add(s.els[0])
        if (first && s.els[0].getBoundingClientRect().top <= window.innerHeight * 0.4) idx = i
      })
      return idx
    }

    let first = true
    const sync = () => {
      const { stage, screens } = collect(pathname, narrow)
      if (!screens.length) {
        if (st.screens.length) { clearMarks(); st.screens = []; st.stage = null; setLabels([]) }
        return
      }
      if (sameScreens(screens, st.screens) && stage === st.stage) return
      const prevLabel = st.screens[st.active] && st.screens[st.active].label
      st.screens = screens
      st.stage = stage
      let idx = prevLabel ? screens.findIndex((s) => s.label === prevLabel) : -1
      if (idx < 0) idx = first ? startIndex(screens) : 0
      first = false
      st.active = Math.min(Math.max(idx, 0), screens.length - 1)
      const next = screens.map((s) => s.label)
      setLabels((old) => (old.join('|') === next.join('|') ? old : next))
      setActive(st.active)
      paint()
    }

    const go = (i, dir) => {
      if (!st.screens.length) return
      const n = Math.min(Math.max(i, 0), st.screens.length - 1)
      if (n === st.active) return
      st.lastNav = Date.now()
      root.setAttribute('data-fs-dir', dir || (n > st.active ? 'next' : 'prev'))
      st.active = n
      setActive(n)
      paint()
    }
    st.go = go

    const gotoEl = (el) => {
      if (!el) return false
      const i = st.screens.findIndex((s) => s.els.some((x) => x === el || x.contains(el)))
      if (i < 0) return false
      go(i)
      return true
    }
    const gotoHash = (h) => {
      if (!h || h === '#') return false
      if (h === '#explorer') return gotoEl(q('.carousel'))
      try { return gotoEl(q(h)) } catch { return false }
    }

    const ready = () => root.hasAttribute('data-fs-ready') && st.screens.length > 0
    const blocked = (e) => overlayOpen() || typing(e.target)

    const onKey = (e) => {
      if (!ready() || blocked(e) || e.metaKey || e.ctrlKey || e.altKey) return
      const k = e.key
      // on the Explorer screen the carousel owns the left/right arrows (it switches slides); PageUp/PageDown or [ ] still move between screens
      const cur = st.screens[st.active]
      const ownsArrows = cur && cur.els.some((el) => el.matches('.carousel'))
      const next = k === ']' || k === 'PageDown' || (!ownsArrows && k === 'ArrowRight') || (!st.scrollable && k === 'ArrowDown')
      const prev = k === '[' || k === 'PageUp' || (!ownsArrows && k === 'ArrowLeft') || (!st.scrollable && k === 'ArrowUp')
      if (next) { go(st.active + 1, 'next'); e.preventDefault() }
      else if (prev) { go(st.active - 1, 'prev'); e.preventDefault() }
    }

    const onWheel = (e) => {
      if (!ready() || overlayOpen() || typing(e.target)) return
      if (Math.abs(e.deltaY) < 24 || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return
      if (e.target.closest && e.target.closest('.ca-panel, .cp-overlay, .platforms-panel, .tp-pop')) return
      const now = Date.now()
      if (now - st.lastNav < 700) return
      for (let n = e.target; n && n !== document.body; n = n.parentElement) {
        if (n.nodeType !== 1) continue
        const s = getComputedStyle(n)
        if (/(auto|scroll)/.test(s.overflowY) && n.scrollHeight > n.clientHeight + 1) {
          const atTop = n.scrollTop <= 0
          const atBottom = n.scrollTop + n.clientHeight >= n.scrollHeight - 1
          if ((e.deltaY > 0 && !atBottom) || (e.deltaY < 0 && !atTop)) return
          if (now - st.lastScroll < 250) return
        }
      }
      go(st.active + (e.deltaY > 0 ? 1 : -1), e.deltaY > 0 ? 'next' : 'prev')
    }

    let t0 = null
    const onTouchStart = (e) => { const t = e.touches[0]; t0 = t ? { x: t.clientX, y: t.clientY, target: e.target } : null }
    const onTouchEnd = (e) => {
      if (!t0 || !ready() || overlayOpen()) return
      const t = e.changedTouches[0]
      const dx = t.clientX - t0.x
      const dy = t.clientY - t0.y
      const target = t0.target
      t0 = null
      if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.6) return
      if (target.closest && target.closest('.carousel')) {
        // The Explorer pages through its own views; at the first or last view the swipe carries on to the neighbouring screen.
        const dots = [...document.querySelectorAll('.carousel .carousel-dot')]
        const at = dots.findIndex((d) => d.classList.contains('active'))
        const edge = dx < 0 ? at === dots.length - 1 : at === 0
        if (dots.length && at >= 0 && edge && !target.closest('.leaflet-container, .gx-globe-wrap, .gx-tabs, input, textarea, [data-fs-noswipe]')) {
          go(st.active + (dx < 0 ? 1 : -1), dx < 0 ? 'next' : 'prev')
        }
        return
      }
      if (target.closest && target.closest('.platforms-panel, .tp-pop, input, textarea, [data-fs-noswipe]')) return
      for (let n = target; n && n !== document.body; n = n.parentElement) {
        if (n.nodeType === 1 && /(auto|scroll)/.test(getComputedStyle(n).overflowX) && n.scrollWidth > n.clientWidth + 1) return
      }
      go(st.active + (dx < 0 ? 1 : -1), dx < 0 ? 'next' : 'prev')
    }

    const onClick = (e) => {
      if (!ready() || e.defaultPrevented) return
      const a = e.target.closest && e.target.closest('a[href]')
      if (!a) return
      const href = a.getAttribute('href') || ''
      const h = href.startsWith('#') ? href : (href.startsWith('/#') && pathname === '/' ? href.slice(1) : null)
      if (h && gotoHash(h)) e.preventDefault()
    }
    const onCarousel = () => { if (ready()) gotoEl(q('.carousel')) }
    const onGoto = (e) => { if (ready() && e.detail) gotoHash(e.detail.hash) }
    const onScroll = (e) => { st.lastScroll = Date.now(); if (e.target && e.target.nodeType === 1) cue(e.target) }
    const onResize = () => { sync(); scheduleFit() }

    const mo = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(sync, 90) })
    const rootEl = document.getElementById('root')
    if (rootEl) mo.observe(rootEl, { childList: true, subtree: true })

    sync()
    if (hash) setTimeout(() => gotoHash(hash), 60)

    window.addEventListener('keydown', onKey)
    window.addEventListener('wheel', onWheel, { passive: true })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    document.addEventListener('click', onClick)
    document.addEventListener('scroll', onScroll, true)
    window.addEventListener('carousel-jump', onCarousel)
    window.addEventListener('focus-goto', onGoto)
    window.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', onResize)

    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(timer)
      mo.disconnect()
      if (ro) ro.disconnect()
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchend', onTouchEnd)
      document.removeEventListener('click', onClick)
      document.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('carousel-jump', onCarousel)
      window.removeEventListener('focus-goto', onGoto)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
      st.screens = []
      st.stage = null
    }
  }, [view, pathname, hash, narrow])

  if (view !== 'focus' || labels.length < 2) return null
  const st = m.current
  const last = labels.length - 1
  return (
    <>
    {pathname !== '/analytics' && (
      <Link to="/analytics" className="fs-vis" aria-label="Visitor analytics" title="Visitor analytics"><BarChart3 size={22} /></Link>
    )}
    {coach && (
      <button type="button" className="fs-coach" onClick={() => { setCoach(false); try { localStorage.setItem('fs_coach', '1') } catch { /* ignore */ } }}>
        <b>Swipe left or right</b> to change screen. In Explorer, swipe moves between views, then carries on.
      </button>
    )}
    <div className="fs-progress" aria-hidden="true"><i style={{ transform: `scaleX(${(active + 1) / labels.length})` }} /></div>
    {phone ? (
      <>
        {menu && (
          <>
            <button type="button" className="fs-scrim" aria-label="Close screen menu" onClick={() => setMenu(false)} />
            <ul className="fs-menu" role="menu" aria-label="Go to screen">
              {labels.map((l, i) => {
                const Ic = ICONS[l] || Circle
                return (
                  <li key={`${l}-${i}`} style={{ '--i': i }}>
                    <button type="button" role="menuitem" className={`fs-menu-item${i === active ? ' on' : ''}`} onClick={() => { st.go(i); setMenu(false) }}>
                      <span className="fs-menu-ic"><Ic size={18} aria-hidden="true" /></span><span>{l}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </>
        )}
        <nav className="fs-dock fs-compact" aria-label="Screens">
          <button type="button" className="fs-arrow" onClick={() => st.go(active - 1, 'prev')} disabled={active === 0} aria-label="Previous screen"><ChevronLeft size={18} /></button>
          <button type="button" className="fs-cur" onClick={() => setMenu((v) => !v)} aria-haspopup="menu" aria-expanded={menu} aria-label={`${labels[active]}, screen ${active + 1} of ${labels.length}. Open screen menu`}>
            {(() => { const Ic = ICONS[labels[active]] || Circle; return <Ic className="fs-ic" size={16} aria-hidden="true" /> })()}
            <span className="fs-cur-t">{labels[active]}</span>
            <span className="fs-cur-n">{active + 1}/{labels.length}</span>
            <ChevronUp className="fs-cur-c" size={14} aria-hidden="true" />
          </button>
          <button type="button" className="fs-arrow" onClick={() => st.go(active + 1, 'next')} disabled={active === last} aria-label="Next screen"><ChevronRight size={18} /></button>
          <span className="fs-sr" role="status" aria-live="polite">{`Screen ${active + 1} of ${labels.length}: ${labels[active]}`}</span>
        </nav>
      </>
    ) : (
      <nav className="fs-dock" aria-label="Screens" data-label={labels[active]}>
        <button type="button" className="fs-arrow" onClick={() => st.go(active - 1, 'prev')} disabled={active === 0} aria-label="Previous screen"><ChevronLeft size={18} /></button>
        <ol className="fs-items">
          {labels.map((l, i) => (
            <li key={`${l}-${i}`}>
              <button type="button" className={`fs-item${i === active ? ' on' : ''}`} onClick={() => st.go(i)} aria-label={`${l}, screen ${i + 1} of ${labels.length}`} aria-current={i === active ? 'step' : undefined}>
                {(() => { const Ic = ICONS[l] || Circle; return <Ic className="fs-ic" size={16} aria-hidden="true" /> })()}
                <span className="fs-n">{i + 1}</span><span className="fs-t">{l}</span>
              </button>
            </li>
          ))}
        </ol>
        <button type="button" className="fs-arrow" onClick={() => st.go(active + 1, 'next')} disabled={active === last} aria-label="Next screen"><ChevronRight size={18} /></button>
        <span className="fs-sr" role="status" aria-live="polite">{`Screen ${active + 1} of ${labels.length}: ${labels[active]}`}</span>
      </nav>
    )}
    </>
  )
}
