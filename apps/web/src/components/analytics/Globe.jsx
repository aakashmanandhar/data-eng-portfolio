import { useEffect, useRef, useState } from 'react'
import createGlobe from 'cobe'

/*
 * Interactive WebGL globe (cobe, ~6 KB). Marker size = visits from that country, green = someone online right now,
 * gold = home (Germany), arcs run from the busiest countries to home. Drag to rotate; the page can pause the spin.
 * Colours are read from the active theme, so palettes and dark mode just work. Falls back gracefully without WebGL.
 */
const HOME = [51, 9]
const reduced = () => typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const rgb = (hex, fb) => {
  const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec((hex || '').trim())
  return m ? [1, 2, 3].map((i) => parseInt(m[i], 16) / 255) : fb
}
const mix = (a, b, t) => a.map((v, i) => v * (1 - t) + b[i] * t)

export default function GlobeView({ countries, spin = true, label }) {
  const wrap = useRef(null)
  const canvas = useRef(null)
  const [size, setSize] = useState(0)
  const [tick, setTick] = useState(0)
  const [visible, setVisible] = useState(true)
  const [failed, setFailed] = useState(false)
  const state = useRef({ phi: 3.9, theta: 0.28, drag: null, vx: 0, dirty: false })
  const spinRef = useRef(spin)
  spinRef.current = spin

  useEffect(() => {
    const el = wrap.current
    if (!el) return undefined
    const ro = new ResizeObserver(() => setSize(Math.round(el.clientWidth)))
    ro.observe(el)
    setSize(Math.round(el.clientWidth))
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.01 })
    io.observe(el)
    const mo = new MutationObserver(() => setTick((t) => t + 1))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-palette'] })
    return () => { ro.disconnect(); io.disconnect(); mo.disconnect() }
  }, [])

  const sig = countries.map((c) => `${c.code}:${c.sessions}:${c.online}`).join(',')

  useEffect(() => {
    const cv = canvas.current
    if (!cv || !size || !visible) return undefined
    const css = getComputedStyle(document.documentElement)
    const dark = document.documentElement.getAttribute('data-theme') === 'dark'
    const a1 = rgb(css.getPropertyValue('--accent1'), [0.23, 0.36, 0.46])
    const a2 = rgb(css.getPropertyValue('--accent2'), [0.43, 0.54, 0.62])
    const card = rgb(css.getPropertyValue('--bg-alt'), dark ? [0.05, 0.12, 0.16] : [1, 1, 1])
    const maxS = Math.max(1, ...countries.map((c) => c.sessions))
    const markers = countries.map((c) => ({
      location: [c.lat, c.lng],
      size: 0.035 + 0.075 * Math.sqrt(c.sessions / maxS),
      color: c.online ? [0.25, 0.9, 0.5] : mix(a1, [1, 1, 1], dark ? 0.35 : 0.05),
    }))
    markers.push({ location: HOME, size: 0.07, color: [1, 0.78, 0.25] })
    const arcs = countries.filter((c) => c.code !== 'DE').slice(0, 10).map((c) => ({ from: [c.lat, c.lng], to: HOME, color: mix(a2, [1, 1, 1], dark ? 0.3 : 0) }))

    const w = size
    const h = size
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    cv.width = w * dpr
    cv.height = h * dpr
    cv.style.width = `${w}px`
    cv.style.height = `${h}px`
    let globe
    try {
      globe = createGlobe(cv, {
        devicePixelRatio: dpr, width: w * dpr, height: h * dpr,
        phi: state.current.phi, theta: state.current.theta,
        dark: dark ? 1 : 0, diffuse: dark ? 1.4 : 1.15,
        mapSamples: w < 420 ? 9000 : 16000, mapBrightness: dark ? 5.5 : 6,
        baseColor: dark ? mix(card, a1, 0.28) : mix([1, 1, 1], a1, 0.12),
        markerColor: a1, glowColor: dark ? mix(a1, card, 0.35) : mix([1, 1, 1], a2, 0.35),
        markers, arcs, arcColor: a2, arcWidth: 0.5, arcHeight: 0.22,
        markerElevation: 0.01, scale: 1.12,
      })
      setFailed(false)
    } catch {
      setFailed(true)
      return undefined
    }
    // cobe 2 draws only when told to, so we run the animation loop ourselves
    let raf = 0
    let last = performance.now()
    const loop = (now) => {
      const st = state.current
      const dt = Math.min(48, now - last) / 16.67 // frames at 60 fps, so the spin speed is the same on 120 Hz screens
      last = now
      let moved = false
      if (st.drag) moved = true
      else {
        if (spinRef.current) { st.phi += 0.0035 * dt; moved = true }
        if (Math.abs(st.vx) > 0.00005) { st.phi += st.vx * dt; st.vx *= Math.pow(0.94, dt); moved = true }
      }
      if (moved || st.dirty) { globe.update({ phi: st.phi, theta: st.theta }); st.dirty = false }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); globe && globe.destroy() }
  }, [size, tick, sig, visible]) // eslint-disable-line react-hooks/exhaustive-deps

  const down = (e) => {
    state.current.drag = { x: e.clientX, y: e.clientY }
    state.current.vx = 0
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const move = (e) => {
    const st = state.current
    if (!st.drag) return
    const dx = e.clientX - st.drag.x
    const dy = e.clientY - st.drag.y
    st.drag = { x: e.clientX, y: e.clientY }
    st.phi += dx / (size || 400) * 2.4
    st.vx = dx / (size || 400) * 0.5
    st.theta = Math.max(-0.7, Math.min(0.9, st.theta + dy / (size || 400) * 1.4))
    st.dirty = true
  }
  const up = () => { state.current.drag = null }

  return (
    <div className="va-globe" ref={wrap}>
      {failed ? (
        <div className="va-globe-fallback" role="note">The 3D globe needs WebGL, which isn't available here. The country list shows the same data.</div>
      ) : (
        <canvas ref={canvas} role="img" aria-label={label} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      )}
    </div>
  )
}
