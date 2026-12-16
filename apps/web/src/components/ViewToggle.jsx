import { useEffect, useState } from 'react'
import { Maximize2, Rows3 } from 'lucide-react'
import { getView, setView } from '../view'

/** Switches between the classic scrolling site and the one-screen-at-a-time focus view.
    variant: 'nav' (icon in the site nav) | 'bar' (icon in page bars) | 'row' (labelled row in the mobile menu). */
export default function ViewToggle({ variant = 'nav' }) {
  const [view, setLocal] = useState(getView())
  useEffect(() => {
    const sync = () => setLocal(getView())
    window.addEventListener('view-change', sync)
    return () => window.removeEventListener('view-change', sync)
  }, [])
  const focus = view === 'focus'
  const label = focus ? 'Switch to classic scrolling view' : 'Switch to focus view (one screen at a time)'
  const toggle = () => setView(focus ? 'classic' : 'focus')

  if (variant === 'row') {
    return (
      <button type="button" className={`nav-drawer-row view-toggle${focus ? ' on' : ''}`} onClick={toggle} aria-pressed={focus}>
        <Maximize2 size={18} aria-hidden="true" />
        <span className="nav-drawer-row-text">Focus view<small>One screen at a time</small></span>
        <span className="nav-switch" aria-hidden="true"><i /></span>
      </button>
    )
  }
  return (
    <button
      type="button"
      className={`${variant === 'bar' ? 'cd-icon' : 'nav-icon'} view-toggle${focus ? ' on' : ''}`}
      onClick={toggle}
      aria-label={label}
      aria-pressed={focus}
      title={label}
    >
      {focus ? <Rows3 size={variant === 'bar' ? 16 : 18} /> : <Maximize2 size={variant === 'bar' ? 16 : 18} />}
    </button>
  )
}
