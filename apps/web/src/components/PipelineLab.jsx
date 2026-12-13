import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  FlaskConical, Play, RotateCcw, ShieldCheck, Wrench, Copy, KeyRound, Clock, TrendingUp, Columns3,
  CheckCircle2, AlertTriangle, XCircle, MinusCircle, Archive, ArrowRight, ArrowDown, Database, Layers, Sparkles, Lock,
} from 'lucide-react'
import { FAULTS, GATE_LIMIT, simulate } from './pipelineLabModel'
import './PipelineLab.css'

const FAULT_ICON = { drift: Columns3, dupes: Copy, nulls: KeyRound, late: Clock, outliers: TrendingUp }
const STATUS_ICON = { pass: CheckCircle2, warn: AlertTriangle, fail: XCircle, skipped: MinusCircle }
const ALL = { drift: true, dupes: true, nulls: true, late: true, outliers: true }
const SAFE = { heal: true, anomaly: true }
const PRESETS = [
  { id: 'clean', label: 'Clean run', faults: {}, guards: SAFE },
  { id: 'chaos', label: 'Everything breaks', faults: ALL, guards: SAFE },
  { id: 'bare', label: '…and no safeguards', faults: ALL, guards: { heal: false, anomaly: false } },
]

const fmt = (n) => Math.round(n).toLocaleString('en-US')
const money = (n) => `$${Math.round(n).toLocaleString('en-US')}`
const sameSet = (a, b) => Object.keys({ ...a, ...b }).every((k) => !!a[k] === !!b[k])

