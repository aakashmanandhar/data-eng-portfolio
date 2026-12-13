import { useEffect, useRef, useState } from 'react'
import { Palette, Check } from 'lucide-react'
import { PALETTES, getPalette, setPalette } from '../theme'

/** Colour-theme picker: a button that opens a small popover of palettes. variant: 'nav' | 'bar'. */
export default function ThemePicker({ variant = 'nav' }) {
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState(getPalette())
  const [fixedTop, setFixedTop] = useState(null)
  const wrapRef = useRef(null)
  const btnRef = useRef(null)

  useEffect(() => {
    const sync = () => setCurrent(getPalette())
    window.addEventListener('palette-change', sync)
    return () => window.removeEventListener('palette-change', sync)
  }, [])

  useEffect(() => {
    if (!open) return undefined
    const onDown = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false) }
    const onKey = (e) => { if (e.key === 'Escape') { setOpen(false); btnRef.current && btnRef.current.focus() } }
    const onScroll = () => { if (window.innerWidth <= 600) setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('touchstart', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('touchstart', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll)
    }
  }, [open])

  const toggle = () => {
    if (!open && btnRef.current && window.innerWidth <= 600) {
      setFixedTop(Math.round(btnRef.current.getBoundingClientRect().bottom + 8))
    } else {
      setFixedTop(null)
    }
    setOpen((o) => !o)
  }

  const pick = (id) => { setPalette(id); setCurrent(id); setOpen(false) }

  return (
    <div className={`tp-wrap tp-${variant}`} ref={wrapRef}>
      <button
        ref={btnRef}
        type="button"
        className={variant === 'bar' ? 'cd-icon' : 'theme-toggle tp-btn'}
        onClick={toggle}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label="Choose colour theme"
        title="Colour theme"
      >
        <Palette size={16} />
      </button>
      {open && (
        <div className="tp-pop" role="menu" aria-label="Colour theme" style={fixedTop != null ? { top: fixedTop } : undefined}>
          <div className="tp-title">Colour theme</div>
          {PALETTES.map((p) => (
            <button
              key={p.id}
              type="button"
              role="menuitemradio"
              aria-checked={current === p.id}
              className={`tp-item${current === p.id ? ' on' : ''}`}
              onClick={() => pick(p.id)}
            >
              <span className="tp-sw" aria-hidden="true">
                {p.swatch.map((c) => <i key={c} style={{ background: c }} />)}
              </span>
              <span className="tp-name">{p.name}<small>{p.note}</small></span>
              {current === p.id && <Check size={15} className="tp-check" />}
            </button>
          ))}
          <div className="tp-foot">Works in light and dark mode.</div>
        </div>
      )}
    </div>
  )
}
