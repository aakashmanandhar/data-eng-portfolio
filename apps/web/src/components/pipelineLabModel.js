// Pipeline Lab: a small, deterministic simulation of a bronze -> silver -> gold batch with injectable data faults.
// Pure functions, no React, so the logic can be tested on its own. All data is synthetic.

export const BATCH = 1000
export const COUNTRIES = ['Germany', 'Sweden', 'Nepal', 'India', 'USA']
export const GATE_LIMIT = 0.25 // publish is blocked when more than 25% of a batch is quarantined
export const Z_LIMIT = 6

export const FAULTS = [
  { id: 'drift', label: 'Schema drift', hint: '30% of rows arrive with a renamed column' },
  { id: 'dupes', label: 'Duplicates', hint: 'about 8% of orders are sent twice' },
  { id: 'nulls', label: 'Null keys', hint: '5% of rows have no customer_id' },
  { id: 'late', label: 'Late data', hint: '6% of rows are over 36 hours old' },
  { id: 'outliers', label: 'Outliers', hint: 'a few orders are 40x too large' },
]

function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function median(values) {
  if (!values.length) return 0
  const s = [...values].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

const round2 = (n) => Math.round(n * 100) / 100

/** The clean batch every run starts from. */
export function baseBatch(seed = 7) {
  const r = mulberry32(seed)
  const rows = []
  for (let i = 0; i < BATCH; i += 1) {
    rows.push({
      order_id: i + 1,
      customer_id: 1 + Math.floor(r() * 400),
      country: COUNTRIES[Math.floor(r() * COUNTRIES.length)],
      amount: round2(Math.min(150, 15 + -Math.log(1 - r()) * 35)),
      age_h: round2(r() * 22),
    })
  }
  return rows
}

/**
 * Run one batch.
 * faults: { drift, dupes, nulls, late, outliers } booleans
 * guards: { heal, anomaly } booleans
 */
export function simulate(faults = {}, guards = {}, seed = 7) {
  const base = baseBatch(seed)
  const truth = round2(base.reduce((s, x) => s + x.amount, 0))

  // 1. build the incoming stream with the chosen faults applied
  const incoming = []
  base.forEach((row, i) => {
    const x = { ...row, drift: false }
    if (faults.drift && i % 10 < 3) x.drift = true
    if (faults.nulls && i % 20 === 7) x.customer_id = null
    if (faults.late && i % 17 === 3) x.age_h = 40 + (i % 30)
    if (faults.outliers && i % 83 === 5) x.amount = round2(x.amount * 40)
    incoming.push(x)
    if (faults.dupes && i % 12 === 4) incoming.push({ ...x })
  })

  const bronze = incoming.length

  // 2. silver: dedupe, schema contract, key checks, lateness, anomaly guard
  const seen = new Set()
  const quarantine = { drift: 0, nulls: 0, anomaly: 0 }
  let deduped = 0
  let rescued = 0
  let lateRouted = 0
  const candidates = []
  incoming.forEach((x) => {
    if (seen.has(x.order_id)) { deduped += 1; return }
    seen.add(x.order_id)
    if (x.drift) {
      if (guards.heal) rescued += 1
      else { quarantine.drift += 1; return }
    }
    if (x.customer_id === null) { quarantine.nulls += 1; return }
    if (x.age_h > 36) lateRouted += 1
    candidates.push(x)
  })

  const amounts = candidates.map((x) => x.amount)
  const med = median(amounts)
  const mad = median(amounts.map((a) => Math.abs(a - med))) || 1
  const zOf = (a) => (0.6745 * (a - med)) / mad
  const silverRows = []
  let leaked = 0
  candidates.forEach((x) => {
    const isOutlier = zOf(x.amount) > Z_LIMIT
    if (isOutlier && guards.anomaly) { quarantine.anomaly += 1; return }
    if (isOutlier) leaked += 1
    silverRows.push(x)
  })

  const quarantined = quarantine.drift + quarantine.nulls + quarantine.anomaly
  const unique = seen.size
  const quarantineShare = quarantined / unique
  const blocked = quarantineShare > GATE_LIMIT

  // 3. gold: revenue by country
  const byCountry = COUNTRIES.map((c) => ({
    country: c,
    revenue: round2(silverRows.filter((x) => x.country === c).reduce((s, x) => s + x.amount, 0)),
  }))
  const revenue = round2(byCountry.reduce((s, x) => s + x.revenue, 0))
  const goldTruth = COUNTRIES.map((c) => ({ country: c, revenue: round2(base.filter((x) => x.country === c).reduce((s, x) => s + x.amount, 0)) }))

  // 4. the quality gates, reported like dbt tests
  const gates = [
    {
      id: 'schema', name: 'schema_matches_contract',
      status: !faults.drift ? 'pass' : guards.heal ? 'warn' : 'fail',
      detail: !faults.drift ? 'all columns match' : guards.heal ? `${rescued} rows rescued by alias map` : `${quarantine.drift} rows quarantined`,
    },
    {
      id: 'unique', name: 'unique(order_id)',
      status: deduped === 0 ? 'pass' : 'warn',
      detail: deduped === 0 ? 'no duplicates' : `${deduped} duplicates removed in silver`,
    },
    {
      id: 'keys', name: 'not_null(customer_id)',
      status: quarantine.nulls === 0 ? 'pass' : 'fail',
      detail: quarantine.nulls === 0 ? 'all keys present' : `${quarantine.nulls} rows quarantined for replay`,
    },
    {
      id: 'fresh', name: 'freshness < 36h',
      status: lateRouted === 0 ? 'pass' : 'warn',
      detail: lateRouted === 0 ? 'all rows on time' : `${lateRouted} late rows routed to the prior partition`,
    },
    {
      id: 'anomaly', name: `anomaly_guard (z > ${Z_LIMIT})`,
      status: guards.anomaly ? (quarantine.anomaly ? 'fail' : 'pass') : leaked ? 'skipped' : 'pass',
      detail: guards.anomaly
        ? (quarantine.anomaly ? `${quarantine.anomaly} outliers held back` : 'no outliers')
        : leaked ? `OFF: ${leaked} outliers reached gold` : 'guard off, none present',
    },
  ]

  const accuracy = truth ? round2((revenue / truth) * 100) : 0
  let verdict = 'published'
  if (blocked) verdict = 'blocked'
  else if (gates.some((g) => g.status === 'warn' || g.status === 'fail' || g.status === 'skipped')) verdict = 'warnings'

  return {
    bronze, deduped, rescued, lateRouted, leaked, quarantined, quarantine, unique, quarantineShare, blocked,
    silver: silverRows.length, gold: byCountry, goldTruth, revenue, truth, accuracy, gates, verdict,
    source: BATCH,
  }
}
