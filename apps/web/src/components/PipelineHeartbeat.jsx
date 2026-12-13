import { Activity } from 'lucide-react'

function ago(dateStr) {
  const t = new Date(dateStr).getTime()
  if (!dateStr || Number.isNaN(t)) return null
  const mins = Math.max(0, Math.floor((Date.now() - t) / 60000))
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

const when = (r) => r.finished_at || r.started_at || r.created_at

/**
 * Live health strip: the last runs of each Airflow pipeline as tiny bars (oldest to newest).
 * items: [{ name, runs }] where runs are newest-first, as the API returns them.
 */
export default function PipelineHeartbeat({ items: raw }) {
  const items = raw.map((it) => ({ ...it, runs: Array.isArray(it.runs) ? it.runs : [] }))
  const loaded = items.filter((it) => it.runs.length > 0)
  const failing = loaded.filter((it) => it.runs[0].status !== 'success').length
  const overall = loaded.length === 0 ? 'wait' : failing === 0 ? 'ok' : 'warn'
  const overallText = overall === 'wait' ? 'Checking pipelines…' : failing === 0 ? 'All pipelines healthy' : `${failing} pipeline${failing > 1 ? 's' : ''} need attention`

  return (
    <section className="hb" aria-label="Pipeline heartbeat">
      <div className="hb-head">
        <span className="hb-title"><Activity size={13} /> Pipeline heartbeat <em>live from Airflow</em></span>
        <span className={`hb-overall ${overall}`}><i /> {overallText}</span>
      </div>
      <div className="hb-grid">
        {items.map((it) => {
          const latest = it.runs[0]
          const state = !latest ? 'none' : latest.status === 'success' ? 'ok' : 'bad'
          const bars = it.runs.slice(0, 14).reverse()
          return (
            <div key={it.name} className={`hb-card ${state}`}>
              <div className="hb-row">
                <span className="hb-name"><i className="hb-dot" /> {it.name}</span>
                <span className="hb-time">{latest ? (ago(when(latest)) || '—') : 'no runs yet'}</span>
              </div>
              <div className="hb-bars" aria-hidden="true">
                {bars.length === 0
                  ? <b className="hb-bar none" />
                  : bars.map((r, i) => (
                    <b
                      key={i}
                      className={`hb-bar ${r.status === 'success' ? 'ok' : 'bad'}`}
                      title={`${r.status} · ${when(r) ? new Date(when(r)).toLocaleString() : ''}`}
                    />
                  ))}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
