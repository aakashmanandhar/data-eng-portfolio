import { useState } from 'react'

/** A platform's own favicon, falling back to a matching icon when it has none or it fails to load. */
export default function PlatformIcon({ p, Fallback }) {
  const [failed, setFailed] = useState(false)
  const base = (p.url || '').replace(/\/+$/, '')
  const src = p.icon_url || (base ? `${base}/favicon.svg?v=${Math.floor(Date.now() / 3600000)}` : '')
  if (!src || failed) return <span className="platforms-item-icon"><Fallback size={18} /></span>
  return (
    <span className="platforms-item-icon has-logo">
      <img src={src} alt="" width="34" height="34" loading="lazy" onError={() => setFailed(true)} />
    </span>
  )
}
