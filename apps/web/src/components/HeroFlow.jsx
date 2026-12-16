import { useEffect, useRef } from 'react'

// Three lanes of packets moving left to right under the hero, into the live analytics below.
// One packet per lane is amber: the "signal" colour that marks live data across the site.
// Values are [duration in s, start offset in s]; negative offsets spread the packets out on load.
const LANES = [
  [[7.5, -1.2], [7.5, -4.9, 'signal']],
  [[9, -3.1], [9, -7.4]],
  [[6.4, -0.4], [6.4, -3.6], [6.4, -5.5, 'signal']],
]

/** Decorative data-flow band. Paused while off screen; static when the visitor prefers reduced motion. */
export default function HeroFlow() {
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    const root = document.documentElement
    // the hero entrance plays once per visit, not on every return to the home page
    const seen = setTimeout(() => root.setAttribute('data-hx-seen', ''), 1400)
    if (!el || !('IntersectionObserver' in window)) return () => clearTimeout(seen)
    const io = new IntersectionObserver(([e]) => el.classList.toggle('is-paused', !e.isIntersecting))
    io.observe(el)
    return () => { clearTimeout(seen); io.disconnect() }
  }, [])

  return (
    <div className="hx-flow" ref={ref} aria-hidden="true">
      <div className="hx-flow-lanes">
        {LANES.map((lane, i) => (
          <div className="hx-lane" key={i}>
            {lane.map(([d, delay, kind], j) => (
              <span key={j} className={`hx-pkt${kind ? ' is-signal' : ''}`} style={{ '--d': `${d}s`, '--delay': `${delay}s` }} />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
