import { useEffect, useId, useMemo, useRef, useState } from 'react'

/* Small dependency-free SVG/CSS charts. All colours come from CSS classes (analytics.css), so palettes and dark mode work. */

export const fmtInt = (n) => (n == null ? '–' : new Intl.NumberFormat('en').format(n))
export const fmtDur = (s) => {
  if (s == null) return '–'
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  return `${m}m ${String(s % 60).padStart(2, '0')}s`
}
const dayLabel = (iso, opts = { month: 'short', day: 'numeric' }) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en', { ...opts, timeZone: 'UTC' })
const niceMax = (v) => {
  if (v <= 4) return 4
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  const f = v / p
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p
}

export function Sparkline({ values, className = '', label }) {
  const id = useId().replace(/:/g, '')
  const W = 120, H = 36
  const { line, area } = useMemo(() => {
    const v = values && values.length > 1 ? values : [0, 0]
    const max = Math.max(1, ...v)
    const pts = v.map((y, i) => [(i / (v.length - 1)) * W, H - 3 - (y / max) * (H - 8)])
    const l = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')
    return { line: l, area: `${l} L${W} ${H} L0 ${H} Z` }
  }, [values])
  return (
    <svg className={`va-spark ${className}`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.28" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/* 30 days of unique visitors plus the 7-day forecast with its 80 % band; hover/touch for exact values. */
export function TrendChart({ daily, forecast }) {
  const id = useId().replace(/:/g, '')
  const wrap = useRef(null)
  const [hover, setHover] = useState(null)
  const [W, setW] = useState(680) // the chart is drawn at its real pixel width, so text stays readable on phones
  const H = W < 480 ? 210 : 250
  const P = { l: 32, r: 12, t: 14, b: 28 }
  useEffect(() => {
    const el = wrap.current
    if (!el) return undefined
    const ro = new ResizeObserver(() => setW(Math.max(260, Math.round(el.clientWidth))))
    ro.observe(el)
    setW(Math.max(260, Math.round(el.clientWidth)))
    return () => ro.disconnect()
  }, [])

  const model = useMemo(() => {
    const hist = daily.map((d) => ({ date: d.d, v: d.visitors }))
    const have = new Set(hist.map((h) => h.date))
    const fc = forecast
      ? forecast.dates.map((date, i) => ({ date, y: forecast.yhat[i], lo: forecast.lo[i], hi: forecast.hi[i] }))
      : []
    const dates = [...hist.map((h) => h.date), ...fc.filter((f) => !have.has(f.date)).map((f) => f.date)]
    const max = niceMax(Math.max(1, ...hist.map((h) => h.v), ...fc.map((f) => f.hi)))
    const x = (i) => P.l + (i / Math.max(1, dates.length - 1)) * (W - P.l - P.r)
    const y = (v) => P.t + (1 - v / max) * (H - P.t - P.b)
    const idx = new Map(dates.map((d, i) => [d, i]))
    const actual = hist.map((h) => [x(idx.get(h.date)), y(h.v)])
    // the last point is today and still partial, so the solid line stops before it
    const solid = actual.slice(0, -1)
    const line = solid.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')
    const area = solid.length > 1 ? `${line} L${solid[solid.length - 1][0].toFixed(1)} ${H - P.b} L${solid[0][0].toFixed(1)} ${H - P.b} Z` : ''
    const fPts = fc.map((f) => ({ ...f, px: x(idx.get(f.date)), py: y(f.y), plo: y(f.lo), phi: y(f.hi) }))
    const fLine = fPts.map((p, i) => `${i ? 'L' : 'M'}${p.px.toFixed(1)} ${p.py.toFixed(1)}`).join(' ')
    const band = fPts.length
      ? `${fPts.map((p, i) => `${i ? 'L' : 'M'}${p.px.toFixed(1)} ${p.phi.toFixed(1)}`).join(' ')} ${[...fPts].reverse().map((p) => `L${p.px.toFixed(1)} ${p.plo.toFixed(1)}`).join(' ')} Z`
      : ''
    const ticks = [0, 0.5, 1].map((t) => ({ v: Math.round(max * t), py: y(max * t) }))
    const xt = dates.map((d, i) => ({ d, i })).filter(({ i }) => (dates.length - 1 - i) % 6 === 0)
    return { hist, fc, fPts, dates, x, y, actual, line, area, fLine, band, ticks, xt, todayX: x(hist.length - 1), max }
  }, [daily, forecast, W, H]) // eslint-disable-line react-hooks/exhaustive-deps

  const onMove = (e) => {
    const r = wrap.current.getBoundingClientRect()
    const px = ((e.clientX - r.left) / r.width) * W
    const i = Math.round(((px - P.l) / (W - P.l - P.r)) * (model.dates.length - 1))
    setHover(Math.max(0, Math.min(model.dates.length - 1, i)))
  }
  const hDate = hover != null ? model.dates[hover] : null
  const hAct = hDate ? model.hist.find((h) => h.date === hDate) : null
  const hFc = hDate ? model.fPts.find((f) => f.date === hDate) : null

  return (
    <div className="va-trend" ref={wrap} onPointerMove={onMove} onPointerLeave={() => setHover(null)} onPointerDown={onMove}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Unique visitors per day for the last ${daily.length} days${forecast ? ' and a 7 day forecast' : ''}`}>
        <defs>
          <linearGradient id={`${id}a`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--accent1)" stopOpacity="0.30" />
            <stop offset="1" stopColor="var(--accent1)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {model.ticks.map((t) => (
          <g key={t.v}>
            <line className="va-gl" x1={P.l} x2={W - P.r} y1={t.py} y2={t.py} />
            <text className="va-axis" x={P.l - 8} y={t.py + 3.5} textAnchor="end">{t.v}</text>
          </g>
        ))}
        {model.xt.map(({ d, i }) => (
          <text key={d} className="va-axis" x={model.x(i)} y={H - 8} textAnchor={i === model.dates.length - 1 ? 'end' : i === 0 ? 'start' : 'middle'}>{dayLabel(d)}</text>
        ))}
        {model.fPts.length > 0 && <rect className="va-fc-zone" x={model.todayX} y={P.t} width={W - P.r - model.todayX} height={H - P.t - P.b} rx="6" />}
        {model.area && <path d={model.area} fill={`url(#${id}a)`} />}
        {model.band && <path className="va-band" d={model.band} />}
        <path className="va-line" d={model.line} />
        {model.fPts.length > 0 && <path className="va-fline" d={model.fLine} />}
        {model.actual.length > 0 && (
          <circle className="va-today" cx={model.actual[model.actual.length - 1][0]} cy={model.actual[model.actual.length - 1][1]} r="4.5" />
        )}
        {hover != null && <line className="va-cursor" x1={model.x(hover)} x2={model.x(hover)} y1={P.t} y2={H - P.b} />}
        {hAct && <circle className="va-dot" cx={model.x(hover)} cy={model.y(hAct.v)} r="4" />}
        {hFc && <circle className="va-dot fc" cx={hFc.px} cy={hFc.py} r="4" />}
      </svg>
      {hover != null && (
        <div className="va-tip" style={{ left: `${Math.min(86, Math.max(14, (model.x(hover) / W) * 100))}%` }}>
          <b>{dayLabel(hDate, { weekday: 'short', month: 'short', day: 'numeric' })}</b>
          {hAct && <span><i className="k a" />{hAct.v} visitor{hAct.v === 1 ? '' : 's'}{hDate === model.hist[model.hist.length - 1].date ? ' so far' : ''}</span>}
          {hFc && <span><i className="k f" />forecast {Math.round(hFc.y)} <small>({Math.round(hFc.lo)}–{Math.round(hFc.hi)})</small></span>}
        </div>
      )}
    </div>
  )
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export function Heatmap({ heat }) {
  const max = Math.max(1, ...heat.flat())
  return (
    <div className="va-heat" role="img" aria-label="Visits by weekday and hour of day in UTC">
      <div className="va-heat-hours" aria-hidden="true">
        <span />
        {[0, 6, 12, 18].map((h) => <span key={h} style={{ gridColumn: `${h + 2} / span 6` }}>{String(h).padStart(2, '0')}:00</span>)}
      </div>
      {heat.map((row, d) => (
        <div className="va-heat-row" key={d}>
          <span className="va-heat-day">{DAYS[d]}</span>
          {row.map((v, h) => (
            <i key={h} title={`${DAYS[d]} ${String(h).padStart(2, '0')}:00 UTC · ${v} visit${v === 1 ? '' : 's'}`}
              style={{ '--i': v ? 0.14 + 0.86 * (v / max) : 0 }} className={v ? 'on' : ''} />
          ))}
        </div>
      ))}
    </div>
  )
}

export function BarList({ items, empty = 'Nothing yet' }) {
  const max = Math.max(1, ...items.map((i) => i.value))
  if (!items.length) return <p className="va-empty">{empty}</p>
  return (
    <ul className="va-bars">
      {items.map((it) => (
        <li key={it.key || it.label}>
          <div className="va-bar-top">
            {it.badge && <span className="va-cc">{it.badge}</span>}
            <span className="va-bar-label" title={it.label}>{it.label}</span>
            {it.extra && <span className="va-bar-extra">{it.extra}</span>}
            <b>{it.display ?? fmtInt(it.value)}</b>
          </div>
          <div className="va-bar-track"><i style={{ width: `${Math.max(3, (it.value / max) * 100)}%` }} /></div>
        </li>
      ))}
    </ul>
  )
}

export function Donut({ segments, centre, caption }) {
  const total = segments.reduce((a, s) => a + s.value, 0)
  let acc = 0
  return (
    <div className="va-donut-wrap">
      <div className="va-donut">
        <svg viewBox="0 0 42 42" role="img" aria-label={segments.map((s) => `${s.label} ${total ? Math.round((s.value / total) * 100) : 0}%`).join(', ')}>
          <circle className="va-donut-bg" cx="21" cy="21" r="15.9155" />
          {total > 0 && segments.map((s, i) => {
            const pct = (s.value / total) * 100
            const el = (
              <circle key={s.label} className={`va-arc s${i + 1}`} cx="21" cy="21" r="15.9155" pathLength="100"
                strokeDasharray={`${Math.max(0, pct - 1.2)} ${100 - Math.max(0, pct - 1.2)}`} strokeDashoffset={-acc} />
            )
            acc += pct
            return el
          })}
        </svg>
        <div className="va-donut-c"><b>{centre}</b><small>{caption}</small></div>
      </div>
      <ul className="va-legend">
        {segments.map((s, i) => (
          <li key={s.label}><i className={`s${i + 1}`} />{s.label}<b>{total ? Math.round((s.value / total) * 100) : 0}%</b></li>
        ))}
      </ul>
    </div>
  )
}
