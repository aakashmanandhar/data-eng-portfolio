import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, ChevronUp } from 'lucide-react'
import { Sparkline, fmtInt } from './analytics/charts'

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

  return (
    <div className="visitor-widget-wrap vw" ref={wrapRef}>
      {open && (
        <Link to="/analytics" className="vw-panel" aria-label="Open the full visitor analytics page">
          <div className="vw-head">
            <span className="vw-eyebrow"><i aria-hidden="true" /> Live audience</span>
            <span className="vw-open">Analytics <ArrowUpRight size={13} /></span>
          </div>
          {t ? (
            <>
              <div className="vw-kpis">
                <div><b>{fmtInt(t.visitors_today)}</b><span>Today</span></div>
                <div><b>{fmtInt(t.visitors_7d)}</b><span>7 days</span></div>
                <div><b>{fmtInt(t.visitors_30d)}</b><span>30 days</span></div>
              </div>
              <div className="vw-trend">
                <Sparkline values={data.daily.slice(-14).map((d) => d.visitors)} label="Visitors per day, last 14 days" />
                <small>Last 14 days</small>
              </div>
              {top.length > 0 && (
                <div className="vw-top" aria-label="Top countries">
                  {top.map((c) => <span key={c.code}><i>{c.code}</i>{Math.round(c.share)}%</span>)}
                  {t.countries_90d > top.length && <span className="more">+{t.countries_90d - top.length} more</span>}
                </div>
              )}
            </>
          ) : (
            <div className="vw-skel" aria-hidden="true"><i /><i /><i /></div>
          )}
          <div className="vw-foot">Globe, countries &amp; AI forecast <ArrowRight size={14} /></div>
        </Link>
      )}
      <button type="button" className={`vw-pill${open ? ' open' : ''}`} onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="true">
        <span className="vw-dot" aria-hidden="true" />
        <span className="vw-count">{count}</span>
        <span className="vw-label">{count === 1 ? 'visitor' : 'visitors'} online</span>
        <ChevronUp size={14} className="vw-chev" aria-hidden="true" />
      </button>
    </div>
  )
}

export default VisitorWidget