export default function PipelineLab() {
  const [faults, setFaults] = useState({})
  const [guards, setGuards] = useState(SAFE)
  const [stage, setStage] = useState(4) // 0 idle .. 4 gold published
  const timers = useRef([])

  const result = useMemo(() => simulate(faults, guards), [faults, guards])

  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = [] }
  useEffect(() => clearTimers, [])

  const play = useCallback((step = 420) => {
    clearTimers()
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) { setStage(4); return }
    setStage(0)
    for (let i = 1; i <= 4; i += 1) timers.current.push(setTimeout(() => setStage(i), step * i))
  }, [])

  const toggleFault = (id) => { setFaults((f) => ({ ...f, [id]: !f[id] })); play(140) }
  const toggleGuard = (id) => { setGuards((g) => ({ ...g, [id]: !g[id] })); play(140) }
  const preset = (p) => { setFaults(p.faults); setGuards(p.guards); play(220) }
  const running = stage < 4
  const activePreset = PRESETS.find((p) => sameSet(p.faults, faults) && sameSet(p.guards, guards))

  const maxRev = Math.max(...result.gold.map((g) => g.revenue), ...result.goldTruth.map((g) => g.revenue), 1)
  const accOk = result.accuracy >= 90 && result.accuracy <= 101
  const share = Math.round(result.quarantineShare * 100)
  const distorted = !result.blocked && (result.accuracy > 101 || result.accuracy < 90)
  const off = Math.round(result.accuracy - 100)

  const summary = result.blocked
    ? `Publish blocked: ${share} percent of the batch was quarantined. Dashboards keep the last good snapshot.`
    : `Gold published with ${money(result.revenue)} revenue, ${result.accuracy} percent of ground truth, ${result.quarantined} rows quarantined.`

  const stages = [
    { id: 'source', icon: Database, name: 'Source', tag: 'input', value: fmt(result.source), unit: 'rows', lines: ['orders_api, one JSON batch'], on: stage >= 1 },
    {
      id: 'bronze', icon: Layers, name: 'Bronze', tag: 'raw', value: fmt(result.bronze), unit: 'rows',
      lines: [result.bronze > result.source ? `+${result.bronze - result.source} duplicates arrived` : 'stored exactly as received'], on: stage >= 2,
    },
    {
      id: 'silver', icon: ShieldCheck, name: 'Silver', tag: 'clean', value: fmt(result.silver), unit: 'rows',
      lines: [
        result.deduped ? `−${result.deduped} deduplicated` : 'no duplicates',
        result.rescued ? `${result.rescued} rescued by self-healing` : null,
        result.lateRouted ? `${result.lateRouted} late rows rerouted` : null,
      ].filter(Boolean), on: stage >= 3,
    },
    {
      id: 'gold', icon: Sparkles, name: 'Gold', tag: 'served', value: result.blocked ? 'Held' : money(result.revenue), unit: result.blocked ? 'last snapshot' : 'revenue',
      lines: result.blocked ? ['publish blocked by gate'] : distorted ? [`${off > 0 ? '+' : ''}${off}% vs ground truth`, 'dashboards now misleading'] : ['dashboards updated'],
      on: stage >= 4, warn: result.blocked || distorted,
    },
  ]

  const reasons = [
    ['schema drift', result.quarantine.drift],
    ['null customer_id', result.quarantine.nulls],
    ['anomaly (outlier)', result.quarantine.anomaly],
  ].filter(([, n]) => n > 0)

  return (
    <section className="pl" id="lab" aria-labelledby="pl-title">
      <div className="pl-head">
        <span className="analytics-kicker"><FlaskConical size={11} /> PIPELINE LAB</span>
        <h2 id="pl-title">Break the pipeline. Watch it heal.</h2>
        <p>Throw real-world data faults at a 1,000-row batch and see how bronze, silver and gold quality gates respond. Then switch the safeguards off and see what reaches the dashboard.</p>
      </div>

      <div className="pl-grid">
        <div className="pl-panel pl-controls">
          <div className="pl-group-title">Inject faults</div>
          <div className="pl-faults">
            {FAULTS.map((f) => {
              const Icon = FAULT_ICON[f.id]
              const on = !!faults[f.id]
              return (
                <button key={f.id} type="button" className={`pl-fault${on ? ' on' : ''}`} aria-pressed={on} onClick={() => toggleFault(f.id)}>
                  <span className="pl-fault-ic"><Icon size={15} /></span>
                  <span className="pl-fault-tx"><b>{f.label}</b><small>{f.hint}</small></span>
                  <span className="pl-dot" aria-hidden="true" />
                </button>
              )
            })}
          </div>

          <div className="pl-group-title">Safeguards</div>
          <div className="pl-guards">
            {[
              { id: 'heal', icon: Wrench, label: 'Self-healing', hint: 'maps renamed columns back to the contract' },
              { id: 'anomaly', icon: ShieldCheck, label: 'Anomaly guard', hint: 'holds back statistical outliers (robust z-score)' },
            ].map((g) => {
              const Icon = g.icon
              const on = !!guards[g.id]
              return (
                <button key={g.id} type="button" role="switch" aria-checked={on} className={`pl-guard${on ? ' on' : ''}`} onClick={() => toggleGuard(g.id)}>
                  <span className="pl-fault-ic"><Icon size={15} /></span>
                  <span className="pl-fault-tx"><b>{g.label}</b><small>{g.hint}</small></span>
                  <span className="pl-switch" aria-hidden="true"><i /></span>
                </button>
              )
            })}
          </div>

          <div className="pl-presets" role="group" aria-label="Scenarios">
            {PRESETS.map((p) => (
              <button key={p.id} type="button" className={`pl-preset${activePreset && activePreset.id === p.id ? ' on' : ''}`} onClick={() => preset(p)}>{p.label}</button>
            ))}
          </div>
          <div className="pl-actions">
            <button type="button" className="pl-run" onClick={() => play(420)} disabled={running}>
              <Play size={14} /> {running ? 'Running…' : 'Run batch'}
            </button>
            <button type="button" className="pl-reset" onClick={() => preset(PRESETS[0])} aria-label="Reset to a clean run" title="Reset">
              <RotateCcw size={15} />
            </button>
          </div>
        </div>

        <div className="pl-main">
          <div className={`pl-stages${running ? ' running' : ''}`}>
            {stages.map((s, i) => {
              const Icon = s.icon
              return (
                <div key={s.id} className="pl-stage-wrap">
                  <div className={`pl-stage${s.on ? ' on' : ''}${s.warn ? ' warn' : ''}`}>
                    <div className="pl-stage-top">
                      <span className="pl-stage-ic"><Icon size={15} /></span>
                      <span className="pl-stage-name">{s.name}</span>
                      <span className="pl-stage-tag">{s.tag}</span>
                    </div>
                    <div className="pl-stage-val">{s.on ? s.value : '—'}<small>{s.on ? s.unit : ''}</small></div>
                    <div className="pl-stage-lines">{s.on ? s.lines.map((l) => <span key={l}>{l}</span>) : <span>waiting…</span>}</div>
                  </div>
                  {i < stages.length - 1 && (
                    <span className={`pl-link${stage > i + 1 ? ' done' : ''}${stage === i + 1 && running ? ' flow' : ''}`} aria-hidden="true">
                      <ArrowRight size={16} className="pl-ar-h" /><ArrowDown size={16} className="pl-ar-v" />
                    </span>
                  )}
                </div>
              )
            })}
          </div>

          <div className={`pl-quarantine${stage >= 3 ? ' on' : ''}${result.quarantined ? ' has' : ''}`}>
            <span className="pl-q-ic"><Archive size={15} /></span>
            <span className="pl-q-title">Quarantine</span>
            <span className="pl-q-count">{stage >= 3 ? fmt(result.quarantined) : '—'}</span>
            <span className="pl-q-reasons">
              {stage < 3 ? <em>waiting…</em>
                : reasons.length === 0 ? <em>nothing held back</em>
                  : reasons.map(([r, n]) => <span key={r} className="pl-pill">{r} <b>{n}</b></span>)}
            </span>
            <span className="pl-q-note">Held for replay, never silently dropped.</span>
          </div>

          <div className="pl-lower">
            <div className="pl-panel pl-gates">
              <div className="pl-card-title">Quality gates <small>dbt-style tests</small></div>
              <ul>
                {result.gates.map((g) => {
                  const Icon = STATUS_ICON[g.status]
                  return (
                    <li key={g.id} className={`pl-gate ${stage >= 3 ? g.status : 'idle'}`}>
                      <Icon size={16} className="pl-gate-ic" />
                      <span className="pl-gate-tx"><code>{g.name}</code><small>{stage >= 3 ? g.detail : 'waiting…'}</small></span>
                      <span className="pl-gate-st">{stage >= 3 ? g.status : '—'}</span>
                    </li>
                  )
                })}
              </ul>
            </div>

            <div className="pl-panel pl-gold">
              <div className="pl-card-title">
                Gold: revenue by country
                {stage >= 4 && (
                  <span className={`pl-verdict ${result.verdict}`}>
                    {result.verdict === 'published' ? 'Published' : result.verdict === 'warnings' ? 'Published with warnings' : 'Blocked'}
                  </span>
                )}
              </div>
              {stage >= 4 && result.blocked ? (
                <div className="pl-blocked">
                  <Lock size={20} />
                  <b>Publish blocked</b>
                  <p>{share}% of the batch was quarantined, above the {Math.round(GATE_LIMIT * 100)}% limit. Dashboards keep serving the last good snapshot instead of half-wrong numbers.</p>
                </div>
              ) : (
                <>
                  <div className="pl-bars" role="img" aria-label="Gold revenue by country compared with ground truth">
                    {result.gold.map((g, i) => {
                      const t = result.goldTruth[i].revenue
                      const w = stage >= 4 ? (g.revenue / maxRev) * 100 : 0
                      const over = stage >= 4 && g.revenue > t * 1.1
                      return (
                        <div key={g.country} className="pl-bar-row">
                          <span className="pl-bar-name">{g.country}</span>
                          <span className="pl-bar-track">
                            <i className={over ? 'over' : ''} style={{ width: `${w}%` }} />
                            <u style={{ left: `${(t / maxRev) * 100}%` }} title={`ground truth ${money(t)}`} />
                          </span>
                          <span className="pl-bar-val">{stage >= 4 ? money(g.revenue) : '—'}</span>
                        </div>
                      )
                    })}
                  </div>
                  <div className="pl-kpis">
                    <div><small>Gold revenue</small><b>{stage >= 4 ? money(result.revenue) : '—'}</b></div>
                    <div><small>Ground truth</small><b>{money(result.truth)}</b></div>
                    <div className={stage >= 4 ? (accOk ? 'ok' : 'bad') : ''}><small>Accuracy</small><b>{stage >= 4 ? `${result.accuracy}%` : '—'}</b></div>
                  </div>
                  <p className="pl-legend"><u /> marks the true value. {result.quarantined > 0 && !result.blocked ? `${result.quarantined} quarantined rows wait for replay, so accuracy sits slightly under 100%.` : 'Bars past the marker are numbers the dashboard should not have shown.'}</p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <p className="pl-sr" aria-live="polite">{stage >= 4 ? summary : ''}</p>
      <p className="pl-note">A browser simulation on synthetic data, not a live system. It illustrates the kinds of checks described on the Architecture page: contract tests, self-healing retries and data-sufficiency gates before anything is published.</p>
    </section>
  )
}
