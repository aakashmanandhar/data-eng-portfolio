import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, ChevronUp, Globe2, CalendarDays, MapPin, TrendingUp, TrendingDown } from 'lucide-react'
import { fmtInt } from './analytics/charts'

const API_BASE = import.meta.env.VITE_API_BASE_URL || ''

/* A random id kept in this browser only to recognise return visits. It is hashed on the server and switched off entirely
   when the browser sends Do Not Track or Global Privacy Control. */
function visitorId() {
  try {
    if (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true) return ''
    let id = localStorage.getItem('visitor_id')
    if (!id) {
      id = crypto.randomUUID()
      localStorage.setItem('visitor_id', id)
    }
    return id
  } catch {
    return ''
  }
}

function referrerHost() {
  try {
    let host = sessionStorage.getItem('visitor_ref')
    if (host === null) {
      host = document.referrer ? new URL(document.referrer).hostname : ''
      sessionStorage.setItem('visitor_ref', host)
    }
    return host
  } catch {
    return ''
  }
}

/* country code -> flag emoji (renders as the two letters where a platform has no flag glyphs) */
const flag = (code) => (code && code.length === 2 ? String.fromCodePoint(...[...code.toUpperCase()].map((c) => 127397 + c.charCodeAt(0))) : '')

/* eases a number up to its target once; honours reduced motion */
function useCountUp(target, ms = 700) {
  const [v, setV] = useState(target)
  const from = useRef(0)
  useEffect(() => {
    if (typeof target !== 'number') return undefined
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(target); return undefined }
    let raf, t0
    const start = from.current
    const step = (t) => {
      if (!t0) t0 = t
      const k = Math.min(1, (t - t0) / ms)
      setV(Math.round(start + (target - start) * (1 - Math.pow(1 - k, 3))))
      if (k < 1) raf = requestAnimationFrame(step); else from.current = target
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return v
}

function AreaChart({ values }) {
  const W = 300, H = 76
  const v = values && values.length > 1 ? values : [0, 0]
  const max = Math.max(1, ...v)
  const pts = v.map((y, i) => [(i / (v.length - 1)) * W, H - 6 - (y / max) * (H - 16)])
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')
  const last = pts[pts.length - 1]
  return (
    <div className="vw-chart" role="img" aria-label="Visitors per day, last 14 days">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="vw-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="currentColor" stopOpacity="0.32" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1="0" x2={W} y1={H - 1} y2={H - 1} className="vw-base" vectorEffect="non-scaling-stroke" />
        <path d={`${line} L${W} ${H} L0 ${H} Z`} fill="url(#vw-fill)" className="vw-area" />
        <path d={line} pathLength="1" className="vw-line" fill="none" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="vw-pt" style={{ left: `${(last[0] / W) * 100}%`, top: `${(last[1] / H) * 100}%` }} aria-hidden="true" />
    </div>
  )
}

function VisitorWidget() {
  const location = useLocation()
  const pathRef = useRef(location.pathname)
  const wrapRef = useRef(null)
  const [count, setCount] = useState(null)
  const [data, setData] = useState(null)
  const [open, setOpen] = useState(false)

  const beat = useCallback(() => {
    let sessionId = sessionStorage.getItem('visitor_session_id')
    if (!sessionId) {
      sessionId = crypto.randomUUID()
      sessionStorage.setItem('visitor_session_id', sessionId)
    }
    fetch(`${API_BASE}/api/visitor-heartbeat/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({ session_id: sessionId, visitor_id: visitorId(), path: pathRef.current, referrer: referrerHost() }),
    }).catch(() => {})
  }, [])

  const fetchCount = useCallback(() => {
    fetch(`${API_BASE}/api/visitor-count/`)
      .then((res) => res.json())
      .then((d) => setCount(d.active_visitors))
      .catch(() => {})
  }, [])

  useEffect(() => {
    beat()
    fetchCount()
    const a = setInterval(beat, 15000)
    const b = setInterval(fetchCount, 15000)
    return () => { clearInterval(a); clearInterval(b) }
  }, [beat, fetchCount])

  // a page change is a page view: tell the server straight away
  useEffect(() => {
    if (pathRef.current !== location.pathname) {
      pathRef.current = location.pathname
      beat()
    }
    setOpen(false)
  }, [location.pathname, beat])

  const loadStats = useCallback(() => {
    fetch(`${API_BASE}/api/visitor-analytics/`)
      .then((res) => res.json())
      .then(setData)
      .catch(() => {})
  }, [])

  useEffect(() => {
    const t = setTimeout(loadStats, 2500)
    return () => clearTimeout(t)
  }, [loadStats])

  const todayN = data && data.totals ? data.totals.visitors_today : null
  const todayShown = useCountUp(open ? todayN : null)

  useEffect(() => {
    if (!open) return undefined
    loadStats()
    const onDown = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false) }
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open, loadStats])

  if (count === null) return null
  const t = data && data.totals
  const top = data ? data.countries.slice(0, 3) : []
  const daily = data ? data.daily.slice(-14).map((d) => d.visitors) : []
  const prev = daily.slice(-8, -1)
  const avg = prev.length ? prev.reduce((a, b) => a + b, 0) / prev.length : 0
  const delta = t && avg >= 1 ? Math.round(((t.visitors_today - avg) / avg) * 100) : null
  const maxShare = Math.max(1, ...top.map((c) => c.share))

  return (
    <div className="visitor-widget-wrap vw" ref={wrapRef}>
      {open && (
        <Link to="/analytics" className="vw-panel" aria-label="Open the full visitor analytics page">
          <div className="vw-glow" aria-hidden="true" />
          <div className="vw-head">
            <span className="vw-eyebrow"><span className="vw-radar" aria-hidden="true" /> Live audience</span>
            <span className="vw-open">Analytics <ArrowUpRight size={13} /></span>
          </div>
          {t ? (
            <>
              <div className="vw-hero" style={{ '--i': 0 }}>
                <div>
                  <div className="vw-big">{fmtInt(todayShown ?? t.visitors_today)}</div>
                  <div className="vw-sub">visitors today</div>
                </div>
                {delta !== null && (
                  <span className={`vw-delta ${delta >= 0 ? 'up' : 'down'}`} title="Compared with the daily average of the previous 7 days">
                    {delta >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}{delta >= 0 ? '+' : ''}{delta}%
                  </span>
                )}
              </div>
              <div className="vw-trend" style={{ '--i': 1 }}>
                <AreaChart values={daily} />
                <div className="vw-axis"><span>14 days ago</span><span>Today</span></div>
              </div>
              <div className="vw-tiles" style={{ '--i': 2 }}>
                <div><CalendarDays size={14} aria-hidden="true" /><b>{fmtInt(t.visitors_7d)}</b><span>7 days</span></div>
                <div><CalendarDays size={14} aria-hidden="true" /><b>{fmtInt(t.visitors_30d)}</b><span>30 days</span></div>
                <div><Globe2 size={14} aria-hidden="true" /><b>{fmtInt(t.countries_90d)}</b><span>Countries</span></div>
              </div>
              {top.length > 0 && (
                <ul className="vw-list" aria-label="Top countries">
                  {top.map((c, i) => (
                    <li key={c.code} style={{ '--i': 3 + i }}>
                      <span className="vw-flag" aria-hidden="true">{flag(c.code)}</span>
                      <span className="vw-cname">{c.name}</span>
                      <span className="vw-bar" aria-hidden="true"><i style={{ '--w': `${(c.share / maxShare) * 100}%` }} /></span>
                      <b>{Math.round(c.share)}%</b>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <div className="vw-skel" aria-hidden="true"><i /><i /><i /></div>
          )}
          <div className="vw-cta"><MapPin size={14} aria-hidden="true" /> Explore the globe &amp; AI forecast <ArrowRight size={15} /></div>
        </Link>
      )}
      <button type="button" className={`vw-pill${open ? ' open' : ''}`} onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="true">
        <span className="vw-radar" aria-hidden="true" />
        <span className="vw-count">{count}</span>
        <span className="vw-label">{count === 1 ? 'visitor' : 'visitors'} online</span>
        {top.length > 0 && (
          <span className="vw-flags" aria-hidden="true">{top.map((c) => <i key={c.code} title={c.name}>{flag(c.code)}</i>)}</span>
        )}
        <ChevronUp size={14} className="vw-chev" aria-hidden="true" />
      </button>
    </div>
  )
}

export default VisitorWidget
