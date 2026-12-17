import { useEffect, useRef, useState } from 'react'
import { Palette, Check } from 'lucide-react'
import { PALETTES, setPalette, usePalette } from '../theme'

function Swatch({ colors }) {
  return (
    <span className="pp-sw" aria-hidden="true">
      {colors.map((c) => <i key={c} style={{ background: c }} />)}
    </span>
  )
}

/** Colour-theme picker. variant: 'nav' (icon + popover in the site nav), 'bar' (icon + popover in page bars),
    'row' (swatch grid in the mobile menu). Works alongside the light/dark toggle. */
export default function PalettePicker({ variant = 'nav' }) {
  const current = usePalette()
  const [open, setOpen] = useState(false)
  const wrap = useRef(null)
  const btn = useRef(null)
  const list = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const items = () => Array.from(list.current ? list.current.querySelectorAll('[role="menuitemradio"]') : [])
    const on = items().find((el) => el.getAttribute('aria-checked') === 'true') || items()[0]
    if (on) on.focus()
    const onDown = (e) => { if (wrap.current && !wrap.current.contains(e.target)) setOpen(false) }
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); if (btn.current) btn.current.focus(); return }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); e.stopPropagation()
        const all = items(); const i = all.indexOf(document.activeElement)
        const next = all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]
        if (next) next.focus()
      }
      if (e.key === 'Tab') setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey, true)
    return () => { document.removeEventListener('pointerdown', onDown); window.removeEventListener('keydown', onKey, true) }
  }, [open])

  if (variant === 'row') {
    return (
      <div className="pp-row" role="radiogroup" aria-label="Colour theme">
        {PALETTES.map((p) => (
          <button key={p.id} type="button" role="radio" aria-checked={current === p.id}
            className={`pp-chip${current === p.id ? ' on' : ''}`} onClick={() => setPalette(p.id)}>
            <Swatch colors={p.swatch} />
            <span>{p.name}</span>
          </button>
        ))}
      </div>
    )
  }

  return (
    <div className={`pp-wrap pp-${variant}`} ref={wrap}>
      <button ref={btn} type="button" className={variant === 'bar' ? 'cd-icon' : 'nav-icon'}
        onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}
        aria-label="Choose colour theme" title="Colour theme">
        <Palette size={variant === 'bar' ? 16 : 18} />
      </button>
      {open && (
        <div className="pp-pop" role="menu" aria-label="Colour theme" ref={list}>
          {PALETTES.map((p) => (
            <button key={p.id} type="button" role="menuitemradio" aria-checked={current === p.id}
              className={`pp-item${current === p.id ? ' on' : ''}`} onClick={() => { setPalette(p.id); setOpen(false); if (btn.current) btn.current.focus() }}>
              <Swatch colors={p.swatch} />
              <span className="pp-name">{p.name}<small>{p.note}</small></span>
              {current === p.id && <Check size={16} className="pp-check" aria-hidden="true" />}
            </button>
          ))}
          <p className="pp-foot">Each theme has a light and a dark mode.</p>
        </div>
      )}
    </div>
  )
}
