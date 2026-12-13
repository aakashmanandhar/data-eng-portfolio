import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft, Moon, Sun, Globe2, Repeat, TrendingUp, TrendingDown, Clock, Link2, MapPin, Users, Sparkles, RefreshCw,
  Server, Database, Cpu, Cloud, MonitorSmartphone, ShieldCheck, Check, X, Pause, Play, Activity, Plane, Compass, CalendarDays, Radio, UserRound
} from 'lucide-react'
import '../App.css'
import '../analytics.css'
import ThemePicker from '../components/ThemePicker'
import ViewToggle from '../components/ViewToggle'
import GlobeView from '../components/analytics/Globe'
import { BarList, Donut, Heatmap, Sparkline, TrendChart, fmtDur, fmtInt } from '../components/analytics/charts'

const API_BASE = import.meta.env.VITE_API_BASE_URL || ''
const INSIGHT_ICON = { globe: Globe2, repeat: Repeat, trend: TrendingUp, clock: Clock, link: Link2 }
const DEVICE_LABEL = { desktop: 'Desktop', mobile: 'Mobile', tablet: 'Tablet', unknown: 'Unknown' }
const ACRONYMS = new Set(['sap', 'gcp', 'ai', 'ml', 'etl', 'dbt', 'gis', 'rag', 'api', 'sql', 'aws', 'cv'])
const words = (slug) => slug.split('-').map((w, i) => (ACRONYMS.has(w) ? w.toUpperCase() : i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w)).join(' ')
const pathName = (p) => (p === '/' ? 'Home' : p.startsWith('/case-studies/') ? `Case study · ${words(p.split('/')[2] || '')}` : words(p.replace(/^\//, '')))
const dateLabel = (iso) => (iso ? new Date(iso).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' }) : '')

const ago = (sec) => (sec < 60 ? 'just now' : sec < 3600 ? `${Math.floor(sec / 60)} min ago` : sec < 86400 ? `${Math.floor(sec / 3600)} h ago` : `${Math.floor(sec / 86400)} d ago`)
const km = (n) => `${Math.round(n).toLocaleString('en')} km`

/** "Your visit": kept only in this browser (localStorage); nothing here is sent anywhere. */
function useYourVisit() {
  const [v, setV] = useState(null)
  useEffect(() => {
    const dnt = navigator.doNotTrack === '1' || navigator.globalPrivacyControl === true
    const now = Date.now()
    let rec = { first: now, count: 1 }
    if (!dnt) {
      try {
        const raw = JSON.parse(localStorage.getItem('va_visit') || 'null')
        if (raw && raw.first) rec = raw
        if (!sessionStorage.getItem('va_counted')) {
          if (raw && raw.first) rec.count = (raw.count || 1) + 1
          sessionStorage.setItem('va_counted', '1')
        }
        localStorage.setItem('va_visit', JSON.stringify(rec))
      } catch { /* private mode */ }
    }
    const ua = navigator.userAgent
    const device = /iPad|Tablet/i.test(ua) ? 'tablet' : /Mobi|Android|iPhone/i.test(ua) ? 'mobile' : 'desktop'
    setV({ ...rec, device, dnt })
  }, [])
  return v
}

function YourVisit({ countries }) {
  const v = useYourVisit()
  if (!v) return null
  const days = Math.floor((Date.now() - v.first) / 86400000)
  return (
    <Card title="Your visit" sub="Stored only in this browser" className="va-you">
      <ul className="va-you-list">
        <li><UserRound size={15} /><span>{v.count === 1 ? 'First visit' : `Visit number ${v.count}`}</span></li>
        <li><CalendarDays size={15} /><span>{days < 1 ? 'Joined today' : `First seen ${_plural(days, 'day')} ago`}</span></li>
        <li><MonitorSmartphone size={15} /><span>{DEVICE_LABEL[v.device]}</span></li>
        <li><Globe2 size={15} /><span>{countries.length ? `You’re one of visitors from ${countries.length} countries` : 'Be the first on the map'}</span></li>
      </ul>
      {v.dnt && <p className="va-note">Do Not Track is on, so your visit count isn’t kept.</p>}
    </Card>
  )
}
const _plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`

function Fact({ icon: Icon, label, value, sub }) {
  return (
    <div className="va-fact">
      <span className="va-fact-ic"><Icon size={18} /></span>
      <div><b>{value}</b><span>{label}</span>{sub && <i>{sub}</i>}</div>
    </div>
  )
}

function Delta({ value }) {
  if (value == null) return null
  const up = value >= 0
  const Ic = up ? TrendingUp : TrendingDown
  return <span className={`va-delta ${up ? 'up' : 'down'}`}><Ic size={12} />{up ? '+' : ''}{value}%</span>
}

function Kpi({ icon: Icon, label, value, unit, sub, extra, children }) {
  return (
    <article className="va-kpi">
      <header><span className="va-kpi-ic"><Icon size={16} /></span><span>{label}</span>{extra}</header>
      <div className="va-kpi-v">{value}{unit && <small>{unit}</small>}</div>
      <p>{sub}</p>
      {children}
    </article>
  )
}

function Card({ title, sub, right, children, className = '' }) {
  return (
    <section className={`va-card ${className}`}>
      <header className="va-card-h">
        <div><h3>{title}</h3>{sub && <p>{sub}</p>}</div>
        {right}
      </header>
      {children}
    </section>
  )
}

function Skeleton() {
  return (
    <div className="va-skeleton" aria-busy="true" aria-label="Loading analytics">
      <div className="va-hero-grid">
        <div><i style={{ height: 24, width: 190 }} /><i style={{ height: 56, width: '88%' }} /><i style={{ height: 18, width: '70%' }} />
          <div className="va-kpis"><i style={{ height: 128 }} /><i style={{ height: 128 }} /><i style={{ height: 128 }} /><i style={{ height: 128 }} /></div></div>
        <i style={{ height: 420, borderRadius: 24 }} />
      </div>
    </div>
  )
}

const STEPS = [
  { icon: Cloud, t: 'Edge', d: 'Cloudflare resolves the visitor’s country and forwards it as a header. The IP address stops there.' },
  { icon: Server, t: 'Ingest', d: 'A Django endpoint filters bots, classifies the device, and hashes the random browser id with a server secret.' },
  { icon: Database, t: 'Store', d: 'PostgreSQL keeps anonymous session and page-view rows: country, device, source, path, timestamps.' },
  { icon: Cpu, t: 'Model', d: 'Aggregates plus a trend + weekday regression with a hold-out back-test produce KPIs and a 7-day forecast.' },
  { icon: MonitorSmartphone, t: 'Serve', d: 'A cached JSON endpoint feeds this page, refreshed every 30 seconds, with no third-party analytics scripts.' },
]
const COLLECTED = ['Country (from the edge)', 'Device class and referrer host', 'Page paths and timing', 'A hashed random id, only to spot return visits']
const NOT_COLLECTED = ['IP address', 'Exact location, name or email', 'Cross-site tracking or ad cookies', 'Anything from the private to-do page']

export default function AnalyticsPage() {
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'))
  const [data, setData] = useState(null)
  const [error, setError] = useState(false)
  const [spin, setSpin] = useState(() => !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches))
  const [loadedAt, setLoadedAt] = useState(null)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try { localStorage.setItem('theme', theme) } catch { /* private mode */ }
  }, [theme])

  useEffect(() => {
    window.scrollTo(0, 0)
    const prev = document.title
    document.title = 'Visitor analytics | Aakash Manandhar'
    return () => { document.title = prev }
  }, [])

  const load = useCallback(() => {
    fetch(`${API_BASE}/api/visitor-analytics/`)
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.json() })
      .then((d) => { setData(d); setError(false); setLoadedAt(new Date()) })
      .catch(() => setError(true))
  }, [])
  useEffect(() => {
    load()
    const id = setInterval(() => { if (!document.hidden) load() }, 30000)
    return () => clearInterval(id)
  }, [load])

  const t = data && data.totals
  const countries = useMemo(() => (data ? data.countries : []), [data])
  const dailyV = useMemo(() => (data ? data.daily.map((d) => d.visitors) : []), [data])
  const top = countries[0]
  const noGeo = data && countries.length === 0
  const hl = (data && data.highlights) || { continents: [], recent: [], new_vs_returning: { new: 0, returning: 0 } }
  const fc = data && data.forecast && !data.forecast.insufficient ? data.forecast : null
  const waiting = data && data.forecast && data.forecast.insufficient ? data.forecast : null

  return (
    <>
      <div className="cd-bar scrolled">
        <div className="cd-bar-in">
          <Link to="/" className="cd-back"><ArrowLeft size={15} /> <span>Portfolio</span></Link>
          <span className="cd-bar-title">Visitor analytics</span>
          <div className="cd-bar-actions">
            <ThemePicker variant="bar" />
            <ViewToggle variant="bar" />
            <button type="button" className="cd-icon" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}>
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            </button>
          </div>
        </div>
      </div>

      <main className="va-page">
        {error && !data && (
          <div className="va-error" role="alert">
            <Activity size={20} /><div><b>Analytics are unavailable right now.</b><p>The data service didn’t answer. Try again in a moment.</p></div>
            <button type="button" className="va-btn" onClick={load}><RefreshCw size={14} /> Retry</button>
          </div>
        )}
        {!data && !error && <Skeleton />}

        {data && (
          <>
            {/* ------------------------------------------------ overview */}
            <section className="va-hero" aria-labelledby="va-h1">
              <div className="va-bg" aria-hidden="true" />
              <div className="va-hero-grid">
                <div className="va-copy">
                  <div className="va-eyebrow"><Sparkles size={13} /> Live visitor intelligence</div>
                  <h1 id="va-h1">Who reads this portfolio, and from where</h1>
                  <p className="va-lede">
                    A small data product built into the site: anonymous visits flow from the edge through an API into Postgres,
                    then into aggregates and a forecast model. Everything here is real and updates live.
                  </p>
                  <div className="va-live" aria-live="polite">
                    <span className="va-live-dot" aria-hidden="true" />
                    <b>{data.online}</b> {data.online === 1 ? 'person' : 'people'} online now
                    {Object.keys(data.online_countries).length > 0 && (
                      <span className="va-live-cc">{Object.entries(data.online_countries).slice(0, 4).map(([cc, n]) => <i key={cc}>{cc}{n > 1 ? ` ×${n}` : ''}</i>)}</span>
                    )}
                    {loadedAt && <small>updated {loadedAt.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</small>}
                  </div>
                  <div className="va-kpis">
                    <Kpi icon={Users} label="Visitors · 30 days" value={fmtInt(t.visitors_30d)}
                      sub={<>{fmtInt(t.visitors_all)} all time</>} extra={<Delta value={t.visitors_30d_change} />}>
                      <Sparkline values={dailyV} label="Unique visitors per day, last 30 days" />
                    </Kpi>
                    <Kpi icon={Repeat} label="Returning" value={t.returning_rate == null ? '–' : t.returning_rate} unit={t.returning_rate == null ? '' : '%'}
                      sub="of visits came from someone who’d visited before">
                      <div className="va-meter" aria-hidden="true"><i style={{ width: `${t.returning_rate || 0}%` }} /></div>
                    </Kpi>
                    <Kpi icon={Globe2} label="Countries · 90 days" value={fmtInt(t.countries_90d)}
                      sub={top ? <>Top: {top.name} · {Math.round(top.share)}%</> : 'Waiting for geo-tagged visits'} />
                    <Kpi icon={Clock} label="Typical visit" value={fmtDur(t.median_visit_s)}
                      sub={t.avg_pages != null ? <>{t.avg_pages} pages per visit · {t.bounce_rate}% bounce</> : 'Collecting engagement data'} />
                  </div>
                </div>

                <section className="va-globe-card" aria-label="Where visitors come from">
                  <header>
                    <div><h2>Where visitors come from</h2><p>{noGeo ? 'Location tracking is live; countries appear as visits arrive.' : 'Last 90 days · drag to rotate'}</p></div>
                    <button type="button" className="va-pill-btn" onClick={() => setSpin((v) => !v)} aria-pressed={!spin}>
                      {spin ? <Pause size={13} /> : <Play size={13} />}{spin ? 'Pause' : 'Rotate'}
                    </button>
                  </header>
                  <GlobeView countries={countries} spin={spin}
                    label={countries.length ? `Globe showing visits from ${countries.slice(0, 5).map((c) => c.name).join(', ')}` : 'Globe with no visitor locations yet'} />
                  <ul className="va-globe-key" aria-hidden="true">
                    <li><i className="home" />Home (Germany)</li><li><i className="vis" />Visitors</li><li><i className="live" />Online now</li>
                  </ul>
                  {countries.length > 0 && (
                    <ul className="va-chips" aria-label="Top countries">
                      {countries.slice(0, 5).map((c) => <li key={c.code}><i>{c.code}</i>{c.name}<b>{Math.round(c.share)}%</b></li>)}
                    </ul>
                  )}
                </section>
              </div>
            </section>

            {/* ------------------------------------------------ highlights */}
            <section className="va-sec" id="highlights" aria-labelledby="hl-h">
              <header className="va-sec-h"><div className="va-eyebrow"><Sparkles size={13} /> Highlights</div><h2 id="hl-h">The numbers worth remembering</h2></header>
              <div className="va-facts">
                <Fact icon={Plane} value={hl.around_world ? `${hl.around_world}×` : '–'} label="around the Earth" sub={hl.reach_km ? `${km(hl.reach_km)} travelled to reach Germany` : 'Visits will add up here'} />
                <Fact icon={Compass} value={hl.farthest ? km(hl.farthest.km) : '–'} label="farthest visitor" sub={hl.farthest ? hl.farthest.name : 'No located visits yet'} />
                <Fact icon={CalendarDays} value={hl.busiest_day ? hl.busiest_day.visitors : '–'} label="visitors on the busiest day" sub={hl.busiest_day ? dateLabel(hl.busiest_day.date) : ''} />
                <Fact icon={Repeat} value={t.returning_rate != null ? `${t.returning_rate}%` : '–'} label="came back for more" sub="Returning visits, 30 days" />
              </div>
              <div className="va-grid four">
                <Card title="Continents" sub="Share of located visits · 90 days">
                  <BarList items={hl.continents.map((c) => ({ label: c.name, value: c.sessions, display: `${c.share}%` }))} empty="No located visits yet" />
                </Card>
                <Card title="New vs returning" sub="Visitors with a return id · 90 days">
                  <Donut centre={fmtInt(hl.new_vs_returning.new + hl.new_vs_returning.returning)} caption="visits"
                    segments={[{ label: 'New', value: hl.new_vs_returning.new }, { label: 'Returning', value: hl.new_vs_returning.returning }]} />
                </Card>
                <Card title="Just now" sub="Anonymous · country only" right={<span className="va-live-dot"><Radio size={12} /> live</span>}>
                  {hl.recent.length ? (
                    <ul className="va-feed">
                      {hl.recent.slice(0, 5).map((r, i) => (
                        <li key={`${r.code}${i}`}><span className="va-cc">{r.code}</span><span className="va-feed-t">{r.name} · {pathName(r.path)}</span><i>{ago(r.seconds_ago)}</i></li>
                      ))}
                    </ul>
                  ) : <p className="va-empty">Activity appears here as people browse.</p>}
                </Card>
                <YourVisit countries={countries} />
              </div>
            </section>

            {/* ------------------------------------------------ audience */}
            <section className="va-sec" id="audience" aria-labelledby="aud-h">
              <header className="va-sec-h"><div className="va-eyebrow">Audience</div><h2 id="aud-h">Where visitors come from, and how they arrive</h2></header>
              <div className="va-grid">
                <Card title="Top countries" sub={`Share of located visits · last 90 days${t.located_share < 100 ? ` · ${t.located_share}% of visits located` : ''}`} className="wide tall">
                  {countries.length ? (
                    <BarList items={countries.slice(0, 7).map((c) => ({
                      key: c.code, badge: c.code, label: c.name, value: c.sessions, display: `${c.share}%`,
                      extra: c.returning ? <span className="va-ret" title="Returning visits"><Repeat size={11} />{c.returning}</span> : null,
                    }))} />
                  ) : <p className="va-empty">No located visits yet. Countries show up as soon as visitors arrive through Cloudflare.</p>}
                  {data.cities.length > 0 && (
                    <div className="va-cities"><b><MapPin size={13} /> Cities</b>{data.cities.map((c) => <span key={`${c.city}${c.country}`}>{c.city}<i>{c.sessions}</i></span>)}</div>
                  )}
                </Card>
                <Card title="Traffic sources" sub="Where visits start · 30 days">
                  <BarList items={data.sources.map((s) => ({ label: s.name, value: s.sessions }))} empty="No data yet" />
                </Card>
                <Card title="Devices" sub="Share of visits · 30 days">
                  <Donut
                    centre={fmtInt(t.this_month)} caption="visits"
                    segments={Object.entries(data.devices).filter(([k, v]) => k !== 'unknown' || v > 0)
                      .map(([k, v]) => ({ label: DEVICE_LABEL[k], value: v }))} />
                </Card>
              </div>
            </section>

            {/* ------------------------------------------------ behaviour */}
            <section className="va-sec" id="behaviour" aria-labelledby="beh-h">
              <header className="va-sec-h"><div className="va-eyebrow">Behaviour</div><h2 id="beh-h">What people read, and how deeply</h2></header>
              <div className="va-grid">
                <Card title="Most viewed pages" sub="Page views · 30 days" className="wide">
                  <BarList items={data.pages.map((p) => ({ key: p.path, label: pathName(p.path), value: p.views }))} empty="No page views recorded yet" />
                </Card>
                <Card title="Engagement" sub="How deeply people read · 30 days" className="md-wide">
                  {(() => {
                    const e = data.engagement
                    const n = e.bounced + e.engaged + e.deep
                    const rows = [['Skimmed', e.bounced, 'under 15 s, one page'], ['Engaged', e.engaged, '2+ pages or 15 s+'], ['Deep read', e.deep, '4+ pages or 2 min+']]
                    return n ? (
                      <>
                        <div className="va-stack" role="img" aria-label={rows.map(([l, v]) => `${l} ${Math.round((v / n) * 100)}%`).join(', ')}>
                          {rows.map(([l, v], i) => v > 0 && <i key={l} className={`s${i + 1}`} style={{ flexGrow: v }} />)}
                        </div>
                        <ul className="va-legend col">{rows.map(([l, v, d], i) => <li key={l}><i className={`s${i + 1}`} />{l}<small>{d}</small><b>{Math.round((v / n) * 100)}%</b></li>)}</ul>
                      </>
                    ) : <p className="va-empty">Engagement is measured for visits recorded after tracking was upgraded. It fills in as new visits arrive.</p>
                  })()}
                </Card>
              </div>
            </section>

            {/* ------------------------------------------------ AI / forecast */}
            <section className="va-sec" id="forecast" aria-labelledby="fc-h">
              <header className="va-sec-h"><div className="va-eyebrow"><Sparkles size={13} /> AI &amp; forecasting</div><h2 id="fc-h">Where traffic is heading</h2></header>
              <div className="va-grid two">
                <Card className="chart"
                  title="Visitors per day, with a 7-day forecast"
                  sub={fc ? <>Model: <b>{fc.method}</b> · {fc.history_days} days of history · shaded band = 80% interval</> : waiting ? `The forecast unlocks after ${waiting.needed} complete days of tracking (${waiting.history_days} so far).` : 'Needs a few days of history'}
                  right={fc && <span className={`va-conf ${fc.confidence}`}>{fc.confidence} confidence</span>}>
                  <TrendChart daily={data.daily} forecast={fc} />
                  <ul className="va-legend row" aria-hidden="true">
                    <li><i className="k a" />Actual</li><li><i className="k f" />Forecast</li><li><i className="k b" />80% interval</li>
                  </ul>
                  {fc && (
                    <div className="va-facts">
                      <div><small>Expected next 7 days</small><b>~{Math.round(fc.expected_week_total)}</b><span>visitor-days</span></div>
                      <div><small>Back-test error</small><b>{fc.mae == null ? 'n/a' : `±${fc.mae}`}</b><span>{fc.mae == null ? 'needs 21+ days' : `visitors/day · naive ±${fc.baseline_mae}`}</span></div>
                      <div><small>Beats naive baseline</small><b>{fc.beats_baseline == null ? 'n/a' : fc.beats_baseline ? 'Yes' : 'Not yet'}</b><span>vs last-week average</span></div>
                    </div>
                  )}
                </Card>
                <Card title="AI insights" sub="Generated from the live numbers" className="insights">
                  {data.anomaly && (
                    <div className={`va-anom ${data.anomaly.status}`}>
                      <Activity size={15} />
                      <div><b>{data.anomaly.status === 'high' ? 'Unusually busy' : data.anomaly.status === 'low' ? 'Unusually quiet' : 'Normal day'}</b>
                        <span>Yesterday: {data.anomaly.value} visitors vs {data.anomaly.expected} typical (z = {data.anomaly.z})</span></div>
                    </div>
                  )}
                  <ul className="va-insights">
                    {data.insights.length ? data.insights.map((i) => {
                      const Ic = INSIGHT_ICON[i.icon] || Sparkles
                      return <li key={i.text}><span><Ic size={15} /></span>{i.text}</li>
                    }) : <li className="va-empty">Insights appear once there is a little more data.</li>}
                  </ul>
                  <p className="va-note">Statistical models (regression and z-scores), not a language model. The interval is wide while history is short, and the page says so.</p>
                </Card>
              </div>
            </section>

            {/* ------------------------------------------------ rhythm */}
            <section className="va-sec" id="patterns" aria-labelledby="pat-h">
              <header className="va-sec-h"><div className="va-eyebrow"><Clock size={13} /> Rhythm</div><h2 id="pat-h">When people visit</h2></header>
              <Card title="Weekday and hour" sub="Visits by weekday and hour · last 30 days · UTC" className="heatcard">
                <Heatmap heat={data.heat} />
                {data.peak && <p className="va-note">Busiest slot: {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][data.peak.weekday]} {String(data.peak.hour_utc).padStart(2, '0')}:00 UTC ({data.peak.sessions} visit{data.peak.sessions === 1 ? '' : 's'}).</p>}
              </Card>
            </section>

            {/* ------------------------------------------------ how it works */}
            <section className="va-sec" id="how" aria-labelledby="how-h">
              <header className="va-sec-h"><div className="va-eyebrow"><ShieldCheck size={13} /> Under the hood</div><h2 id="how-h">How it works, and what it never collects</h2></header>
              <ol className="va-steps">
                {STEPS.map((s, i) => (
                  <li key={s.t}><span className="va-step-ic"><s.icon size={18} /></span><b><em>{i + 1}</em>{s.t}</b><p>{s.d}</p></li>
                ))}
              </ol>
              <div className="va-privacy">
                <div><h3><Check size={15} /> What is recorded</h3><ul>{COLLECTED.map((x) => <li key={x}>{x}</li>)}</ul></div>
                <div><h3><X size={15} /> What is not</h3><ul>{NOT_COLLECTED.map((x) => <li key={x}>{x}</li>)}</ul></div>
                <p>Do Not Track and Global Privacy Control switch the return-visit id off. Clearing this site’s data in your browser resets it. Counts are anonymous and aggregated; cities are only shown when at least two visits share them.</p>
              </div>
              <p className="va-foot">
                {data.data_since && <>Data since {dateLabel(data.data_since)}{data.geo_since && data.geo_since.slice(0, 10) !== data.data_since.slice(0, 10) ? <> · locations since {dateLabel(data.geo_since)}</> : null} · </>}
                {fmtInt(t.sessions_all)} sessions in total. <Link to="/architecture">See the full platform architecture</Link>
              </p>
            </section>
          </>
        )}
      </main>
    </>
  )
}
