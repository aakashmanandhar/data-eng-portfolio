import { useState } from 'react'

/** A platform's own icon: tries /favicon.svg, then /icon.svg, then falls back to a matching icon. */
export default function PlatformIcon({ p, Fallback }) {
  const [attempt, setAttempt] = useState(0)
  const base = (p.url || '').replace(/\/+$/, '')
  const stamp = Math.floor(Date.now() / 3600000)
  const candidates = p.icon_url ? [p.icon_url] : base ? [`${base}/favicon.svg?v=${stamp}`, `${base}/icon.svg?v=${stamp}`] : []
  const src = candidates[attempt]
  if (!src) return <span className="platforms-item-icon"><Fallback size={18} /></span>
  return (
    <span className="platforms-item-icon has-logo">
      <img key={src} src={src} alt="" width="34" height="34" loading="lazy" onError={() => setAttempt((n) => n + 1)} />
    </span>
  )
}
